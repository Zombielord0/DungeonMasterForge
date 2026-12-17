const assert = require("node:assert/strict");
const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const root = path.join(__dirname, "../../public");
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const file = path.join(root, url.pathname === "/" ? "index.html" : url.pathname);
    try {
      const body = await readFile(file);
      const type = { ".css": "text/css", ".js": "text/javascript", ".html": "text/html" }[path.extname(file)];
      if (type) res.setHeader("Content-Type", type);
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch();
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    page.setDefaultTimeout(8000);
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`);
    await page.locator("#forgeBox > summary").click();
    await page.selectOption("#pcClass", "Fighter");
    const dialog = page.locator("#characterReference");
    const rows = dialog.locator("tbody tr");
    const next = dialog.getByRole("button", { name: /^Next/ });
    // Verify the rendered edition text and exact subclass choices through the same dialog.
    await dialog.getByRole("button", { name: "Close" }).click();
    const coreReference = async (edition, name, subclass, checks) => {
      await page.evaluate(({ edition, name }) => openProgression(edition, "class", name, "", document.querySelector("#pcClass")), { edition, name });
      assert.equal(await rows.count(), 20);
      await dialog.locator("select").selectOption(subclass);
      for (const [level, expected] of checks) assert.match(await rows.nth(level - 1).textContent(), expected);
      await dialog.getByRole("button", { name: "Close" }).click();
    };
    await coreReference("2014", "Cleric", "Life Domain", [
      [1, /Domain Spells.*Spiritual Weapon.*Raise Dead/],
      [2, /Turn Undead.*cannot willingly approach within 30 feet.*no effect on undead or constructs/],
      [5, /Destroy Undead.*CR 1\/2/], [20, /Divine Intervention.*without a percentile roll/]
    ]);
    await coreReference("2024", "Cleric", "Life Domain", [
      [2, /Divine Spark.*another creature.*Turn Undead.*Incapacitated/],
      [3, /Life Domain Spells.*Mass Healing Word.*Preserve Life.*Bloodied/],
      [5, /Sear Undead.*does not end the turn effect/], [20, /Greater Divine Intervention.*2d4 Long Rests/]
    ]);
    await coreReference("2014", "Druid", "Circle of the Land", [
      [2, /Wild Shape.*beast you have seen.*excess damage/],
      [3, /Circle Spells.*prepared/s], [14, /Nature's Sanctuary.*automatically misses.*24 hours/]
    ]);
    await coreReference("2024", "Druid", "Circle of the Land", [
      [2, /Wild Shape.*Temporary Hit Points.*four forms.*eight forms.*Wild Companion.*Fey/],
      [3, /Circle of the Land Spells.*Tropical.*Land's Aid.*2d6/s],
      [18, /Beast Spells.*specified cost or is consumed/],
      [20, /Archdruid.*two levels per use spent/]
    ]);
    await coreReference("2014", "Monk", "Way of the Open Hand", [
      [2, /Ki.*meditate at least 30 minutes/],
      [5, /Stunning Strike.*end of your next turn/],
      [17, /Quivering Palm.*3 ki points.*drops to 0 hit points.*10d10 necrotic/]
    ]);
    await coreReference("2024", "Monk", "Warrior of the Open Hand", [
      [2, /Monk’s Focus.*Disengage and Dodge/],
      [5, /Stunning Strike.*next turn starts.*On success its Speed is halved/],
      [17, /Quivering Palm.*4 Focus Points.*10d12 Force/]
    ]);
    await coreReference("2014", "Bard", "College of Lore", [
      [1, /Bardic Inspiration.*10 minutes.*before the GM announces/],
      [3, /Cutting Words.*cannot hear you.*immune/],
      [6, /Countercharm.*an action.*Additional Magical Secrets.*do not count/],
      [13, /Song of Rest \(d10\).*Hit Die/], [18, /Magical Secrets.*any class list/]
    ]);
    await coreReference("2024", "Bard", "College of Lore", [
      [1, /Bardic Inspiration.*can see or hear.*next hour/],
      [5, /Font of Inspiration.*expend a spell slot/],
      [7, /Countercharm.*Reaction.*Advantage/],
      [14, /Peerless Skill.*use remaining.*not spent/],
      [20, /Words of Creation.*Power Word Heal.*within 10 feet/]
    ]);
    await coreReference("2014", "Sorcerer", "Draconic Bloodline", [
      [1, /Dragon Ancestor.*silver or white.*13 \+ Dexterity/],
      [2, /Font of Magic.*As a bonus action, convert/],
      [3, /Metamagic.*Heightened \(3\).*first save.*Twinned.*second target/s],
      [18, /Draconic Presence.*maintain concentration.*24 hours/],
      [20, /Sorcerous Restoration.*4 expended/]
    ]);
    await coreReference("2024", "Sorcerer", "Draconic Sorcery", [
      [1, /Innate Sorcery.*\+1.*1 minute/],
      [2, /Font of Magic.*no action.*Heightened \(2\).*Twinned.*effective level/s],
      [3, /Draconic Spells.*Summon Dragon/],
      [5, /Sorcerous Restoration.*half your Sorcerer level/],
      [18, /Dragon Companion.*Concentration.*1 minute/]
    ]);
    await coreReference("2014", "Warlock", "The Fiend", [
      [1, /Expanded Spell List.*not spells automatically known.*Flame Strike, Hallow/],
      [3, /Pact Boon.*Find Familiar.*Book of Shadows/],
      [14, /Hurl Through Hell.*without a save.*10d10 psychic/]
    ]);
    await coreReference("2024", "Warlock", "Fiend Patron", [
      [1, /Eldritch Invocations.*prerequisites.*not a separate level 3 Pact Boon/],
      [3, /Fiend Spells.*Always prepare.*Geas, Insect Plague/],
      [9, /Contact Patron.*Contact Other Plane.*automatically pass/],
      [14, /Hurl Through Hell.*Charisma save.*8d10 Psychic.*Pact Magic slot/]
    ]);
    await coreReference("2014", "Barbarian", "Path of the Berserker", [
      [1, /Unarmored Defense.*Constitution modifier.*shield/],
      [3, /Frenzy.*bonus action.*exhaustion/],
      [7, /Feral Instinct.*surprised.*first turn/],
      [10, /Intimidating Presence.*Charisma modifier/]
    ]);
    await coreReference("2024", "Barbarian", "Path of the Berserker", [
      [1, /Rage.*specifically to extend Rage.*Weapon Mastery.*two kinds.*level 10/],
      [3, /Frenzy.*Reckless Attack.*d6s/],
      [14, /Intimidating Presence.*Strength modifier.*Rage use/]
    ]);
    await coreReference("2024", "Barbarian", "Path of the Wild Heart", [
      [3, /Animal Speaker.*Beast Sense.*Speak with Animals.*Wisdom.*Rage of the Wilds.*Force, Necrotic, Psychic, and Radiant.*Dash and Disengage.*within 5 feet/s],
      [6, /Aspect of the Wilds.*Long Rest.*Darkvision.*60 feet.*Climb Speed.*Swim Speed/s],
      [10, /Nature Speaker.*Commune with Nature.*Ritual.*Wisdom/s],
      [14, /Power of the Wilds.*no armor.*another Barbarian with Lion active.*Large or smaller.*Prone/s],
    ]);
    await coreReference("2024", "Barbarian", "Path of the World Tree", [
      [3, /Vitality of the Tree.*each of your turns.*one other creature.*d6s.*when your Rage ends/s],
      [6, /Branches of the Tree.*starts its turn within 30 feet.*Strength save.*Proficiency Bonus.*vacant space.*Speed to 0/s],
      [10, /Battering Roots.*On your turn.*Heavy or Versatile.*Push or Topple.*different mastery/s],
      [14, /Travel Along the Tree.*Bonus Action.*60 feet.*150 feet.*six willing creatures.*each passenger/s],
    ]);
    await coreReference("2024", "Barbarian", "Path of the Zealot", [
      [3, /Divine Fury.*Unarmed Strike.*rounded down.*Warrior of the Gods.*five dice at Barbarian level 6, six at 12, and seven at 17/s],
      [6, /Fanatical Focus.*Once during each Rage.*Rage Damage bonus.*Keep the new result/s],
      [10, /Zealous Presence.*ten other creatures.*start of your next turn.*without an action/s],
      [14, /Rage of the Gods.*1 minute.*Long Rest.*Fly Speed equal to your Speed.*hover.*within 30 feet.*Reaction.*Barbarian level instead/s],
    ]);
    await coreReference("2024", "Bard", "College of Dance", [
      [3, /Dazzling Footwork.*no armor.*no Shield.*involving your dancing.*Charisma modifier.*same action.*does not spend/s],
      [6, /Inspiring Movement.*ends its turn within 5 feet.*own Reaction.*Neither move provokes.*Tandem Footwork.*aren’t Incapacitated.*see or hear you/s],
      [14, /Leading Evasion.*no damage on a success and half on a failure.*same save within 5 feet.*cannot use it while Incapacitated/s],
    ]);
    await coreReference("2024", "Bard", "College of Glamour", [
      [3, /Beguiling Magic.*Charm Person and Mirror Image.*Wisdom save.*at the end of its turns.*Mantle of Inspiration.*other creatures within 60 feet.*Charisma modifier.*twice the roll.*own Reaction/s],
      [6, /Mantle of Majesty.*Command is always prepared.*Concentration.*automatically fail.*level 3 or higher.*without using an action/s],
      [14, /Unbreakable Majesty.*until you become Incapacitated.*first hit against you on a turn.*Charisma save.*hit becomes a miss.*Short or Long Rest/s],
    ]);
    await coreReference("2024", "Bard", "College of Valor", [
      [3, /Combat Inspiration.*Reaction.*potentially turning the hit into a miss.*hitting with an attack roll.*Martial Training.*Medium armor and Shields.*Simple or Martial weapon.*Bard spell list/s],
      [6, /Extra Attack.*Attack action on your turn.*cantrip.*casting time of one action/s],
      [14, /Battle Magic.*spell with a casting time of one action.*Bonus Action.*one weapon attack/s],
    ]);
    await coreReference("2024", "Druid", "Circle of the Moon", [
      [3, /Circle Forms.*rounded down.*printed AC.*three times.*Starry Wisp.*Conjure Animals.*Fount of Moonlight.*Mass Cure Wounds/s],
      [6, /Improved Circle Forms.*Constitution saves.*normal damage type or Radiant damage/s],
      [10, /Moonlight Step.*vacant space you can see.*before the turn ends.*minimum one.*level 2 or higher.*no action/s],
      [14, /Lunar Form.*once per turn.*2d10 Radiant.*one willing creature within 10 feet.*within 10 feet of your destination/is],
    ]);
    await coreReference("2024", "Druid", "Circle of the Sea", [
      [3, /Circle of the Sea Spells.*Ray of Frost.*Lightning Bolt.*Control Water.*Hold Monster.*Wrath of the Sea.*On activation.*failed Constitution save.*at least 1d6.*Large or smaller/s],
      [6, /Aquatic Affinity.*10 feet instead of 5.*whether or not the spray is active/s],
      [10, /Stormborn.*Fly Speed equal to your Speed.*Resistance to Cold, Lightning, and Thunder/s],
      [14, /Oceanic Gift.*within 60 feet.*your spell save DC and Wisdom modifier.*two Wild Shape uses.*both yourself and that creature/s],
    ]);
    await coreReference("2024", "Druid", "Circle of the Stars", [
      [3, /Star Map.*Guidance and Guiding Bolt.*While holding it.*Long Rest.*one-hour ceremony.*Starry Form.*Archer.*Chalice.*Dragon/s],
      [6, /Cosmic Omen.*Weal.*Woe.*within 30 feet.*D20 Test.*Reaction.*1d6.*minimum once/s],
      [10, /Twinkling Constellations.*2d8.*20 feet with hover.*start of each of your turns/s],
      [14, /Full of Stars.*Resistance to Bludgeoning, Piercing, and Slashing/s],
    ]);
    await coreReference("2024", "Fighter", "Eldritch Knight", [
      [3, /Spellcasting.*no spell-school restriction.*Prepared spell totals.*19–20: 4\/3\/3\/1.*War Bond.*attuned to someone else.*same plane/s],
      [7, /War Magic.*Attack action on your turn.*trade one attack.*not use your Bonus Action/s],
      [10, /Eldritch Strike.*next save.*before your next turn ends/s],
      [15, /Arcane Charge.*Action Surge.*30 feet.*vacant space.*either side/s],
      [18, /Improved War Magic.*trade two attacks.*level 1 or 2.*does not waive.*slot cost/s],
    ]);
    await coreReference("2024", "Fighter", "Psi Warrior", [
      [3, /Psionic Power.*twelve d12s.*another subclass.*one spent die on a Short Rest.*Protective Field.*Reaction.*Psionic Strike.*after a weapon attack hits and damages.*Telekinetic Movement.*Tiny object to or from your hand/s],
      [7, /Telekinetic Adept.*twice your Speed.*Short or Long Rest.*Telekinetic Thrust.*Proficiency Bonus.*10 feet horizontally/s],
      [10, /Guarded Mind.*start your turn Charmed or Frightened.*all effects/s],
      [15, /Bulwark of Force.*within 30 feet.*Intelligence modifier.*1 minute.*Incapacitated/s],
      [18, /Telekinetic Master.*neither a spell slot nor components.*including the casting turn.*Bonus Action.*Long Rest/s],
    ]);
    await coreReference("2024", "Monk", "Warrior of Mercy", [
      [3, /Hand of Harm.*hits and damages.*Necrotic.*Hand of Healing.*touch a creature.*no extra Focus Point.*Implements of Mercy.*Herbalism Kit/s],
      [6, /Physician.s Touch.*Poisoned through the end of your next turn.*remove one condition.*Stunned/s],
      [11, /Flurry of Healing and Harm.*each strike.*at most once per turn.*share a limit.*minimum one use.*Long Rest/s],
      [17, /Hand of Ultimate Mercy.*5 Focus Points.*24 hours.*4d10.*returns without those conditions.*Long Rest/s],
    ]);
    await coreReference("2024", "Monk", "Warrior of Shadow", [
      [3, /Shadow Arts.*Darkness without components.*start of each of your turns.*60 feet.*any Darkvision you already have.*Minor Illusion.*Wisdom/s],
      [6, /Shadow Step.*entirely in Dim Light or Darkness.*visible, vacant space.*next melee attack/s],
      [11, /Improved Shadow Step.*1 Focus Point.*both ends.*Bonus Action.*Unarmed Strike/s],
      [17, /Cloak of Shadows.*Magic action.*3 Focus Points.*finish a turn in Bright Light.*Flurry of Blows costs no Focus Points.*last vacant space/s],
    ]);
    await coreReference("2024", "Monk", "Warrior of the Elements", [
      [3, /Elemental Attunement.*start of your turn.*10 minutes.*Incapacitated.*reach increases by 10 feet.*Strength save.*toward or away.*Manipulate Elements.*Wisdom/s],
      [6, /Elemental Burst.*2 Focus Points.*120 feet.*20-foot-radius Sphere.*Dexterity save.*three Martial Arts dice.*half damage/s],
      [11, /Stride of the Elements.*Fly Speed.*Swim Speed.*equal your Speed/s],
      [17, /Elemental Epitome.*Resistance.*turn.s start.*Step of the Wind.*20 feet.*within 5 feet.*once per creature per turn.*strike.s damage type/s],
    ]);
    await coreReference("2024", "Ranger", "Fey Wanderer", [
      [3, /Dreadful Strikes.*given target.*once per turn.*Fey Wanderer Spells.*Summon Fey.*Mislead.*Otherworldly Glamour.*minimum \+1.*Persuasion/s],
      [7, /Beguiling Twist.*120 feet.*Reaction.*another visible creature within 120 feet.*spell save DC.*1 minute.*save again/s],
      [11, /Fey Reinforcements.*no Material component.*once per Long Rest.*fixed 1-minute duration/s],
      [15, /Misty Wanderer.*at least once.*any casting.*willing creature.*vacant space.*within 5 feet/s],
    ]);
    await coreReference("2024", "Ranger", "Gloom Stalker", [
      [3, /Dread Ambusher.*first turn of each fight.*2d6 Psychic.*minimum one.*Gloom Stalker Spells.*Rope Trick.*Seeming.*Umbral Sight.*entirely in Darkness/s],
      [7, /Iron Mind.*Wisdom save proficiency.*Intelligence or Charisma/s],
      [11, /Stalker.s Flurry.*2d8 Psychic.*Sudden Strike.*5 feet.*Mass Fear.*every creature within 10 feet.*your next turn starts/s],
      [15, /Shadowy Dodge.*Disadvantage.*After a hit or miss.*30 feet.*no lighting restriction/s],
    ]);
    await coreReference("2024", "Rogue", "Arcane Trickster", [
      [3, /Spellcasting.*not Mage Hand.*any Wizard spell school.*Prepared totals.*20: 13.*19–20: 4\/3\/3\/1.*Mage Hand Legerdemain.*Bonus Action.*Sleight of Hand/s],
      [9, /Magical Ambush.*Invisible.*Disadvantage on that turn/s],
      [13, /Versatile Trickster.*Trip option.*different creature within 5 feet/s],
      [17, /Spell Thief.*Intelligence save.*level 1 or higher.*8 hours.*successful theft.*Long Rest/is],
    ]);
    await coreReference("2024", "Rogue", "Assassin", [
      [3, /Assassinate.*Initiative with Advantage.*weapon.s damage type.*already acted.*Assassin.s Tools.*proficiency/s],
      [9, /Infiltration Expertise.*at least an hour.*Steady Aim no longer sets your Speed to 0/s],
      [13, /Envenom Weapons.*2d6 Poison damage.*each failed save.*ignoring Resistance/s],
      [17, /Death Strike.*first-round Sneak Attack hit.*Constitution save.*8.*Dexterity modifier.*Proficiency Bonus.*double/s],
    ]);
    await coreReference("2024", "Rogue", "Soulknife", [
      [3, /Psionic Power.*twelve d12s.*Short Rest.*check succeeds.*Magic action.*1 mile.*first use.*Psychic Blades.*Opportunity Attack.*60\/120 feet.*Vex.*other hand is free/s],
      [9, /Soul Blades.*only if the attack hits.*Bonus Action.*vacant space.*10 times/s],
      [13, /Psychic Veil.*Magic action.*1 hour.*damage a creature or make it save.*one Psionic Energy Die/s],
      [17, /Rend Mind.*Wisdom save.*Proficiency Bonus.*Stunned.*end of any of its turns.*three Psionic Energy Dice/s],
    ]);
    await coreReference("2024", "Fighter", "Battle Master", [
      [3, /Combat Superiority.*four d8.*fifth at level 7.*sixth at level 15.*Commander.s Strike.*Unarmed Strike.*Evasive Footwork.*Bonus Action to Disengage.*Lunging Attack.*Dash.*Pushing Attack.*Rally.*half your Fighter level.*Sweeping Attack.*original attack roll.*Tactical Assessment.*Trip Attack.*Student of War/s],
      [7, /Know Your Enemy.*Bonus Action.*30 feet.*Immunities, Resistances, and Vulnerabilities.*Long Rest.*one Superiority Die/s],
      [10, /Improved Combat Superiority.*d10s/s],
      [15, /Relentless.*Once per turn.*d8/s],
      [18, /Ultimate Combat Superiority.*d12s.*Relentless.*d8/s],
    ]);
    await coreReference("2024", "Sorcerer", "Aberrant Sorcery", [
      [3, /Psionic Spells.*Mind Sliver.*Evard.s Black Tentacles.*Rary.s Telepathic Bond.*Telepathic Speech.*at least 1 mile.*one minute per Sorcerer level/s],
      [6, /Psionic Sorcery.*its level in Sorcery Points.*neither consumed nor priced.*Resistance to Psychic/s],
      [14, /Revelation in Flesh.*one benefit per point.*twice your Speed.*hover.*Total Cover.*1-inch spaces.*5 feet of movement/s],
      [18, /Warping Implosion.*120 feet.*30 feet.*3d10 Force.*half damage with no pull.*5 Sorcery Points/s],
    ]);
    await coreReference("2024", "Sorcerer", "Clockwork Sorcery", [
      [3, /Clockwork Spells.*Summon Construct.*Wall of Force.*Restore Balance.*60 feet.*minimum one/s],
      [6, /Bastion of Law.*1–5 Sorcery Points.*within 30 feet.*one d8 per point.*finish a Long Rest or make another ward/s],
      [14, /Trance of Order.*1-minute trance.*natural 9 or lower with 10.*5 Sorcery Points/s],
      [18, /Clockwork Cavalcade.*30-foot Cube.*100 Hit Points.*fully inside.*level 6 or lower.*7 Sorcery Points/s],
    ]);
    await coreReference("2024", "Sorcerer", "Wild Magic Sorcery", [
      [3, /Wild Magic Surge.*Metamagic.*01–04.*Flumph.*17–20.*Remove Curse.*57–60.*level 5 Magic Missile.*97–00.*all spent Sorcery Points.*Tides of Chaos.*roll directly/s],
      [6, /Bend Luck.*another visible creature.*1 Sorcery Point.*1d4/s],
      [14, /Controlled Chaos.*roll twice and choose one/s],
      [18, /Tamed Surge.*cannot choose the final row.*97–00.*subroll.*Long Rest/s],
    ]);
    await coreReference("2024", "Warlock", "Archfey Patron", [
      [3, /Archfey Spells.*Dominate Person.*Seeming.*Steps of the Fey.*minimum one.*Refreshing Step.*within 10 feet.*Taunting Step.*5 feet of your departure/s],
      [6, /Misty Escape.*Reaction.*Disappearing Step.*until your next turn starts.*Dreadful Step.*departure or arrival.*2d10 Psychic/s],
      [10, /Beguiling Defenses.*rounding down.*damage you actually took.*Pact Magic slot/s],
      [14, /Bewitching Magic.*an action and a spell slot.*part of that same action/s],
    ]);
    await coreReference("2024", "Warlock", "Celestial Patron", [
      [3, /Celestial Spells.*Sacred Flame.*Summon Celestial.*Healing Light.*Warlock level in d6s.*Bonus Action.*60 feet.*Charisma modifier.*Long Rest/s],
      [6, /Radiant Soul.*Once per turn.*Radiant or Fire.*one of that spell.s targets/s],
      [10, /Celestial Resilience.*Magical Cunning.*Short or Long Rest.*up to five.*half your Warlock level plus your full Charisma modifier/is],
      [14, /Searing Vengeance.*about to make a Death Saving Throw.*half.*end Prone.*30 feet of the healed creature.*2d8.*current turn/s],
    ]);
    await coreReference("2024", "Warlock", "Great Old One Patron", [
      [3, /Awakened Mind.*at least 1 mile.*Great Old One Spells.*Hideous Laughter.*Telekinesis.*Psychic Spells.*Verbal and Somatic/s],
      [6, /Clairvoyant Combatant.*Wisdom save.*your attacks.*until the bond ends.*Pact Magic slot/s],
      [10, /Eldritch Hex.*Disadvantage on saves.*Thought Shield.*without permission.*Resistance to Psychic/s],
      [14, /Create Thrall.*without Concentration.*1 minute.*Warlock level plus your Charisma modifier.*first time each turn.*Hex.*Psychic damage/s],
    ]);
    await coreReference("2024", "Wizard", "Abjurer", [
      [3, /Abjuration Savant.*level 2 or lower.*Arcane Ward.*twice your Wizard level.*Resistance or Vulnerability.*0 HP.*two ward HP per slot level.*Bonus Action/s],
      [6, /Projected Ward.*visible creature within 30 feet.*Reaction.*Resistance or Vulnerability first/s],
      [10, /Spell Breaker.*Counterspell and Dispel Magic.*Bonus Action.*Proficiency Bonus.*keep the slot/s],
      [14, /Spell Resistance.*Advantage on saving throws.*Resistance to damage/s],
    ]);
    await coreReference("2024", "Wizard", "Diviner", [
      [3, /Divination Savant.*level 2 or lower.*Portent.*discarding unused results.*Before you or a creature you can see.*at most one roll per turn/s],
      [6, /Expert Divination.*level 2 or higher.*lower than the one you spent.*cannot be higher than level 5/s],
      [10, /The Third Eye.*Bonus Action.*120-foot Darkvision.*read every language.*See Invisibility without a slot.*start a Short or Long Rest/s],
      [14, /Greater Portent.*three d20 results.*each Long Rest/s],
    ]);
    await coreReference("2024", "Wizard", "Illusionist", [
      [3, /Illusion Savant.*level 2 or lower.*Improved Illusions.*at least 10 feet.*without using a normal cantrip choice.*both a sound and an image/s],
      [6, /Phantasmal Creatures.*Summon Beast and Summon Fey.*spectral appearance.*once per spell per Long Rest.*half its normal HP/s],
      [10, /Illusory Self.*attack misses.*Short or Long Rest.*level 2 or higher spell slot/s],
      [14, /Illusory Reality.*inanimate, nonmagical.*Bonus Action.*ongoing.*1 minute.*can.t deal damage or inflict conditions/s],
    ]);
    await coreReference("2014", "Fighter", "Champion", [
      [1, /Fighting Style.*Archery.*Protection.*while holding a shield/],
      [7, /Remarkable Athlete.*rounded up.*running long jump/],
      [11, /Extra Attack \(2\).*three attacks/]
    ]);
    await coreReference("2024", "Fighter", "Champion", [
      [2, /Action Surge.*cannot be the Magic action/],
      [3, /Remarkable Athlete.*Initiative.*Strength \(Athletics\)/],
      [20, /Three Extra Attacks.*four attacks/]
    ]);
    await coreReference("2014", "Wizard", "School of Evocation", [
      [1, /Spellcasting.*50 GP.*own spellbook.*10 GP.*lose the book/],
      [2, /Evocation Savant.*half the normal time and gold.*Sculpt Spells.*other creatures you can see/],
      [6, /Potent Cantrip.*succeeds on a save.*does not apply when your attack roll misses/],
      [14, /Overchannel.*2d12 necrotic.*ignoring resistance and immunity/],
      [18, /Spell Mastery.*While prepared.*8 hours/]
    ]);
    await coreReference("2024", "Wizard", "Evoker", [
      [1, /Spellcasting.*100 pages.*Identify.*10 GP.*Ritual Adept.*reading/],
      [3, /Evocation Savant.*no higher than level 2.*Potent Cantrip.*misses/],
      [18, /Spell Mastery.*action casting time.*Long Rest/],
      [20, /Signature Spells.*without using your preparation limit/]
    ]);
    await coreReference("2014", "Paladin", "Oath of Devotion", [
      [1, /Divine Sense.*total cover/],
      [3, /Channel Divinity.*one use.*short or long rest.*Sanctuary.*Lesser Restoration.*Turn the Unholy.*cannot take reactions/s],
      [20, /Holy Nimbus.*action.*dim light.*10 radiant damage/]
    ]);
    await coreReference("2024", "Paladin", "Oath of Devotion", [
      [1, /Weapon Mastery.*two kinds.*Long Rest/],
      [2, /Fighting Style.*Blessed Warrior/],
      [3, /Channel Divinity.*third at Paladin level 11.*Short Rest restores one.*Divine Sense.*10 minutes.*Shield of Faith.*Sacred Weapon.*Attack action/s],
      [18, /Aura Expansion.*30-foot Emanation/], [20, /Holy Nimbus.*level 5 spell slot/]
    ]);
    await coreReference("2014", "Ranger", "Hunter", [
      [2, /Spellcasting.*learn two level 1 Ranger spells.*gaining a Ranger level/],
      [3, /Giant Killer.*hits or misses.*Horde Breaker/],
      [7, /Multiattack Defense.*\+4 AC/],
      [10, /Hide in Plain Sight.*camouflage.*\+10/],
      [11, /Volley.*ammunition.*Whirlwind Attack/],
      [15, /Stand Against the Tide.*other than itself/],
      [18, /Feral Senses.*not Blindsight/]
    ]);
    await coreReference("2024", "Cleric", "Light Domain", [
      [3, /Light Domain Spells.*See Invisibility.*Arcane Eye.*Scrying.*Radiance of the Dawn.*30-foot Emanation.*2d10.*half on a success.*Warding Flare.*distance is to the attacker/s],
      [6, /Improved Warding Flare.*Short or Long Rest.*attack’s target.*2d6/s],
      [17, /Corona of Light.*without an action.*Bright Light for 60 feet.*Dim Light for another 30 feet.*Wisdom modifier/s],
    ]);
    await coreReference("2024", "Cleric", "Trickery Domain", [
      [3, /Blessing of the Trickster.*Dexterity.*Long Rest or use this feature again.*Invoke Duplicity.*using your own senses.*both you and the image.*within 120 feet.*Modify Memory/s],
      [6, /Trickster's Transposition.*creates or moves.*exchange places/s],
      [17, /Improved Duplicity.*allies.*within 5 feet.*one creature you choose.*Cleric level/s],
    ]);
    await coreReference("2024", "Cleric", "War Domain", [
      [3, /Guided Strike.*Add 10.*another creature requires your Reaction.*War Domain Spells.*Spirit Guardians.*Steel Wind Strike.*War Priest.*Unarmed Strike.*Attack action first.*Short or Long Rest/s],
      [6, /War God's Blessing.*Shield of Faith or Spiritual Weapon.*one Channel Divinity use.*no Concentration.*same spell again.*Incapacitated.*die/s],
      [17, /Avatar of Battle.*Bludgeoning, Piercing, and Slashing.*magical sources/s],
    ]);

    await coreReference("2024", "Ranger", "Hunter", [
      [1, /Spellcasting.*Long Rest.*one prepared Ranger spell.*Druidic Focus.*Weapon Mastery.*two kinds/s],
      [3, /Hunter's Lore.*immunities.*Hunter's Prey.*Short or Long Rest/s],
      [7, /Multiattack Defense.*Disadvantage/],
      [15, /Superior Hunter's Defense.*Reaction.*Resistance/],
      [18, /Feral Senses.*Blindsight/]
    ]);
    await coreReference("2014", "Paladin", "Oath of the Ancients", [
      [3, /Oath Spells.*Moonbeam.*Tree Stride.*Nature's Wrath.*its turns.*Turn the Faithless.*true form/s],
      [7, /Aura of Warding.*damage from spells/],
      [20, /Elder Champion.*start of each of your turns.*casting time of one action.*within 10 feet/]
    ]);
    await coreReference("2014", "Paladin", "Oath of Vengeance", [
      [3, /Oath Spells.*Dimension Door.*Abjure Enemy.*speed is halved.*Vow of Enmity.*falls unconscious/s],
      [7, /Relentless Avenger.*same reaction/],
      [20, /Avenging Angel.*first time each enemy.*takes damage/]
    ]);
    await coreReference("2024", "Paladin", "Oath of Glory", [
      [3, /Inspiring Smite.*30 feet.*Guiding Bolt.*Yolande's Regal Presence.*Peerless Athlete.*1 hour.*additional 10 feet/s],
      [7, /Aura of Alacrity.*first enters your Aura of Protection.*end of its next turn/s],
      [15, /Glorious Defense.*10 feet.*minimum [\+]1.*weapon's range/],
      [20, /Living Legend.*10 minutes.*new roll.*once on each of your turns.*level 5 spell slot/s],
    ]);
    await coreReference("2024", "Paladin", "Oath of the Ancients", [
      [3, /Nature's Wrath.*Magic action.*Strength save.*end of each of its turns.*Ensnaring Strike.*Tree Stride/s],
      [7, /Aura of Warding.*Necrotic, Psychic, and Radiant damage/],
      [15, /Undying Sentinel.*1 Hit Point instead.*three times your Paladin level.*Long Rest/],
      [20, /Elder Champion.*start of each of your turns.*any spell.*level 5 spell slot/s],
    ]);
    await coreReference("2024", "Paladin", "Oath of Vengeance", [
      [3, /Oath of Vengeance Spells.*Hunter's Mark.*Scrying.*Vow of Enmity.*Attack action.*30 feet.*without an action/s],
      [7, /Relentless Avenger.*end of the current turn.*same Reaction.*without provoking/s],
      [15, /Soul of Vengeance.*hits or misses.*if it is in range/],
      [20, /Avenging Angel.*Fly Speed with hover.*starting its turn.*Wisdom save.*takes any damage.*level 5 spell slot/s],
    ]);
    await coreReference("2014", "Ranger", "Beast Master", [
      [3, /Ranger's Companion.*Medium size.*four times your Ranger level.*give no command it Dodges.*8 hours/s],
      [7, /Exceptional Training.*does not attack.*bonus action.*Dash, Disengage, or Help/],
      [11, /Bestial Fury.*two attacks or use its own Multiattack/],
      [15, /Share Spells.*within 30 feet/]
    ]);
    await coreReference("2024", "Ranger", "Beast Master", [
      [3, /Primal Companion.*beast of the land, sea or sky.*forgo one attack.*Incapacitated.*last hour.*spell slot.*full hit points after 1 minute.*Long Rest.*Primal Bond/s],
      [7, /Exceptional Training.*use your Bonus Action.*Dash, Disengage, Dodge, or Help using its own Bonus Action.*Force damage/s],
      [11, /Bestial Fury.*Beast's Strike.*action twice.*first hit each turn.*Hunter's Mark.*extra Force damage/s],
      [15, /Share Spells.*cast a spell that targets you.*companion too.*within 30 feet/s]
    ]);
    await coreReference("2014", "Cleric", "Knowledge Domain", [
      [1, /Domain Spells.*Speak with Dead.*Legend Lore.*Blessings of Knowledge/s],
      [6, /Read Thoughts.*long rest.*automatically fails the save/],
      [17, /Visions of the Past.*Wisdom score.*50 feet.*short or long rest/]
    ]);
    await coreReference("2014", "Cleric", "Light Domain", [
      [1, /Domain Spells.*Guardian of Faith.*Bonus Cantrip.*does not count.*Warding Flare.*cannot be blinded/s],
      [2, /Radiance of the Dawn.*total cover.*2d10/],
      [17, /Corona of Light.*sunlight.*60-foot radius.*another action/]
    ]);
    await coreReference("2014", "Cleric", "Nature Domain", [
      [1, /Domain Spells.*Grasping Vine.*Acolyte of Nature.*without using/s],
      [2, /Charm Animals and Plants.*can see you.*takes damage/],
      [17, /Master of Nature.*verbal commands.*each will do on its next turn/]
    ]);
    await coreReference("2014", "Cleric", "Tempest Domain", [
      [1, /Domain Spells.*Destructive Wave.*Wrath of the Storm.*can see.*minimum one/s],
      [2, /Destructive Wrath.*spend Channel Divinity.*maximum damage/],
      [17, /Stormborn.*current walking speed.*neither indoors nor underground/]
    ]);
    await coreReference("2014", "Cleric", "Trickery Domain", [
      [1, /Domain Spells.*Modify Memory.*Blessing of the Trickster.*other than yourself.*use this feature again/s],
      [2, /Invoke Duplicity.*unoccupied space.*30 feet.*120 feet.*own senses.*can see the double/],
      [17, /Improved Duplicity.*four doubles.*one bonus action.*120 feet/]
    ]);
    await coreReference("2014", "Cleric", "War Domain", [
      [1, /Domain Spells.*Hold Monster.*War Priest.*minimum one/s],
      [6, /War God's Blessing.*30 feet.*reaction.*before the DM/],
      [17, /Avatar of Battle.*nonmagical attacks/]
    ]);
    await coreReference("2014", "Barbarian", "Path of the Totem Warrior", [
      [3, /Totem Spirit.*physical token.*without heavy armor.*hostile to you/s],
      [6, /Aspect of the Beast.*up to 1 mile.*as though within 100 feet/],
      [14, /Totemic Attunement.*another character with this same feature.*end your turn airborne.*knock it prone/]
    ]);
    await coreReference("2014", "Bard", "College of Valor", [
      [3, /Combat Inspiration.*damage roll it just made.*reaction.*after seeing the attack roll/],
      [14, /Battle Magic.*action to cast a Bard spell.*one weapon attack/]
    ]);
    await coreReference("2014", "Druid", "Circle of the Moon", [
      [2, /Combat Wild Shape.*1d8 hit points per level.*Circle Forms.*rounded down.*no swimming speed before level 4 or flying speed before level 8/s],
      [6, /Primal Strike.*nonmagical attacks and damage/],
      [10, /Elemental Wild Shape.*two Wild Shape uses at the same time/]
    ]);
    await coreReference("2014", "Fighter", "Battle Master", [
      [3, /Combat Superiority.*Commander's Strike.*give up one attack.*Feinting Attack.*this turn.*Precision Attack.*before applying.*Sweeping Attack.*original attack roll.*Trip Attack/s],
      [7, /Know Your Enemy.*outside combat.*two characteristics/],
      [18, /Improved Combat Superiority.*d12s/]
    ]);
    await page.evaluate(() => openProgression("2014", "class", "Fighter", "", document.querySelector("#pcClass")));
    await dialog.locator("select").selectOption("Battle Master");
    const superiority = rows.nth(2).locator("td div").filter({ has: page.getByText("Combat Superiority", { exact: true }) }).locator(".muted");
    const maneuverText = await superiority.textContent();
    assert.equal(maneuverText.split("\n").filter(line => /^[A-Z][^:]+: /.test(line) && !line.startsWith("Learn ")).length, 16);
    assert.equal(await superiority.evaluate(node => getComputedStyle(node).whiteSpace), "pre-line");
    await dialog.getByRole("button", { name: "Close" }).click();
    await coreReference("2014", "Fighter", "Eldritch Knight", [
      [3, /Spellcasting.*third can come from any school.*from levels 3, 8, 14, or 20.*Weapon Bond.*same plane/s],
      [7, /War Magic.*action to cast a cantrip.*one weapon attack/],
      [15, /Arcane Charge.*before or after taking the additional action/]
    ]);
    await coreReference("2014", "Monk", "Way of Shadow", [
      [3, /Shadow Arts.*2 ki points.*without material components.*Minor Illusion/],
      [6, /Shadow Step.*60 feet.*unoccupied space you can see.*first melee attack/],
      [17, /Opportunist.*someone other than you.*reaction/]
    ]);
    await coreReference("2014", "Monk", "Way of the Four Elements", [
      [3, /Disciple of the Elements.*including its base cost.*Fist of Unbroken Air.*Strength save.*Water Whip.*As an action.*25 feet.*Elemental Attunement.*without spending ki/s],
      [6, /Clench of the North Wind.*3 ki.*Hold Person.*Gong of the Summit/s],
      [11, /Flames of the Phoenix.*4 ki.*Fireball.*Ride the Wind/s],
      [17, /Breath of Winter.*6 ki.*Eternal Mountain Defense.*5 ki.*Stoneskin on yourself.*Wave of Rolling Earth/s]
    ]);
    await coreReference("2014", "Rogue", "Assassin", [
      [3, /Assassinate.*has not yet taken a turn.*surprised creature.*critical hit/],
      [9, /Infiltration Expertise.*seven days and 25 GP.*belongs to someone else/],
      [13, /Impostor.*three hours.*Charisma \(Deception\)/],
      [17, /Death Strike.*Constitution save.*Dexterity modifier.*double/]
    ]);
    await coreReference("2014", "Rogue", "Arcane Trickster", [
      [3, /Spellcasting.*unrestricted choices from levels 3, 8, 14, or 20.*Mage Hand Legerdemain.*contested.*Cunning Action/s],
      [9, /Magical Ambush.*hidden from a creature.*during that turn/],
      [17, /Spell Thief.*includes you in its area.*spellcasting ability modifier.*8 hours.*cannot cast it/s]
    ]);
    await coreReference("2014", "Sorcerer", "Wild Magic", [[1, /On a 1.*p\. 104.*without concentration.*roll directly/s], [6, /2 sorcery points/i], [18, /once per turn/i]]);
    await coreReference("2014", "Warlock", "The Archfey", [[1, /not automatically known.*Level 5: Dominate Person, Seeming/s], [6, /until|ends when your next turn starts/i], [14, /concentration as for a spell/i]]);
    await coreReference("2014", "Warlock", "The Great Old One", [[1, /Level 5: Dominate Person, Telekinesis.*does not give the recipient a telepathic reply/s], [14, /Remove Curse.*same plane/s]]);
    await coreReference("2014", "Wizard", "School of Abjuration", [[2, /ritual can restore it/i], [6, /excess|beyond/i]]);
    await coreReference("2014", "Wizard", "School of Conjuration", [[2, /takes or deals damage/i], [6, /conjuration spell of level 1 or higher/i]]);
    await coreReference("2014", "Wizard", "School of Divination", [[2, /substitute at most once per turn/i], [6, /no higher than level 5/i], [10, /in line of sight/i]]);
    await coreReference("2014", "Wizard", "School of Enchantment", [[2, /speed 0/i], [6, /attacker breaks ties/i], [14, /Charisma modifier hours/i]]);
    await coreReference("2014", "Wizard", "School of Illusion", [[2, /does not count against/i], [14, /Only one object can be made real per spell/i]]);
    await coreReference("2014", "Wizard", "School of Necromancy", [[2, /other than constructs or undead/i], [6, /extra corpse or pile of bones/i], [14, /Intelligence is at least 12/i]]);
    await coreReference("2014", "Wizard", "School of Transmutation", [[6, /while unencumbered/i], [10, /have it prepared/i], [14, /Panacea.*Raise Dead.*3d10/s]]);

    await page.evaluate(() => openProgression("2024", "class", "Fighter", "", document.querySelector("#pcClass")));
    assert.equal(await rows.count(), 20);
    assert.match(await rows.nth(1).textContent(), /Tactical Mind/);
    await dialog.locator("select").selectOption("Champion");
    assert.match(await rows.nth(2).textContent(), /Improved Critical/);
    assert.match(await rows.nth(19).textContent(), /Three Extra Attacks/);
    await page.keyboard.press("Escape");
    assert.equal(await dialog.isVisible(), false);
    await page.selectOption("#pcClass", "Ranger");
    assert.match(await rows.nth(19).textContent(), /Foe Slayer.*d10 instead of a d6 for Hunter’s Mark damage/);
    await dialog.getByRole("button", { name: "Close" }).click();
    await page.locator('label.opt:has(input[name="pcEd"][value="2014"])').click();
    await page.selectOption("#pcClass", "Fighter");
    assert.doesNotMatch(await rows.nth(1).textContent(), /Tactical Mind/);
    await dialog.getByRole("button", { name: "Close" }).click();
    // The class picker must keep same-name Rogue and Thief rules in their own edition.
    await page.selectOption("#pcClass", "Rogue");
    assert.match(await rows.nth(0).textContent(), /Expertise.*proficiency with thieves’ tools/);
    assert.doesNotMatch(await rows.nth(4).textContent(), /Cunning Strike/);
    assert.doesNotMatch(await rows.nth(6).textContent(), /Reliable Talent/);
    assert.match(await rows.nth(10).textContent(), /Reliable Talent.*9 or lower as a 10/);
    assert.match(await rows.nth(13).textContent(), /Blindsense.*within 10 feet/);
    assert.match(await rows.nth(19).textContent(), /Stroke of Luck.*missed attack.*failed ability check/);
    await dialog.locator("select").selectOption("Thief");
    assert.match(await rows.nth(8).textContent(), /Supreme Sneak.*half your speed/);
    assert.match(await rows.nth(16).textContent(), /Thief's Reflexes.*initiative minus 10.*surprised/);
    await dialog.getByRole("button", { name: "Close" }).click();

    await page.locator('label.opt:has(input[name="pcEd"][value="2024"])').click();
    await page.selectOption("#pcClass", "Fighter");
    await dialog.getByRole("button", { name: "Close" }).click();
    await page.selectOption("#pcClass", "Rogue");
    assert.match(await rows.nth(0).textContent(), /Sneak Attack.*an ally.*within 5 feet.*Weapon Mastery.*two kinds/);
    assert.match(await rows.nth(2).textContent(), /Steady Aim.*Speed becomes 0/);
    assert.match(await rows.nth(4).textContent(), /Cunning Strike.*Poisoner’s Kit.*Trip.*Withdraw/);
    assert.match(await rows.nth(6).textContent(), /Reliable Talent.*skill or tool proficiencies/);
    assert.match(await rows.nth(13).textContent(), /Devious Strikes.*Daze \(2d6\).*Knock Out \(6d6\).*Obscure \(3d6\)/);
    assert.match(await rows.nth(14).textContent(), /Slippery Mind.*Wisdom and Charisma/);
    assert.match(await rows.nth(19).textContent(), /Stroke of Luck.*D20 Test.*saving throw/);
    await dialog.locator("select").selectOption("Thief");
    assert.match(await rows.nth(2).textContent(), /Fast Hands.*Magic action/);
    assert.match(await rows.nth(8).textContent(), /Supreme Sneak.*Stealth Attack.*Total Cover/);
    assert.match(await rows.nth(12).textContent(), /Use Magic Device.*four magic items.*DC 10/);
    assert.match(await rows.nth(16).textContent(), /Thief's Reflexes.*Initiative minus 10/);
    assert.doesNotMatch(await rows.nth(16).textContent(), /surprised/i);
    await dialog.getByRole("button", { name: "Close" }).click();
    await page.locator('label.opt:has(input[name="pcEd"][value="2014"])').click();

    await page.selectOption("#pcRace", "Elf");
    await dialog.locator("select").selectOption("Drow");
    assert.equal(await page.locator("#pcAnc").inputValue(), "Drow");
    assert.match(await rows.nth(2).textContent(), /Faerie Fire/);
    await next.click();
    assert.equal(await page.evaluate(() => document.activeElement.id), "pcClass");

    await page.evaluate(() => hbSet([
      ...HB.list,
      { id: "ref-sub", kind: "subclass", name: "Circle of Lanterns", cls: "Druid", ed: "both", features: [{ l: 3, n: "Lantern Light", d: "Guide lost travelers." }] },
      { id: "ref-species", kind: "species", name: "Lanternkin", ed: "both", traits: [{ n: "Lantern Glow", d: "You glow at dawn." }] },
      { id: "ref-bg", kind: "background", name: "Lantern Keeper", ed: "both", desc: "You tend the village beacon.", skills: ["Insight"], gear: "Signal lantern" },
    ]));
    await page.selectOption("#pcClass", "Druid");
    await dialog.locator("select").selectOption("Circle of Bees");
    assert.match(await dialog.textContent(), /Bee Bond/);
    await dialog.locator("select").selectOption("Circle of Lanterns");
    assert.match(await rows.nth(2).textContent(), /Lantern Light.*Guide lost travelers/);
    await dialog.getByRole("button", { name: "Close" }).click();
    await page.selectOption("#pcRace", "Lanternkin");
    assert.match(await rows.first().textContent(), /Lantern Glow.*You glow at dawn/);
    await dialog.getByRole("button", { name: "Close" }).click();
    await page.selectOption("#pcBg", "Lantern Keeper");
    assert.match(await dialog.textContent(), /You tend the village beacon.*Insight/s);
    await dialog.getByRole("button", { name: "Close" }).click();

    assert.equal(await page.evaluate(() => {
      const c = generateCharacter({ seed: "REF", ed: "2024", cls: "Fighter", bg: "Lantern Keeper", bgGold50: true });
      return c.kit.includes("Signal lantern") && c.startGold === 4; /* the Fighter kit's own 4 gp (C7, SRD 5.2.1 option A) */
    }), true);

    await page.evaluate(() => { CB.ed = "2014"; cbStart(); });
    assert.equal(await page.evaluate(() => {
      const pickerSearch = getComputedStyle(document.querySelector("[data-choice-query]"));
      const spellSearch = getComputedStyle(document.querySelector("#spQ"));
      return ["backgroundImage", "borderRadius", "boxShadow"].every(key => pickerSearch[key] === spellSearch[key]) &&
        pickerSearch.backgroundImage !== "none";
    }), true);
    await page.getByLabel("Search races").fill("no such species");
    assert.equal(await page.getByText("No matching choices.").isVisible(), true);
    await page.getByLabel("Search races").fill("alseid tome");
    assert.equal(await page.locator("[data-cbrace]:visible").count(), 1);
    await page.locator('[data-cbrace="Alseid"]').click();
    assert.match(await dialog.textContent(), /Alseid.*Tome of Heroes/s);
    await next.click();
    await page.getByLabel("Search classes").fill("druid");
    assert.equal(await page.locator("[data-cbcls]:visible").count(), 1);
    await page.locator('[data-cbcls="Druid"]').click();
    assert.equal(await dialog.getByRole("tab", { name: "Overview", exact: true }).getAttribute("aria-selected"), "true");
    await dialog.getByRole("tab", { name: "Progression", exact: true }).click();
    await dialog.locator("select").selectOption("Circle of Bees");
    assert.match(await rows.nth(1).textContent(), /Bee Bond/);
    await next.click();
    await page.getByLabel("Search backgrounds").fill("court servant");
    assert.equal(await page.locator("[data-cbbg]:visible").count(), 1);
    await page.locator('[data-cbbg="Court Servant"]').click();
    assert.match(await dialog.textContent(), /Court Servant.*Tome of Heroes.*Insight/s);
    await next.click();
    assert.match(await page.locator("#pcOut [aria-current=step]").textContent(), /Abilities/);
    await page.locator("[data-cbquit]").click();

    await page.evaluate(() => {
      const c = pcEnsure(generateCharacter({ seed: "REF", name: "Ash", ed: "2024", cls: "Fighter", level: 1 }));
      PCS.roster = [c];
      RC.id = c.id;
      pcInvUpgrade(c);
      itLoad();
      for (const ed of ["2014", "2024"]) {
        const flameTongue = IT.data[ed].find(item => item.n === "Flame Tongue");
        const choices = inventoryWeaponChoices(flameTongue, ed);
        if (!choices.some(item => item.n === "Longsword") ||
            choices.some(item => item.n === "Longbow") ||
            choices.some(item => item.n === "Dagger") !== (ed === "2024")) {
          throw new Error("Unexpected Flame Tongue base weapons for " + ed);
        }
        const adamantine = IT.data[ed].find(item => item.n === "Adamantine Armor");
        const armor = inventoryArmorChoices(adamantine, ed).map(item => item.n);
        if (!armor.includes("Plate Armor") || armor.includes("Hide Armor") || armor.includes("Leather Armor")) {
          throw new Error("Unexpected Adamantine Armor bases for " + ed);
        }
        const savedArmor = { ref: adamantine.id, n: adamantine.n, baseArmor: "Hide Armor" };
        if (eqArmorOf(savedArmor, ed) !== null) throw new Error("Saved invalid armor base should be ignored");
        savedArmor.baseArmor = "Plate Armor";
        if (eqArmorOf(savedArmor, ed)?.n !== "Plate Armor") throw new Error("Saved valid armor base should be used");
      }
      const arrows = IT.data["2014"].find(item => item.type?.startsWith("Weapon (any ammunition)"));
      if (inventoryWeaponChoices(arrows, "2014").length) throw new Error("Ammunition should not offer a base weapon");
      for (const [id, pattern] of [["test-sword", /^Weapon \+1$/], ["test-ring", /^Ring of Free Action$/]]) {
        const x = IT.data["2024"].find(item => pattern.test(item.n));
        c.inv.push({ id, ref: x.id, n: x.n, qty: 1, att: !!x.att });
      }
      c.inv.push({
        id: "test-custom", n: "Custom charm", qty: 1, eq: true,
        itemRules: { kind: "custom", cat: "Wondrous Item", d: "<strong>Shared rules</strong>" },
      });
      renderRosterTab();
    });
    await page.locator('#rosterMain [data-progression="class"]').click();
    await dialog.locator("select").selectOption("Champion");
    assert.match(await rows.nth(2).textContent(), /Improved Critical/);
    assert.equal(await page.evaluate(() => rosterCur().subclass), null);
    assert.equal(await next.isVisible(), false);
    await dialog.getByRole("button", { name: "Close" }).click();
    await page.locator('#sec-gear [data-item-details="test-sword"]').click();
    assert.match(await dialog.textContent(), /bonus to attack rolls and damage rolls/);
    await dialog.locator("[data-item-base]").selectOption("Longsword");
    assert.match(await dialog.textContent(), /1d8/i);
    assert.equal(await page.evaluate(() => rosterCur().inv.find(i => i.id === "test-sword").baseWeapon), "Longsword");
    await dialog.getByRole("button", { name: "Close" }).click();
    await page.locator('[data-rinv="eq"][data-iid="test-sword"]').check();
    assert.equal(await page.evaluate(() => rosterCur().attacks.find(a => a.iid === "test-sword").magic), 1);
    await page.locator('[data-rinv="eq"][data-iid="test-ring"]').check();
    assert.doesNotMatch(await page.locator("#rcSpeedLine").textContent(), /Difficult terrain/);
    await page.locator('[data-rinv="attuned"][data-iid="test-ring"]').check();
    assert.match(await page.locator("#rcSpeedLine").textContent(), /Difficult terrain/);
    await page.locator("#rcItemFeatures").getByText("Ring of Free Action", { exact: true }).click();
    assert.match(await page.locator("#rcItemFeatures").textContent(), /Difficult Terrain doesn.t cost/i);
    await page.locator('[data-rdel="test-ring"]').click();
    assert.doesNotMatch(await page.locator("#rcSpeedLine").textContent(), /Difficult terrain/);
    assert.doesNotMatch(await page.locator("#rcItemFeatures").textContent(), /Ring of Free Action/);
    const attunementPrerequisites = await page.evaluate(() => {
      const c = rosterCur();
      const legacy = IT.data["2014"].find(x => x.n === "Staff of Healing" && !x.src);
      const revised = IT.data["2024"].find(x => x.n === "Hat of Many Spells");
      const old = inventoryAttunementIssue(c, legacy);
      const newRule = inventoryAttunementIssue(c, revised);
      c.multi = [{ cls: "Cleric", lv: 1 }];
      const cleric = inventoryAttunementIssue(c, legacy);
      const wizardMissing = inventoryAttunementIssue(c, revised);
      c.multi.push({ cls: "Wizard", lv: 1 });
      const wizard = inventoryAttunementIssue(c, revised);
      c.multi = [];
      return { old, newRule, cleric, wizardMissing, wizard };
    });
    assert.match(attunementPrerequisites.old, /Cleric/);
    assert.match(attunementPrerequisites.newRule, /Wizard/);
    assert.equal(attunementPrerequisites.cleric, "");
    assert.match(attunementPrerequisites.wizardMissing, /Wizard/);
    assert.equal(attunementPrerequisites.wizard, "");
    const spellcasterPrerequisites = await page.evaluate(() => {
      const wand = IT.data["2014"].find(x => x.n === "Wand of the War Mage, +1" && !x.src);
      const revisedWand = IT.data["2024"].find(x => x.n === "+1 Wand of the War Mage" && x.src === "dmg-2024");
      const make = (seed, cls, level, race = "Human", sub = "none") => pcEnsure(generateCharacter({
        seed, ed: "2014", cls, level, race, sub, bg: "Sage"
      }));
      const fighter = make("WAND-FIGHTER", "Fighter", 1);
      const paladin = make("WAND-PALADIN", "Paladin", 1);
      const caster = make("WAND-WIZARD", "Wizard", 1);
      const elf = pcEnsure(generateCharacter({ seed: "WAND-ELF", ed: "2024", cls: "Fighter", level: 1, race: "Elf", sub: "High Elf", bg: "Sage" }));
      return {
        fighter: inventoryAttunementIssue(fighter, wand),
        paladin: inventoryAttunementIssue(paladin, wand),
        caster: inventoryAttunementIssue(caster, wand),
        elf: inventoryAttunementIssue(elf, revisedWand)
      };
    });
    assert.match(spellcasterPrerequisites.fighter, /cast a spell/);
    assert.match(spellcasterPrerequisites.paladin, /cast a spell/);
    assert.equal(spellcasterPrerequisites.caster, "");
    assert.equal(spellcasterPrerequisites.elf, "");
    const dwarfPrerequisites = await page.evaluate(() => {
      const legacyThrower = IT.data["2014"].find(x => x.n === "Dwarven Thrower" && !x.src);
      const legacyWhelm = IT.data["2014"].find(x => x.n === "Whelm" && x.src === "dmg-2014");
      const revisedWhelm = IT.data["2024"].find(x => x.n === "Whelm" && x.src === "dmg-2024");
      const old = pcEnsure(generateCharacter({ seed: "WHELM-LEGACY", ed: "2014", cls: "Fighter", race: "Human", level: 1 }));
      const oldBlocked = inventoryAttunementIssue(old, legacyThrower);
      old.inv = [{ ref: legacyThrower.id, n: legacyThrower.n, qty: 1, attuned: true }];
      const cleared = clearUnsupportedAttunement(old, old.inv[0]) && !old.inv[0].attuned;
      old.race = "Dwarf";
      return { oldBlocked, cleared, dwarfQualified: inventoryAttunementIssue(old, legacyThrower),
        legacyIncomplete: itemRulesIncomplete(legacyWhelm), legacyAcquirable: itemAcquirable(legacyWhelm),
        revisedIncomplete: itemRulesIncomplete(revisedWhelm) };
    });
    assert.match(dwarfPrerequisites.oldBlocked, /Dwarf/);
    assert.equal(dwarfPrerequisites.cleared, true);
    assert.equal(dwarfPrerequisites.dwarfQualified, "");
    assert.equal(dwarfPrerequisites.legacyIncomplete, true);
    assert.equal(dwarfPrerequisites.legacyAcquirable, false);
    assert.equal(dwarfPrerequisites.revisedIncomplete, true);
    const alignmentPrerequisites = await page.evaluate(() => {
      const good = IT.data["2014"].find(x => x.n === "Talisman of Pure Good" && !x.src);
      const evil = IT.data["2014"].find(x => x.n === "Talisman of Ultimate Evil" && !x.src);
      const c = pcEnsure(generateCharacter({ seed: "TALISMAN", ed: "2014", cls: "Fighter", race: "Human", level: 1 }));
      c.align = "Neutral Good";
      const goodEligible = inventoryAttunementIssue(c, good);
      const evilBlocked = inventoryAttunementIssue(c, evil);
      c.align = "CE";
      const evilEligible = inventoryAttunementIssue(c, evil);
      c.inv = [{ ref: evil.id, n: evil.n, qty: 1, attuned: true }];
      c.align = "Neutral";
      const cleared = clearUnsupportedAttunement(c, c.inv[0]) && !c.inv[0].attuned;
      c.align = "not good";
      return { goodEligible, evilBlocked, evilEligible, cleared, ambiguous: inventoryAttunementIssue(c, good) };
    });
    assert.equal(alignmentPrerequisites.goodEligible, "");
    assert.match(alignmentPrerequisites.evilBlocked, /evil alignment/);
    assert.equal(alignmentPrerequisites.evilEligible, "");
    assert.equal(alignmentPrerequisites.cleared, true);
    assert.match(alignmentPrerequisites.ambiguous, /good alignment/);
    await page.evaluate(() => {
      const c = rosterCur(), hat = IT.data["2024"].find(x => x.n === "Hat of Many Spells");
      c.inv.push({ id: "test-prerequisite", ref: hat.id, n: hat.n, qty: 1, eq: true, attuned: false });
      renderRosterMain();
    });
    await page.locator('[data-rinv="attuned"][data-iid="test-prerequisite"]').click();
    assert.equal(await page.evaluate(() => rosterCur().inv.find(i => i.id === "test-prerequisite").attuned), false);
    await page.evaluate(() => {
      const c = rosterCur();
      c.multi = [{ cls: "Wizard", lv: 1 }];
      renderRosterMain();
    });
    await page.locator('[data-rinv="attuned"][data-iid="test-prerequisite"]').check();
    assert.equal(await page.evaluate(() => rosterCur().inv.find(i => i.id === "test-prerequisite").attuned), true);
    await page.evaluate(() => {
      const c = rosterCur();
      c.multi = [];
      renderRosterMain();
    });
    assert.equal(await page.evaluate(() => rosterCur().inv.find(i => i.id === "test-prerequisite").attuned), false);
    await page.locator('[data-rdel="test-prerequisite"]').click();
    await page.locator('[data-ra="addInv"]').click();
    const manual = page.locator('.rc-inv tbody tr').last();
    await manual.locator('[data-rinv="n"]').fill("Ring of Free Action");
    assert.equal(await manual.locator('[data-rinv="attuned"]').isVisible(), true);
    await manual.locator('[data-rinv="attuned"]').check();
    assert.match(await page.locator("#rcAttunementCount").textContent(), /1 \/ 3/);
    await manual.locator('[data-rinv="n"]').fill("Plain ring");
    assert.equal(await manual.locator('[data-rinv="attuned"]').count(), 0);
    assert.match(await page.locator("#rcAttunementCount").textContent(), /0 \/ 3/);
    await manual.locator('[data-rinv="n"]').press("Tab");
    assert.equal(await page.evaluate(() => rosterCur().inv.at(-1).attuned), false);
    await page.evaluate(() => {
      rosterCur().inv.at(-1).attuned = true; // An older save with a stale flag.
      renderRosterMain();
    });
    assert.equal(await page.evaluate(() => rosterCur().inv.at(-1).attuned), false);
    assert.match(await page.locator("#rcAttunementCount").textContent(), /0 \/ 3/);
    await page.evaluate(() => {
      const c=rosterCur(), wand=IT.data["2024"].find(x=>x.n==="Wand of Magic Missiles"&&!x.src);
      c.inv.push({id:"test-charges",ref:wand.id,n:wand.n,qty:1,eq:true});
      renderRosterMain();
    });
    await page.locator('#sec-gear [data-item-details="test-charges"]').click();
    await dialog.locator("[data-item-charge-start]").fill("3");
    await dialog.locator("[data-item-init]").click();
    assert.match(await dialog.textContent(), /Charges: 3 \/ 7/);
    await dialog.locator("[data-item-use]").first().click();
    await page.locator("#modalNo").click();
    assert.match(await dialog.textContent(), /Charges: 3 \/ 7/);
    await dialog.locator("[data-item-use]").first().click();
    await page.locator("#modalYes").click();
    assert.match(await dialog.textContent(), /Charges: 2 \/ 7/);
    await dialog.getByRole("button",{name:"Close"}).click();
    await page.evaluate(() => {
      const c=rosterCur(),trident=IT.data["2024"].find(x=>x.n==="Trident of Fish Command"&&!x.src);
      c.inv.push({id:"test-carried-charge",ref:trident.id,n:trident.n,qty:1,eq:false,attuned:true});
      renderRosterMain();
    });
    await page.locator('#sec-gear [data-item-details="test-carried-charge"]').click();
    await dialog.locator("[data-item-charge-start]").fill("2");
    await dialog.locator("[data-item-init]").click();
    assert.equal(await dialog.locator("[data-item-use]").first().isEnabled(),true);
    await dialog.locator("[data-item-use]").first().click();
    await page.locator("#modalYes").click();
    assert.match(await dialog.textContent(), /Charges: 1 \/ 3/);
    await dialog.getByRole("button",{name:"Close"}).click();
    await page.evaluate(() => {
      const c=rosterCur(),ring=IT.data["2024"].find(x=>x.n==="Ring of Three Wishes"&&!x.src);
      c.inv.push({id:"test-finite-charge",ref:ring.id,n:ring.n,qty:1,eq:true});
      renderRosterMain();
    });
    await page.locator('#sec-gear [data-item-details="test-finite-charge"]').click();
    await dialog.locator("[data-item-charge-start]").fill("1");
    await dialog.locator("[data-item-init]").click();
    assert.equal(await dialog.locator("[data-item-dawn]").count(),0);
    await dialog.locator("[data-item-use]").first().click();
    await page.locator("#modalYes").click();
    const spentWish=await page.evaluate(()=>rosterCur().inv.find(i=>i.id==="test-finite-charge"));
    assert.equal(spentWish.ref,"");
    assert.equal(spentWish.qty,1);
    assert.match(spentWish.n,/nonmagical/);
    await dialog.getByRole("button",{name:"Close"}).click();
    const luckModifiers=await page.evaluate(() => {
      const c=rosterCur(),before=itemSaveBonus(c),sword=IT.data[edOf(c)].find(x=>x.n==="Luck Blade"&&!x.src);
      c.inv.push({id:"test-luck-blade",ref:sword.id,n:sword.n,qty:1,eq:true,attuned:true});
      const item=c.inv.find(i=>i.id==="test-luck-blade"),active=itemSaveBonus(c)-before;
      item.eq=false;const unequipped=itemSaveBonus(c)-before;
      item.eq=true;item.attuned=false;const unattuned=itemSaveBonus(c)-before;
      item.attuned=true;renderRosterMain();return {active,unequipped,unattuned};
    });
    assert.deepEqual(luckModifiers,{active:1,unequipped:0,unattuned:0});
    await page.locator('#sec-gear [data-item-details="test-luck-blade"]').click();
    await dialog.locator("[data-item-charge-start]").fill("2");
    await dialog.locator("[data-item-init]").click();
    assert.match(await dialog.textContent(),/Wish \(Action; once per dawn\) \(1 charge, once per dawn\)/);
    await dialog.locator("[data-item-use]").click();
    await page.locator("#modalYes").click();
    assert.match(await dialog.textContent(),/Charges: 1 \/ 3/);
    assert.equal(await dialog.locator("[data-item-use]").isEnabled(),false);
    const luckSave=await page.evaluate(()=>{const c=rosterCur(),saved=JSON.parse(localStorage.getItem("dmforge.pcs.v1")||"{}"),s= saved.roster?.flatMap(x=>x.inv||[]).find(i=>i.id==="test-luck-blade"),file=pcFileMake(c),imported=pcFileRead(file);return {left:s?.itemCharge?.left,used:s?.itemCharge?.dailyChargeUsed,exported:file.character.inv.find(i=>i.id==="test-luck-blade")?.itemCharge?.dailyChargeUsed,restored:imported.c?.inv.find(i=>i.id==="test-luck-blade")?.itemCharge?.dailyChargeUsed,error:imported.error};});
    assert.equal(luckSave.left,1);assert.deepEqual(luckSave.used,["Wish (Action; once per dawn)"]);assert.deepEqual(luckSave.exported,luckSave.used);assert.deepEqual(luckSave.restored,luckSave.used);assert.equal(luckSave.error,undefined);
    assert.equal(await dialog.getByRole("button",{name:"Record dawn reset"}).isEnabled(),true);
    await dialog.getByRole("button",{name:"Record dawn reset"}).click();
    await page.locator("#modalYes").click();
    assert.equal(await dialog.locator("[data-item-use]").isEnabled(),true);
    assert.match(await dialog.textContent(),/Charges: 1 \/ 3/);
    await dialog.getByRole("button",{name:"Close"}).click();
    await page.evaluate(() => {
      const c=rosterCur(),gate=IT.data[edOf(c)].find(x=>x.n==="Cubic Gate"&&!x.src);
      c.inv.push({id:"test-cubic-gate",ref:gate.id,n:gate.n,qty:1,eq:false,att:false,attuned:false});
      renderRosterMain();
    });
    await page.locator('#sec-gear [data-item-details="test-cubic-gate"]').click();
    await dialog.locator("[data-item-charge-start]").fill("2");
    await dialog.locator("[data-item-init]").click();
    assert.equal(await dialog.locator("[data-item-use]").count(),2);
    assert.equal(await dialog.locator("[data-item-use]").first().isEnabled(),true);
    await dialog.locator("[data-item-use]").nth(1).click();
    await page.locator("#modalYes").click();
    assert.match(await dialog.textContent(),/Charges: 1 \/ 3/);
    assert.equal(await dialog.locator("[data-item-dawn]").count(),1);
    await dialog.locator("[data-item-charge-adjust]").fill("0");
    await dialog.locator("[data-item-adjust]").click();
    assert.match(await dialog.textContent(),/Charges: 0 \/ 3/);
    await dialog.getByRole("button",{name:"Close"}).click();
    await page.evaluate(() => {
      const c=rosterCur(),scarab=IT.data[edOf(c)].find(x=>x.n==="Scarab of Protection"&&!x.src);
      c.inv.push({id:"test-scarab-charge",ref:scarab.id,n:scarab.n,qty:1,eq:false,att:true,attuned:true});
      renderRosterMain();
    });
    await page.locator('#sec-gear [data-item-details="test-scarab-charge"]').click();
    await dialog.locator("[data-item-charge-start]").fill("1");
    await dialog.locator("[data-item-init]").click();
    assert.match(await dialog.textContent(),/Reaction: turn a failed save/);
    await dialog.locator("[data-item-use]").click();
    await page.locator("#modalYes").click();
    const spentScarab=await page.evaluate(()=>rosterCur().inv.find(i=>i.id==="test-scarab-charge"));
    assert.equal(spentScarab.qty,0);
    assert.equal(spentScarab.attuned,false);
    await dialog.getByRole("button",{name:"Close"}).click();
    await page.evaluate(() => {
      const c=rosterCur(),pipes=IT.data[edOf(c)].find(x=>x.n==="Pipes of the Sewers"&&!x.src);
      c.inv.push({id:"test-pipes-sewers",ref:pipes.id,n:pipes.n,qty:1,eq:true,att:true,attuned:true});
      renderRosterMain();
    });
    await page.locator('#sec-gear [data-item-details="test-pipes-sewers"]').click();
    assert.match(await dialog.textContent(),/Rules source: SRD 5\.(?:1 · page 232|2\.1 · page 234)/);
    await dialog.locator("[data-item-charge-start]").fill("3");
    await dialog.locator("[data-item-init]").click();
    assert.equal(await dialog.locator("[data-item-use]").count(),3);
    assert.match(await dialog.locator("[data-item-use]").nth(1).textContent(),/2 swarms \(Bonus Action/);
    await dialog.locator("[data-item-use]").nth(1).click();
    await page.locator("#modalYes").click();
    assert.match(await dialog.textContent(),/Charges: 1 \/ 3/);
    const savedSewersCharges=await page.evaluate(()=>{const saved=JSON.parse(localStorage.getItem("dmforge.pcs.v1")||"{}");return saved.roster?.flatMap(c=>c.inv||[]).find(i=>i.id==="test-pipes-sewers")?.itemCharge?.left;});
    assert.equal(savedSewersCharges,1);
    await dialog.getByRole("button",{name:"Close"}).click();
    await page.evaluate(() => {
      const c=rosterCur(),robe=IT.data[edOf(c)].find(x=>x.n==="Robe of Scintillating Colors"&&!x.src);
      c.inv.push({id:"test-scintillating-robe",ref:robe.id,n:robe.n,qty:1,eq:true,att:true,attuned:true});
      renderRosterMain();
    });
    await page.locator('#sec-gear [data-item-details="test-scintillating-robe"]').click();
    const robeEdition=await page.evaluate(()=>edOf(rosterCur()));
    assert.match(await dialog.textContent(),robeEdition==="2014"?/Rules source: Dungeon Master's Guide \(2014\) · page 194/:/Rules source: SRD 5\.2\.1/);
    await dialog.locator("[data-item-charge-start]").fill("3");
    await dialog.locator("[data-item-init]").click();
    assert.equal(await dialog.locator("[data-item-use]").count(),1);
    assert.match(await dialog.locator("[data-item-use]").textContent(),robeEdition==="2014"?/Action/:/Magic action/);
    await dialog.locator("[data-item-use]").click();
    await page.locator("#modalYes").click();
    assert.match(await dialog.textContent(),/Charges: 2 \/ 3/);
    await dialog.locator("[data-item-dawn]").click();
    await page.locator("#modalYes").click();
    assert.match(await dialog.textContent(),/Charges: 3 \/ 3/);
    await dialog.getByRole("button",{name:"Close"}).click();
    await page.evaluate(() => {
      const c=rosterCur(),ring=IT.data[edOf(c)].find(x=>x.n==="Ring of Shooting Stars"&&!x.src);
      c.inv.push({id:"test-shooting-stars",ref:ring.id,n:ring.n,qty:1,eq:true,att:true,attuned:true});
      renderRosterMain();
    });
    await page.locator('#sec-gear [data-item-details="test-shooting-stars"]').click();
    await dialog.locator("[data-item-charge-start]").fill("3");
    await dialog.locator("[data-item-init]").click();
    assert.equal(await dialog.locator("[data-item-use]").count(),5);
    await dialog.locator("[data-item-use]").nth(4).click();
    await page.locator("#modalYes").click();
    assert.match(await dialog.textContent(),/Charges: 0 \/ 6/);
    const savedRingCharges=await page.evaluate(()=>{const saved=JSON.parse(localStorage.getItem("dmforge.pcs.v1")||"{}");return saved.roster?.flatMap(c=>c.inv||[]).find(i=>i.id==="test-shooting-stars")?.itemCharge?.left;});
    assert.equal(savedRingCharges,0);
    await dialog.getByRole("button",{name:"Close"}).click();
    await page.evaluate(() => {
      const c=rosterCur(),wand=IT.data[edOf(c)].find(x=>x.n==="Wand of Wonder"&&!x.src);
      c.inv.push({id:"test-wand-of-wonder",ref:wand.id,n:wand.n,qty:1,eq:true,att:true,attuned:true});
      renderRosterMain();
    });
    await page.locator('#sec-gear [data-item-details="test-wand-of-wonder"]').click();
    await dialog.locator("[data-item-charge-start]").fill("2");
    await dialog.locator("[data-item-init]").click();
    assert.equal(await dialog.locator("[data-item-use]").count(),1);
    await dialog.locator("[data-item-use]").click();
    await page.locator("#modalYes").click();
    assert.match(await dialog.textContent(),/Charges: 1 \/ 7/);
    const savedWandCharges=await page.evaluate(()=>{const saved=JSON.parse(localStorage.getItem("dmforge.pcs.v1")||"{}");return saved.roster?.flatMap(c=>c.inv||[]).find(i=>i.id==="test-wand-of-wonder")?.itemCharge?.left;});
    assert.equal(savedWandCharges,1);
    const exportedCharge=await page.evaluate(()=>{const c=rosterCur(),file=pcFileMake(c),imported=pcFileRead(file);return {written:file.character.inv.find(i=>i.id==="test-wand-of-wonder")?.itemCharge?.left,restored:imported.c?.inv.find(i=>i.id==="test-wand-of-wonder")?.itemCharge?.left,error:imported.error};});
    assert.deepEqual(exportedCharge,{written:1,restored:1,error:undefined});
    await dialog.getByRole("button",{name:"Close"}).click();
    await page.evaluate(() => {
      const c=rosterCur(),wand=IT.data[edOf(c)].find(x=>x.n==="Wand of Fear"&&!x.src);
      c.inv.push({id:"test-wand-of-fear",ref:wand.id,n:wand.n,qty:1,eq:true,att:true,attuned:true});
      renderRosterMain();
    });
    await page.locator('#sec-gear [data-item-details="test-wand-of-fear"]').click();
    assert.match(await dialog.textContent(),/Rules source: (?:Dungeon Master's Guide \(2014\) · page 210|SRD 5\.2\.1 · page 250)/);
    await dialog.locator("[data-item-charge-start]").fill("3");
    await dialog.locator("[data-item-init]").click();
    assert.equal(await dialog.locator("[data-item-use]").count(),2);
    await dialog.locator("[data-item-use]").first().click();
    await page.locator("#modalYes").click();
    assert.match(await dialog.textContent(),/Charges: 2 \/ 7/);
    await dialog.getByRole("button",{name:"Close"}).click();
    await page.evaluate(() => {
      const c=rosterCur(),gem=IT.data[edOf(c)].find(x=>x.n==="Gem of Brightness"&&!x.src);
      c.inv.push({id:"test-gem-brightness",ref:gem.id,n:gem.n,qty:1,eq:true,att:false,attuned:false,note:"recorded gem"});
      renderRosterMain();
    });
    await page.locator('#sec-gear [data-item-details="test-gem-brightness"]').click();
    assert.match(await dialog.textContent(),/Rules source: SRD 5\.(?:1|2\.1) · page 223/);
    await dialog.locator("[data-item-charge-start]").fill("5");
    await dialog.locator("[data-item-init]").click();
    assert.equal(await dialog.locator("[data-item-use]").count(),4);
    await dialog.locator("[data-item-use]").nth(3).click();
    await page.locator("#modalYes").click();
    assert.match(await dialog.textContent(),/Former magic item: Gem of Brightness/);
    const depletedGem=await page.evaluate(()=>{const saved=JSON.parse(localStorage.getItem("dmforge.pcs.v1")||"{}");return {...saved.roster?.flatMap(c=>c.inv||[]).find(i=>i.id==="test-gem-brightness"),edition:edOf(rosterCur())};});
    assert.equal(depletedGem.n,"Gem of Brightness (nonmagical)");assert.equal(depletedGem.ref,"");
    assert.equal(depletedGem.value,"50 gp");assert.equal(depletedGem.qty,1);assert.equal(depletedGem.eq,true);
    assert.equal(depletedGem.itemCharge,undefined);assert.equal(depletedGem.depletedFrom.ref.startsWith(depletedGem.edition),true);
    assert.equal(depletedGem.depletedFrom.note,"recorded gem");
    await dialog.getByRole("button",{name:"Close"}).click();
    await page.evaluate(() => {
      const c=rosterCur(),staff=IT.data["2024"].find(x=>x.n==="Staff of Thunder and Lightning"&&!x.src);
      c.inv.push({id:"test-daily-staff",ref:staff.id,n:staff.n,qty:1,eq:true,att:true,attuned:true});
      renderRosterMain();
    });
    await page.locator('#sec-gear [data-item-details="test-daily-staff"]').click();
    await dialog.locator('[data-item-daily-start="lightning"]').check();
    await dialog.locator("[data-item-daily-init]").click();
    assert.equal(await dialog.locator('[data-item-daily-use="lightning"]').isDisabled(),true);
    assert.equal(await dialog.locator('[data-item-daily-use="combined"]').isEnabled(),true);
    await dialog.locator('[data-item-daily-use="combined"]').click();
    await page.locator("#modalYes").click();
    assert.equal(await dialog.locator('[data-item-daily-use="combined"]').isDisabled(),true);
    assert.equal(await dialog.locator('[data-item-daily-use="thunder"]').isEnabled(),true);
    await dialog.locator("[data-item-daily-dawn]").click();
    await page.locator("#modalYes").click();
    assert.equal(await dialog.locator('[data-item-daily-use="lightning"]').isEnabled(),true);
    assert.equal(await dialog.locator('[data-item-daily-use="combined"]').isEnabled(),true);
    await dialog.getByRole("button",{name:"Close"}).click();
    await page.evaluate(()=>{const c=rosterCur();c.inv=c.inv.filter(x=>x.id!=="test-daily-staff");renderRosterMain();});
    await page.locator('#sec-gear [data-item-details="test-custom"]').click();
    assert.match(await dialog.textContent(), /<strong>Shared rules<\/strong>/);
    assert.equal(await dialog.locator("strong").count(), 0);
    await dialog.getByRole("button", { name: "Close" }).click();
    const originAudit = await page.evaluate(() => {
      const backgrounds = ["Acolyte", "Criminal", "Sage", "Soldier"].map(name => {
        const b=bgInfo("2024", name);
        return [name,b.ab,b.feat,b.fnote||"",b.sk,b.gp,b.gear];
      });
      const common={seed:"KEEN",ed:"2024",race:"Elf",sub:"High Elf",cls:"Fighter",bg:"Criminal",level:1,subclass:"none"};
      const choices=["Insight","Perception","Survival"].map(speciesSkill=>{
        const c=generateCharacter({...common,custom:{skills:["Athletics","History"],speciesSkill}});
        return [c.speciesSkill,c.skills.filter(x=>x.p).map(x=>x.s).sort()];
      });
      const legacy=generateCharacter({...common,ed:"2014",bg:"Soldier",custom:{skills:["Athletics","History"],speciesSkill:"Insight"}});
      const barbarian=generateCharacter({seed:"RAGES",ed:"2024",race:"Human",cls:"Barbarian",bg:"Soldier",level:20,subclass:"none"});
      return {backgrounds,choices,legacy:legacy.skills.find(x=>x.s==="Perception").p,extra:barbarian.extras.find(x=>x.startsWith("Rages per day:"))};
    });
    assert.deepEqual(originAudit.backgrounds.map(b=>b.slice(0,6)),[
      ["Acolyte",["int","wis","cha"],"Magic Initiate","Cleric",["Insight","Religion"],8],
      ["Criminal",["dex","con","int"],"Alert","",["Sleight of Hand","Stealth"],16],
      ["Sage",["con","int","wis"],"Magic Initiate","Wizard",["Arcana","History"],8],
      ["Soldier",["str","dex","con"],"Savage Attacker","",["Athletics","Intimidation"],14]
    ]);
    assert.deepEqual(originAudit.choices.map(([chosen,skills])=>[chosen,skills.includes(chosen),skills.length]),[["Insight",true,5],["Perception",true,5],["Survival",true,5]]);
    assert.equal(originAudit.legacy,true);
    assert.match(originAudit.extra,/Rages per day: 6,/);
    const progressionAudit=await page.evaluate(()=>{
      const make=(ed,cls,level)=>generateCharacter({seed:"CORE-PROGRESSION",ed,cls,level,race:"Human",bg:"Soldier",subclass:"none"});
      const expert=(ed,level)=>make(ed,"Bard",level).skills.filter(s=>s.x).length;
      const feature=(ed,cls,level,name)=>make(ed,cls,level).feats.some(f=>f.f===name);
      const cap=(ed,cls,score)=>{const sc={str:score,con:score,dex:score,wis:score};coreCapstoneScores(ed,cls,20,sc);return sc;};
      const b=pcEnsure(make("2024","Bard",20));syncGrantedSpells(b);
      const words=["Power Word Heal","Power Word Kill"].map(name=>spellPreparationSources(b,name).some(x=>x.feature==="Words of Creation"));
      pcLevelTo(b,19);
      const wordsRemoved=["Power Word Heal","Power Word Kill"].every(name=>!spellPreparationSources(b,name).some(x=>x.feature==="Words of Creation"));
      const rogue=(ed,level,kind,skill,raw)=>skillCheckD20Floor({ed,cls:"Rogue",level,skills:[{s:"Stealth",p:true},{s:"History",p:false}]},kind,skill,raw);
      const c=pcEnsure(make("2024","Barbarian",19)), before={...c.scores};
      pcLevelTo(c,20);const up={...c.scores};pcLevelTo(c,19);const down={...c.scores};pcLevelTo(c,20);const again={...c.scores};
      return {expertise:[expert("2014",2),expert("2024",2),expert("2014",9),expert("2024",9)],
        features:[feature("2024","Bard",6,"Countercharm"),feature("2024","Bard",7,"Countercharm"),feature("2024","Rogue",6,"Reliable Talent"),feature("2024","Rogue",7,"Reliable Talent"),feature("2014","Rogue",10,"Reliable Talent"),feature("2014","Rogue",11,"Reliable Talent"),feature("2024","Monk",20,"Body and Mind")],
        caps:[cap("2014","Barbarian",21),cap("2024","Barbarian",21),cap("2024","Monk",21),cap("2014","Monk",21)],
        floor:[rogue("2024",6,"check","Stealth",2),rogue("2024",7,"check","Stealth",2),rogue("2014",10,"check","Stealth",2),rogue("2014",11,"check","Stealth",2),rogue("2024",7,"check","History",2),rogue("2024",7,"save","Stealth",2),rogue("2024",7,"check","Stealth",17)],
        words,wordsRemoved,before,up,down,again};
    });
    assert.deepEqual(progressionAudit.expertise,[0,2,2,4]);
    assert.deepEqual(progressionAudit.features,[false,true,false,true,false,true,true]);
    assert.deepEqual(progressionAudit.caps,[{str:24,con:24,dex:21,wis:21},{str:25,con:25,dex:21,wis:21},{str:21,con:21,dex:25,wis:25},{str:21,con:21,dex:21,wis:21}]);
    assert.deepEqual(progressionAudit.floor,[2,10,2,10,2,2,17]);
    assert.deepEqual(progressionAudit.words,[true,true]);assert.equal(progressionAudit.wordsRemoved,true);
    assert.equal(progressionAudit.up.str,Math.min(25,progressionAudit.before.str+4));
    assert.equal(progressionAudit.up.con,Math.min(25,progressionAudit.before.con+4));
    assert.deepEqual(progressionAudit.down,progressionAudit.before);assert.deepEqual(progressionAudit.again,progressionAudit.up);
    const revisedMartial=await page.evaluate(()=>{
      const make=(ed,cls,level)=>pcEnsure(generateCharacter({seed:"REVISED-MARTIAL",ed,cls,level,race:"Human",bg:"Soldier",subclass:"none"}));
      const feats=(ed,cls,lv)=>make(ed,cls,lv).feats.map(f=>f.f);
      const r1=make("2024","Ranger",1),r2=make("2024","Ranger",2),r9=make("2024","Ranger",9),r14=make("2024","Ranger",14);
      const old=make("2014","Ranger",14),p=make("2024","Paladin",11);
      const resource=c=>pcResources(c).filter(x=>x.key.startsWith("ranger")).map(x=>[x.key,x.max,x.recharge]);
      const check=(ed,level,spell,hp=10)=>{const c={ed,cls:"Ranger",level,hpCur:hp,name:"Test Ranger",conc:{spell},death:{s:0,f:0}};const notes=pcDamaged(c,24,false);return [c.concCheck||0,!!c.conc,notes.join(" ")];};
      const fighter=classData("2024","Fighter");
      return {expertise:[r1,r2,r9].map(c=>c.skills.filter(x=>x.x).length),oldExpertise:old.skills.filter(x=>x.x).length,
        revisedSkills:fighter.skills[0].includes("Persuasion"),legacySkills:classData("2014","Fighter").skills[0].includes("Persuasion"),
        fighter:feats("2024","Fighter",13),legacyFighter:feats("2014","Fighter",13),
        paladin:feats("2024","Paladin",11),legacyPaladin:feats("2014","Paladin",11),oldSmite:pcAbilities(p).some(x=>x.name==="Divine Smite"),
        resources:resource(r14),legacyResources:resource(old),wis:r14.mods.wis,
        concentration:[check("2024",12,"Hunter's Mark"),check("2024",13,"Hunter’s Mark"),check("2014",13,"Hunter's Mark"),check("2024",13,"Bless"),check("2024",13,"Hunter's Mark",0)]};
    });
    assert.deepEqual(revisedMartial.expertise,[0,1,3]);assert.equal(revisedMartial.oldExpertise,0);
    assert.equal(revisedMartial.revisedSkills,true);assert.equal(revisedMartial.legacySkills,false);
    for(const f of ["Tactical Mind","Tactical Shift","Tactical Master","Studied Attacks","Extra Attack (2)"])assert.ok(revisedMartial.fighter.includes(f),f);
    assert.ok(!revisedMartial.legacyFighter.includes("Tactical Mind"));
    assert.ok(revisedMartial.paladin.includes("Radiant Strikes")&&!revisedMartial.paladin.includes("Divine Health")&&revisedMartial.legacyPaladin.includes("Improved Divine Smite"));
    assert.equal(revisedMartial.oldSmite,false);
    assert.deepEqual(revisedMartial.resources,[["rangerTireless",Math.max(1,revisedMartial.wis),"long"],["rangerVeil",Math.max(1,revisedMartial.wis),"long"]]);assert.deepEqual(revisedMartial.legacyResources,[]);
    assert.deepEqual(revisedMartial.concentration.map(x=>x.slice(0,2)),[[12,true],[0,true],[12,true],[12,true],[0,false]]);
    const revisedCasters=await page.evaluate(()=>{
      const make=(ed,cls,level)=>pcEnsure(generateCharacter({seed:"REVISED-CASTERS",ed,cls,level,race:"Human",bg:"Soldier",subclass:"none"}));
      const feature=(ed,cls,lv,name)=>make(ed,cls,lv).feats.some(f=>f.f===name);
      const cl=make("2024","Cleric",7);cl.choices={"Divine Order":["Protector"]};
      const heavy=armorTraining(cl).has("heavy"),martial=eqProficient(cl,{cat:"Martial Melee Weapons",n:"Longsword",st:[]});
      cl.choices={"Divine Order":["Thaumaturge"],"Divine Order Cantrip":["Sacred Flame"]};syncGrantedSpells(cl);
      const bonus=orderCheckBonus(cl,"Religion"),grant=spellPreparationSources(cl,"Sacred Flame").some(x=>x.feature==="Divine Order");
      const noHeavy=!armorTraining(cl).has("heavy");cl.choices["Divine Order"]=["Protector"];syncGrantedSpells(cl);
      const removed=!spellPreparationSources(cl,"Sacred Flame").some(x=>x.feature==="Divine Order");
      const dr=make("2024","Druid",7);dr.choices={"Primal Order":["Warden"]};const medium=armorTraining(dr).has("medium");
      const sor=make("2024","Sorcerer",10);const sp=spellOf("2024","Fire Bolt"),base=spellCaster(sor,sp).dc;
      actRun(sor,"Innate Sorcery");const active=spellCaster(sor,sp);actRun(sor,"Innate Sorcery");
      const ended=spellCaster(sor,sp).dc;
      sor.used.sorc=9;const restore=[sorcerousRestoration(sor),sor.used.sorc,sorcerousRestoration(sor)];
      const w=make("2024","Warlock",11);syncGrantedSpells(w);w.used={pact:3};const pact=[magicalCunningRecovery(w),w.used.pact,magicalCunningRecovery(w)];
      const master=make("2024","Warlock",20);master.used={pact:4};const all=[magicalCunningRecovery(master),master.used.pact];
      const contact=spellPreparationSources(w,"Contact Other Plane").some(x=>x.feature==="Contact Patron");
      const old=make("2014","Cleric",7);old.choices={"Divine Order":["Protector"]};
      return {heavy,martial,bonus,wis:cl.mods.wis,grant,noHeavy,removed,medium,base,active,ended,restore,pact,all,contact,legacyOrder:revisedOrder(old,"Cleric"),
        meta:["2014","2024"].map(ed=>[1,2,3,10,17].map(l=>CHOICES.Metamagic.n(make(ed,"Sorcerer",l)))),
        features:[feature("2024","Cleric",5,"Sear Undead"),feature("2024","Cleric",5,"Destroy Undead"),feature("2024","Druid",2,"Wild Companion"),feature("2024","Wizard",2,"Scholar"),feature("2024","Wizard",5,"Memorize Spell"),feature("2014","Wizard",5,"Memorize Spell")]};
    });
    assert.ok(revisedCasters.heavy&&revisedCasters.martial&&revisedCasters.grant&&revisedCasters.noHeavy&&revisedCasters.removed&&revisedCasters.medium&&revisedCasters.contact);
    assert.equal(revisedCasters.bonus,Math.max(1,revisedCasters.wis));assert.equal(revisedCasters.legacyOrder,"");
    assert.equal(revisedCasters.active.dc,revisedCasters.base+1);assert.equal(revisedCasters.active.innateSorcery,true);assert.equal(revisedCasters.ended,revisedCasters.base);
    assert.deepEqual(revisedCasters.restore,[5,4,0]);assert.deepEqual(revisedCasters.pact,[2,1,0]);assert.deepEqual(revisedCasters.all,[4,0]);
    assert.deepEqual(revisedCasters.meta,[[0,0,2,3,4],[0,2,2,4,6]]);
    assert.deepEqual(revisedCasters.features,[true,false,true,true,true,false]);
    const remainingCoreAudit=await page.evaluate(()=>{
      const make=(ed,cls,level)=>pcEnsure(generateCharacter({seed:"REMAINING-CORE",ed,cls,level,race:"Human",bg:"Sage",subclass:"none"}));
      const m=make("2024","Monk",15);m.used={ki:14};const before=pcResources(m).find(r=>r.key==="ki").max;actRun(m,"Perfect Focus");const after=resLeft(m,pcResources(m).find(r=>r.key==="ki"));
      m.used.ki=15;actRun(m,"Monk's Focus","freeDash");const free=m.used.ki;
      const legacy=make("2014","Monk",14),b=make("2024","Barbarian",15);b.used={rage:4};actRun(b,"Persistent Rage recovery");
      const d=make("2024","Druid",5);d.used={wild:2,slot1:1};const a=wildResurgence(d,"slot1"),wild=d.used.wild,slots=d.used.slot1;const second=wildResurgence(d,"create"),daily=d.used.wildResurgence;
      const sor=make("2024","Sorcerer",7);sor.used={innateSorcery:2,sorc:0};actRun(sor,"Sorcery Incarnate");
      return {before,after,free,monkSaves:m.saves.length,legacySaves:legacy.saves.length,rogueSaves:make("2024","Rogue",15).saves,barbarian:[b.used.rage,b.used.persistentRage],druid:[a,wild,slots,second,daily],incarnate:[sor.used.sorc,isActive(sor,"Innate Sorcery")]};
    });
    assert.deepEqual([remainingCoreAudit.before,remainingCoreAudit.after,remainingCoreAudit.free,remainingCoreAudit.monkSaves,remainingCoreAudit.legacySaves],[15,4,15,6,6]);
    assert.ok(remainingCoreAudit.rogueSaves.includes("wis")&&remainingCoreAudit.rogueSaves.includes("cha"));
    assert.deepEqual(remainingCoreAudit.barbarian,[0,1]);
    assert.deepEqual(remainingCoreAudit.druid,["Recovered one Wild Shape use.",1,2,"Created one level 1 slot.",1]);
    assert.deepEqual(remainingCoreAudit.incarnate,[2,true]);
    const classChoiceAudit=await page.evaluate(()=>{
      const make=(ed,cls,level)=>pcEnsure(generateCharacter({seed:"CLASS-CHOICE-AUDIT",ed,cls,level,race:"Human",bg:"Sage",subclass:"none"}));
      const wizard=make("2024","Wizard",2),skill=wizard.skills.find(s=>s.s==="Arcana");skill.p=true;skill.x=false;wizard.choices={Scholar:["Arcana"]};pcRecompute(wizard);
      const scholar=skill.x&&skill.scholarGranted,kept=pcKeep(wizard).keepExpert.includes("Arcana");wizard.choices={};pcRecompute(wizard);
      const b=make("2024","Barbarian",3),primal=b.skills.find(s=>s.s==="Survival");primal.p=false;primal.x=false;b.choices={"Primal Knowledge":["Survival"]};pcRecompute(b);
      const granted=primal.p&&primal.primalGranted,keptPrimal=pcKeep(b).keepSkills.includes("Survival");b.choices={};pcRecompute(b);
      const warlock=make("2024","Warlock",17);warlock.choices={"Mystic Arcanum 6":["True Seeing"],"Mystic Arcanum 9":["Foresight"]};syncGrantedSpells(warlock);
      const arcanum=pcResources(warlock).filter(r=>/^arcanum/.test(r.key)).map(r=>[r.key,r.max,r.recharge]).sort();
      const casts=castOpts(warlock,spellOf("2024","Foresight")).map(x=>x[0]);warlock.level=16;syncGrantedSpells(warlock);const removed=!pcResources(warlock).some(r=>r.key==="arcanum9");
      const cleric=make("2024","Cleric",10),di=divineInterventionChoices(cleric),eligible=di.every(([name])=>{const s=spellOf("2024",name);return s&&s.l>=1&&s.l<=5&&!/reaction/i.test(s.t)&&s.c.includes("Cleric");});
      return {scholar,kept,scholarRemoved:!skill.x,granted,keptPrimal,primalRemoved:!primal.p,arcanum,casts,removed,eligible,diCount:di.length};
    });
    assert.deepEqual([classChoiceAudit.scholar,classChoiceAudit.kept,classChoiceAudit.scholarRemoved,classChoiceAudit.granted,classChoiceAudit.keptPrimal,classChoiceAudit.primalRemoved],[true,false,true,true,false,true]);
    assert.deepEqual(classChoiceAudit.arcanum,[["arcanum6",1,"long"],["arcanum9",1,"long"]]);
    assert.deepEqual(classChoiceAudit.casts,["arcanum9"]);assert.ok(classChoiceAudit.removed);
    assert.ok(classChoiceAudit.eligible&&classChoiceAudit.diCount>0);
    const fullClassMatrix=await page.evaluate(()=>{
      const core=["Barbarian","Bard","Cleric","Druid","Fighter","Monk","Paladin","Ranger","Rogue","Sorcerer","Warlock","Wizard"],errors=[];
      let builds=0;for(const ed of ["2014","2024"])for(const cls of [...core,"Artificer"])for(let level=1;level<=20;level++){
        const c=generateCharacter({seed:"MATRIX-"+cls,ed,cls,level,race:"Human",bg:"Sage",subclass:"none"});builds++;
        const key=ed+" "+cls+" "+level;
        if(c.cls!==cls||c.ed!==ed||c.level!==level||c.prof!==2+Math.floor((level-1)/4)||!Number.isFinite(c.hp)||c.hp<1||!Array.isArray(c.feats)||c.feats.some(f=>f.l>level))errors.push(key+": invalid character contract");
        if(!AB.every(a=>Number.isFinite(c.scores[a])&&Number.isFinite(c.mods[a])))errors.push(key+": invalid ability scores");
        const expected=classData(ed,cls);
        for(const [l,names] of Object.entries(expected.f||{}))if(+l<=level)for(const name of names)if(!c.feats.some(f=>f.f===name))errors.push(key+": missing "+name);
      }
      const make=(cls,level)=>pcEnsure(generateCharacter({seed:"CORE-EXTRAS",ed:"2024",cls,level,race:"Human",bg:"Sage",subclass:"none"}));
      const cleric=make("Cleric",20);cleric.used={divineIntervention:1};cleric.divineInterventionCooldown=2;pcRest(cleric,"long");const rest1=[cleric.divineInterventionCooldown,cleric.used.divineIntervention];pcRest(cleric,"long");const rest2=[cleric.divineInterventionCooldown||0,cleric.used.divineIntervention];
      const d=make("Druid",2);d.used={wild:0};const companion=castWildCompanion(d,"wild"),spent=d.used.wild,active=d.wildCompanionActive;pcRest(d,"long");
      return {builds,errors,rest1,rest2,companion,spent,active,ended:!d.wildCompanionActive};
    });
    assert.equal(fullClassMatrix.builds,520);
    assert.deepEqual(fullClassMatrix.errors,[]);
    assert.deepEqual(fullClassMatrix.rest1,[1,1]);assert.deepEqual(fullClassMatrix.rest2,[0,0]);
    assert.ok(fullClassMatrix.companion.startsWith("Wild Companion:")&&fullClassMatrix.active&&fullClassMatrix.ended);
    assert.equal(fullClassMatrix.spent,1);
    const artificerProgression = await page.evaluate(() => {
      const make = (ed, level, multi) => pcEnsure(generateCharacter({
        ed, cls: "Artificer", race: "Human", bg: "Sage", subclass: "none", level, multi, seed: "ARTIFICER-EXACT-PRINTING"
      }));
      const multiclass = ["2014", "2024"].map(ed => {
        const c = make(ed, 3, [{ cls: "Wizard", lv: 1 }]);
        c.mods.int = 4;
        const allowance = spellLimits(c).parts.find(row => row.cls === "Artificer");
        const track = pcCastClasses(c).find(row => row.cls === "Artificer");
        const pool = pcSpellPool(c, ed);
        return { ed, slots: c.spell.slots, prepared: allowance.n, cantrips: allowance.cantrips,
          classSpellLevel: track.max, poolHasFirstLevel: pool.some(spell => spell.l === 1),
          poolHasHigherLevel: pool.some(spell => spell.l > 1) };
      });
      const c = make("2024", 20), allowance = spellLimits(c);
      return { multiclass, capstone: { slots: c.spell.slots, prepared: allowance.n,
        cantrips: allowance.cantrips, plans: artificerPlanLimits("2024", 20) } };
    });
    assert.deepEqual(artificerProgression.multiclass, [
      { ed: "2014", slots: [4, 2], prepared: 5, cantrips: 2, classSpellLevel: 1, poolHasFirstLevel: true, poolHasHigherLevel: false },
      { ed: "2024", slots: [4, 2], prepared: 4, cantrips: 2, classSpellLevel: 1, poolHasFirstLevel: true, poolHasHigherLevel: false }
    ]);
    assert.deepEqual(artificerProgression.capstone, { slots: [4, 3, 3, 3, 2], prepared: 15, cantrips: 4, plans: { known: 8, active: 6 } });
    console.log("PASS exact-edition Artificer preparation, multiclass slots, and level-20 plan limits");
    const cantripsRestored = await page.evaluate(() => {
      const pool = (ed) => {
        const c = pcEnsure(generateCharacter({ ed, cls: "Artificer", level: 1, race: "Human", bg: "Sage", subclass: "none", seed: "ART-CANTRIP-PRINTING" }));
        return pcSpellPool(c, ed).filter(s => s.l === 0).map(s => s.n);
      };
      const revised = pool("2024"), legacy = pool("2014");
      return {
        revised: ["Dancing Lights", "Elementalism", "Fire Bolt", "Light", "Message", "Poison Spray",
          "Resistance", "Shocking Grasp", "Spare the Dying", "True Strike"].filter(n => revised.includes(n)),
        legacyStillOffersSharedCantrip: legacy.includes("Fire Bolt"),
        revisedCantripsDoNotLeak: !legacy.includes("True Strike") && !legacy.includes("Elementalism"),
      };
    });
    assert.equal(cantripsRestored.revised.length, 10, JSON.stringify(cantripsRestored));
    assert.ok(cantripsRestored.legacyStillOffersSharedCantrip && cantripsRestored.revisedCantripsDoNotLeak, JSON.stringify(cantripsRestored));
    console.log("PASS revised Artificer cantrips in the actual level-1 spell picker pool");
    const artificerSpellTiers = await page.evaluate(() => {
      const expected = [
        [5, 2, ["Continual Flame", "Dragon's Breath"]],
        [9, 3, ["Create Food and Water"]],
        [13, 4, ["Faithful Hound", "Private Sanctum", "Resilient Sphere", "Secret Chest"]],
      ];
      const pool = (ed, level) => pcSpellPool(pcEnsure(generateCharacter({
        ed, cls: "Artificer", level, race: "Human", bg: "Sage", subclass: "none", seed: "ARTIFICER-SPELL-TIERS"
      })), ed);
      return expected.map(([classLevel, spellLevel, names]) => {
        const prior = pool("2024", classLevel - 1), current = pool("2024", classLevel);
        const missing = names.filter(name => !current.some(s => s.n === name && s.l === spellLevel && !s.referenceOnly));
        const early = names.filter(name => prior.some(s => s.n === name));
        return { classLevel, missing, early };
      });
    });
    assert.deepEqual(artificerSpellTiers, [5, 9, 13].map(classLevel => ({ classLevel, missing: [], early: [] })));
    console.log("PASS revised Artificer tier 2–4 spells unlock at the correct Artificer levels");
    const wowReferences=await page.evaluate(()=>{
      const print=(cls,lv,n)=>progressionRows("2024","class",cls)[lv-1].find(([label])=>label===n)?.[1]||"";
      const sample=[
        ["Death Knight",1,"Death Coil"],["Death Knight",5,"Faithful Steed"],["Death Knight",14,"Improved Death Coil"],
        ["Demon Hunter",1,"Spellcasting"],["Demon Hunter",2,"Fighting Style"],["Demon Hunter",18,"Improved Spectral Sight"],
        ["Hunter",6,"Roving"],["Hunter",6,"Pet Specialization"],["Hunter",18,"Feral Senses"],
        ["Shaman",3,"Totems"],["Shaman",13,"Improved Brutal Strike"],["Shaman",17,"Improved Brutal Strike"],
      ];
      return {
        rules:sample.map(([c,l,n])=>print(c,l,n)),
        missing:["Death Knight","Demon Hunter","Hunter","Shaman"].flatMap(cls=>
          classData("2024",cls).hbx.features.filter(f=>!f.d?.trim()).map(f=>cls+" "+f.n)),
      };
    });
    assert.deepEqual(wowReferences.missing,[]);
    for(const [i,re] of [/replaces Lay on Hands.*Undead/s,/Ghostly Stride.*1d10 force/s,/replaces Restoring Touch.*regardless of the save/s,
      /Arcane Focus, not a Druidic Focus/,/Void Warrior grants two Warlock cantrips/,/truesight.*in place of.*Feral Senses/i,
      /Beast Master Hunter replaces this feature/,/Beast Master Hunters take this instead of Roving.*Freedom of Movement.*Haste.*Stoneskin/s,/blindsight to 30 feet/i,
      /replaces the Barbarian’s Primal Knowledge.*spend a Rage use/s,/Staggering Blow.*Sundering Blow.*level 17/s,/2d10.*two different effects/s].entries())assert.match(wowReferences.rules[i],re);

    const otherWowReferences=await page.evaluate(()=>{
      const print=(cls,lv,n)=>progressionRows("2024","class",cls)[lv-1].find(([label])=>label===n)?.[1]||"";
      return {
        evoker:[2,10,17].map(l=>print("Evoker",l,"Metamagic")),
        options:print("Evoker",2,"Metamagic Options"),
        mage:[print("Mage",1,"Spellcasting"),print("Mage",1,"Ritual Adept"),print("Mage",18,"Spell Mastery")],
        priest:[print("Priest",2,"Channel Divinity"),print("Priest",14,"Improved Blessed Strikes"),print("Priest",20,"Greater Divine Intervention")],
        warrior:[...[2,17].map(l=>print("Warrior",l,"Action Surge")), ...[9,13,17].map(l=>print("Warrior",l,"Indomitable")),print("Warrior",20,"Three Extra Attacks")],
        missing:["Evoker","Mage","Priest","Warrior"].flatMap(cls=>
          classData("2024",cls).hbx.features.filter(f=>!f.d?.trim()).map(f=>cls+" "+f.n)),
      };
    });
    assert.deepEqual(otherWowReferences.missing,[]);
    for(const rule of otherWowReferences.evoker)assert.match(rule,/two options at level 2.*two more each at levels 10 and 17/);
    assert.match(otherWowReferences.options,/Careful \(1\).*take no damage.*Heightened \(2\).*Quickened \(2\).*consumed.*Twinned \(1\)/s);
    assert.match(otherWowReferences.mage[0],/After a Long Rest.*swap one chosen cantrip.*2 hours and 50 GP.*1 hour and 10 GP/s);
    assert.match(otherWowReferences.mage[1],/spellbook, even if you do not have the spell prepared/);
    assert.match(otherWowReferences.mage[2],/action casting time.*lowest level without a slot/s);
    assert.match(otherWowReferences.priest[0],/third at level 6 and a fourth at 18.*Divine Spark.*Turn Undead/s);
    assert.match(otherWowReferences.priest[1],/2d8.*within 60 feet.*twice your Wisdom modifier/s);
    assert.match(otherWowReferences.priest[2],/Wish.*2d4 Long Rests/);
    for(const rule of otherWowReferences.warrior.slice(0,2))assert.match(rule,/cannot be the Magic action.*Warrior level 17.*two uses.*once on any one turn/s);
    for(const rule of otherWowReferences.warrior.slice(2,5))assert.match(rule,/bonus equal to your Warrior level.*one use at level 9, two at level 13, and three at level 17/s);
    assert.match(otherWowReferences.warrior[5],/four attacks instead of one/);

    const supplementalClassAudit=await page.evaluate(()=>{
      const classes=["Death Knight","Demon Hunter","Evoker","Hunter","Mage","Priest","Shaman","Warrior"],errors=[];
      let builds=0;
      for(const cls of classes)for(let level=1;level<=20;level++){
        const c=generateCharacter({seed:"WOW-MATRIX-"+cls,ed:"2024",cls,level,race:"Human",bg:"Sage",subclass:"none"});builds++;
        const key=cls+" "+level,expected=classData("2024",cls);
        if(!expected||c.cls!==cls||c.ed!=="2024"||c.level!==level||c.prof!==2+Math.floor((level-1)/4)||!Number.isFinite(c.hp)||c.hp<1||!AB.every(a=>Number.isFinite(c.mods[a])))errors.push(key+": invalid character contract");
        if(expected)for(const [l,names] of Object.entries(expected.f||{}))if(+l<=level)for(const n of names)if(!c.feats.some(f=>f.f===n))errors.push(key+": missing "+n);
      }
      const s=pcEnsure(generateCharacter({seed:"TOTEM-AUDIT",ed:"2024",cls:"Shaman",level:3,race:"Human",bg:"Sage",subclass:"none"}));s.used={};
      const replaced=s.feats.some(f=>f.f==="Totems")&&!s.feats.some(f=>f.f==="Primal Knowledge");
      shamanTotemCreate(s,"Primal Knowledge Totem");const spent=s.used.totemPrimal,blocked=!shamanTotemOptions(s).some(x=>x[0]==="Primal Knowledge Totem");
      shamanTotemRestore(s);const rage=s.used.rage,restored=s.used.totemPrimal;
      shamanTotemCreate(s,"Earthbind Totem");const earth=s.shamanTotem.name;
      pcRest(s,"short");const expired=!s.shamanTotem;
      const warrior=pcEnsure(generateCharacter({seed:"WARRIOR-AUDIT",ed:"2024",cls:"Warrior",level:20,race:"Human",bg:"Sage",subclass:"none"}));const extra=pcAbilities(warrior).find(a=>a.name==="Extra Attack")?.text;
      const knight=pcEnsure(generateCharacter({seed:"DEATH-COIL",ed:"2024",cls:"Death Knight",level:14,race:"Human",bg:"Sage",subclass:"none"}));
      knight.mods.cha=3;knight.used={};knight.inv=[];
      const attack=pcAttacks(knight).find(a=>a.unarmed).extra;
      const random=Math.random;
      let damage,healing;
      try{Math.random=()=>0.25;damage=actRun(knight,"Death Coil","damage:2");healing=actRun(knight,"Death Coil","heal:2");}finally{Math.random=random;}
      const blockedCoil=actRun(knight,"Death Coil","heal:1"),spentDice=knight.used.deathCoil;
      pcRest(knight,"short");const short=knight.used.deathCoil;
      pcRest(knight,"long");const long=knight.used.deathCoil;
      return {builds,errors,replaced,spent,blocked,rage,restored,earth,expired,extra,attack,damage,healing,blockedCoil,spentDice,short,long};
    });
    assert.equal(supplementalClassAudit.builds,160);assert.deepEqual(supplementalClassAudit.errors,[]);
    assert.deepEqual([supplementalClassAudit.replaced,supplementalClassAudit.spent,supplementalClassAudit.blocked,supplementalClassAudit.rage,supplementalClassAudit.restored,supplementalClassAudit.earth,supplementalClassAudit.expired],[true,1,true,1,0,"Earthbind Totem",true]);assert.match(supplementalClassAudit.extra,/4 attacks/);
    assert.deepEqual(supplementalClassAudit.attack,["1d8 necrotic (Runic Strikes)"]);
    assert.deepEqual([supplementalClassAudit.damage.amount,supplementalClassAudit.damage.halfAmount,supplementalClassAudit.healing.amount],[9,6,20]);
    assert.match(supplementalClassAudit.blockedCoil,/eligible/);
    assert.deepEqual([supplementalClassAudit.spentDice,supplementalClassAudit.short,supplementalClassAudit.long],[4,4,0]);
    const inheritedClassAudit=await page.evaluate(()=>{
      const make=(cls,level)=>pcEnsure(generateCharacter({seed:"VARIANT-MECHANICS",ed:"2024",cls,level,race:"Human",bg:"Sage",subclass:"none"}));
      const shaman=make("Shaman",17);shaman.used={rage:2};
      const danger=rollState(shaman,"save","dex").adv.includes("Danger Sense");
      const twoBlows=brutalStrikeOptions(shaman).some(([key])=>key==="Forceful Blow+Hamstring Blow");
      actRun(shaman,"Persistent Rage recovery");const rage=[shaman.used.rage,shaman.used.persistentRage];
      const evoker=make("Evoker",10);evoker.used={sorc:5};
      const spell=spellOf("2024","Fireball"),before=spellCaster(evoker,spell).dc;
      actRun(evoker,"Innate Sorcery");const evokerDc=spellCaster(evoker,spell).dc-before;
      const recovered=sorcerousRestoration(evoker),metamagic=CHOICES.Metamagic.n(evoker);
      const priest=make("Priest",10);priest.used={};priest.choices={"Divine Order":["Thaumaturge"],"Divine Order Cantrip":["Guidance"]};syncGrantedSpells(priest);
      const granted=priest.prepared.some(p=>p.n==="Guidance"&&p.sources?.some(s=>s.cls==="Priest"&&s.feature==="Divine Order"));
      const channel=pcResources(priest).find(r=>r.key==="channel").max;
      actRun(priest,"Channel Divinity","spark");const usedChannel=priest.used.channel;
      const intervention=divineInterventionChoices(priest).some(([id])=>id==="Cure Wounds");
      const mage=make("Mage",18);mage.choices={"Spell Mastery (1st level)":["Magic Missile"]};wizardBookStart(mage);syncGrantedSpells(mage);
      const mastery=spells=>spells.some(p=>p.n==="Magic Missile"&&p.sources?.some(s=>s.cls==="Mage"&&s.feature==="Spell Mastery"));
      const hunter=make("Hunter",14);hunter.exh=2;hunter.hpCur=hunter.hp;hunter.conc={spell:"Hunter's Mark"};
      pcDamaged(hunter,12,false);const protectedMark=!hunter.concCheck;
      pcRest(hunter,"short");const shortExhaustion=hunter.exh;
      return {danger,twoBlows,rage,evokerDc,recovered,metamagic,granted,channel,usedChannel,intervention,book:wizardBookContains(mage,"Magic Missile"),mastery:mastery(mage.prepared),cantrips:[spellLimits(priest).cantrips,spellLimits(mage).cantrips],protectedMark,shortExhaustion};
    });
    assert.deepEqual([inheritedClassAudit.danger,inheritedClassAudit.twoBlows,inheritedClassAudit.rage],[true,true,[0,1]]);
    assert.deepEqual([inheritedClassAudit.evokerDc,inheritedClassAudit.recovered,inheritedClassAudit.metamagic],[1,5,4]);
    assert.deepEqual([inheritedClassAudit.granted,inheritedClassAudit.channel,inheritedClassAudit.usedChannel,inheritedClassAudit.intervention],[true,3,1,true]);
    assert.deepEqual([inheritedClassAudit.book,inheritedClassAudit.mastery,inheritedClassAudit.cantrips,inheritedClassAudit.protectedMark,inheritedClassAudit.shortExhaustion],[true,true,[5,5],true,1]);
    const multiclassMatrix=await page.evaluate(()=>{
      const classes=["Artificer","Barbarian","Bard","Cleric","Druid","Fighter","Monk","Paladin","Ranger","Rogue","Sorcerer","Warlock","Wizard"];
      let builds=0;const errors=[];
      for(const ed of ["2014","2024"])for(const cls of classes)for(const second of classes){
        if(cls===second)continue;
        const c=pcEnsure(generateCharacter({seed:"MC-"+cls+"-"+second,ed,cls,level:5,race:"Human",bg:"Sage",subclass:"none",multi:[{cls:second,lv:3,subclass:"none"}]}));builds++;
        const label=ed+" "+cls+"/"+second;
        if(c.totalLevel!==8||c.prof!==3||!Number.isFinite(c.hp)||c.hp<=0||clsLv(c,second)!==3)errors.push(label+": level/proficiency/HP");
        if(c.spell){
          c.scores.int=20;c.scores.wis=16;c.scores.cha=18;pcRecompute(c);
          for(const s of [c.spell,...(c.spell.others||[])]){
            if(s.dc!==8+c.prof+c.mods[s.ab]+(c.spell.bonus||0)||s.atk!==c.prof+c.mods[s.ab]+(c.spell.bonus||0))errors.push(label+": stale spellcasting statistics");
          }
        }
      }
      const defenses=[];
      for(const ed of ["2014","2024"])for(const cls of ["Barbarian","Monk"]){
        const c=pcEnsure(generateCharacter({seed:"MC-AC",ed,cls,level:5,race:"Human",bg:"Sage",subclass:"none",multi:[{cls:cls==="Monk"?"Barbarian":"Monk",lv:3,subclass:"none"}]}));
        c.inv=[];c.fx={};c.acBonus=0;c.hbAc=0;c.mods={...c.mods,dex:2,con:1,wis:4};defenses.push(pcAC(c).ac);
      }
      return {builds,errors,defenses};
    });
    assert.equal(multiclassMatrix.builds,312);
    assert.deepEqual(multiclassMatrix.errors,[]);
    assert.deepEqual(multiclassMatrix.defenses,[13,16,16,16]);
    const masteryAudit=await page.evaluate(()=>{
      const make=(ed,cls,level)=>pcEnsure(generateCharacter({seed:"MASTERY",ed,cls,level,race:"Human",bg:"Sage",subclass:"none"}));
      const f=make("2024","Fighter",9);f.choices={[masteryKey("Fighter")]:["Longsword","Dagger"]};
      const b=make("2024","Barbarian",10),r=make("2024","Rogue",1),old=make("2014","Fighter",20);
      itLoad();const w=IT.data["2024"].find(x=>x.n==="Longsword"&&x.kind==="gear");
      const warlock=make("2024","Warlock",12);warlock.choices={"Eldritch Invocations":["blade","thirst","devouring"]};
      const before=hasChoice(warlock,"Eldritch Invocations","devouring");warlock.choices["Eldritch Invocations"]=["thirst","devouring"];const after=hasChoice(warlock,"Eldritch Invocations","devouring");
      const lv1=make("2024","Warlock",1);
      return {counts:[1,4,10,16,20].map(l=>masteryLimit("2024","Fighter",l)),barb:[1,4,10,20].map(l=>masteryLimit("2024","Barbarian",l)),legacy:masteryOptions(old,"Fighter").length,mastery:activeMastery(f,w),unselected:activeMastery(b,w),bow:masteryOptions(b,"Barbarian").some(([n])=>n==="Shortbow"),rogueSword:masteryOptions(r,"Rogue").some(([n])=>n==="Longsword"),before,after,devil:invocationEligible(lv1,"devil"),armor:invocationEligible(lv1,"armor")};
    });
    assert.deepEqual(masteryAudit.counts,[3,4,5,6,6]);assert.deepEqual(masteryAudit.barb,[2,3,4,4]);
    assert.equal(masteryAudit.legacy,0);assert.equal(masteryAudit.mastery,"Sap");assert.equal(masteryAudit.unselected,"");
    assert.deepEqual([masteryAudit.bow,masteryAudit.rogueSword,masteryAudit.before,masteryAudit.after,masteryAudit.devil,masteryAudit.armor],[false,false,true,false,false,true]);
    const slotAudit=await page.evaluate(()=>{
      const make=(ed,level)=>pcEnsure(generateCharacter({seed:"SLOT-CREATE",ed,cls:"Sorcerer",level,race:"Human",bg:"Sage",subclass:"none"}));
      const c=make("2024",5);c.used={sorc:0};const original=pcResources(c).find(r=>r.key==="slot1").max;
      const result=convertFontOfMagic(c,"make1"),created=pcResources(c).find(r=>r.key==="slot1").max;
      const points=c.used.sorc;const rejected=convertFontOfMagic(c,"make4");
      pcRest(c,"short");const afterShort=pcResources(c).find(r=>r.key==="slot1").max;
      pcRest(c,"long");const afterLong=pcResources(c).find(r=>r.key==="slot1").max;
      const s=make("2014",3);s.used={sorc:3};const burn=convertFontOfMagic(s,"burn2"),pointsLeft=pcResources(s).find(r=>r.key==="sorc").max-s.used.sorc;
      return {original,result,created,points,rejected,afterShort,afterLong,burn,pointsLeft};
    });
    assert.equal(slotAudit.created,slotAudit.original+1);assert.equal(slotAudit.points,2);
    assert.match(slotAudit.rejected,/Insufficient/);assert.equal(slotAudit.afterShort,slotAudit.created);assert.equal(slotAudit.afterLong,slotAudit.original);
    assert.equal(slotAudit.pointsLeft,2);
    const invocationAudit=await page.evaluate(()=>{
      const make=(ed,cls,level)=>pcEnsure(generateCharacter({seed:"INVOCATION-FINAL",ed,cls,level,race:"Human",bg:"Sage",subclass:"none"}));
      const w=make("2024","Warlock",9);w.prepared.push({n:"Eldritch Blast",l:0,ed:"2024"},{n:"Chill Touch",l:0,ed:"2024"});
      w.choices={"Eldritch Invocations":["agonizing:Eldritch Blast","agonizing:Chill Touch","mask","mind","grave"]};
      const eligible=invocationOptions(w).map(x=>x[0]),affects=invocationAffects(w,"agonizing","Eldritch Blast");
      const p=spellTweak(w,spellOf("2024","Eldritch Blast"),{dice:"1d10",flat:0});syncGrantedSpells(w);
      const free=castOpts(w,spellOf("2024","Disguise Self")).map(x=>x[0]);
      const mind=hasChoice(w,"Eldritch Invocations","mind");w.prepared=w.prepared.filter(p=>p.n!=="Eldritch Blast");
      const removed=!invocationAffects(w,"agonizing","Eldritch Blast");
      const art=make("2024","Artificer",14),legacy=make("2014","Artificer",14);
      const r=pcResources(art).find(r=>r.key==="flashGenius"),old=pcResources(legacy).find(r=>r.key==="flashGenius");
      return {eligible,affects,flat:p.flat,cha:w.mods.cha,free,mind,removed,flash:[r.max,r.recharge,old.recharge],int:art.mods.int,limits:[9,10,14,18].map(l=>artificerAttunementLimit(make("2024","Artificer",l)))};
    });
    assert.ok(invocationAudit.eligible.includes("agonizing:Eldritch Blast")&&invocationAudit.eligible.includes("agonizing:Chill Touch")&&!invocationAudit.eligible.includes("agonizing"));
    assert.ok(invocationAudit.affects&&invocationAudit.removed&&invocationAudit.mind);
    assert.equal(invocationAudit.flat,invocationAudit.cha);assert.deepEqual(invocationAudit.free,["invocation:mask"]);
    assert.deepEqual(invocationAudit.flash,[Math.max(1,invocationAudit.int),"short1","long"]);assert.deepEqual(invocationAudit.limits,[3,4,5,6]);
    const wizardBookAudit=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"WIZ-BOOK",ed:"2024",cls:"Wizard",level:20,race:"Human",bg:"Sage",subclass:"none"}));
      c.prepared.push({n:"Magic Missile",l:1,ed:"2024"});
      const start=wizardBookStart(c),seeded=wizardBookContains(c,"Magic Missile"),rejected=wizardBookAdd(c,"Cure Wounds");
      const ritual=spellOf("2024","Detect Magic"),added=wizardBookAdd(c,"Detect Magic"),options=castOpts(c,ritual).map(x=>x[0]);
      const notRecorded=castOpts(c,spellOf("2024","Fireball")).length===0;
      const blockedRemoval=!wizardBookRemove(c,"Magic Missile");
      const candidates=CHOICES["Signature Spells"].opts(c).map(x=>x[0]);wizardBookAdd(c,"Fireball");
      const enabled=CHOICES["Signature Spells"].opts(c).some(x=>x[0]==="Fireball");
      return {start,seeded,rejected,added,options,notRecorded,blockedRemoval,candidates,enabled};
    });
    assert.deepEqual([wizardBookAudit.start,wizardBookAudit.seeded,wizardBookAudit.rejected,wizardBookAudit.added,wizardBookAudit.notRecorded,wizardBookAudit.blockedRemoval,wizardBookAudit.enabled],[true,true,false,true,true,true,true]);
    assert.deepEqual(wizardBookAudit.options,["ritual"]);assert.ok(!wizardBookAudit.candidates.includes("Fireball"));
    const bookPrintings=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"WIZ-PRINT",ed:"2024",cls:"Wizard",level:20,race:"Human",bg:"Sage",subclass:"none"}));
      const original=spellOf("2024","Detect Magic"),rival={...original,src:"fixture",page:42};
      const fireball=spellOf("2024","Fireball"),otherFireball={...fireball,src:"fixture",page:43};
      c.wizardBook={edition:"2024",spells:["Detect Magic","Fireball"]};
      wizardBookUpgrade(c);
      SP.data["2024"].push(rival,otherFireball);
      try {
        const restored=pcEnsure(JSON.parse(JSON.stringify(c)));
        const initial=restored.wizardBook.spells.map(entry=>entry.catalogKey);
        const old={...restored,wizardBook:{edition:"2024",spells:["Detect Magic"]}};
        wizardBookUpgrade(old);
        const ambiguous=old.wizardBook.spells[0].n==="Detect Magic"&&wizardBookHTML(old).includes("Review printing");
        SP.data["2024"].splice(-2,1);
        wizardBookUpgrade(old);
        const staysUnresolved=!wizardBookContains(old,original);
        SP.data["2024"].splice(-1,0,rival);
        const cast=[original,rival].map(spell=>castOpts(restored,spell).map(option=>option[0]));
        restored.choices={"Signature Spells":["Fireball"]};
        syncGrantedSpells(restored);
        const grant=restored.prepared.find(p=>p.sources?.some(x=>x.feature==="Signature Spells"));
        const feature=grant?.catalogKey===spellCatalogKey(fireball);
        const added=wizardBookAdd(restored,spellCatalogKey(otherFireball));
        syncGrantedSpells(restored);
        return {preserved:initial[0]===spellCatalogKey(original),ambiguous,staysUnresolved,cast,feature,added,
          ambiguousFeature:!restored.prepared.some(p=>p.sources?.some(x=>x.feature==="Signature Spells")),
          preventsRetarget:!wizardBookRemove(restored,spellCatalogKey(fireball))};
      }finally{SP.data["2024"].splice(-2);}
    });
    assert.deepEqual(bookPrintings,{preserved:true,ambiguous:true,staysUnresolved:true,cast:[["ritual"],[]],feature:true,added:true,ambiguousFeature:true,preventsRetarget:true});
    const conditionalAudit=await page.evaluate(()=>{
      const plan=(l,ids,kit=true,crit=false)=>cunningStrikePlan(l,ids,kit,crit);
      const c=pcEnsure(generateCharacter({seed:"APOTHEOSIS",ed:"2024",cls:"Sorcerer",level:20,race:"Human",bg:"Sage",subclass:"none"}));
      c.choices={Metamagic:["twinned","quickened"]};c.used={sorc:20};c.active={"Innate Sorcery":true};
      const before=metamagicOptions(c).map(x=>x[0]),paid=metamagicCost(c,"twinned");actRun(c,"Metamagic","free:quickened");
      const after=metamagicOptions(c).map(x=>x[0]),spent=c.used.sorc;delete c.apotheosisUsedThisTurn;
      return {plans:[plan(5,["trip"]),plan(11,["trip","withdraw"]),plan(14,["knockout","daze"]),plan(14,["knockout"]),plan(5,["poison"],false),plan(5,["daze"]),plan(5,["trip"],true,true)].map(p=>p?[p.dice,p.cost]:null),before,after,spent,paid,reset:metamagicOptions(c).some(x=>x[0]==="free:quickened")};
    });
    assert.deepEqual(conditionalAudit.plans,[[2,1],[4,2],null,[1,6],null,null,[4,1]]);
    assert.ok(conditionalAudit.before.includes("free:quickened")&&!conditionalAudit.after.includes("free:quickened")&&conditionalAudit.reset);
    assert.equal(conditionalAudit.spent,20);assert.equal(conditionalAudit.paid,1);
    const spellPactAudit=await page.evaluate(()=>{
      const make=(ed,cls,level)=>pcEnsure(generateCharacter({seed:"SPELL-PACT",ed,cls,level,race:"Human",bg:"Sage",subclass:"none"}));
      const limits=["Bard","Cleric","Druid","Paladin","Ranger","Sorcerer","Warlock","Wizard"].map(cls=>[1,2,5,10,15,20].map(l=>spellLimits(make("2024",cls,l)).n));
      const old=make("2014","Cleric",5);old.mods.wis=3;
      const w=make("2024","Warlock",12);w.inv=[{id:"pact-test",n:"Longsword",qty:1,eq:true},{id:"ordinary",n:"Dagger",qty:1,eq:true}];
      w.choices={"Eldritch Invocations":["blade","thirst","devouring","lifedrinker","chain","tome"],"Pact Weapon":["pact-test"],"Pact Weapon Ability":["Charisma"],"Pact Weapon Damage":["Psychic"],"Pact Tome Cantrips":["Light"],"Pact Tome Rituals":["Detect Magic"]};
      w.prepared=[];syncGrantedSpells(w);
      const attacks=pcAttacks(w),pact=attacks.find(a=>a.iid==="pact-test"),other=attacks.find(a=>a.iid==="ordinary");
      const chain=castOpts(w,spellOf("2024","Find Familiar")).map(x=>x[0]),tome=["Light","Detect Magic"].map(n=>spellPreparationSources(w,n).some(s=>s.feature==="Pact of the Tome"));
      w.choices["Eldritch Invocations"]=[];syncGrantedSpells(w);
      const removed=pcAttacks(w).find(a=>a.iid==="pact-test");
      const legacy=make("2014","Warlock",3);legacy.choices={"Pact Boon":["chain"]};legacy.prepared=[];syncGrantedSpells(legacy);
      return {limits,old:spellLimits(old).n,pact:[pact.ab,pact.type,pact.prof,pact.hit,pact.tags],cha:w.mods.cha,prof:w.prof,other:!!other.pact,chain,tome,removed:!!removed.pact,legacyChain:castOpts(legacy,spellOf("2014","Find Familiar")).map(x=>x[0])};
    });
    assert.deepEqual(spellPactAudit.limits,[[4,5,9,15,18,22],[4,5,9,15,18,22],[4,5,9,15,18,22],[2,3,6,9,12,15],[2,3,6,9,12,15],[2,4,9,15,18,22],[2,3,6,10,13,15],[4,5,9,15,19,25]]);
    assert.equal(spellPactAudit.old,8);
    assert.deepEqual(spellPactAudit.pact.slice(0,4),["cha","psychic",true,spellPactAudit.cha+spellPactAudit.prof]);assert.ok(spellPactAudit.pact[4].some(t=>t.startsWith("3 pact weapon attacks")));
    assert.deepEqual([spellPactAudit.other,spellPactAudit.removed],[false,false]);
    assert.deepEqual(spellPactAudit.chain,["pactChainFamiliar"]);assert.deepEqual(spellPactAudit.tome,[true,true]);assert.deepEqual(spellPactAudit.legacyChain,["ritual"]);
    const storedItemAudit=await page.evaluate(()=>{
      const make=(ed,level)=>pcEnsure(generateCharacter({seed:"ARTIFICER-STORED",ed,cls:"Artificer",level,race:"Human",bg:"Sage",subclass:"none"}));
      const c=make("2024",11);c.inv=[{id:"stored-tool",n:"Tinker's Tools",qty:1}];c.choices={"Spell-Storing Item Object":["stored-tool"]};
      const candidates=artificerStoreOptions(c).map(x=>x[0]),created=artificerStore(c,"Cure Wounds"),max=pcResources(c).find(r=>r.key==="artificerStored").max;
      const cast=actRun(c,"Spell-Storing Item");const after=c.used.artificerStored;
      const blocked=actRun(c,"Spell-Storing Item"),afterBlocked=c.used.artificerStored;
      actRun(c,"Reset Spell-Storing Item turn","next");const unlocked=actChoices(c,ACT["Spell-Storing Item"]).length;
      pcRest(c,"short");pcRest(c,"long");const rested=c.used.artificerStored;
      artificerStore(c,"Cure Wounds");const reset=c.used.artificerStored;c.inv=[];const removed=!pcResources(c).some(r=>r.key==="artificerStored");
      const old=make("2014",11),oldOptions=artificerStoreOptions(old).map(x=>x[0]);
      return {candidates,created,max,int:c.mods.int,cast,after,blocked,afterBlocked,unlocked,rested,reset,removed,oldOptions,below:artificerStoreOptions(make("2024",10)).length,
        rules:[artificerStoreSpellEligible("2014",11,{l:2,c:["Artificer"],t:"1 action",m:"which the spell consumes"}),artificerStoreSpellEligible("2024",11,{l:3,c:["Artificer"],t:"Action",m:"which the spell consumes"}),artificerStoreSpellEligible("2024",11,{l:3,c:["Artificer"],t:"Action"}),artificerStoreSpellEligible("2014",11,{l:3,c:["Artificer"],t:"Action"})]};
    });
    assert.ok(storedItemAudit.candidates.includes("Cure Wounds")&&storedItemAudit.oldOptions.includes("Cure Wounds"));
    assert.ok(storedItemAudit.created.startsWith("Stored")&&storedItemAudit.cast.includes("Cure Wounds"));
    assert.equal(storedItemAudit.max,Math.max(2,2*storedItemAudit.int));assert.deepEqual([storedItemAudit.after,storedItemAudit.rested,storedItemAudit.reset,storedItemAudit.removed,storedItemAudit.below],[1,1,0,true,0]);
    assert.match(storedItemAudit.blocked,/eligible/);assert.deepEqual([storedItemAudit.afterBlocked,storedItemAudit.unlocked],[1,1]);
    assert.deepEqual(storedItemAudit.rules,[true,false,true,false]);
    const artificerCompletionAudit=await page.evaluate(()=>{
      const make=ed=>pcEnsure(generateCharacter({seed:"ARTIFICER-CAPSTONE",ed,cls:"Artificer",level:20,race:"Human",bg:"Sage",subclass:"none"}));
      const c=make("2014");itLoad();c.kitMoved=true;c.inv=[];c.used={};
      c.choices={"Infuse Item":["Enhanced Defense","Enhanced Weapon","Returning Weapon","Enhanced Arcane Focus"]};
      const shield=eqGear("2014","Shield"),dagger=eqGear("2014","Dagger");
      const inv=(id,x)=>({id,ref:x.id,n:x.n,qty:1,eq:true,attuned:false});
      c.inv=[inv("shield",shield),inv("dagger",dagger)];
      const before=pcAttacks(c).find(a=>a.iid==="dagger")?.hit;
      const a=artificerInfusionOptions(c).find(x=>x[1]==="Enhanced Weapon · "+dagger.n);
      artificerApplyInfusion(c,a[0]);const after=pcAttacks(c).find(x=>x.iid==="dagger")?.hit;
      const b=artificerInfusionOptions(c).find(x=>x[1]==="Enhanced Defense · "+shield.n);
      artificerApplyInfusion(c,b[0]);const armorBonus=artificerInfusionBonus(c,c.inv[0],"armor");
      c.hpCur=0;c.death={s:0,f:0};const legacy=artificerLegacyDeath(c,"dagger");
      const legacyHP=c.hpCur,legacyEnded=!c.inv[1].artificerInfusion;
      c.choices["Infuse Item"]=[];pcRecompute(c);const removed=!c.inv[0].artificerInfusion;
      const now=make("2024");now.inv=[];now.used={};const bag=artificerPlanOptions(now).find(x=>x[1].startsWith("Bag of Holding ("))[0];
      now.choices={"Replicate Magic Item":[bag]};artificerCreateReplica(now,bag);
      now.hpCur=0;now.death={s:0,f:0};const options=artificerCheatDeathOptions(now),recovery=artificerCheatDeath(now,options[0][0]),revisedHP=now.hpCur,replicas=artificerReplicas(now).length;
      const generic=[
        artificerGenericPlanEligible(2,{n:"Example",r:"Common",type:"Wondrous item",d:"Harmless magical effect"}),
        artificerGenericPlanEligible(2,{n:"Potion",r:"Common",type:"Potion",d:"Harmless magical effect"}),
        artificerGenericPlanEligible(9,{n:"Example",r:"Uncommon",type:"Wondrous item"}),
        artificerGenericPlanEligible(10,{n:"Example",r:"Uncommon",type:"Wondrous item"}),
        artificerGenericPlanEligible(14,{n:"Example",r:"Rare",type:"Wondrous item",d:"This item is cursed."}),
        artificerGenericPlanEligible(14,{n:"Example",r:"Rare",type:"Ring"}),
        artificerGenericPlanEligible(14,{n:"Example",r:"Rare",type:"Wondrous item"})
      ];
      now.inv=[{id:"tools",n:"Tinker's Tools",qty:1},{id:"junk",n:"Unremarkable Pebble",qty:1}];now.choices["Spell-Storing Item Object"]=["tools"];
      const validObjects=artificerStoreItemOptions(now).map(x=>x[0]),first=artificerStore(now,"Cure Wounds"),repeat=artificerStore(now,"Cure Wounds");
      return {before,after,armorBonus,legacy,legacyHP,legacyEnded,removed,recovery,revisedHP,max:now.hp,replicas,generic,validObjects,first,repeat};
    });
    assert.equal(artificerCompletionAudit.after-artificerCompletionAudit.before,2);
    assert.equal(artificerCompletionAudit.armorBonus,2);
    assert.deepEqual([artificerCompletionAudit.legacyHP,artificerCompletionAudit.legacyEnded,artificerCompletionAudit.removed],[1,true,true]);
    assert.equal(artificerCompletionAudit.revisedHP,Math.min(20,artificerCompletionAudit.max));assert.equal(artificerCompletionAudit.replicas,0);
    assert.deepEqual(artificerCompletionAudit.generic,[true,false,false,true,false,false,true]);
    assert.deepEqual(artificerCompletionAudit.validObjects,["tools"]);assert.match(artificerCompletionAudit.first,/^Stored/);assert.match(artificerCompletionAudit.repeat,/already stored/);
    const infusionAudit=await page.evaluate(()=>{
      const make=(ed,level)=>pcEnsure(generateCharacter({seed:"ARTIFICER-INFUSIONS",ed,cls:"Artificer",level,race:"Human",bg:"Sage",subclass:"none"}));
      const c=make("2014",20);c.kitMoved=true;c.used={};
      const item=(id,n)=>{const ref=eqGear("2014",n);return {id,ref:ref?.id,n:ref?.n||n,qty:1,eq:true};};
      const shield=item("shield","Shield"),armor=item("armor","Chain Shirt"),helmet=item("helmet","Steel helmet"),dagger=item("dagger","Dagger");
      c.inv=[shield,armor,helmet,dagger];
      c.choices={"Infuse Item":["Repulsion Shield","Resistant Armor","Helm of Awareness","Radiant Weapon","Arcane Propulsion Armor","Mind Sharpener"]};
      const apply=(n,i,type)=>actRun(c,"Apply Infusion",JSON.stringify(type?[n,i.id,type]:[n,i.id]));
      const speedBase=pcSpeed(c).speed,attackBase=pcAttacks(c).find(a=>a.iid===dagger.id).hit,baseAc=pcAC(c).ac;
      const invalid=apply("Resistant Armor",shield,"fire");
      apply("Repulsion Shield",shield);const chargeRef=artificerInfusionChargeItem(c,shield),start=itemChargeState(shield,chargeRef).left;
      const unattuned=itemChargeUse(shield,chargeRef,0,()=>1);
      shield.attuned=true;const afterUse=itemChargeUse(shield,chargeRef,0,()=>1).left,extraAc=pcAC(c).ac-baseAc;
      pcRest(c,"long");const afterRest=itemChargeState(shield,chargeRef).left,afterDawn=itemChargeDawn(shield,chargeRef,()=>2).left;
      apply("Resistant Armor",armor,"fire");armor.attuned=true;const resistant=pcFx(c).res.has("fire");
      apply("Helm of Awareness",helmet);helmet.attuned=true;const initiative=rollState(c,"init","dex").adv.includes("Helm of Awareness");
      apply("Radiant Weapon",dagger);dagger.attuned=true;const extraHit=pcAttacks(c).find(a=>a.iid===dagger.id).hit-attackBase;
      artificerEndInfusion(c,armor);apply("Arcane Propulsion Armor",armor);armor.attuned=true;
      const extraSpeed=pcSpeed(c).speed-speedBase,force=pcAttacks(c).some(a=>a.name==="Arcane Propulsion gauntlet"&&a.type==="force"&&a.die==="1d8"),removedResistance=!pcFx(c).res.has("fire");
      c.hpCur=0;c.death={dead:true,f:0};c.mods.int=2;
      const survival=artificerLegacyDeathOptions(c).length;
      artificerRecordDeath(c);artificerAdvanceDeathExpiry(c);const legacyDays=shield.artificerInfusion.deathDays;
      artificerRecordDeath(c);artificerAdvanceDeathExpiry(c);const legacyExpired=c.inv.length===4&&!shield.artificerInfusion&&!shield.attuned&&!shield.itemCharge;
      const revised=make("2024",20);revised.inv=[];const bag=artificerPlanOptions(revised).find(([,name])=>name.startsWith("Bag of Holding ("))[0];
      revised.choices={"Replicate Magic Item":[bag]};artificerCreateReplica(revised,bag);
      revised.hpCur=0;revised.death={dead:true,f:0};const revisedSurvival=artificerCheatDeathOptions(revised).length;
      artificerRecordDeath(revised);const startDays=revised.inv[0].artificerOrigin.deathDays;
      for(let day=0;day<startDays;day++)artificerAdvanceDeathExpiry(revised);
      const learner=make("2014",2),bagPlan=artificerLegacyInfusionOptions(learner).find(([,name])=>name==="Replicate Magic Item · Bag of Holding")[0];
      const backpack=item("bag","Backpack"),heart={id:"heart",n:"Amethyst",value:"100 gp",qty:1},cheap={...heart,id:"cheap",value:"99 gp"};
      learner.inv=[backpack,heart,cheap];learner.choices={"Infuse Item":[bagPlan,"Homunculus Servant"]};learner.used={};
      const overTier=artificerLegacyInfusionOptions(learner).some(([,name])=>name==="Replicate Magic Item · Ring of Protection");
      const lowQuiver=artificerLegacyInfusionOptions(make("2014",9)).some(([,name])=>name.includes("Quiver of Ehlonna"));
      const quiverPlan=artificerLegacyInfusionOptions(make("2014",10)).find(([,name])=>name.includes("Quiver of Ehlonna"));
      const quiver=quiverPlan?legacyReplicaRef(quiverPlan[0]).n:null;
      const cheapEligible=artificerInfusionOptions(learner).some(([key])=>key===JSON.stringify(["Homunculus Servant",cheap.id]));
      actRun(learner,"Apply Infusion",JSON.stringify([bagPlan,backpack.id]));
      actRun(learner,"Apply Infusion",JSON.stringify(["Homunculus Servant",heart.id]));
      const replicated=inventoryCatalogItem(backpack,"2014").n,servant=companionState(learner,"homunculus");
      companionSetHP(learner,"homunculus",0);const vanished=!companionState(learner,"homunculus")&&learner.inv.some(i=>i.id===heart.id);
      actRun(learner,"End Infusion",backpack.id);const restoredBase=inventoryCatalogItem(backpack,"2014").n;
      return {invalid,start,unattuned,afterUse,afterRest,afterDawn,extraAc,resistant,initiative,extraHit,extraSpeed,force,removedResistance,survival,legacyDays,legacyExpired,revisedSurvival,startDays,revisedExpired:revised.inv.length===0,overTier,lowQuiver,quiver,cheapEligible,replicated,servant: [servant.ac,servant.hp,servant.type],expectedHp:Math.max(1,3+learner.mods.int),vanished,restoredBase};
    });
    assert.match(infusionAudit.invalid,/unavailable/);
    assert.deepEqual([infusionAudit.start,infusionAudit.unattuned,infusionAudit.afterUse,infusionAudit.afterRest,infusionAudit.afterDawn,infusionAudit.extraAc],[4,null,3,3,4,1]);
    assert.deepEqual([infusionAudit.resistant,infusionAudit.initiative,infusionAudit.extraHit,infusionAudit.extraSpeed,infusionAudit.force,infusionAudit.removedResistance],[true,true,1,5,true,true]);
    assert.deepEqual([infusionAudit.survival,infusionAudit.legacyDays,infusionAudit.legacyExpired,infusionAudit.revisedSurvival,infusionAudit.revisedExpired],[0,1,true,0,true]);
    assert.ok(infusionAudit.startDays>=1&&infusionAudit.startDays<=4);
    assert.deepEqual([infusionAudit.overTier,infusionAudit.cheapEligible,infusionAudit.replicated,infusionAudit.vanished,infusionAudit.restoredBase],[false,false,"Bag of Holding",true,"Backpack"]);
    assert.deepEqual([infusionAudit.lowQuiver,infusionAudit.quiver],[false,"Efficient Quiver"]);
    assert.deepEqual(infusionAudit.servant,[13,infusionAudit.expectedHp,"force"]);
    const channelAudit=await page.evaluate(()=>{
      const make=ed=>pcEnsure(generateCharacter({seed:"CHANNEL-MULTI",ed,cls:"Cleric",level:6,race:"Human",bg:"Sage",subclass:"none",multi:[{cls:"Paladin",lv:4,subclass:"none"}]}));
      const old=make("2014"),now=make("2024");
      // Explicitly verify the test fixture contains both classes before exercising resources.
      const levels=[clsLv(old,"Cleric"),clsLv(old,"Paladin"),clsLv(now,"Cleric"),clsLv(now,"Paladin")];
      const pools=c=>pcResources(c).filter(r=>r.key.startsWith("channel")).map(r=>[r.key,r.max,r.recharge]);
      now.used={channel:1};const revised=pools(now),migrated=[now.used.channelCleric,now.used.channelPaladin];
      const names=pcAbilities(now).filter(x=>x.name.startsWith("Channel Divinity (")).map(x=>[x.name,x.res]);
      actRun(now,"Channel Divinity (Cleric)","turn");const spent=[now.used.channelCleric,now.used.channelPaladin];pcRest(now,"short");const rested=[now.used.channelCleric,now.used.channelPaladin];
      return {levels,legacy:pools(old),revised,migrated,names,spent,rested};
    });
    assert.deepEqual(channelAudit.levels,[6,4,6,4]);
    assert.deepEqual(channelAudit.legacy,[["channel",2,"short"]]);
    assert.deepEqual(channelAudit.revised,[["channelCleric",3,"short1"],["channelPaladin",2,"short1"]]);
    assert.deepEqual(channelAudit.migrated,[1,1]);assert.deepEqual(channelAudit.spent,[2,1]);assert.deepEqual(channelAudit.rested,[1,0]);
    assert.deepEqual(channelAudit.names,[["Channel Divinity (Cleric)","channelCleric"],["Channel Divinity (Paladin)","channelPaladin"]]);
    const artificerCraftAudit=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"ART-CRAFT",ed:"2024",cls:"Artificer",level:6,race:"Human",bg:"Sage",subclass:"none"}));
      c.inv=[];c.used={};itLoad();
      const plan=artificerPlanOptions(c).find(x=>x[1].startsWith("Bag of Holding ("))[0];
      const wand=artificerPlanOptions(c).find(x=>x[1].startsWith("Wand of Magic Missiles ("))[0];
      c.choices={"Replicate Magic Item":[plan,wand]};
      const gear=artificerTinkerOptions(c).find(x=>x[1]==="Rope")[0];actRun(c,"Tinker's Magic",gear);
      actRun(c,"Replicate Magic Item",plan);
      const count=artificerReplicas(c).length,duplicate=artificerCreateOptions(c).some(x=>x[0]===plan);
      const transform=artificerTransmuteOptions(c)[0][0];actRun(c,"Transmute Magic Item",transform);
      const transformed=artificerReplicas(c)[0].ref===wand;
      const i=artificerReplicas(c)[0],ref=itFind(i.ref);itemChargeInitialize(i,ref,1);
      const charge=artificerChargeOptions(c).find(x=>JSON.parse(x[0])[1]==="slot1");
      actRun(c,"Charge Magic Item",charge[0]);const charged=i.itemCharge.left,spent=c.used.slot1;
      actRun(c,"Drain Magic Item",i.id);const created=temporarySlotCount(c,2),remaining=artificerReplicas(c).length;
      pcRest(c,"short");const short=temporarySlotCount(c,2),ropeShort=c.inv.some(i=>i.n==="Rope");
      pcRest(c,"long");const long=temporarySlotCount(c,2),ropeLong=c.inv.some(i=>i.n==="Rope");
      return {count,duplicate,transformed,charged,spent,created,remaining,short,long,ropeShort,ropeLong,limits:["2014","2024"].map(ed=>[1,2,6,10,14,18].map(l=>artificerPlanLimits(ed,l)))};
    });
    assert.deepEqual([artificerCraftAudit.count,artificerCraftAudit.duplicate,artificerCraftAudit.transformed,artificerCraftAudit.charged,artificerCraftAudit.spent,artificerCraftAudit.created,artificerCraftAudit.remaining,artificerCraftAudit.short,artificerCraftAudit.long,artificerCraftAudit.ropeShort,artificerCraftAudit.ropeLong],[1,false,true,2,1,1,0,1,0,true,false]);
    assert.deepEqual(artificerCraftAudit.limits.map(x=>x.map(y=>y.known)),[[0,4,6,8,10,12],[0,4,5,6,7,8]]);
    const replicaOrderAudit=await page.evaluate(()=>{
      const make=()=>pcEnsure(generateCharacter({ed:"2024",cls:"Artificer",race:"Human",bg:"Sage",subclass:"none",level:6,seed:"ARTIFICER-REPLICA-ORDER"}));
      const c=make(), cap=artificerPlanLimits("2024",6).active, choose=artificerPlanOptions(c).map(x=>x[0]).slice(0,cap+2);
      c.inv=[{id:"ordinary",n:"Ordinary Backpack",qty:1}];c.used={};c.choices={"Replicate Magic Item":choose};
      for (const id of choose.slice(0,cap)) artificerCreateReplica(c,id);
      const [first,second]=artificerReplicas(c),expected=first.ref;
      c.artificerStored={iid:first.id,spell:"Cure Wounds"};c.used.artificerStored=1;
      const i=c.inv.indexOf(first);const [moved]=c.inv.splice(i,1);c.inv.splice(i+1,0,moved);
      const loaded=pcEnsure(JSON.parse(JSON.stringify(c)));
      const oldIds=loaded.inv.map(i=>i.id);
      const duplicate=artificerCreateReplica(loaded,second.ref);
      const invalidUnchanged=JSON.stringify(oldIds)===JSON.stringify(loaded.inv.map(i=>i.id));
      artificerCreateReplica(loaded,choose[cap]);
      const active=artificerReplicas(loaded);
      const old=make();old.inv=[];old.used={};old.choices={"Replicate Magic Item":choose};
      for (const id of choose.slice(0,cap)) artificerCreateReplica(old,id);
      for (const item of old.inv) delete item.artificerOrigin.replicaOrder;
      const restored=pcEnsure(JSON.parse(JSON.stringify(old))), migrateOld=artificerReplicas(restored)[0];
      const at=restored.inv.indexOf(migrateOld);restored.inv.splice(at,1);restored.inv.push(migrateOld);
      artificerCreateReplica(restored,choose[cap]);
      const t=make();t.inv=[];t.used={};t.choices={"Replicate Magic Item":choose};
      for (const id of choose.slice(0,cap)) artificerCreateReplica(t,id);
      const original=artificerReplicas(t)[0];original.artificerOrigin.deathDays=2;
      artificerTransmute(t,JSON.stringify([original.id,choose[cap]]));
      const replacement=artificerReplicas(t).find(i=>i.ref===choose[cap]);
      const timer=replacement.artificerOrigin.deathDays;
      t.inv.push(t.inv.shift());artificerCreateReplica(t,choose[cap+1]);
      return {cap, count:active.length, invalidUnchanged, duplicate, expected, firstRemoved:!active.some(i=>i.ref===expected), secondPresent:active.some(i=>i.id===second.id), ordinaryPresent:loaded.inv.some(i=>i.id==="ordinary"), storageCleared:!loaded.artificerStored&&!loaded.used.artificerStored, migratedOldestRemoved:!artificerReplicas(restored).some(i=>i.id===migrateOld.id), timer, transformedOldestRemoved:!artificerReplicas(t).some(i=>i.id===replacement.id)};
    });
    assert.match(replicaOrderAudit.duplicate,/not already active/);
    assert.equal(replicaOrderAudit.cap,3);
    assert.deepEqual([replicaOrderAudit.count,replicaOrderAudit.invalidUnchanged,replicaOrderAudit.firstRemoved,replicaOrderAudit.secondPresent,replicaOrderAudit.ordinaryPresent,replicaOrderAudit.storageCleared,replicaOrderAudit.migratedOldestRemoved,replicaOrderAudit.timer,replicaOrderAudit.transformedOldestRemoved],[3,true,true,true,true,true,true,2,true]);
    {
      const page=await browser.newPage();
      await page.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      page.setDefaultTimeout(8000);
      await page.goto(`http://127.0.0.1:${server.address().port}/#roster`);
      const setupArtificerReplacement=async (ed)=>page.evaluate(ed=>{
        const c=pcEnsure(generateCharacter({seed:"ART-ACTIVE-REPLACEMENT-"+ed,ed,cls:"Artificer",race:"Human",bg:"Sage",subclass:"none",level:2}));
        c.name="Replacement test "+ed;c.kitMoved=true;c.inv=[];c.used={};
        let action, selections;
        if(ed==="2024"){
          action="Replicate Magic Item";
          selections=artificerPlanOptions(c).slice(0,4).map(x=>x[0]);
          c.choices={[action]:selections};
          const first=itFind(selections[0]);
          c.inv.push({id:"ordinary",ref:first.id,n:first.n,qty:1});
        }else{
          action="Apply Infusion";
          c.choices={"Infuse Item":["Enhanced Weapon","Returning Weapon","Enhanced Defense"]};
          const add=(id,n)=>{const gear=eqGear(ed,n);c.inv.push({id,n:gear.n,ref:gear.id,qty:1,eq:true});};
          add("first","Dagger");add("second","Handaxe");add("third","Shield");
          selections=[["Enhanced Weapon","first"],["Returning Weapon","second"],["Enhanced Defense","third"]].map(x=>JSON.stringify(x));
        }
        PCS.roster.push(c);RC.id=c.id;pcShow("sheet");document.querySelector("#forgeBox").open=false;renderRosterMain();pcPersist();
        return {id:c.id,action,selections};
      },ed);
      for(const ed of ["2024","2014"]){
        const fx=await setupArtificerReplacement(ed);
        const action=page.locator(`[data-act="${fx.action}"]`);
        const choose=page.locator(`[data-actsel="${fx.action}"]`);
        const modal=page.locator("#modal");
        const state=()=>page.evaluate(ed=>{
          const c=rosterCur(),active=ed==="2024"?artificerReplicaOrder(c,false):artificerInfusions(c).sort((a,b)=>a.artificerInfusion.created-b.artificerInfusion.created);
          return {active:active.map(i=>[i.id,i.n]),inv:c.inv.map(i=>i.id)};
        },ed);
        assert.equal(await choose.selectOption(fx.selections[0]).then(x=>x.length),1);
        await action.click();assert.equal(await modal.evaluate(m=>m.classList.contains("open")),false);
        assert.equal((await state()).active.length,1);
        await choose.selectOption(fx.selections[1]);await action.click();
        const original=await state();assert.equal(original.active.length,2);
        // Move the oldest item below the newer one. Replacement must still use creation order.
        const oldest=original.active[0][0],newer=original.active[1][0];
        await page.locator(`[data-rmove="down"][data-iid="${oldest}"]`).click();
        await page.locator('[data-rest="long"]').click();
        const before=await state();assert.ok(before.inv.indexOf(oldest)>before.inv.indexOf(newer));
        await choose.selectOption(fx.selections[2]);await action.click();
        await page.locator("#modal.open").waitFor({state:"visible",timeout:3000});
        assert.ok((await page.locator("#modalMsg").textContent()).includes(original.active[0][1]));
        assert.ok((await page.locator("#modalMsg").textContent()).includes(ed==="2024"?"vanish":"lose their current infusion"));
        assert.deepEqual(await state(),before);
        await page.locator("#modalNo").click();assert.deepEqual(await state(),before);
        // Simulate a stale dialog without replacing the entire sheet: choice changed, so confirmation must do nothing.
        await choose.selectOption(fx.selections[2]);await action.click();
        await choose.evaluate(el=>{el.selectedIndex=-1;});
        await page.locator("#modalYes").click();assert.deepEqual(await state(),before);
        await choose.selectOption(fx.selections[2]);await action.click();await page.locator("#modalYes").click();
        const after=await state();assert.equal(after.active.length,2);
        assert.ok(!after.active.some(([id])=>id===oldest)&&after.active.some(([id])=>id===newer));
        assert.equal(after.inv.includes(oldest),ed==="2014");
        if(ed==="2024")assert.ok(after.inv.includes("ordinary"));
        await page.reload({waitUntil:"domcontentloaded"});
        await page.waitForFunction(id=>typeof rosterCur==="function"&&rosterCur()?.id===id,fx.id);
        assert.deepEqual(await state(),after);
      }
      await page.close();
      console.log("PASS Artificer infusion and replica replacements confirm, cancel and persist by creation order");
    }
    {
      const sheet=await browser.newPage();
      await sheet.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      sheet.setDefaultTimeout(8000);
      await sheet.goto(`http://127.0.0.1:${server.address().port}/#roster`);
      for(const ed of ["2014","2024"]){
        const fixture=await sheet.evaluate(ed=>{
          const c=pcEnsure(generateCharacter({seed:"ART-INVENTORY-EFFECTS-"+ed,ed,cls:"Artificer",race:"Human",bg:"Sage",subclass:"none",level:10}));
          c.kitMoved=true;c.inv=[];c.used={};let target,linked;
          if(ed==="2014"){
            const shield=eqGear(ed,"Shield");
            target={id:"shield",ref:shield.id,n:shield.n,eq:true,qty:1};
            linked="heart";c.inv=[target,{id:linked,n:"Amethyst",value:"100 gp",qty:1}];
            c.choices={"Infuse Item":["Repulsion Shield","Homunculus Servant"]};
            artificerApplyInfusion(c,JSON.stringify(["Repulsion Shield",target.id]));
            artificerApplyInfusion(c,JSON.stringify(["Homunculus Servant",linked]));
          }else{
            const plan=artificerPlanOptions(c).find(([,n])=>n.startsWith("Cloak of Protection ("))[0];
            c.choices={"Replicate Magic Item":[plan]};
            artificerCreateReplica(c,plan);target=artificerReplicas(c)[0];target.eq=true;
            c.inv.push({id:"ordinary",ref:plan,n:target.n,qty:1,eq:false});
            // Existing identity-bound state must not survive removal of its object.
            linked=target.id;c.artificerStored={iid:linked,ed,name:"Cure Wounds",max:4};c.used.artificerStored=2;
          }
          PCS.roster.push(c);RC.id=c.id;pcShow("sheet");document.querySelector("#forgeBox").open=false;renderRosterMain();pcPersist();
          return {id:c.id,target:target.id,linked};
        },ed);
        const status=()=>sheet.evaluate(({target})=>{
          const c=rosterCur();
          return {ac:c.ac,save:itemSaveBonus(c),attuned:artificerAttunedCount(c),heart:!!companionState(c,"homunculus"),
            companionRecord:!!c.subCompanions?.homunculus,stored:!!c.artificerStored,storedUses:c.used?.artificerStored??null,
            target:c.inv.some(i=>i.id===target),ordinary:c.inv.some(i=>i.id==="ordinary")};
        },fixture);
        const attune=sheet.locator(`[data-rinv="attuned"][data-iid="${fixture.target}"]`);
        const equip=sheet.locator(`[data-rinv="eq"][data-iid="${fixture.target}"]`);
        const before=await status();
        await attune.click();const active=await status();
        assert.equal(active.ac,before.ac+1);assert.equal(active.attuned,1);
        assert.equal(active.save,before.save+(ed==="2024"?1:0));
        await equip.click();const unequipped=await status();
        assert.equal(unequipped.save,before.save);assert.equal(unequipped.attuned,1);
        assert.equal(unequipped.ac,ed==="2024"?before.ac:before.ac-2);
        await equip.click();await attune.click();
        assert.equal((await status()).ac,before.ac);
        await attune.click();
        assert.ok(ed==="2014"?active.heart&&active.companionRecord:active.stored&&active.storedUses===2);
        await sheet.locator(`[data-rdel="${fixture.linked}"]`).click();
        const removed=await status();
        assert.deepEqual([removed.heart,removed.companionRecord,removed.stored,removed.storedUses],[false,false,false,null]);
        if(ed==="2014"){assert.equal(removed.ac,active.ac);assert.equal(removed.target,true);}
        else {assert.equal(removed.ac,before.ac);assert.equal(removed.save,before.save);assert.equal(removed.attuned,0);assert.equal(removed.target,false);assert.equal(removed.ordinary,true);}
        await sheet.reload({waitUntil:"domcontentloaded"});
        await sheet.waitForFunction(id=>typeof rosterCur==="function"&&rosterCur()?.id===id,fixture.id);
        assert.deepEqual(await status(),removed);
      }
      await sheet.close();
      console.log("PASS Artificer equipment, attunement, and identity-bound inventory removal in both editions");
    }
    {
      const armorerSheet=await browser.newPage();
      await armorerSheet.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      armorerSheet.setDefaultTimeout(8000);
      await armorerSheet.goto(`http://127.0.0.1:${server.address().port}/#roster`);
      for(const ed of ["2014","2024"]){
        const id=await armorerSheet.evaluate(ed=>{
          const c=pcEnsure(generateCharacter({seed:"ARCANE-ARMOR-"+ed,ed,cls:"Artificer",race:"Human",bg:"Sage",subclass:"Armorer",level:3}));
          c.scores.str=8;c.kitMoved=true;c.choices={"Armor Model":["Infiltrator"]};
          const gear=(id,n,eq)=>{const x=eqGear(ed,n);return {id,ref:x.id,n:x.n,qty:1,eq};};
          c.inv=[gear("plate","Plate Armor",true),gear("leather","Leather Armor",false),gear("shield","Shield",true)];
          PCS.roster.push(c);RC.id=c.id;pcShow("sheet");document.querySelector("#forgeBox").open=false;renderRosterMain();pcPersist();return c.id;
        },ed);
        const st=()=>armorerSheet.evaluate(()=>{
          const c=rosterCur(),armor=pcAC(c),roll=rollState(c,"check","dex",{skill:"Stealth"});
          return {arcane:c.armorerArcaneArmor||"",speed:pcSpeed(c).speed,penalty:armor.speedPen,training:armorTraining(c).has("heavy"),
            untrained:armor.untrained,adv:roll.adv.includes("Infiltrator Arcane Armor"),dis:roll.dis.includes("armor (Stealth)")};
        });
        const before=await st();assert.deepEqual([before.training,before.untrained,before.penalty,before.adv,before.dis],[true,false,10,false,true]);
        await armorerSheet.locator('[data-act="Convert Arcane Armor"]').click();
        const converted=await st();
        assert.deepEqual([converted.arcane,converted.penalty,converted.speed-before.speed,converted.adv,converted.dis],["plate",0,15,true,true]);
        await armorerSheet.reload({waitUntil:"domcontentloaded"});
        await armorerSheet.waitForFunction(id=>typeof rosterCur==="function"&&rosterCur()?.id===id,id);
        assert.deepEqual(await st(),converted);
        const equip=id=>armorerSheet.locator(`[data-rinv="eq"][data-iid="${id}"]`).click();
        await equip("plate");
        const doffed=await st();assert.deepEqual([doffed.arcane,doffed.adv,doffed.dis,converted.speed-doffed.speed],["plate",false,false,5]);
        await equip("leather");
        assert.equal((await st()).arcane,"");
        await equip("plate");
        const otherSuit=await st();assert.deepEqual([otherSuit.arcane,otherSuit.penalty,otherSuit.adv],["",10,false]);
        await armorerSheet.locator('[data-act="Convert Arcane Armor"]').click();
        const death=await armorerSheet.evaluate(()=>{
          const c=rosterCur();c.death={dead:true};pcRecompute(c);return [c.armorerArcaneArmor??null,armorerArcaneArmorOptions(c).length];
        });
        assert.deepEqual(death,[null,0]);
        assert.deepEqual(await armorerSheet.evaluate(ed=>{
          const c=pcEnsure(generateCharacter({seed:"NON-ARMORER-"+ed,ed,cls:"Artificer",race:"Human",bg:"Sage",subclass:"Battle Smith",level:3}));
          return [armorTraining(c).has("heavy"),armorerArcaneArmorOptions(c).length];
        },ed),[false,0]);
      }
      await armorerSheet.close();
      console.log("PASS Armorer heavy training, exact suit conversion, Infiltrator effects, and expiry in both editions");
    }
    {
      const guardian=await browser.newPage();
      await guardian.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      guardian.setDefaultTimeout(8000);
      await guardian.goto(`http://127.0.0.1:${server.address().port}/#roster`);
      for(const ed of ["2014","2024"]){
        await guardian.evaluate(ed=>{
          const c=pcEnsure(generateCharacter({seed:"GUARDIAN-FIELD-"+ed,ed,cls:"Artificer",race:"Human",bg:"Sage",subclass:"Armorer",level:3}));
          const ref=eqGear(ed,"Leather Armor");c.kitMoved=true;c.choices={"Armor Model":["Guardian"]};
          c.inv=[{id:"guardian-suit",ref:ref.id,n:ref.n,qty:1,eq:true}];c.hpCur=c.hp;
          PCS.roster.push(c);RC.id=c.id;pcShow("sheet");document.querySelector("#forgeBox").open=false;renderRosterMain();pcPersist();
        },ed);
        const field=guardian.locator('[data-act="Armorer Defensive Field"]');
        const equip=guardian.locator('[data-rinv="eq"][data-iid="guardian-suit"]');
        assert.equal(await field.count(),0);
        await guardian.locator('[data-act="Convert Arcane Armor"]').click();
        if(ed==="2024"){
          assert.equal(await field.count(),0);
          await guardian.evaluate(()=>{const c=rosterCur();c.hpCur=Math.floor(c.hp/2);renderRosterMain();});
        }
        await field.click();
        const snap=()=>guardian.evaluate(()=>{
          const c=rosterCur(), r=pcResources(c).find(x=>x.key==="armorerField");
          return [+c.hpTemp||0,c.armorerFieldSuit||null,r?resLeft(c,r):null];
        });
        assert.deepEqual(await snap(),[3,"guardian-suit",ed==="2014"?1:null]);
        await equip.click();assert.deepEqual(await snap(),[0,null,ed==="2014"?1:null]);
        await equip.click();await field.click();
        assert.deepEqual(await snap(),[3,"guardian-suit",ed==="2014"?0:null]);
        if(ed==="2014")assert.ok(await field.isDisabled());
        // A higher unrelated pool replaces the field, so doffing won't erase it.
        await guardian.evaluate(()=>{giveTemp(rosterCur(),8);renderRosterMain();});
        await equip.click();assert.deepEqual(await snap(),[8,null,ed==="2014"?0:null]);
        await guardian.locator('[data-rest="long"]').click();
        assert.deepEqual(await snap(),[0,null,ed==="2014"?2:null]);
      }
      await guardian.close();
      console.log("PASS Guardian Defensive Field follows edition limits and removes only its own temporary HP");
    }
    {
      const weaponSheet=await browser.newPage();
      await weaponSheet.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      weaponSheet.setDefaultTimeout(8000);
      await weaponSheet.goto(`http://127.0.0.1:${server.address().port}/#roster`);
      const weaponCases=await weaponSheet.evaluate(()=>{
        const check=(ed,level,model,int=18,str=8,dex=10)=>{
          const c=pcEnsure(generateCharacter({seed:"ARMORER-WEAPON-"+ed+model+level,ed,cls:"Artificer",race:"Human",bg:"Sage",subclass:"Armorer",level}));
          const suit=eqGear(ed,"Leather Armor");c.scores.int=int;c.scores.str=str;c.scores.dex=dex;
          c.kitMoved=true;c.choices={"Armor Model":[model]};c.inv=[{id:"suit",n:suit.n,ref:suit.id,qty:1,eq:true}];pcRecompute(c);
          const before=armorerModelAttack(c);
          armorerSetArcaneArmor(c,"suit");pcRecompute(c);
          const attack=c.attacks.find(a=>a.iid==="suit");
          c.inv[0].eq=false;pcRecompute(c);
          return {name:attack?.name,die:attack?.die,hitAboveProf:attack?.hit-c.prof,mod:attack?.mod,ab:attack?.ab,before:!!before,doff:!!c.attacks.find(a=>a.iid==="suit")};
        };
        return [
          check("2014",3,"Guardian"),check("2014",15,"Infiltrator"),check("2014",3,"Dreadnaught"),
          check("2024",3,"Dreadnaught",10,16),check("2024",9,"Guardian"),check("2024",15,"Guardian"),
          check("2024",15,"Infiltrator",10,8,18),check("2024",15,"Dreadnaught")];
      });
      assert.deepEqual(weaponCases.map(x=>[x.name??null,x.die??null,x.hitAboveProf||0,x.mod??0,x.ab??null]),[
        ["Thunder Gauntlets","1d8",4,4,"int"],["Lightning Launcher","1d6",4,4,"int"],[null,null,0,0,null],
        ["Force Demolisher","1d10",3,3,"str"],["Thunder Pulse","1d8",5,5,"int"],["Thunder Pulse","1d10",5,5,"int"],
        ["Lightning Launcher","2d6",5,5,"dex"],["Force Demolisher","2d6",5,5,"int"]]);
      assert.ok(weaponCases.every(x=>!x.before&&!x.doff));
      await weaponSheet.evaluate(()=>{
        const c=pcEnsure(generateCharacter({seed:"ARMORER-DREADNAUGHT-ATTACK",ed:"2024",cls:"Artificer",race:"Human",bg:"Sage",subclass:"Armorer",level:15}));
        const ref=eqGear("2024","Leather Armor");c.choices={"Armor Model":["Dreadnaught"]};c.kitMoved=true;c.inv=[{id:"plate",n:ref.n,ref:ref.id,qty:1,eq:true}];
        PCS.roster.push(c);RC.id=c.id;pcShow("sheet");document.querySelector("#forgeBox").open=false;renderRosterMain();
      });
      await weaponSheet.locator('[data-act="Convert Arcane Armor"]').click();
      const attackRow=weaponSheet.locator("#rcAtk .atk-row").filter({hasText:"Force Demolisher"});
      assert.match(await attackRow.textContent(),/Reach.*up to 10 feet/is);
      await attackRow.locator('[data-roll^="atk:"]').click();
      assert.match(await weaponSheet.evaluate(()=>rosterCur().rollLog[0].label||rosterCur().rollLog[0].name||JSON.stringify(rosterCur().rollLog[0])),/Force Demolisher/i);
      await weaponSheet.close();
      console.log("PASS actual Armorer model attack roll, both edition names, and damage upgrade gates");
    }
    {
      const defenderSheet=await browser.newPage();
      await defenderSheet.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      defenderSheet.setDefaultTimeout(8000);
      await defenderSheet.goto(`http://127.0.0.1:${server.address().port}/#roster`);
      for(const [ed,level,key] of [["2014",5,"steel"],["2024",3,"steel24"],["2024",5,"steel24"]]){
        await defenderSheet.evaluate(([ed,level])=>{
          const c=pcEnsure(generateCharacter({seed:"STEEL-REND-"+ed+level,ed,cls:"Artificer",race:"Human",bg:"Sage",subclass:"Battle Smith",level}));
          PCS.roster.push(c);RC.id=c.id;pcShow("sheet");document.querySelector("#forgeBox").open=false;renderRosterMain();
        },[ed,level]);
        const selector=op=>`[data-companion-op="${op}"][data-companion-key="${key}"]`;
        await defenderSheet.locator(selector("summon")).click();
        const rend=defenderSheet.locator(selector("attack"));
        assert.equal(await rend.textContent(),"Roll Rend");
        await rend.click();
        const result=await defenderSheet.locator("#toast").textContent();
        assert.match(result,/Force-Empowered Rend.*Bonus Action.*within 5 feet/is);
        assert.match(result,ed==="2014"?/just after your turn/i:/during your turn/i);
        assert.equal(/replace one of your Attack-action attacks/.test(result),ed==="2024"&&level>=5);
        await defenderSheet.locator(selector("deflect")).click();
        assert.match(await defenderSheet.locator("#toast").textContent(),/attack roll.*another creature.*within 5 feet.*Reaction/is);
        assert.equal(await defenderSheet.locator(selector("mending")).count(),ed==="2014"?1:0);
      }
      await defenderSheet.close();
      console.log("PASS Steel Defender card rolls use exact edition command timing and level-5 options");
    }
    {
      const cannonSheet=await browser.newPage();
      await cannonSheet.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      cannonSheet.setDefaultTimeout(8000);
      await cannonSheet.goto(`http://127.0.0.1:${server.address().port}/#roster`);
      const effects=await cannonSheet.evaluate(()=>{
        const make=(ed,level,type,subclass="Artillerist")=>{
          const c=pcEnsure(generateCharacter({seed:"CANNON-"+ed+level+type,ed,cls:"Artificer",race:"Human",bg:"Sage",subclass,level}));
          c.scores.int=8;c.choices={"Eldritch Cannon":[type]};pcRecompute(c);return c;
        };
        const a=make("2014",9,"Flamethrower"), b=make("2024",9,"Flamethrower");
        const opts=c=>artilleristCannonRollOptions(c).map(([id])=>id);
        const burn=actRun(a,"Roll Eldritch Cannon","flame"), old=actRun(a,"Roll Eldritch Cannon","detonate"), now=actRun(b,"Roll Eldritch Cannon","detonate");
        const legacyProtector=actRun(make("2014",9,"Protector"),"Roll Eldritch Cannon","protect");
        const revisedProtector=actRun(make("2024",9,"Protector"),"Roll Eldritch Cannon","protect");
        const capped=make("2024",15,"Flamethrower");
        const lv3=make("2024",3,"Force Ballista");
        return {burn:[burn.expr,burn.save,burn.dc],expectedDC:8+a.prof+a.mods.int, old:[old.expr,old.desc],now:[now.expr,now.desc],
          legacyProtector:legacyProtector.msg,revisedProtector:revisedProtector.msg,
          early:opts(lv3),advanced:opts(capped),wrong:opts(make("2024",9,"Protector","Battle Smith")),
          invalid:actRun(lv3,"Roll Eldritch Cannon","detonate")};
      });
      assert.deepEqual(effects.burn,["3d8","dex",effects.expectedDC]);
      assert.equal(effects.old[0],"3d8");assert.match(effects.old[1],/Use an action/);
      assert.equal(effects.now[0],"3d10");assert.match(effects.now[1],/React when the cannon takes damage/);
      assert.match(effects.legacyProtector,/1d8\+1/);assert.match(effects.revisedProtector,/2d8\+1/);
      assert.deepEqual(effects.early,["ballistaAttack","ballistaDamage"]);
      assert.deepEqual(effects.advanced,["flame","ballistaAttack","ballistaDamage","protect","detonate"]);
      assert.deepEqual(effects.wrong,[]);assert.match(effects.invalid,/unavailable/i);
      await cannonSheet.evaluate(()=>{
        const c=pcEnsure(generateCharacter({seed:"CANNON-CONTROL-UI",ed:"2024",cls:"Artificer",race:"Human",bg:"Sage",subclass:"Artillerist",level:3}));
        c.choices={"Eldritch Cannon":["Force Ballista"]};PCS.roster.push(c);RC.id=c.id;pcShow("sheet");document.querySelector("#forgeBox").open=false;renderRosterMain();
      });
      await cannonSheet.locator('[data-actsel="Roll Eldritch Cannon"]').selectOption("ballistaAttack");
      await cannonSheet.locator('[data-act="Roll Eldritch Cannon"]').click();
      assert.match(await cannonSheet.locator("#toast").textContent(),/Force Ballista.*ranged spell attack.*120 feet/is);
      const create='[data-act="Create Eldritch Cannon"]', remove='[data-act="Remove tracked Eldritch Cannon"]';
      await cannonSheet.locator(create).click();
      await cannonSheet.locator(remove).waitFor();
      assert.match(await cannonSheet.locator('#toast').textContent(),/created: AC 18, 15 maximum HP/);
      assert.equal(await cannonSheet.locator(create).count(),0);
      const cannonHP=cannonSheet.getByRole("spinbutton",{name:"Cannon 1 current HP"});
      assert.equal(await cannonHP.inputValue(),"15");
      await cannonHP.fill("9");await cannonHP.press("Tab");
      await cannonSheet.locator('#toast').filter({hasText:/at 9 \/ 15 HP/}).waitFor();
      await cannonSheet.reload({waitUntil:"commit"});
      await cannonSheet.locator(remove).waitFor({timeout:20000});
      assert.equal(await cannonHP.inputValue(),"9");
      await cannonHP.fill("16");await cannonHP.press("Tab");
      await cannonSheet.locator('#toast').filter({hasText:/whole HP value/}).waitFor();
      assert.equal(await cannonHP.inputValue(),"9");
      await cannonHP.fill("0");await cannonHP.press("Tab");
      await cannonSheet.locator('#toast').filter({hasText:/vanished at 0 HP/}).waitFor();
      assert.equal(await cannonHP.count(),0);
      await cannonSheet.locator(create).waitFor();
      assert.match(await cannonSheet.locator('[data-actsel="Create Eldritch Cannon"]').textContent(),/spend/i);

      const tracking=await cannonSheet.evaluate(()=>{
        const make=(ed,level)=>pcEnsure(generateCharacter({seed:"TRACK-CANNON-"+ed+level,ed,cls:"Artificer",
          race:"Human",bg:"Sage",subclass:"Artillerist",level}));
        return ["2014","2024"].map(ed=>{
          const c=make(ed,15), pick=type=>artilleristCreateCannonOptions(c).find(([id])=>JSON.parse(id)[0]===type)?.[0];
          const first=pick("Protector"), paid=()=>pick("Force Ballista");
          actRun(c,"Create Eldritch Cannon",first);
          const rejected=artilleristCreateCannon(c,first);
          const slot=JSON.parse(paid())[1];
          actRun(c,"Create Eldritch Cannon",paid());
          const count=artilleristTrackedCannons(c).length, atCap=artilleristCreateCannonOptions(c).length;
          const rollEffects=artilleristCannonRollOptions(c).map(([id])=>JSON.parse(id)[1]);
          const [a,b]=artilleristTrackedCannons(c);
          actRun(c,"Remove tracked Eldritch Cannon",a.id);
          const retained=artilleristTrackedCannons(c)[0]?.id===b.id;
          pcRest(c,"short");
          const short=[artilleristTrackedCannons(c).length,c.used.artilleristFreeCannon,c.used[slot]];
          pcRest(c,"long");
          const long=[artilleristTrackedCannons(c).length,c.used.artilleristFreeCannon,c.used[slot]];
          actRun(c,"Create Eldritch Cannon",pick("Flamethrower"));
          c.artilleristCannons.owner="another-character";
          pcRecompute(c);
          return {rejected,count,atCap,rollEffects,retained,short,long,foreign:!!c.artilleristCannons};
        });
      });
      for(const entry of tracking){
        assert.match(entry.rejected,/unavailable/);assert.equal(entry.count,2);assert.equal(entry.atCap,0);
        assert.deepEqual(entry.rollEffects,["protect","detonate","ballistaAttack","ballistaDamage","detonate"]);
        assert.equal(entry.retained,true);assert.deepEqual(entry.short,[1,1,1]);assert.deepEqual(entry.long,[0,0,0]);
        assert.equal(entry.foreign,false);
      }
      await cannonSheet.close();
      console.log("PASS Artillerist cannon rolls respect edition, model, and level");
    }
    {
      const toolSheet=await browser.newPage();
      await toolSheet.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      await toolSheet.goto(`http://127.0.0.1:${server.address().port}/#roster`);
      const tools=await toolSheet.evaluate(()=>{
        const make=(ed,subclass,level=3)=>pcEnsure(generateCharacter({seed:"TOOLS-"+ed+subclass+level,ed,cls:"Artificer",
          race:"Human",bg:"Sage",subclass,level}));
        const legacy=make("2014","Alchemist"), revised=make("2024","Alchemist");
        const good=c=>profInfo(c).tools.filter(t=>t.endsWith("("+c.subclass+")"));
        const first=[good(legacy),good(revised)];
        revised.toolsChosen="Alchemist’s supplies; Herbalism kit, Smith's tools";
        const state=artificerSpecialistTools(revised,profInfo(revised,true).tools);
        revised.choices={...(revised.choices||{}),[state.key]:["Woodcarver's tools","Woodcarver's tools","Smith's tools","Calligrapher's supplies","Cook's utensils"]};
        const replacements=good(revised);
        revised.subclass="Cartographer";
        const changed=good(revised), pre=good(make("2024","Artillerist",2));
        const arm=make("2024","Armorer"),smith=make("2014","Battle Smith"),cannon=make("2014","Artillerist");
        arm.toolsChosen="Smith’s tools";
        const armState=artificerSpecialistTools(arm,profInfo(arm,true).tools);
        PCS.roster.push(arm);RC.id=arm.id;pcShow("sheet");document.querySelector("#forgeBox").open=false;renderRosterMain();
        return {first,n:state.n,allowed:state.available,replacements,changed,pre,smith:good(smith),cannon:good(cannon),key:armState.key};
      });
      assert.deepEqual(tools.first,[["Alchemist's supplies (Alchemist)"],["Alchemist's supplies (Alchemist)","Herbalism kit (Alchemist)"]]);
      assert.equal(tools.n,2);assert.ok(!tools.allowed.includes("Smith's tools")&&!tools.allowed.includes("Alchemist's supplies"));
      assert.deepEqual(tools.replacements,["Woodcarver's tools (Alchemist)","Cook's utensils (Alchemist)"]);
      assert.deepEqual(tools.changed,["Cartographer's tools (Cartographer)"]);
      assert.deepEqual(tools.pre,[]);assert.deepEqual(tools.smith,["Smith's tools (Battle Smith)"]);
      assert.deepEqual(tools.cannon,["Woodcarver's tools (Artillerist)"]);
      const selector='[data-choice="'+tools.key+'"]';
      await toolSheet.locator(selector).selectOption("Potter's tools");
      await toolSheet.getByText("Potter's tools (Armorer)",{exact:false}).first().waitFor();
      await toolSheet.reload({waitUntil:"commit"});
      await toolSheet.getByText("Potter's tools (Armorer)",{exact:false}).first().waitFor({timeout:20000});
      await toolSheet.close();
      console.log("PASS exact Artificer specialist tools and nonduplicating replacement choices");
    }
    {
      const expertiseSheet=await browser.newPage();
      await expertiseSheet.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      await expertiseSheet.goto(`http://127.0.0.1:${server.address().port}/#roster`);
      const t=await expertiseSheet.evaluate(()=>{
        const build=(ed,level)=>pcEnsure(generateCharacter({seed:"EXPERT-TOOL-"+ed+level,ed,cls:"Artificer",race:"Human",bg:"Sage",subclass:"Armorer",level}));
        const c=build("2014",6);
        c.scores.int=16;c.toolsChosen="Potter’s tools, Thieves' tools";pcRecompute(c);
        const key=JSON.stringify(["Tinker's tools","int"]), weapon=JSON.stringify(["Longsword","int"]);
        const options=artificerToolExpertiseOptions(c).map(([id])=>JSON.parse(id)[0]);
        const value=artificerRollToolExpertise(c,weapon),random=Math.random;
        let outcome;
        try{Math.random=()=>0.45;outcome=artificerRollToolExpertise(c,key);}finally{Math.random=random;}
        const multiclass=ed=>{
          const next=pcEnsure(generateCharacter({seed:"MCTOOL"+ed,ed,cls:"Fighter",race:"Human",bg:"Sage",level:2}));
          next.multi=[{cls:"Artificer",lv:6,subclass:"Armorer"}];pcRecompute(next);return next;
        };
        const multi=multiclass("2014");
        const classTools=character=>{const known=artificerKnownToolNames({},profInfo(character).tools);return ["thieves' tools","tinker's tools"].filter(x=>known.has(x));};
        const revisedTools=[classTools(build("2024",6)),classTools(multiclass("2024"))];
        PCS.roster.push(c);RC.id=c.id;pcShow("sheet");document.querySelector("#forgeBox").open=false;renderRosterMain();
        return {key,outcome,expected:10+c.mods.int+2*c.prof,options:[...new Set(options)],value,
          oldBelow:artificerToolExpertiseOptions(build("2014",5)).length,revised:artificerToolExpertiseOptions(build("2024",6)).length,
          multi:artificerToolExpertiseOptions(multi).some(([id])=>id===key),revisedTools};
      });
      assert.match(t.outcome,new RegExp(": "+t.expected+" .*double proficiency"));
      assert.match(t.value,/choose a proficient tool/i);assert.equal(t.oldBelow,0);assert.equal(t.revised,0);assert.equal(t.multi,true);
      assert.deepEqual(t.revisedTools,[["thieves' tools","tinker's tools"],["tinker's tools"]]);
      assert.ok(["Tinker's tools","Thieves' tools","Potter's tools","Smith's tools"].every(x=>t.options.includes(x)));
      await expertiseSheet.locator('[data-actsel="Tool Expertise"]').selectOption(t.key);
      await expertiseSheet.locator('[data-act="Tool Expertise"]').click();
      assert.match(await expertiseSheet.locator("#toast").textContent(),/Tool Expertise.*Tinker.s tools.*double proficiency/s);
      await expertiseSheet.close();
      console.log("PASS legacy Artificer Tool Expertise rolls and starting/multiclass tools");
    }
    {
      const giantSheet=await browser.newPage();
      await giantSheet.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      giantSheet.setDefaultTimeout(8000);
      await giantSheet.goto(`http://127.0.0.1:${server.address().port}/#roster`);
      for(const level of [3,15]){
        await giantSheet.evaluate(level=>{
          const c=pcEnsure(generateCharacter({seed:"GIANT-STATURE-"+level,ed:"2024",cls:"Artificer",race:"Human",bg:"Sage",subclass:"Armorer",level}));
          c.scores.int=8;c.choices={"Armor Model":["Dreadnaught"]};c.kitMoved=true;
          const armor=eqGear("2024","Leather Armor");c.inv=[{id:"armor",ref:armor.id,n:armor.n,qty:1,eq:true}];
          PCS.roster.push(c);RC.id=c.id;pcShow("sheet");document.querySelector("#forgeBox").open=false;renderRosterMain();
        },level);
        const name="Dreadnaught Giant Stature",act=giantSheet.locator(`#rcAbl button.btn[data-act="${name}"]`),sel=giantSheet.locator(`[data-actsel="${name}"]`);
        assert.equal(await act.count(),0);
        await giantSheet.locator('[data-act="Convert Arcane Armor"]').click();
        assert.equal(await sel.locator('option[value="Huge"]').count(),level===15?1:0);
        await sel.selectOption(level===15?"Huge":"Large");await act.click();
        const stats=()=>giantSheet.evaluate(()=>{
          const c=rosterCur(),st=armorerGiantStature(c);
          return {size:characterSpeciesSize(c),reach:st?.reach||0,spent:c.used.armorerGiantStature||0,
            check:rollState(c,"check","str").adv.includes("Dreadnaught Giant Stature"),
            save:rollState(c,"save","str").adv.includes("Dreadnaught Giant Stature"),
            attack:c.attacks.find(x=>x.name==="Force Demolisher")?.alt||""};
        });
        const st=await stats(),perfected=level===15;
        assert.deepEqual([st.size,st.reach,st.spent,st.check,st.save],[perfected?"Huge":"Large",perfected?10:5,1,perfected,perfected]);
        assert.ok(st.attack.includes("+"+(perfected?10:5)+" feet reach"));
        await giantSheet.locator('[data-rinv="eq"][data-iid="armor"]').click();
        assert.equal((await stats()).reach,0);assert.equal((await stats()).spent,1);
        await giantSheet.locator('[data-rinv="eq"][data-iid="armor"]').click();
        assert.ok(await act.isDisabled());
        await giantSheet.locator('[data-rest="long"]').click();assert.equal((await stats()).spent,0);
        await sel.selectOption("same");await act.click();assert.equal((await stats()).size,"Medium");
        await act.click();assert.equal((await stats()).reach,0);
      }
      await giantSheet.close();
      console.log("PASS Dreadnaught Giant Stature size, reach, rest recovery, and Strength gates");
    }
    {
      const elixirSheet=await browser.newPage();
      await elixirSheet.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      elixirSheet.setDefaultTimeout(8000);
      await elixirSheet.goto(`http://127.0.0.1:${server.address().port}/#roster`);
      const t=await elixirSheet.evaluate(()=>{
        const make=(ed,level,subclass="Alchemist")=>{
          const c=pcEnsure(generateCharacter({seed:"ELIXIR-"+ed+level,ed,cls:"Artificer",race:"Human",bg:"Sage",subclass,level}));
          c.scores.int=16;pcRecompute(c);return c;
        };
        const find=c=>pcResources(c).find(r=>r.key==="alchemistElixirs");
        const caseAt=(ed,l)=>{
          const c=make(ed,l), table=alchemistElixirTable(c,alchemistElixirOwner(c));
          const first=actRun(c,"Roll Experimental Elixirs");
          const depleted=!resLeft(c,find(c)),blocked=actRun(c,"Roll Experimental Elixirs");
          pcRest(c,"short");const afterShort=resLeft(c,find(c)),saved=alchemistTrackedElixirs(c).length;
          pcRest(c,"long");const afterLong=resLeft(c,find(c)),expired=alchemistTrackedElixirs(c).length;
          return {count:first.split("; ").length,table,depleted,blocked,afterShort,afterLong,saved,expired};
        };
        return {old:[3,5,6,9,15].map(l=>caseAt("2014",l)),now:[3,5,9,15].map(l=>caseAt("2024",l)),
          wrong:!!find(make("2024",9,"Battle Smith"))};
      });
      assert.deepEqual(t.old.map(x=>x.count),[1,1,2,2,3]);assert.deepEqual(t.now.map(x=>x.count),[2,3,4,5]);
      assert.ok([...t.old,...t.now].every(x=>x.depleted&&/not enough/i.test(x.blocked)&&x.afterShort===0&&x.afterLong===1&&x.saved===x.count&&x.expired===0));
      assert.match(t.old[4].table[0],/2d4\+3/);assert.match(t.old[4].table[5],/Alter Self/);
      assert.match(t.now[2].table[0],/3d8\+3/);assert.match(t.now[3].table[0],/4d8\+3/);
      assert.match(t.now[3].table[1],/20 feet/);assert.match(t.now[3].table[2],/8 hours/);
      assert.match(t.now[3].table[3],/1 hour/);assert.match(t.now[3].table[4],/30 feet/);
      assert.match(t.now[3].table[5],/first five/);assert.equal(t.wrong,false);
      await elixirSheet.evaluate(()=>{
        const c=pcEnsure(generateCharacter({seed:"ELIXIR-SHEET",ed:"2024",cls:"Artificer",race:"Human",bg:"Sage",subclass:"Alchemist",level:3}));
        PCS.roster.push(c);RC.id=c.id;pcShow("sheet");document.querySelector("#forgeBox").open=false;renderRosterMain();
      });
      const button=elixirSheet.locator('[data-act="Roll Experimental Elixirs"]');
      await button.click();assert.match(await elixirSheet.locator("#toast").textContent(),/Experimental Elixirs.*Vials recorded/is);
      assert.ok(await button.isDisabled());
      const brew='[data-act="Brew another Experimental Elixir"]', remove='[data-act="Remove Experimental Elixir"]';
      await elixirSheet.locator(brew).click();
      assert.match(await elixirSheet.locator("#toast").textContent(),/Elixir recorded.*Healing/is);
      const used=await elixirSheet.evaluate(()=>({slots:rosterCur().used.slot1,ids:alchemistTrackedElixirs(rosterCur()).map(x=>x.id)}));
      assert.equal(used.slots,1);assert.equal(used.ids.length,3);
      await elixirSheet.reload({waitUntil:"commit"});
      await elixirSheet.locator(remove).waitFor({timeout:20000});
      assert.equal(await elixirSheet.locator('[data-actsel="Remove Experimental Elixir"] option').count(),3);
      await elixirSheet.locator(remove).click();
      assert.deepEqual(await elixirSheet.evaluate(()=>alchemistTrackedElixirs(rosterCur()).map(x=>x.id)),used.ids.slice(1));
      const choice=await elixirSheet.evaluate(()=>{
        const build=ed=>pcEnsure(generateCharacter({seed:"ELIXIR-SIX-"+ed,ed,cls:"Artificer",race:"Human",bg:"Sage",subclass:"Alchemist",level:3}));
        return ["2014","2024"].map(ed=>{
          const c=build(ed),backup=Math.random;
          try{Math.random=()=>0.999;actRun(c,"Roll Experimental Elixirs");}finally{Math.random=backup;}
          const before=alchemistTrackedElixirs(c).map(x=>x.effect),pick=alchemistChooseElixirOptions(c);
          if(pick.length)actRun(c,"Choose a rolled Elixir effect",pick[0][0]);
          return [before,pick.length,alchemistTrackedElixirs(c).map(x=>x.effect)];
        });
      });
      assert.deepEqual(choice,[[[6],0,[6]],[[6,6],10,[1,6]]]);
      const outcomes=await elixirSheet.evaluate(()=>{
        const samples=[["2014",9],["2024",9],["2024",15]];
        return samples.map(([ed,level])=>{
          const c=pcEnsure(generateCharacter({seed:"ELIXIR-DRINK-"+ed+level,ed,cls:"Artificer",race:"Human",bg:"Sage",subclass:"Alchemist",level}));
          c.scores.int=16;pcRecompute(c);c.hpCur=c.hp-5;c.hpTemp=2;
          alchemistAddElixirs(c,alchemistElixirOwner(c),[1,2,6]);
          const [first,second]=alchemistTrackedElixirs(c);
          const before=[c.hpCur,c.hpTemp], eligible=alchemistDrinkElixirOptions(c).map(([id])=>id);
          const random=Math.random;
          try{
            Math.random=()=>0;
            const note=actRun(c,"Drink or administer Experimental Elixir",first.id);
            const repeated=alchemistDrinkElixir(c,first.id);
            return {note,repeated,before,after:[c.hpCur,c.hpTemp],count:alchemistTrackedElixirs(c).length,retained:alchemistTrackedElixirs(c)[0].id===second.id,choices:eligible.length};
          }finally{Math.random=random;}
        });
      });
      assert.match(outcomes[0].note,/2d4\+3.*restore 5 HP.*2d6\+3.*5 temporary HP/is);
      assert.match(outcomes[1].note,/3d8\+3.*restore 6 HP/is);
      assert.match(outcomes[2].note,/4d8\+3.*restore 7 HP/is);
      assert.ok(outcomes.slice(1).every(o=>!/Restorative Reagents/.test(o.note)));
      for(const o of outcomes){assert.deepEqual(o.before,o.after);assert.equal(o.count,2);assert.ok(o.retained);assert.match(o.repeated,/confirm the drinker first/i);}
      assert.deepEqual(outcomes.map(o=>o.choices),[3,2,2]);
      const drink="Drink or administer Experimental Elixir";
      await elixirSheet.locator('[data-actsel="'+drink+'"]').selectOption(used.ids[2]);
      await elixirSheet.locator('[data-act="'+drink+'"]').click();
      assert.match(await elixirSheet.locator("#toast").textContent(),/Vial consumed.*Healing.*No character sheet effects were applied/s);
      assert.deepEqual(await elixirSheet.evaluate(()=>alchemistTrackedElixirs(rosterCur()).map(x=>x.id)),[used.ids[1]]);
      await elixirSheet.close();
      console.log("PASS Alchemist free and funded elixirs, exact effects, persistence, and expiration");
    }
    {
      const cartographer=await browser.newPage();
      await cartographer.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      cartographer.setDefaultTimeout(8000);
      await cartographer.goto(`http://127.0.0.1:${server.address().port}/#roster`);
      const id=await cartographer.evaluate(()=>{
        const c=pcEnsure(generateCharacter({seed:"ATLAS-SHEET",ed:"2024",cls:"Artificer",race:"Human",bg:"Sage",subclass:"Cartographer",level:9}));
        c.scores.int=14;c.speed=31;c.speedManual=true;c.kitMoved=true;
        PCS.roster.push(c);RC.id=c.id;pcShow("sheet");document.querySelector("#forgeBox").open=false;renderRosterMain();pcPersist();return c.id;
      });
      const act=name=>cartographer.locator(`#rcAbl [data-act="${name}"]`), select=name=>cartographer.locator(`#rcAbl [data-actsel="${name}"]`);
      const atlas="Record Adventurer’s Atlas",move="Mapping Magic teleport";
      assert.deepEqual(await select(atlas).locator("option").evaluateAll(x=>x.map(e=>e.value)),["2:self","2:other","3:self","3:other"]);
      assert.deepEqual(await select(move).locator("option").evaluateAll(x=>x.map(e=>e.value)),["near"]);
      await select(atlas).selectOption("3:self");await act(atlas).click();
      assert.ok(await act(atlas).isDisabled());
      await select(move).selectOption("holder");await act(move).click();
      assert.match(await cartographer.locator("#toast").textContent(),/Spend 15 feet.*within 5 feet.*within 30 feet/i);
      await cartographer.locator('#ruSheetSummary [data-ru-initiative]').click();
      assert.match(await cartographer.evaluate(()=>rosterCur().rollLog[0].note),/Adventurer’s Atlas: \+[1-4]/);
      await act("Put away your Atlas map").click();
      await cartographer.locator('#ruSheetSummary [data-ru-initiative]').click();
      assert.doesNotMatch(await cartographer.evaluate(()=>rosterCur().rollLog[0].note),/Adventurer’s Atlas/);
      await act("Record carrying your Atlas map").click();
      await cartographer.reload({waitUntil:"domcontentloaded"});
      await cartographer.waitForFunction(id=>typeof rosterCur==="function"&&rosterCur()?.id===id,id);
      assert.equal(await cartographer.evaluate(()=>cartographerAtlasActive(rosterCur()).carrying),true);
      const controls=await cartographer.evaluate(()=>{
        const c=rosterCur();c.speed=0;const zero=cartographerMovementOptions(c).length;
        c.speed=1;const one=cartographerMovementCost(c);c.speed=31;
        const asOther=generateCharacter({seed:"NOT-ATLAS",ed:"2024",cls:"Artificer",race:"Human",bg:"Sage",subclass:"Battle Smith",level:9});
        const notMine=!!cartographerAtlasActive({...asOther,cartographerAtlas:c.cartographerAtlas});
        const genius=actRun(c,"Flash of Genius");
        pcRest(c,"long");cartographerRecordAtlas(c,"2:other");
        const assigned=pcAbilities(c).some(x=>x.name==="Record carrying your Atlas map");
        c.death={dead:true};companionOnOwnerDeath(c);
        return {zero,one,notMine,genius,assigned,cleared:!c.cartographerAtlas};
      });
      assert.deepEqual([controls.zero,controls.one,controls.notMine,controls.assigned,controls.cleared],[0,0,false,false,true]);
      assert.match(controls.genius,/Ingenious Movement.*within 30 feet.*teleport up to 30 feet/i);
      await cartographer.close();
      console.log("PASS Cartographer atlas ownership, initiative dice, movement rules, and expiry");
    }
    {
      const haven=await browser.newPage();
      await haven.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      haven.setDefaultTimeout(8000);
      await haven.goto(`http://127.0.0.1:${server.address().port}/#roster`);
      const id=await haven.evaluate(()=>{
        const c=pcEnsure(generateCharacter({seed:"CARTO-SAFE-HAVEN",ed:"2024",cls:"Artificer",race:"Human",bg:"Sage",subclass:"Cartographer",level:15}));
        c.kitMoved=true;c.hpCur=c.hp;c.speed=30;cartographerRecordAtlas(c,"2:self");
        PCS.roster.push(c);RC.id=c.id;pcShow("sheet");document.querySelector("#forgeBox").open=false;renderRosterMain();pcPersist();return c.id;
      });
      const use=haven.locator('[data-act="Safe Haven (your Atlas map)"]');
      assert.equal(await use.count(),0);
      await haven.evaluate(()=>{const c=rosterCur();c.hpCur=0;c.death={s:0,f:0};c.conds={unconscious:true};c.condAuto=true;renderRosterMain();});
      await use.click();
      const state=()=>haven.evaluate(()=>{
        const c=rosterCur(),a=cartographerAtlasActive(c);
        return [c.hpCur,a?.count,a?.self,a?.carrying,condOn(c,"unconscious"),cartographerMovementOptions(c).some(([id])=>id==="holder")];
      });
      assert.deepEqual(await state(),[30,1,false,false,false,true]);assert.equal(await use.count(),0);
      assert.match(await haven.locator("#toast").textContent(),/map vanishes.*HP now 30.*Teleport/is);
      await haven.reload({waitUntil:"commit"});
      await haven.waitForFunction(id=>typeof rosterCur==="function"&&rosterCur()?.id===id,id);
      assert.deepEqual(await state(),[30,1,false,false,false,true]);
      assert.deepEqual(await haven.evaluate(()=>{
        const c=rosterCur();c.hpCur=0;const noMap=cartographerSafeHavenOptions(c).length;
        cartographerRecordAtlas(c,"2:self");c.death={dead:true,f:3};const dead=cartographerSafeHavenOptions(c).length;
        return [noMap,dead];
      }),[0,0]);
      await haven.close();
      console.log("PASS Cartographer Safe Haven consumes only the carried map on a qualifying drop");
    }
    const invocationLifecycleAudit=await page.evaluate(()=>{
      const w=pcEnsure(generateCharacter({seed:"WAR-REMAIN",ed:"2024",cls:"Warlock",level:9,race:"Human",bg:"Sage",subclass:"none"}));
      w.choices={"Eldritch Invocations":["chain","investment","depths","vigor","armor","shadows","leap"],"Chain Master Movement":["Fly 40 feet"]};syncGrantedSpells(w);
      const resources=pcResources(w),keys=resources.filter(x=>x.key.startsWith("invocation:")).map(x=>x.key);
      const depth=resources.find(x=>x.key==="invocation:depths"),max=depth.max;
      const moves=pcSpeed(w).other.join(" ");
      const valid=invocationEligible(w,"investment");
      w.choices["Eldritch Invocations"]=w.choices["Eldritch Invocations"].filter(x=>x!=="chain");syncGrantedSpells(w);
      const removed=!invocationEligible(w,"investment"),noFamiliar=!pcResources(w).some(x=>x.key==="pactChainFamiliar");
      const old=pcEnsure(generateCharacter({seed:"WAR-OLD",ed:"2014",cls:"Warlock",level:9,race:"Human",bg:"Sage",subclass:"none"}));old.choices={"Eldritch Invocations":["shadows","depths","vigor"]};syncGrantedSpells(old);
      return {keys,max,moves,valid,removed,noFamiliar,oldKeys:pcResources(old).map(x=>x.key)};
    });
    assert.ok(["invocation:depths","invocation:vigor","invocation:armor","invocation:shadows","invocation:leap"].every(k=>invocationLifecycleAudit.keys.includes(k)));
    assert.equal(invocationLifecycleAudit.max,1);assert.match(invocationLifecycleAudit.moves,/Breathe underwater/);
    assert.deepEqual([invocationLifecycleAudit.valid,invocationLifecycleAudit.removed,invocationLifecycleAudit.noFamiliar],[true,true,true]);
    /* Gift of the Depths is a 2014 Tasha's invocation too (2026-12-17); One with Shadows is still 2024 only */
    assert.ok(invocationLifecycleAudit.oldKeys.includes("invocation:depths")&&!invocationLifecycleAudit.oldKeys.includes("invocation:shadows"));
    const subclassOwnerAudit=await page.evaluate(()=>{
      const make=(ed,cls,level,subclass,multi=[])=>pcEnsure(generateCharacter({seed:"SUBOWNER",ed,cls,level,subclass,race:"Human",bg:"Sage",multi}));
      const c=make("2024","Wizard",10,"Evoker",[{cls:"Fighter",lv:3,subclass:"Battle Master"}]);
      const before=c.feats.filter(f=>f.mcsub==="Battle Master").map(f=>f.f),pool=pcResources(c).find(r=>r.key===subAblKey("Combat Superiority"));
      const selection=CHOICES["Combat Superiority"].n(c),desc=featDesc("Combat Superiority",c,c.feats.find(f=>f.mcsub==="Battle Master"&&f.f==="Combat Superiority"));
      pcSubSync(c);const synced=c.feats.filter(f=>f.mcsub==="Battle Master").map(f=>f.f);
      c.multi[0].subclass="Champion";pcSubSync(c);
      const stale=c.feats.some(f=>f.mcsub==="Battle Master"),crit=subBonusOf(c).crit;
      const p=make("2024","Cleric",1,"Life Domain");
      const premature=p.feats.filter(f=>f.subOwner).length;
      const m=make("2024","Fighter",5,"Champion",[{cls:"Sorcerer",lv:3,subclass:"Draconic Sorcery"}]);
      const hp=m.subHp;const i=make("2024","Wizard",2,"none",[{cls:"Ranger",lv:7,subclass:"Gloom Stalker"}]);
      const saves=[...i.saves];pcSubNumbers(i);pcSubNumbers(i);
      return {before,synced,pool:pool?.max,selection,desc,stale,crit,premature,hp,saves,after:i.saves};
    });
    assert.deepEqual(subclassOwnerAudit.synced,subclassOwnerAudit.before);assert.equal(subclassOwnerAudit.pool,4);assert.equal(subclassOwnerAudit.selection,3);
    assert.ok(subclassOwnerAudit.desc.length>20);assert.equal(subclassOwnerAudit.stale,false);assert.equal(subclassOwnerAudit.crit,19);assert.equal(subclassOwnerAudit.premature,0);assert.equal(subclassOwnerAudit.hp,3);assert.deepEqual(subclassOwnerAudit.saves,subclassOwnerAudit.after);
    const subclassSpellAudit=await page.evaluate(()=>{
      const make=(ed,cls,level,subclass)=>pcEnsure(generateCharacter({seed:"SUBSPELL",ed,cls,level,subclass,race:"Human",bg:"Sage"}));
      const f=make("2014","Warlock",5,"The Fiend"),r=make("2024","Warlock",5,"Fiend Patron");
      const options=pcSpellPool(f,"2014").map(s=>s.n),legacyAuto=isPrep(f,"Fireball","2014"),revisedAuto=isPrep(r,"Fireball","2024");
      const soul=make("2014","Sorcerer",5,"Divine Soul"),soulOptions=pcSpellPool(soul,"2014").map(s=>s.n);
      const ranger=make("2014","Ranger",5,"Gloom Stalker"),rangerSpells=ranger.prepared.filter(p=>p.sources?.some(x=>x.name==="Gloom Stalker")).map(p=>p.n);
      const gen=make("2014","Warlock",17,"The Genie");gen.choices={"Genie's Vessel":["Efreeti"]};syncGrantedSpells(gen);
      const genieFire=legacySubclassOption(gen,"2014","Warlock",spellOf("2014","Fireball")),wish=CHOICES["Mystic Arcanum 9"].opts(gen).some(x=>x[0]==="Wish");
      const compatibility=subclassList("2024","Cleric").map(x=>x[0]),tempest=make("2024","Cleric",3,"Tempest Domain");
      const hasEarly=tempest.feats.some(x=>x.subOwner&&x.l<3),thunder=isPrep(tempest,"Thunderwave","2024");
      const legacyReplaced=subclassList("2024","Sorcerer").some(x=>x[0]==="Aberrant Mind");
      return {fire:options.includes("Fireball"),legacyAuto,revisedAuto,cleric:soulOptions.includes("Bless"),rangerSpells,genieFire,wish,compatibility,hasEarly,thunder,legacyReplaced};
    });
    assert.deepEqual([subclassSpellAudit.fire,subclassSpellAudit.legacyAuto,subclassSpellAudit.revisedAuto,subclassSpellAudit.cleric,subclassSpellAudit.genieFire,subclassSpellAudit.wish],[true,false,true,true,true,true]);
    assert.deepEqual(subclassSpellAudit.rangerSpells.sort(),["Disguise Self","Rope Trick"]);
    assert.ok(subclassSpellAudit.compatibility.includes("Tempest Domain"));assert.deepEqual([subclassSpellAudit.hasEarly,subclassSpellAudit.thunder,subclassSpellAudit.legacyReplaced],[false,true,false]);
    const srdSubclassAudit=await page.evaluate(()=>{
      const names=["Path of the Berserker","College of Lore","Life Domain","Circle of the Land","Champion","Warrior of the Open Hand","Oath of Devotion","Hunter","Thief","Draconic Sorcery","Fiend Patron","Evoker"];
      const owners=["Barbarian","Bard","Cleric","Druid","Fighter","Monk","Paladin","Ranger","Rogue","Sorcerer","Warlock","Wizard"];
      let builds=0,rows=0;const errors=[];
      for(let k=0;k<names.length;k++){
        const feats=subclassFeatureRows("2024",owners[k],names[k]);rows+=feats.length;
        if(!feats.every(f=>f.source==="srd52"&&f.sourceId&&f.page&&f.d.length>20))errors.push(names[k]+": source");
        for(let lv=1;lv<=20;lv++){
          const c=pcEnsure(generateCharacter({seed:"SRD-SUB",ed:"2024",cls:owners[k],level:lv,subclass:names[k],race:"Human",bg:"Sage"}));builds++;
          const expected=feats.filter(f=>lv>=3&&f.l<=lv).map(f=>f.n).sort(),actual=c.feats.filter(f=>f.subOwner===owners[k]).map(f=>f.f).sort();
          if(JSON.stringify(expected)!==JSON.stringify(actual))errors.push(names[k]+" "+lv+": progression");
        }
      }
      const make=(cls,lv,sub)=>pcEnsure(generateCharacter({seed:"SRD-SUB-OPS",ed:"2024",cls,level:lv,subclass:sub,race:"Human",bg:"Sage"}));
      const bard=make("Bard",6,"College of Lore");bard.choices={"Lore Bonus Proficiencies":CHOICES["Lore Bonus Proficiencies"].opts(bard).slice(0,3).map(x=>x[0]),"Magical Discoveries":["Bless","Fireball"]};syncGrantedSpells(bard);pcRecompute(bard);
      const keepLeak=bard.skills.filter(s=>s.loreGranted&&pcKeep(bard).keepSkills.includes(s.s)).length;const skills=bard.skills.filter(s=>s.loreGranted).length,spells=bard.prepared.filter(p=>p.sources?.some(x=>x.feature==="Magical Discoveries")).map(p=>p.n).sort();
      const land=make("Druid",10,"Circle of the Land");land.choices={"Circle of the Land Spells":["Arid"]};syncGrantedSpells(land);const pool=pcResources(land).filter(r=>r.key==="landFreeCast").map(r=>r.max);
      const sorc=make("Sorcerer",18,"Draconic Sorcery");sorc.choices={"Elemental Affinity":["fire"]};syncGrantedSpells(sorc);
      const dragon=pcResources(sorc).some(r=>r.key==="dragonCompanion"&&r.max===1),affinity=pcFx(sorc).res.has("fire");
      const thief=make("Rogue",13,"Thief"),fiend=make("Warlock",10,"Fiend Patron");
      return {builds,rows,errors,skills,keepLeak,spells,pool,ward:pcFx(land).res.has("fire"),dragon,affinity,limit:artificerAttunementLimit(thief),force:ACT["Fiendish Resilience"].choices(fiend).some(x=>x[0]==="force")};
    });
    assert.equal(srdSubclassAudit.builds,240);assert.equal(srdSubclassAudit.rows,58);assert.deepEqual(srdSubclassAudit.errors,[]);
    assert.equal(srdSubclassAudit.skills,3);assert.equal(srdSubclassAudit.keepLeak,0);assert.deepEqual(srdSubclassAudit.spells,["Bless","Fireball"]);assert.deepEqual(srdSubclassAudit.pool,[1]);assert.deepEqual([srdSubclassAudit.ward,srdSubclassAudit.dragon,srdSubclassAudit.affinity,srdSubclassAudit.limit,srdSubclassAudit.force],[true,true,true,4,false]);
    const subclassResourceAudit=await page.evaluate(()=>{
      const make=(ed,cls,level,subclass)=>pcEnsure(generateCharacter({seed:"SUB-RESOURCE",ed,cls,level,subclass,race:"Human",bg:"Sage"}));
      const cases=[["Barbarian",14,"Path of the Berserker","Intimidating Presence","Restore Intimidating Presence","berserkerPresence","rage",1],["Sorcerer",14,"Draconic Sorcery","Dragon Wings","Restore Dragon Wings","draconicWings","sorc",3],["Paladin",20,"Oath of Devotion","Holy Nimbus","Restore Holy Nimbus",subAblKey("Holy Nimbus"),"slot5",1],["Warlock",14,"Fiend Patron","Hurl Through Hell","Restore Hurl Through Hell",subAblKey("Hurl Through Hell"),"pact",1]];
      const recovery=cases.map(([cls,lv,sub,action,restore,target,pay,cost])=>{
        const c=make("2024",cls,lv,sub);c.used={};const untouched=restoreSubclassUse(c,restore);actRun(c,action);const used=c.used[target];const result=restoreSubclassUse(c,restore);return [untouched.includes("already"),used,c.used[target],c.used[pay],cost,result.includes("recovered")];
      });
      const monk=make("2024","Monk",17,"Warrior of the Open Hand");monk.used={};actRun(monk,"Quivering Palm","set");const set=monk.used.ki;const q=actRun(monk,"Quivering Palm","release");const released=monk.used.ki;const noMark=!monk.quiveringPalm;
      const druid=make("2024","Druid",14,"Circle of the Land");druid.choices={"Circle of the Land Spells":["Arid"]};druid.used={};actRun(druid,"Nature's Sanctuary");const wild=druid.used.wild;
      const life=make("2024","Cleric",17,"Life Domain"),P={heal:true,dice:"2d8"},L=revisedLifeHealing(life,P,3,"slot3"),F=revisedLifeHealing(life,P,3,"free");return {recovery,set,released,noMark,q:q?.kind,wild,L,F,max:rollLifeHealing("2d8+3",L).total};
    });
    assert.ok(subclassResourceAudit.recovery.every(x=>x[0]&&x[1]===1&&x[2]===0&&x[3]===x[4]&&x[5]));
    assert.deepEqual([subclassResourceAudit.set,subclassResourceAudit.released,subclassResourceAudit.noMark,subclassResourceAudit.q,subclassResourceAudit.wild],[4,4,true,"damage",1]);
    assert.deepEqual(subclassResourceAudit.L,{bonus:5,maximum:true,blessed:5});assert.deepEqual(subclassResourceAudit.F,{bonus:0,maximum:true,blessed:0});assert.equal(subclassResourceAudit.max,24);
    const recoveredSubclassAudit=await page.evaluate(()=>{
      const cases=[["Barbarian","Path of the Giant","bgg",5],["Barbarian","Path of the Battlerager","scag",5],["Fighter","Purple Dragon Knight (Banneret)","scag",6],["Monk","Way of the Long Death","scag",4]];
      const rows=cases.map(([cls,name,src,n])=>{const x=subclassEntry("2014",cls,name);return [x.src,x.features.length,x.features.every(f=>f.d&&!/^See /.test(f.d)),x.featureSourceReview?.primaryVerified===false,n];});
      const make=(cls,level,subclass)=>pcEnsure(generateCharacter({seed:"LEGACY-RECOVERY",ed:"2014",cls,level,subclass,race:"Human",bg:"Sage"}));
      const monk=make("Monk",17,"Way of the Long Death");monk.used={};monk.hpTemp=0;actRun(monk,"Touch of Death");const temp=monk.hpTemp,expected=17+monk.mods.wis;monk.hpCur=0;actRun(monk,"Mastery of Death");const hp=monk.hpCur;const r=actRun(monk,"Touch of the Long Death","4");const used=monk.used.ki;
      const giant=make("Barbarian",6,"Path of the Giant");giant.choices={"Giant Power":["Druidcraft"]};syncGrantedSpells(giant);const spell=spellOf("2014","Druidcraft"),grant=spellPreparationSources(giant,"Druidcraft","2014").some(s=>s.feature==="Giant Power"),ab=spellCaster(giant,spell,"free","2014").ab;
      return {rows,temp,expected,hp,used,damage:r?.kind,grant,ab};
    });
    assert.ok(recoveredSubclassAudit.rows.every(x=>x[1]===x[4]&&x[2]&&x[3]));
    assert.equal(recoveredSubclassAudit.temp,Math.max(1,recoveredSubclassAudit.expected));assert.deepEqual([recoveredSubclassAudit.hp,recoveredSubclassAudit.used,recoveredSubclassAudit.damage,recoveredSubclassAudit.grant,recoveredSubclassAudit.ab],[1,5,"damage",true,"wis"]);
    const battleMasterAudit=await page.evaluate(()=>{
      const make=ed=>pcEnsure(generateCharacter({seed:"MANEUVER-AUDIT",ed,cls:"Wizard",level:2,race:"Human",bg:"Sage",subclass:"none",multi:[{cls:"Fighter",lv:10,subclass:"Battle Master"}]}));
      const run=ed=>{
        const c=make(ed),key=subAblKey("Combat Superiority");c.choices={"Combat Superiority":[]};c.used={};
        const empty=actChoices(c,ACT["Combat Superiority"]).length,blocked=actRun(c,"Combat Superiority","trip"),before=c.used[key]||0;
        c.choices["Combat Superiority"]=["trip","parry","rally","precision","ambush","riposte"];
        const choices=actChoices(c,ACT["Combat Superiority"]).map(x=>x[0]);
        const unselected=actRun(c,"Combat Superiority","disarm"),afterBlocked=c.used[key]||0;
        const parry=actRun(c,"Combat Superiority","parry"),rally=actRun(c,"Combat Superiority","rally"),precision=actRun(c,"Combat Superiority","precision"),trip=actRun(c,"Combat Superiority","trip"),riposte=actRun(c,"Combat Superiority","riposte");
        return {empty,blocked,before,choices,unselected,afterBlocked,parry:typeof parry,rally:rally.kind,precision:typeof precision,trip:trip.kind,riposte:typeof riposte,used:c.used[key]};
      };
      return {legacy:run("2014"),revised:run("2024")};
    });
    for(const result of Object.values(battleMasterAudit)){
      assert.equal(result.empty,0);assert.match(result.blocked,/No eligible/);assert.equal(result.before,0);
      assert.match(result.unselected,/unavailable/);assert.equal(result.afterBlocked,0);
      assert.deepEqual([result.parry,result.rally,result.precision,result.trip,result.riposte,result.used],["string","temp","string","damage","string",5]);
    }
    assert.equal(battleMasterAudit.legacy.choices.includes("ambush"),false);assert.equal(battleMasterAudit.revised.choices.includes("ambush"),true);
    const psiAudit=await page.evaluate(()=>{
      const make=(ed,cls,level,subclass,multi=[])=>pcEnsure(generateCharacter({seed:"PSIONIC-AUDIT",ed,cls,level,subclass,race:"Human",bg:"Sage",multi}));
      const dual=ed=>make(ed,"Fighter",11,"Psi Warrior",[{cls:"Rogue",lv:9,subclass:"Soulknife"}]);
      const run=ed=>{
        const c=dual(ed);c.used={"sub:psionic-power":2};
        const resources=pcResources(c),F=resources.find(x=>x.key==="psiFighter"),R=resources.find(x=>x.key==="psiRogue"),migration=[c.used.psiFighter,c.used.psiRogue];
        c.used={};c.active={};
        const field=actRun(c,"Protective Field"),strike=actRun(c,"Psionic Strike"),separate=[c.used.psiFighter,c.used.psiRogue||0];
        actRun(c,"Psi-Bolstered Knack","roll");actRun(c,"Psi-Bolstered Knack","failure");const failed=c.used.psiRogue||0;
        actRun(c,"Homing Strikes","roll");actRun(c,"Homing Strikes","success");const success=c.used.psiRogue;
        actRun(c,"Psychic Whispers");const free=[c.used.psiWhispers,c.used.psiRogue];actRun(c,"Psychic Whispers");const paid=c.used.psiRogue;
        actRun(c,"Telekinetic Movement");const freeMove=c.used.psiFighter;actRun(c,"Restore Telekinetic Movement");const restore=[c.used.psiFighter,c.used.psiMovement];
        actRun(c,"Psi-Bolstered Knack","roll");pcRest(c,"short");const afterShort=[c.used.psiFighter,c.used.psiRogue,!!c.psiPending];
        if(ed==="2014"){actRun(c,"Psi Warrior: Recover die");actRun(c,"Psi Warrior: Recover die");}
        const afterRecovery=[c.used.psiFighter,c.used.psiRogue];
        pcRest(c,"long");const afterLong=[c.used.psiFighter||0,c.used.psiRogue||0,c.used.psiWhispers||0];
        return {pools:[F.max,R.max],dice:[psiDie(c,"Fighter"),psiDie(c,"Rogue")],migration,separate,failed,success,free,paid,freeMove,restore,afterShort,afterRecovery,afterLong,field:typeof field,strike:strike.kind,resistance:pcFx(c).res.has("psychic")};
      };
      const r=make("2024","Rogue",17,"Soulknife");r.used={};actRun(r,"Rend Mind");actRun(r,"Restore Rend Mind");const rend=[r.used.psiRogue,r.used.psiRend];
      actRun(r,"Psychic Veil");const veil=!!r.active["Psychic Veil"];actRun(r,"Psychic Veil");actRun(r,"Restore Psychic Veil");const veilRestore=[r.used.psiRogue,r.used.psiVeil];
      r.subclass="Thief";pcSubSync(r);const removed=!pcResources(r).some(x=>x.key==="psiRogue")&&!pcAbilities(r).some(x=>x.name==="Psychic Whispers");
      return {legacy:run("2014"),revised:run("2024"),rend,veil,veilRestore,removed};
    });
    for(const result of [psiAudit.legacy,psiAudit.revised]){
      assert.deepEqual(result.dice,[10,8]);assert.deepEqual(result.migration,[2,2]);assert.deepEqual(result.separate,[2,0]);
      assert.equal(result.failed,0);assert.equal(result.success,1);assert.deepEqual(result.free,[1,1]);assert.equal(result.paid,2);assert.equal(result.freeMove,2);
      assert.deepEqual(result.restore,[3,0]);assert.deepEqual(result.afterLong,[0,0,0]);assert.equal(result.field,"string");assert.equal(result.strike,"damage");assert.equal(result.resistance,true);
    }
    assert.deepEqual(psiAudit.revised.pools,[8,8]);assert.deepEqual(psiAudit.legacy.pools,[12,12]);
    assert.deepEqual(psiAudit.revised.afterShort,[2,1,false]);assert.deepEqual(psiAudit.legacy.afterShort,[3,2,false]);assert.deepEqual(psiAudit.legacy.afterRecovery,[2,2]);
    assert.deepEqual(psiAudit.rend,[3,0]);assert.equal(psiAudit.veil,true);assert.deepEqual(psiAudit.veilRestore,[4,0]);assert.equal(psiAudit.removed,true);
    const telekineticMasterAudit=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"PSI-MASTER",ed:"2024",cls:"Fighter",level:18,subclass:"Psi Warrior",race:"Human",bg:"Sage"}));
      syncGrantedSpells(c);const sp=spellOf("2024","Telekinesis"),sources=spellPreparationSources(c,"Telekinesis","2024");
      const resources=pcResources(c).filter(r=>r.key==="psiMaster");const options=castOpts(c,sp,"2024").map(x=>x[0]);const caster=spellCaster(c,sp,"psiMaster","2024");
      c.used={psiMaster:1};const before=castOpts(c,sp,"2024").find(x=>x[0]==="psiMaster")?.[3];
      actRun(c,"Restore Telekinetic Master");const restored=castOpts(c,sp,"2024").find(x=>x[0]==="psiMaster")?.[3];
      return {sources:sources.some(g=>g.feature==="Telekinetic Master"&&g.ab==="int"),resources:resources.length,options,caster:caster.ab,before,restored,spent:c.used.psiFighter};
    });
    assert.deepEqual(telekineticMasterAudit,{sources:true,resources:1,options:["psiMaster"],caster:"int",before:true,restored:false,spent:1});
    const companionAudit=await page.evaluate(()=>{
      const make=(ed,cls,level,subclass,multi=[])=>pcEnsure(generateCharacter({seed:"COMPANION-AUDIT",ed,cls,level,subclass,race:"Human",bg:"Sage",multi}));
      const r=make("2024","Fighter",2,"none",[{cls:"Ranger",lv:11,subclass:"Beast Master"}]);r.used={};
      const stat=companionStats(r,"primal","sky"),before=companionState(r,"primal");
      companionSummon(r,"primal","sky","free");companionSetHP(r,"primal",0);const blocked=companionSetHP(r,"primal",5),replace=companionSummon(r,"primal","land","free");
      const slot=companionSlots(r)[0].key;companionRevive(r,"primal",slot,true);const pending=companionState(r,"primal").pending;companionFinishRevive(r,"primal");const revived=companionState(r,"primal").current;
      pcRest(r,"long");companionSummon(r,"primal","sea","free");const sea=companionState(r,"primal");
      const d=make("2014","Ranger",15,"Drakewarden");d.used={};companionSummon(d,"drake","cold","free");const drake=companionState(d,"drake"),noFree=companionSummon(d,"drake","fire","free");const pay=companionSlots(d)[0].key;companionSummon(d,"drake","fire",pay);const paid=d.used[pay];
      const a=make("2014","Artificer",15,"Battle Smith");a.used={};companionSummon(a,"steel","steel","free");const steel=companionState(a,"steel");companionSetHP(a,"steel",1);for(let j=0;j<4;j++)companionRoll(a,"steel","repair");const repair=a.used.steelRepair;
      const w=make("2014","Druid",6,"Circle of Wildfire");w.used={};companionSummon(w,"wildfire","fire","wild");const fire=companionState(w,"wildfire"),wild=w.used.wild;pcRest(w,"long");const expired=!companionState(w,"wildfire");
      const rogue=make("2024","Fighter",2,"none",[{cls:"Rogue",lv:3,subclass:"Soulknife"}]);pcRecompute(rogue);const blades=rogue.attacks.filter(x=>x.name.startsWith("Psychic Blade")).length;
      return {stat:[stat.hp,stat.ac,stat.attacks,stat.hit],expected:[48,13+r.mods.wis,2,r.prof+r.mods.wis],before,blocked,replace,pending,revived,spent:r.used[slot]||0,sea:sea.hp,drake:[drake.hp,drake.size,drake.ac],drakeAC:14+d.prof,noFree,paid,steel:[steel.hp,steel.ac],steelHP:Math.max(1,77+a.mods.int),repair,fire:fire.hp,wild,expired,blades,editionGuard:companionStats(d,"primal","land")===null,grant:d.prepared.some(x=>x.n==="Thaumaturgy")};
    });
    assert.deepEqual(companionAudit.stat,companionAudit.expected);assert.equal(companionAudit.before,null);assert.equal(companionAudit.blocked,false);assert.match(companionAudit.replace,/Long Rest/);assert.equal(companionAudit.pending,true);assert.equal(companionAudit.revived,48);assert.equal(companionAudit.spent,0);assert.equal(companionAudit.sea,60);
    assert.deepEqual(companionAudit.drake,[80,"Large",companionAudit.drakeAC]);assert.match(companionAudit.noFree,/already used/);assert.equal(companionAudit.paid,1);
    assert.deepEqual(companionAudit.steel,[companionAudit.steelHP,17]);assert.equal(companionAudit.repair,3);assert.deepEqual([companionAudit.fire,companionAudit.wild,companionAudit.expired,companionAudit.blades,companionAudit.editionGuard,companionAudit.grant],[35,1,true,2,true,true]);
    const extendedCompanionAudit=await page.evaluate(()=>{
      const make=(ed,cls,level,subclass)=>pcEnsure(generateCharacter({seed:"EXT-COMPANION",ed,cls,level,subclass,race:"Human",bg:"Sage"}));
      const r=make("2014","Ranger",11,"Beast Master");r.used={};const beasts=legacyBeastOptions(),b=beasts.find(m=>m.n==="Wolf")||beasts.find(m=>m.n==="Panther")||beasts.find(m=>beastForm(m.id)?.attacks.length);
      if(!b)throw Error("No eligible legacy beast fixture");
      const base=beastForm(b.id),summoned=companionSummon(r,"beast14",b.id,"bond"),s=companionState(r,"beast14"),a=s.attackOptions[0],original=base.attacks[0];
      const live=companionSummon(r,"beast14",b.id,"bond");companionSetHP(r,"beast14",0);const blockedRevive=companionRevive(r,"beast14","slot1"),replaced=companionSummon(r,"beast14",b.id,"bond");
      const now=make("2024","Artificer",15,"Battle Smith");now.used={};companionSummon(now,"steel24","steel","free");const steel=companionState(now,"steel24");
      companionSetHP(now,"steel24",0);const slot=companionSlots(now)[0].key;companionRevive(now,"steel24",slot,true);const pending=companionState(now,"steel24").pending;companionFinishRevive(now,"steel24");
      const jolt=actRun(now,"Arcane Jolt","damage"),spent=now.used.arcaneJolt,blockedJolt=actRun(now,"Arcane Jolt","heal");
      actRun(now,"Arcane Jolt — next turn");const heal=actRun(now,"Arcane Jolt","heal");pcRest(now,"long");
      return {eligible:beasts.every(x=>x.cr<=.25&&/^(tiny|small|medium)$/i.test(x.size)),summoned,hp:s.hp,expectedHP:Math.max(b.hp,44),ac:s.ac,expectedAC:b.ac+r.prof,hit:a.hit,expectedHit:original.hit+r.prof,attacks:s.attacks,live,blockedRevive,replaced,steel:[steel.hp,steel.ac,steel.hit,steel.damage],expectedSteel:[80,12+now.mods.int,now.prof+now.mods.int,"1d8"+sgn(2+now.mods.int)],pending,revived:companionState(now,"steel24").current,wrongEdition:companionStats(now,"steel","steel")===null,jolt:jolt?.amount,spent,blockedJolt,heal:heal?.amount||0,joltReset:now.used.arcaneJolt||0,turnReset:!now.arcaneJoltThisTurn};
    });
    assert.ok(extendedCompanionAudit.eligible);
    assert.deepEqual([extendedCompanionAudit.hp,extendedCompanionAudit.ac,extendedCompanionAudit.hit,extendedCompanionAudit.attacks],[extendedCompanionAudit.expectedHP,extendedCompanionAudit.expectedAC,extendedCompanionAudit.expectedHit,2]);
    assert.match(extendedCompanionAudit.live,/living companion/);assert.match(extendedCompanionAudit.blockedRevive,/No eligible/);assert.match(extendedCompanionAudit.replaced,/created/);
    assert.deepEqual(extendedCompanionAudit.steel,extendedCompanionAudit.expectedSteel);assert.deepEqual([extendedCompanionAudit.pending,extendedCompanionAudit.revived,extendedCompanionAudit.wrongEdition],[true,80,true]);
    assert.ok(extendedCompanionAudit.jolt>=4&&extendedCompanionAudit.jolt<=24);assert.equal(extendedCompanionAudit.spent,1);assert.match(extendedCompanionAudit.blockedJolt,/eligible|unavailable/i);assert.ok(extendedCompanionAudit.heal>=4&&extendedCompanionAudit.heal<=24);assert.deepEqual([extendedCompanionAudit.joltReset,extendedCompanionAudit.turnReset],[0,true]);
    const lifecycle=await page.evaluate(()=>{
      const make=(ed,cls,level,subclass)=>pcEnsure(generateCharacter({seed:"COMPANION-LIFECYCLE",ed,cls,level,subclass,race:"Human",bg:"Sage"}));
      const r=make("2014","Ranger",11,"Beast Master");r.beastCompanionVariant="primal";
      const choices=[companionLevel(r,"beast14"),companionLevel(r,"primal14"),companionLevel(r,"primal")];
      companionSummon(r,"primal14","land","free");const legacy=companionState(r,"primal14");
      companionSetHP(r,"primal14",0);const slot=companionSlots(r)[0].key;
      const w=r.used[slot]||0;const needsConfirm=companionRevive(r,"primal14",slot);const unstaged=(r.used[slot]||0)===w;
      pcRest(r,"short");const expired=companionRevive(r,"primal14",slot,true);
      pcRest(r,"long");companionSummon(r,"primal14","sky","free");companionSetHP(r,"primal14",0);companionRevive(r,"primal14",slot,true);
      const restored=pcEnsure(JSON.parse(JSON.stringify(r)));pcRest(restored,"short");const alive=companionState(restored,"primal14").current;
      restored.hpCur=0;restored.death={f:2};pcDamaged(restored,1,true);const deadGone=!restored.subCompanions.primal14;
      const d=make("2024","Ranger",15,"Drakewarden");companionSummon(d,"drake","cold","free");
      const resist=pcFx(d).res.has("cold");const breath=actRun(d,"Drake’s Breath","Drake:acid:free");
      const low=actRun(d,"Drake’s Breath","Ranger:acid:slot1"),paid=actRun(d,"Drake’s Breath","Ranger:acid:slot3");
      companionSetHP(d,"drake",0);const drakeGone=!companionState(d,"drake")&&!pcFx(d).res.has("cold");
      const fire=make("2014","Druid",14,"Circle of Wildfire");companionSummon(fire,"wildfire","fire","wild");
      const teleport=companionRoll(fire,"wildfire","teleport");pcRest(fire,"short");const flameExp=!companionState(fire,"wildfire");
      companionSummon(fire,"wildfire","fire","wild");fire.hpCur=0;fire.conds={unconscious:true};fire.condAuto=true;
      actRun(fire,"Blazing Revival","confirmed");const recovery=[fire.hpCur,Math.floor(fire.hp/2),fire.used.blazingRevival,!fire.conds.unconscious,!companionState(fire,"wildfire")];
      return {choices,legacy:[legacy.ac,13+r.prof,legacy.damage,"1d8"+sgn(2+r.prof)],needsConfirm,unstaged,expired,alive,deadGone,resist,
        breath:[breath.expr,breath.dtype,breath.includeSelf,d.used.drakeBreath],low,paid:[paid.expr,d.used.slot3],drakeGone,flameExp,recovery,teleport:teleport.noneOnSave};
    });
    assert.deepEqual(lifecycle.choices,[0,11,0]);
    assert.equal(lifecycle.legacy[0],lifecycle.legacy[1]);assert.equal(lifecycle.legacy[2],lifecycle.legacy[3]);
    assert.match(lifecycle.needsConfirm,/last hour/);assert.equal(lifecycle.unstaged,true);assert.match(lifecycle.expired,/No eligible/);
    assert.deepEqual([lifecycle.alive,lifecycle.deadGone,lifecycle.resist,lifecycle.drakeGone,lifecycle.flameExp,lifecycle.teleport],[48,true,true,true,true,true]);
    assert.deepEqual(lifecycle.breath,["10d6","acid",true,1]);assert.match(lifecycle.low,/unavailable/);assert.deepEqual(lifecycle.paid,["10d6",1]);
    assert.deepEqual(lifecycle.recovery,[lifecycle.recovery[1],lifecycle.recovery[1],1,true,true]);
    const arcaneAudit=await page.evaluate(()=>{
      const make=(ed,level)=>pcEnsure(generateCharacter({seed:"REVISED-ARCANE",ed,cls:"Fighter",level,subclass:"Arcane Archer",race:"Human",bg:"Sage"}));
      const a=make("2024",10);a.scores.int=16;const [arcana,nature,athletics]=["Arcana","Nature","Athletics"].map(n=>a.skills.find(s=>s.s===n));
      arcana.p=true;nature.p=false;athletics.p=false;
      a.choices={"Arcane Archer Skill":["Athletics"],"Arcane Archer Lore":["Druidcraft"],"Arcane Shot Options":["Shadow Shot","Bursting Arrow","Seeking Arrow"]};
      const bow=eqGear("2024","Longbow");a.kitMoved=true;a.inv=[{id:"bow",ref:bow.id,n:bow.n,qty:1,eq:true}];syncGrantedSpells(a);pcRecompute(a);
      const skill=[arcana.p,!arcana.archerGranted,nature.archerGranted,athletics.archerGranted,CHOICES["Arcane Archer Skill"].n(a)];
      const magic=spellCaster(a,spellOf("2024","Druidcraft")).ab,shots=CHOICES["Arcane Shot Options"].n(a);
      const uses=pcResources(a).find(r=>r.key==="arcaneShot").max;
      const pick=n=>JSON.stringify([n,"bow"]),shadow=actRun(a,"Arcane Shot",pick("Shadow Arrow"));
      const blocked=actRun(a,"Arcane Shot",pick("Bursting Arrow"));actRun(a,"Begin Arcane Archer turn","next");
      const bursting=actRun(a,"Arcane Shot",pick("Bursting Arrow"));const regained=arcaneArcherInitiative(a),afterInit=a.used.arcaneShot;
      const ammo=actRun(a,"Magical Ammunition",pick("Vine"));const same=actRun(a,"Magical Ammunition",pick("Vine"));
      actRun(a,"Restore Magical Ammunition");const recovery=[a.used.wind,a.used.magicalAmmunition];
      pcRest(a,"short");const afterRest=[a.used.arcaneShot,!!a.arcaneShotUsedThisTurn];
      a.subclass="Champion";pcSubSync(a);syncGrantedSpells(a);pcRecompute(a);
      const cleanup=arcana.p&&!nature.p&&!athletics.p&&!a.prepared.some(p=>p.n==="Druidcraft")&&!pcResources(a).some(r=>r.key==="arcaneShot");
      const old=make("2014",10);return {skill,magic,shots,uses,shadow,blocked,bursting,regained,afterInit,ammo,same,recovery,afterRest,cleanup,legacy:revisedArcaneArcher(old)};
    });
    assert.deepEqual(arcaneAudit.skill,[true,true,true,true,1]);assert.deepEqual([arcaneAudit.magic,arcaneAudit.shots,arcaneAudit.uses],["int",4,3]);
    assert.ok(arcaneAudit.shadow.amount>=1&&arcaneAudit.shadow.amount<=8);assert.match(arcaneAudit.blocked,/eligible/);
    assert.deepEqual([arcaneAudit.bursting.aoe,arcaneAudit.bursting.expr,arcaneAudit.bursting.chooseTargets,arcaneAudit.regained,arcaneAudit.afterInit],[true,"2d8",true,true,1]);
    assert.match(arcaneAudit.ammo,/120-foot vine/);assert.match(arcaneAudit.same,/Not enough/);
    assert.deepEqual([arcaneAudit.recovery,arcaneAudit.afterRest,arcaneAudit.cleanup,arcaneAudit.legacy],[[1,0],[0,false],true,false]);
    const legacyArcher=await page.evaluate(()=>{
      const make=(level,options)=> {
        const c=pcEnsure(generateCharacter({seed:"XGE-ARCANE-SHOT",ed:"2014",cls:"Fighter",level,subclass:"Arcane Archer",race:"Human",bg:"Sage"}));
        c.kitMoved=true;
        c.inv=["Longbow","Shortbow","Crossbow, light","Dart"].map(name=>{
          const gear=eqGear("2014",name);
          return {id:name,ref:gear?.id,n:gear?.n||name,qty:1,eq:true};
        });
        c.choices={"Arcane Shot Options":options};
        c.scores.int=18;pcRecompute(c);
        return c;
      };
      const pick=(id,bow="Longbow")=>JSON.stringify([id,bow]);
      const a=make(3,["Banishing Arrow","Shadow Arrow","Bursting Arrow"]);
      const source=subclassEntry("2014","Fighter","Arcane Archer");
      const max=pcResources(a).find(r=>r.key==="arcaneShot").max;
      const options=arcaneShotChoices(a).map(([id])=>JSON.parse(id));
      const bad=actRun(a,"Arcane Shot",pick("Shadow Arrow","Crossbow, light"));
      const absent=actRun(a,"Arcane Shot",pick("Bursting Arrow"));
      const banish=actRun(a,"Arcane Shot",pick("Banishing Arrow"));
      const blocked=actRun(a,"Arcane Shot",pick("Shadow Arrow"));
      actRun(a,"Begin Arcane Archer turn","next");
      const shadow=actRun(a,"Arcane Shot",pick("Shadow Arrow"));
      const lowInitiative=arcaneArcherInitiative(a);
      actRun(a,"Begin Arcane Archer turn","next");
      const empty=actRun(a,"Arcane Shot",pick("Shadow Arrow"));
      pcRest(a,"short");
      const refreshed=[a.used.arcaneShot,!!a.arcaneShotUsedThisTurn];
      const b=make(18,["Banishing Arrow","Grasping Arrow","Piercing Arrow","Seeking Arrow","Bursting Arrow","Enfeebling Arrow"]);
      b.used={arcaneShot:1};
      const whenOne=arcaneArcherInitiative(b);
      b.used.arcaneShot=2;
      const whenEmpty=arcaneArcherInitiative(b),oneLeft=b.used.arcaneShot;
      const cast=(id)=>{pcRest(b,"short");return actRun(b,"Arcane Shot",pick(id));};
      const improved=cast("Banishing Arrow"),grasp=cast("Grasping Arrow"),pierce=cast("Piercing Arrow"),seek=cast("Seeking Arrow");
      const burst=cast("Bursting Arrow"),enfeeble=cast("Enfeebling Arrow");
      const names=pcAbilities(b).map(s=>s.name),curving=actChoices(b,ACT["Curving Shot"]).map(([id])=>id);
      const abilities=[names.includes("Magic Arrow"),names.includes("Ever-Ready Shot"),!names.includes("Magical Ammunition"),!names.includes("Masterful Shots")];
      const c=make(7,["Beguiling Arrow"]);
      const beguile=actRun(c,"Arcane Shot",pick("Beguiling Arrow","Shortbow"));
      return {primary:source.featureSourceReview.primaryVerified,max,options,bad,absent,banish,blocked,shadow,lowInitiative,empty,refreshed,
        whenOne,whenEmpty,oneLeft,improved,grasp,pierce,seek,burst,enfeeble,abilities,curving,beguile};
    });
    assert.deepEqual([legacyArcher.primary,legacyArcher.max,legacyArcher.options.length],[true,2,4]);
    assert.ok(legacyArcher.options.every(([,bow])=>["Shortbow","Longbow"].includes(bow)));
    assert.match(legacyArcher.bad,/unavailable/);assert.match(legacyArcher.absent,/unavailable/);
    assert.match(legacyArcher.banish,/Feywild.*Save DC 14/);assert.match(legacyArcher.blocked,/eligible/);
    assert.ok(legacyArcher.shadow.amount>=2&&legacyArcher.shadow.amount<=12);
    assert.match(legacyArcher.shadow.msg,/5 feet/);assert.match(legacyArcher.empty,/Not enough/);
    assert.deepEqual([legacyArcher.lowInitiative,legacyArcher.refreshed,legacyArcher.whenOne,legacyArcher.whenEmpty,legacyArcher.oneLeft],[false,[0,false],false,true,1]);
    assert.match(legacyArcher.improved.msg,/force damage/);assert.match(legacyArcher.grasp.msg,/4d6 slashing.*Athletics DC 18/);
    assert.match(legacyArcher.pierce,/DC 18.*30 feet long and 1 foot wide/);
    assert.match(legacyArcher.seek,/DC 18.*range.*path.*location/);
    assert.deepEqual([legacyArcher.burst.expr,legacyArcher.burst.save,legacyArcher.burst.dtype],["4d6",null,"force"]);
    assert.match(legacyArcher.enfeeble.msg,/halve.*weapon attacks/);
    assert.deepEqual(legacyArcher.abilities,[true,true,true,true]);
    assert.deepEqual(legacyArcher.curving,["Longbow","Shortbow"]);
    assert.match(legacyArcher.beguile.msg,/ally within 30 feet/);
    const openSubclassAudit=await page.evaluate(()=>{
      const make=(ed,cls,subclass,level)=>pcEnsure(generateCharacter({seed:"OPEN-SUBCLASS-SPELLS",ed,cls,subclass,level,race:"Human",bg:"Sage"}));
      const wind=make("2014","Druid","Circle of Wind",3),windBelow=make("2014","Druid","Circle of Wind",2);
      const revised=make("2024","Druid","Circle of Wind",3);
      const level=(c,name)=>c.prepared.find(p=>p.n===name)?.l;
      const original=revised.feats.find(f=>f.f.startsWith("Circle Spells"));
      const source=subclassEntry("2024","Druid","Circle of Wind");
      const serpent=make("2014","Cleric","Serpent Domain",1);
      const restrict=spellPreparationSources(serpent,"Find Familiar")[0]?.restriction;
      const warden=make("2014","Ranger","Grove Warden",5);
      const known=spellPreparationSources(warden,"Branding Smite").some(s=>s.known);
      const drake=make("2014","Warlock","Ancient Dragons",3);
      const dragonOption=legacySubclassOption(drake,"2014","Warlock",spellOf("2014","Scorching Ray"));
      const dragonPrepared=drake.prepared.some(p=>p.n==="Scorching Ray");
      const animal=make("2024","Warlock","Animal Lords",3);
      const aOpt=name=>legacySubclassOption(animal,"2024","Warlock",spellOf("2024",name));
      const before=[aOpt("Speak with Animals"),aOpt("Thunderwave"),aOpt("Fog Cloud")];
      animal.choices={"Animal Lord Affinity":["Air"]};
      const after=[aOpt("Thunderwave"),aOpt("Fog Cloud"),animal.prepared.some(p=>p.n==="Druidcraft")];
      const earthPool=["2014","2024"].map(ed=>{
        const tester=make(ed,"Warlock","Animal Lords",9), below=make(ed,"Warlock","Animal Lords",8);
        const has=(c,n)=>pcSpellPool(c,ed).some(s=>s.n===n&&s.l===5);
        tester.choices={"Animal Lord Affinity":["Earth"]};below.choices={"Animal Lord Affinity":["Earth"]};
        syncGrantedSpells(tester);
        const earth=[has(tester,"Tree Stride"),has(tester,"Hold Monster"),has(below,"Tree Stride"),tester.prepared.some(s=>s.n==="Tree Stride")];
        tester.choices["Animal Lord Affinity"]=["Water"];
        return {earth,water:[has(tester,"Tree Stride"),has(tester,"Cloudkill")]};
      });
      const huntList=["2014","2024"].map(ed=>{
        const hunt=make(ed,"Cleric","Hunt Domain",ed==="2014"?1:3);
        hunt.prepared.push({n:"Bloodbound",l:1,ed,bookGrant:true,sources:[{kind:"subclass",name:"Hunt Domain",cls:"Cleric",book:"toh"}]});
        syncGrantedSpells(hunt);
        const refs=hunt.prepared.filter(p=>p.sources?.some(s=>s.name==="Hunt Domain"&&s.book==="toh"));
        const spell=refs.find(x=>x.n==="Bloodhound");
        const old=refs.some(x=>/bloodbound/i.test(x.n));
        return {reference:spell?.reference===true,level:spell?.l,catalogKey:spell?.catalogKey??null,old,
          reviewed:subclassEntry(ed,"Cleric","Hunt Domain").featureSourceReview.primaryVerified};
      });
      return {status:source.featureSourceReview.status,runtimeVerified:source.featureSourceReview.runtimeVerified,sourceEdition:original.subEdition,compatible:source.compatibility,
        wind:[level(wind,"Blur"),level(windBelow,"Blur")??null,level(revised,"Blur"),level(windBelow,"Message")],restrict,known,dragonOption,dragonPrepared,before,after,earthPool,huntList};
    });
    assert.deepEqual([openSubclassAudit.status,openSubclassAudit.sourceEdition,openSubclassAudit.compatible,openSubclassAudit.runtimeVerified],["published_source_text_reviewed","2014",true,false]);
    assert.deepEqual(openSubclassAudit.wind,[2,null,2,0]);
    assert.deepEqual([openSubclassAudit.restrict,openSubclassAudit.known,openSubclassAudit.dragonOption,openSubclassAudit.dragonPrepared],["snakes only",true,true,false]);
    assert.deepEqual([openSubclassAudit.before,openSubclassAudit.after],[[true,false,false],[true,false,true]]);
    assert.deepEqual(openSubclassAudit.earthPool,["2014","2024"].map(()=>({earth:[true,true,false,false],water:[false,true]})));
    assert.deepEqual(openSubclassAudit.huntList,["2014","2024"].map(()=>({reference:true,level:1,catalogKey:null,old:false,reviewed:true})));
    const huntReferenceText=await page.evaluate(async()=>{
      const hit=(await compendiumMatches({query:"Hunt Domain",ed:"2014",type:"Subclass"})).rows.find(row=>row.name==="Hunt Domain"&&row.source.includes("Tome of Heroes"));
      if(!hit)throw Error("Hunt Domain reference not found");
      hit.open(null);const d=document.querySelector("#characterReference"),text=d.textContent;d.close();return text;
    });
    assert.match(huntReferenceText,/Hunt Domain Spells.*bloodhound.*illuminate spoor.*maim/is);
    assert.doesNotMatch(huntReferenceText,/bloodbound/i);
    const speciesTraits=await page.evaluate(()=>{
      const build=(ed,race,sub,level=1)=>pcEnsure(generateCharacter({
        seed:"SPECIES-TRAITS",ed,race,sub,level,cls:"Fighter",bg:"Sage",subclass:"none"
      }));
      const shifts=[];
      for(const [sub,skill] of Object.entries(EBERRON_SHIFTER_SKILLS)){
        const c=build("2014","Shifter",sub,3);
        c.scores.con=2;pcRecompute(c);
        const activation=actRun(c,EBERRON_SHIFTING);
        const effects=pcFx(c), temp=c.hpTemp;
        const skillGranted=c.skills.some(s=>s.s===skill&&s.p);
        const advantage=rollState(c,"check","wis").adv.includes("Wildhunt Shifting");
        const use=c.used.eberronShift;
        const ended=actRun(c,EBERRON_SHIFTING);
        const unavailable=actRun(c,EBERRON_SHIFTING);
        pcRest(c,"short");
        const recovered=actRun(c,EBERRON_SHIFTING);
        c.speciesFormUntil=Date.now()-1;
        syncSpeciesForm(c);
        shifts.push({sub,activation,temp,skillGranted,advantage,use,ended,unavailable,recovered,
          expired:!c.active[EBERRON_SHIFTING],ac:effects.ac,speed:effects.speed,bite:effects.attacks[0]?.die||null});
      }
      const rock=build("2024","Gnome","Rock Gnome");
      const legalSaves=["int","wis","cha"].every(ab=>rollState(rock,"save",ab).adv.includes("Gnomish Cunning"));
      const strength=rollState(rock,"save","str").adv.includes("Gnomish Cunning");
      const legacy=build("2014","Gnome","Rock Gnome");
      const legacySave=rollState(legacy,"save","int").adv.includes("Gnomish Cunning");
      const first=actRun(rock,"Build a clockwork device","ignite");
      actRun(rock,"Build a clockwork device","extinguish");
      actRun(rock,"Build a clockwork device","image");
      const cap=actRun(rock,"Build a clockwork device","clean");
      const reload=pcEnsure(JSON.parse(JSON.stringify(rock)));
      const [a,b,d]=clockworkDevices(reload);
      const effects=[a,b,d].map(device=>actRun(reload,"Activate a clockwork device",device.id));
      const expires=Math.round((a.until-Date.now())/3600000);
      actRun(reload,"Remove a clockwork device",b.id);
      reload.rockGnomeDevices[0].until=Date.now()-1;
      syncClockworkDevices(reload);
      pcRest(reload,"short");
      const short=clockworkDevices(reload).length;
      pcRest(reload,"long");
      const long=clockworkDevices(reload).length;
      rock.sub="Forest Gnome";
      syncClockworkDevices(rock);
      const dropped=!rock.rockGnomeDevices;
      const speedPen=["2014","2024"].map(ed=>{
        const c=build(ed,"Dwarf",ed==="2014"?"Hill Dwarf":null);
        c.scores.str=8;c.inv=[{id:"armor",n:"Plate Armor",qty:1,eq:true}];pcRecompute(c);
        return pcAC(c).speedPen;
      });
      return {shifts,legalSaves,strength,legacySave,first,cap,effects,expires,short,long,dropped,speedPen};
    });
    for(const shift of speciesTraits.shifts){
      assert.match(shift.activation,/active for 1 minute/);
      assert.equal(shift.use,1);
      assert.ok(shift.skillGranted);
      assert.equal(shift.advantage,shift.sub==="Wildhunt Shifter");
      if(shift.sub==="Beasthide Shifter")assert.ok(shift.temp>=2&&shift.temp<=7);
      else assert.equal(shift.temp,1);
      assert.match(shift.ended,/ended/);
      assert.match(shift.unavailable,/Not enough/);
      assert.match(shift.recovered,/active for 1 minute/);
      assert.equal(shift.expired,true);
    }
    assert.deepEqual(speciesTraits.shifts[0].ac,[[1,"Beasthide"]]);
    assert.equal(speciesTraits.shifts[1].bite,"1d6");
    assert.deepEqual(speciesTraits.shifts[2].speed,[[10,"Swiftstride"]]);
    assert.deepEqual([speciesTraits.legalSaves,speciesTraits.strength,speciesTraits.legacySave],[true,false,false]);
    assert.match(speciesTraits.first,/AC 5, 1 HP/);
    assert.equal(speciesTraits.cap,"");
    assert.match(speciesTraits.effects[0],/Light a candle/);
    assert.match(speciesTraits.effects[1],/Put out a candle/);
    assert.match(speciesTraits.effects[2],/illusory image/);
    assert.deepEqual([speciesTraits.expires,speciesTraits.short,speciesTraits.long,speciesTraits.dropped],[8,1,0,true]);
    assert.deepEqual(speciesTraits.speedPen,[0,10]);
    const training=await page.evaluate(()=>{
      const build=(race,sub,ed="2014",cls="Wizard",level=5,opts={})=>pcEnsure(generateCharacter({
        seed:"SPECIES-TRAINING",race,sub,ed,cls,level,bg:"Sage",subclass:"none",...opts
      }));
      const yanki=build("Gith","Githyanki");
      const profession=yanki.skills.find(skill=>!skill.p).s;
      yanki.choices={"Decadent Mastery proficiency":[profession],"Decadent Mastery language":["Dwarvish"]};
      pcRecompute(yanki);
      const earned=yanki.skills.find(skill=>skill.s===profession);
      const notClass=earned.p&&earned.decadentGranted&&!pcKeep(yanki).keepSkills.includes(profession);
      const languages=profInfo(yanki).langs;
      const longsword=eqProficient(yanki,{cat:"Martial Melee",n:"Longsword",st:[]});
      const armor=[...armorTraining(yanki)];
      const jump=spellOf("2014","Jump"),jumpSource=spellPreparationSources(yanki,jump.n).find(x=>x.kind==="species");
      const jumpPreview=castPreview(yanki,jump,jumpSource.free);
      const hand=spellOf("2014","Mage Hand");
      yanki.prepared.push({ed:"2014",n:hand.n,l:0});syncGrantedSpells(yanki);
      const casting=spellCastSources(yanki,hand,"free","2014").map(({source,key})=>
        [source.kind,castPreview(yanki,hand,"free","2014",key).includes("invisible")]);
      yanki.sub="Githzerai";
      syncGrantedSpells(yanki);pcRecompute(yanki);
      const psionicGates=["Githyanki","Githzerai"].map(sub=>[1,3,5].map(level=>{
        const c=build("Gith",sub,"2014","Wizard",level);
        return c.prepared.filter(p=>p.sources?.some(g=>g.kind==="species")).map(p=>p.n);
      }));
      const removed=!yanki.skills.find(skill=>skill.s===profession).p&&!armorTraining(yanki).size&&!eqProficient(yanki,{cat:"Martial Melee",n:"Longsword",st:[]});
      const mental=rollState(yanki,"save","wis",{speciesSaveContext:"frightened"}).adv.includes("Mental Discipline");
      const mentalGeneric=rollState(yanki,"save","wis").adv.includes("Mental Discipline");
      const shield=spellOf("2014","Shield"),shieldSource=spellPreparationSources(yanki,shield.n).find(x=>x.kind==="species");
      yanki.used={[shieldSource.free]:1};
      pcRest(yanki,"short");const usedShort=yanki.used[shieldSource.free];
      pcRest(yanki,"long");const usedLong=yanki.used[shieldSource.free];
      const dwarf=build("Dwarf","Hill Dwarf");
      dwarf.choices={"Dwarven tool proficiency":["Mason's tools"]};
      const tool=profInfo(dwarf).tools.includes("Mason's tools (species)");
      const warhammer=eqProficient(dwarf,{cat:"Martial Melee",n:"Warhammer",st:[]});
      actRun(dwarf,"Stonework History check","stone");const stone=dwarf.rollLog[0].bonus===dwarf.mods.int+2*dwarf.prof;
      const goliath=build("Goliath","Cloud Giant","2024","Fighter",5);
      goliath.conds={grappled:true};
      actRun(goliath,"Escape a grapple","Acrobatics");
      const grapple=goliath.rollLog[0].mode==="adv";
      const strGoliath=rollState(goliath,"check","dex",{skill:"Acrobatics"}).adv.includes("Powerful Build");
      const size=build("Human",null,"2024","Fighter",1,{speciesSize:"Small"});
      const sizeChecks=[
        ["Aasimar",null,"2024","Small","Small"],["Human",null,"2024","Small","Small"],["Tiefling","Infernal","2024","Small","Small"],
        ["Elf","High Elf","2024","Small","Medium"],["Gnome","Forest Gnome","2024","Medium","Small"],
        ["Goliath","Cloud Giant","2024","Small","Medium"],["Orc",null,"2024","Small","Medium"],
        ["Aasimar","Protector Aasimar","2014","Small","Medium"],["Halfling","Lightfoot Halfling","2014","Medium","Small"]
      ].every(([race,sub,ed,requested,expected])=>
        characterSpeciesSize(build(race,sub,ed,"Fighter",1,{speciesSize:requested}))===expected);
      const stored=pcEnsure(JSON.parse(JSON.stringify(size)));
      pcLevelTo(stored,2);
      const legacyHalfling=build("Halfling","Lightfoot Halfling","2014","Fighter");
      const modernHalfling=build("Halfling",null,"2024","Fighter");
      const heavy=c=>{
        c.scores.str=16;c.inv=[{id:"heavy",n:"Greatsword",qty:1,eq:true}];pcRecompute(c);
        return pcAttacks(c).find(a=>a.iid==="heavy").weaponDisadvantage||null;
      };
      const heavyReasons=[heavy(legacyHalfling),heavy(modernHalfling)];
      const original=Math.random;
      let luck,legacyLuck,declined,savage;
      try{
        const rolls=[0,.4,0,.2];
        Math.random=()=>rolls.shift()??0;
        luck=rollD20(modernHalfling,"Luck test",0,"check","int").keep;
        legacyLuck=rollD20(legacyHalfling,"Legacy Luck test",0,"check","int").keep;
        modernHalfling.halflingLuck=false;
        declined=rollD20(modernHalfling,"Decline luck",0,"check","int").keep;
        const orc=build("Half-Orc",null,"2014","Fighter");
        rollDamage(orc,"Critical test",{iid:"axe",melee:true,dmg:"2d6+2"},true);
        savage=orc.rollLog[0].total;
      }finally{Math.random=original;}
      return {notClass,languages,longsword,armor,jumpPreview,casting,removed,mental,mentalGeneric,usedShort,usedLong,
        githzeraiAbility:spellCaster(yanki,shield,shieldSource.free).ab,psionicGates,
        tool,warhammer,stone,grapple,strGoliath,sizeChecks,size:characterSpeciesSize(stored),heavyReasons,luck,legacyLuck,declined,savage};
    });
    assert.ok(training.notClass&&training.longsword&&training.removed);
    assert.deepEqual(training.languages,["Common","Gith","Dwarvish"]);
    assert.deepEqual(training.armor,["light","medium"]);
    assert.match(training.jumpPreview,/no components/);
    assert.deepEqual(training.casting,[["species",true],["class",false]]);
    assert.deepEqual(training.psionicGates,[
      [["Mage Hand"],["Mage Hand","Jump"],["Mage Hand","Jump","Misty Step"]],
      [["Mage Hand"],["Mage Hand","Shield"],["Mage Hand","Shield","Detect Thoughts"]]
    ]);
    assert.deepEqual([training.mental,training.mentalGeneric,training.usedShort,training.usedLong,training.githzeraiAbility],[true,false,1,0,"wis"]);
    assert.ok(training.tool&&training.warhammer&&training.stone&&training.grapple&&!training.strGoliath);
    assert.equal(training.size,"Small");
    assert.equal(training.sizeChecks,true);
    assert.match(training.heavyReasons[0],/Small or Tiny/);
    assert.equal(training.heavyReasons[1],null);
    assert.deepEqual([training.luck,training.legacyLuck,training.declined,training.savage],[9,5,1,7]);
    console.log("PASS Shifter and Gnome devices, Gith training and psionics, species saves, size and weapon rules");
    // Halfling Luck in encounter saves is independent of the sheet roll implementation.
    const halflingEncounterLuck = await page.evaluate(() => {
      return ["2014", "2024"].map(ed => {
        const make = race => pcEnsure(JSON.parse(JSON.stringify(pcEnsure(generateCharacter({
          seed: "ENCOUNTER-LUCK-REGRESSION", ed, race,
          sub: ed === "2014" && race === "Halfling" ? "Lightfoot Halfling" : "none",
          cls: "Fighter", level: 1, bg: "Sage", subclass: "none",
        })))));
        const halfling = make("Halfling"), human = make("Human");
        const save = (pc, mode, values) => {
          const before = JSON.stringify(pc);
          const spec = fightSaveTargetSpec(null, null, {t: "pc", pc}, "wis", 10);
          let consumed = 0;
          const result = fightSavePreview(spec, mode, () => {
            if (consumed >= values.length) throw new Error("Unexpected encounter save reroll");
            return values[consumed++];
          });
          return { dice: result.text.match(/^WIS save: ([0-9 /]+) \(/)?.[1],
            ok: result.ok, consumed, unchanged: JSON.stringify(pc) === before };
        };
        const cases = [
          save(halfling, "normal", [1, 20]),
          save(halfling, "normal", [1, 1]),
          save(halfling, "adv", [1, 4, 20]),
          save(halfling, "dis", [1, 4, 20]),
          save(human, "normal", [1]),
        ];
        halfling.halflingLuck = false;
        cases.push(save(pcEnsure(JSON.parse(JSON.stringify(halfling))), "normal", [1]));
        return { trait: ed === "2014" ? halfling.traits.includes("Lucky") : halfling.traits.includes("Luck"), cases };
      });
    });
    for (const {trait, cases} of halflingEncounterLuck) {
      assert.ok(trait);
      assert.deepEqual(cases.map(x => [x.dice, x.ok, x.consumed, x.unchanged]), [
        ["20", true, 2, true], ["1", false, 2, true],
        ["20 / 4", true, 3, true], ["20 / 4", false, 3, true],
        ["1", false, 1, true], ["1", false, 1, true],
      ]);
    }
    console.log("PASS: both editions retain the Halfling encounter-save reroll, including another 1 and persisted opt-out");
    // Dwarven Resilience through the exact Standard-sheet damage entry point.
    const dwarfPoisonRuntime = await page.evaluate(() => {
      const before = PCS.roster;
      try {
        return ["2014", "2024"].map(ed => {
          const make = race => pcEnsure(generateCharacter({
            seed: "DWARVEN-RESILIENCE-DAMAGE", ed, race,
            sub: ed === "2014" && race === "Dwarf" ? "Hill Dwarf" : "none",
            cls: "Fighter", level: 5, bg: "Sage", subclass: "none",
          }));
          const fresh = make("Dwarf"), human = make("Human");
          const dwarf = pcEnsure(JSON.parse(JSON.stringify(fresh)));
          PCS.roster = [...before, dwarf, human];
          const apply = (c, options) => {
            c.hpCur = c.hp; c.hpTemp = 0;
            const text = actApply("pc:" + c.id, 9, "damage", options);
            return [c.hp - c.hpCur, text];
          };
          return { ed, poison: apply(dwarf, { damageType: "poison" }), cold: apply(dwarf, { damageType: "cold" }),
            final: apply(dwarf, {}), humanPoison: apply(human, { damageType: "poison" }) };
        });
      } finally { PCS.roster = before; pcPersist(); }
    });
    for (const sample of dwarfPoisonRuntime) {
      assert.deepEqual([sample.poison[0], sample.cold[0], sample.final[0], sample.humanPoison[0]], [4, 9, 9, 9], sample.ed);
      assert.match(sample.poison[1], /takes 4 damage poison after recorded defenses/);
    }
    console.log("PASS: Dwarven Resilience halves applied poison damage in both editions without modifying cold or final damage");
    // Dwarven Toughness through the Standard-sheet multiclass dialog.
    const dwarfToughnessMulticlass = await page.evaluate(() => {
      const original = PCS.roster;
      try {
        return ["2014", "2024"].flatMap(ed => {
          const cases = ed === "2014" ?
            [["Dwarf", "Hill Dwarf", 1], ["Dwarf", "Mountain Dwarf", 0]] :
            [["Dwarf", "none", 1], ["Gnome", "Rock Gnome", 0]];
          return cases.map(([race, sub, bonus]) => {
            const c = pcEnsure(generateCharacter({ seed: "DWARVEN-TOUGHNESS-MULTICLASS",
              ed, race, sub, cls: "Fighter", level: 1, bg: "Sage", subclass: "none", method: "array", bonus: "fixed" }));
            const before = c.hp, con = c.mods.con;
            c.hpCur = before - 2;
            PCS.roster = [...original, c];
            mcDialog(c);
            document.querySelector('#actModal input[name="mcPick"][value="Wizard"]').click();
            const override = document.querySelector("#mcOverride");
            if (document.querySelector("#actModal [data-mcgo]").disabled) override.click();
            const go = document.querySelector("#actModal [data-mcgo]");
            if (go.disabled) throw new Error("Expected Wizard 1 to be selectable in the multiclass dialog.");
            go.click();
            const stored = JSON.parse(localStorage.getItem(PC_KEY)).roster.find(r => r.id === c.id);
            const saved = pcEnsure(stored);
            const result = [totalLv(saved), clsLv(saved, "Wizard"), saved.hp - before,
              saved.hp - saved.hpCur, saved.traits.includes("Dwarven Toughness"), saved.mods.con];
            return { ed, race, sub, result, expected: [2, 1, Math.max(1, 4 + con) + bonus, 2, !!bonus, con] };
          });
        });
      } finally { actClose(); PCS.roster = original; pcPersist(); }
    });
    for (const sample of dwarfToughnessMulticlass) assert.deepEqual(sample.result, sample.expected, `${sample.ed} ${sample.race} ${sample.sub}`);
    console.log("PASS: Dwarven Toughness applies once to a multiclass level and preserves missing HP in both editions");
    // Core species regression: conditional saves, spell gates and source ownership.
    const coreSpecies=await page.evaluate(()=>{
      const build=(ed,race,sub,level=5,cls="Fighter")=>pcEnsure(generateCharacter({
        seed:"CORE-SPECIES-REVIEW",ed,race,sub,level,cls,bg:"Sage",subclass:"none"
      }));
      const save=(c,context)=>speciesSaveSources(c,"wis",context);
      const dwarves=[build("2014","Dwarf","Hill Dwarf"),build("2024","Dwarf",null)].map(c=>[
        save(c,"poison"),save(c,"poisoned"),save(c,undefined),c.res.includes("poison"),raceInfo(c.ed,c.race,c.sub).hpLv
      ]);
      const mountain=build("2014","Dwarf","Mountain Dwarf",5,"Wizard");
      const elves=[build("2014","Elf","High Elf"),build("2024","Elf","Wood Elf")].map(c=>[
        save(c,"charmed"),save(c,undefined),featDesc("Fey Ancestry",c),featDesc("Trance",c)
      ]);
      const track=(ed,race,sub,level)=>{
        const c=build(ed,race,sub,level);syncGrantedSpells(c);
        return c.prepared.filter(p=>p.sources?.some(g=>g.kind==="species")).map(p=>p.n).sort();
      };
      const legacy=build("2014","Tiefling",null),revised=build("2024","Tiefling","Infernal");
      syncGrantedSpells(legacy);
      revised.choices={...revised.choices,"Species Spellcasting":["Wisdom"]};syncGrantedSpells(revised);
      const spellInfo=(c,name)=>{
        const sp=spellOf(c.ed,name),source=spellPreparationSources(c,name,c.ed).find(g=>g.kind==="species");
        return [source.feature,spellCaster(c,sp,source.free||"free",c.ed).ab,castSlotLevel(c,sp,source.free||"free",c.ed),!!source.innate];
      };
      const source=spellPreparationSources(revised,"Hellish Rebuke","2024").find(g=>g.kind==="species");
      revised.used={...revised.used,[source.free]:1};pcRest(revised,"short");const short=revised.used[source.free];
      pcRest(revised,"long");const long=revised.used[source.free]||0;
      const reload=pcEnsure(JSON.parse(JSON.stringify(revised)));syncGrantedSpells(reload);
      const aasimar=build("2024","Aasimar",null);syncGrantedSpells(aasimar);
      return {dwarves,mountain:[...armorTraining(mountain)].sort(),elves,
        tracks:[1,3,5].map(level=>track("2014","Tiefling",null,level)),
        modernTracks:["Abyssal","Chthonic","Infernal"].map(sub=>[1,3,5].map(level=>track("2024","Tiefling",sub,level))),
        elfTracks:["Drow","Wood Elf"].map(sub=>[1,3,5].map(level=>track("2024","Elf",sub,level))),
        legacyRebuke:spellInfo(legacy,"Hellish Rebuke"),modernRebuke:spellInfo(revised,"Hellish Rebuke"),
        presence:spellInfo(reload,"Thaumaturgy"),light:spellInfo(aasimar,"Light"),rest:[short,long],
        legacyDescription:featDesc("Infernal Legacy",legacy),revisedDescription:featDesc("Infernal Legacy",revised)};
    });
    assert.deepEqual(coreSpecies.dwarves,[
      [["Dwarven Resilience"],["Dwarven Resilience"],[],true,1],[[],["Dwarven Resilience"],[],true,1]
    ]);
    assert.deepEqual(coreSpecies.mountain,["light","medium"]);
    for(const elf of coreSpecies.elves){assert.deepEqual(elf[0],["Fey Ancestry"]);assert.deepEqual(elf[1],[]);}
    assert.match(coreSpecies.elves[0][2],/magic cannot/);
    assert.match(coreSpecies.elves[0][3],/semiconscious/);
    assert.match(coreSpecies.elves[1][3],/while conscious/);
    assert.deepEqual(coreSpecies.tracks,[["Thaumaturgy"],["Hellish Rebuke","Thaumaturgy"],["Darkness","Hellish Rebuke","Thaumaturgy"]]);
    assert.deepEqual(coreSpecies.modernTracks,[
      [["Poison Spray","Thaumaturgy"],["Poison Spray","Ray of Sickness","Thaumaturgy"],["Hold Person","Poison Spray","Ray of Sickness","Thaumaturgy"]],
      [["Chill Touch","Thaumaturgy"],["Chill Touch","False Life","Thaumaturgy"],["Chill Touch","False Life","Ray of Enfeeblement","Thaumaturgy"]],
      [["Fire Bolt","Thaumaturgy"],["Fire Bolt","Hellish Rebuke","Thaumaturgy"],["Darkness","Fire Bolt","Hellish Rebuke","Thaumaturgy"]]
    ]);
    assert.deepEqual(coreSpecies.elfTracks,[
      [["Dancing Lights"],["Dancing Lights","Faerie Fire"],["Dancing Lights","Darkness","Faerie Fire"]],
      [["Druidcraft"],["Druidcraft","Longstrider"],["Druidcraft","Longstrider","Pass without Trace"]]
    ]);
    assert.deepEqual(coreSpecies.legacyRebuke.slice(1),["cha",2,true]);
    assert.deepEqual(coreSpecies.modernRebuke.slice(1),["wis",1,false]);
    assert.deepEqual(coreSpecies.presence.slice(0,2),["Otherworldly Presence","wis"]);
    assert.deepEqual(coreSpecies.light.slice(0,2),["Light Bearer","cha"]);
    assert.deepEqual(coreSpecies.rest,[1,0]);
    assert.match(coreSpecies.legacyDescription,/spell level 2/);
    assert.match(coreSpecies.revisedDescription,/suitable slots/);
    console.log("PASS core species edition-specific saves, descriptions and innate spell grants");
    const legacyTinkerAudit=await page.evaluate(()=>{
      const build=(ed,sub)=>pcEnsure(generateCharacter({
        seed:"ROCK-GNOME-LEGACY",ed,race:"Gnome",sub,level:5,cls:"Fighter",bg:"Sage",subclass:"none"
      }));
      const c=build("2014","Rock Gnome");
      const historyBefore=c.skills.find(x=>x.s==="History").v;
      const oldMode=ROLL.mode;ROLL.mode="normal";
      actRun(c,"Artificer's Lore History check","lore");ROLL.mode=oldMode;
      const lore=[c.rollLog[0].bonus,c.mods.int+2*c.prof,c.skills.find(x=>x.s==="History").v,historyBefore];
      const tool=profInfo(c).tools.includes("Tinker's tools (species)");
      const saves=["int","wis","cha","str"].map(ab=>speciesSaveSources(c,ab,"magic").includes("Gnome Cunning"));
      const generic=speciesSaveSources(c,"int",undefined);
      const buildName="Build a legacy Tinker device";
      for(const type of ["toy","fire","music"])actRun(c,buildName,type);
      actRun(c,buildName,"toy");
      const reload=pcEnsure(JSON.parse(JSON.stringify(c)));
      const types=legacyTinkerDevices(reload).map(d=>d.type);
      const [toy,fire,music]=legacyTinkerDevices(reload);
      const effects=[toy,fire,music].map(d=>actRun(reload,"Use a legacy Tinker device",d.id));
      actRun(reload,"Advance legacy Tinker time","12");
      const maintain=actRun(reload,"Maintain a legacy Tinker device",toy.id);
      const ages=legacyTinkerDevices(reload).map(d=>legacyTinkerAge(d));
      pcRest(reload,"short");pcRest(reload,"long");
      const afterRest=legacyTinkerDevices(reload).length;
      actRun(reload,"Dismantle a legacy Tinker device",fire.id);
      actRun(reload,"Record legacy Tinker device expiry",music.id);
      const remaining=legacyTinkerDevices(reload).map(d=>d.type);
      actRun(reload,"Advance legacy Tinker time","23");
      const beforeExpiry=legacyTinkerDevices(reload).length;
      actRun(reload,"Advance legacy Tinker time","1");
      const expired=legacyTinkerDevices(reload).length;
      const revised=build("2024","Rock Gnome"),forest=build("2014","Forest Gnome");
      revised.legacyTinkerDevices=c.legacyTinkerDevices;forest.legacyTinkerDevices=c.legacyTinkerDevices;
      const other=[revised,forest].map(x=>[legacyTinkerDevices(x).length,pcAbilities(x).some(a=>a.name===buildName)]);
      return {lore,tool,saves,generic,types,effects,maintain,afterRest,remaining,other,ages,beforeExpiry,expired};
    });
    assert.equal(legacyTinkerAudit.lore[0],legacyTinkerAudit.lore[1]);
    assert.equal(legacyTinkerAudit.lore[2],legacyTinkerAudit.lore[3]);
    assert.equal(legacyTinkerAudit.tool,true);
    assert.deepEqual(legacyTinkerAudit.saves,[true,true,true,false]);
    assert.deepEqual(legacyTinkerAudit.generic,[]);
    assert.deepEqual(legacyTinkerAudit.types,["toy","fire","music"]);
    assert.match(legacyTinkerAudit.effects[0],/5 ft/);
    assert.match(legacyTinkerAudit.effects[1],/action/);
    assert.match(legacyTinkerAudit.effects[2],/single tune/);
    assert.match(legacyTinkerAudit.maintain,/one hour/);
    assert.deepEqual(legacyTinkerAudit.ages,[0,12,12]);
    assert.equal(legacyTinkerAudit.afterRest,3);
    assert.deepEqual([legacyTinkerAudit.beforeExpiry,legacyTinkerAudit.expired],[1,0]);
    assert.deepEqual(legacyTinkerAudit.remaining,["toy"]);
    assert.deepEqual(legacyTinkerAudit.other,[[0,false],[0,false]]);
    console.log("PASS 2014 Rock Gnome lore, tool proficiency and device lifecycle");
    const originLanguages=await page.evaluate(()=>{
      const build=(ed,race,sub)=>pcEnsure(generateCharacter({
        seed:"LANGUAGE-ORIGIN",ed,race,sub:sub||"none",level:1,cls:"Fighter",bg:"Sage",subclass:"none"
      }));
      const old=[build("2014","Human","Standard Human"),build("2014","Human","Variant Human"),build("2014","Elf","High Elf"),build("2014","Half-Elf"),build("2014","Elf","Wood Elf")];
      const oldCounts=old.map(c=>CHOICES["Legacy extra language"].n(c));
      old.forEach(c=>c.choices={...c.choices,"Legacy extra language":["Dwarvish","Dwarvish","Goblin","Common"]});
      const known=old.map(c=>recordedOriginLanguages(c,"Legacy extra language"));
      const high=old[2], allowed=CHOICES["Legacy extra language"].opts(high).map(x=>x[0]);
      const c=build("2024","Human");
      c.langs="Celestial (imported)";
      c.choices={...c.choices,"Origin languages":["Common","Common Sign Language","Common Sign Language","Draconic","Dwarvish","Abyssal"]};
      const selected=recordedOriginLanguages(c,"Origin languages"), options=CHOICES["Origin languages"].opts(c).map(x=>x[0]);
      const reload=pcEnsure(JSON.parse(JSON.stringify(c)));pcLevelTo(reload,2);
      const text=sheetText(reload), html=profSecHTML(reload);
      const choicesVisible=profSecHTML(build("2024","Elf","Drow")).includes('data-choice="Origin languages"');
      return {oldCounts,known,high:profInfo(high).langs,allowed,selected,options,modern:profInfo(reload).langs,
        text,html,choicesVisible,oldChoicesVisible:profSecHTML(build("2014","Human","Standard Human")).includes('data-choice="Legacy extra language"')};
    });
    assert.deepEqual(originLanguages.oldCounts,[1,1,1,1,0]);
    assert.deepEqual(originLanguages.known,[["Dwarvish"],["Dwarvish"],["Dwarvish"],["Dwarvish"],[]]);
    assert.deepEqual(originLanguages.high.slice(0,3),["Common","Elvish","Dwarvish"]);
    assert.ok(!originLanguages.allowed.includes("Common")&&!originLanguages.allowed.includes("Elvish"));
    assert.deepEqual(originLanguages.selected,["Common Sign Language","Draconic"]);
    assert.ok(originLanguages.options.includes("Common Sign Language")&&!originLanguages.options.includes("Abyssal")&&!originLanguages.options.includes("Common"));
    assert.deepEqual(originLanguages.modern.slice(0,3),["Common","Common Sign Language","Draconic"]);
    assert.match(originLanguages.text,/Languages: Common, Common Sign Language, Draconic, Celestial \(imported\)/);
    assert.match(originLanguages.html,/Celestial \(imported\)/);
    assert.ok(originLanguages.choicesVisible&&originLanguages.oldChoicesVisible);
    console.log("PASS edition-aware language choices, caps, export and level reload");
    const humanAndMarks=await page.evaluate(()=>{
      const build=(ed,race,sub,bg="Sage",cls="Fighter",level=1)=>pcEnsure(generateCharacter({seed:"HUMAN-MARK-AUDIT",ed,race,sub:sub||"none",cls,bg,level,subclass:"none",bonus:"fixed"}));
      const modern=build("2024","Human",null),legacy=build("2014","Human","Variant Human"),standard=build("2014","Human","Standard Human");
      const options=humanSpeciesFeatOptions(modern),before=modern.hp;
      const applied=humanSpeciesFeatApply(modern,"Tough"),rejected=humanSpeciesFeatApply(modern,"Alert");
      const reload=pcEnsure(JSON.parse(JSON.stringify(modern)));pcLevelTo(reload,3);
      const tough=build("2024","Human",null,"Sage","Fighter",3);
      const oldApplied=humanSpeciesFeatApply(legacy,"Alert"),initiative=legacy.init-legacy.mods.dex;
      const oldSkill=modern.speciesBonusSkill,oldCount=modern.skills.filter(s=>s.p).length,newSkill=humanSpeciesSkillOptions(modern).find(s=>s!==oldSkill);
      const swapped=humanSpeciesSkillChange(modern,newSkill),skillCount=modern.skills.filter(s=>s.p).length;
      const marks=[["Dwarf","Mark of Warding","Investigation"],["Elf","Mark of Shadow","Stealth"],["Gnome","Mark of Scribing","History"],["Halfling","Mark of Healing","Medicine"],["Halfling","Mark of Hospitality","Persuasion"]].map(([race,sub,skill])=>{
        const c=build("2014",race,sub),entry=c.skills.find(s=>s.s===skill);
        rollD20(c,skill,entry.v,"check",entry.ab,{skill});
        const last=c.rollLog[0],ordinary=c.skills.find(s=>s.s==="Athletics");rollD20(c,"Athletics",ordinary.v,"check",ordinary.ab,{skill:"Athletics"});
        const tool=legacyMarkChecks(c).tools[0];
        if(tool)actRun(c,"Roll a dragonmark tool check",JSON.stringify([tool,"int",1]));
        return {bonus:last.bonus-entry.v,note:last.note,normal:c.rollLog[tool?1:0].bonus-ordinary.v,tool:tool?c.rollLog[0].bonus-c.mods.int-c.prof:null};
      });
      const normal=build("2014","Dwarf","Hill Dwarf");return {allowed:options.every(f=>f[4]==="o"&&f[8]!=="D"),applied,rejected,delta:modern.hp-before,leveled:reload.hp-tough.hp,
        source:humanSpeciesFeat(reload)?.source,legacy:oldApplied,initiative,standard:humanSpeciesFeatOptions(standard).length,
        oldSkill,swapped,skillCount,oldCount,newSkill:modern.speciesBonusSkill,expected:newSkill,marks,normal:legacyMarkChecks(normal)};
    });
    assert.equal(humanAndMarks.allowed,true);
    assert.equal(humanAndMarks.applied,true);assert.equal(humanAndMarks.rejected,false);
    assert.deepEqual([humanAndMarks.delta,humanAndMarks.leveled],[2,6]);
    assert.equal(humanAndMarks.source,"humanSpecies");
    assert.equal(humanAndMarks.legacy,true);assert.equal(humanAndMarks.initiative,5);
    assert.equal(humanAndMarks.standard,0);
    assert.ok(humanAndMarks.oldSkill&&humanAndMarks.swapped);
    assert.equal(humanAndMarks.skillCount,humanAndMarks.oldCount);
    assert.equal(humanAndMarks.newSkill,humanAndMarks.expected);
    for(const m of humanAndMarks.marks){assert.ok(m.bonus>=1&&m.bonus<=4);assert.match(m.note,/1d4/);assert.equal(m.normal,0);if(m.tool!==null)assert.ok(m.tool>=1&&m.tool<=4);}
    assert.equal(humanAndMarks.normal,null);
    console.log("PASS Human starting feat/skill ownership and legacy dragonmark skill/tool rolls");
    const markSpellAudit=await page.evaluate(()=>{
      const build=(race,sub,cls="Wizard",level=1,ed="2014")=>pcEnsure(generateCharacter({seed:"MARK-SPELL-LIST",ed,race,sub:sub||"none",cls,bg:"Sage",level,subclass:"none",bonus:"fixed"}));
      const cases=[["Dwarf","Mark of Warding","Armor of Agathys"],["Elf","Mark of Shadow","Pass without Trace"],["Gnome","Mark of Scribing","Animal Messenger"],["Halfling","Mark of Healing","Healing Word"],["Halfling","Mark of Hospitality","Goodberry"]];
      const table=cases.map(([race,sub,spell])=>{
        const c=build(race,sub,"Wizard",9),s=spellOf("2014",spell);
        const k=pcCastClasses(c)[0],fighter=build(race,sub,"Fighter",9);
        return [sub,legacyMarkSpellList(c,s,"2014"),spellClassListEligible(c,s,"2014",k),isWizardBookSpell(c,s),
          pcSpellPool(c,"2014").some(x=>x.n===s.n),spellPreparationSources(c,s.n,"2014").length,
          pcSpellPool(fighter,"2014").length,legacyMarkSpellList(c,{...s,hb:true},"2014"),legacyMarkSpellList(c,s,"2024")];
      });
      const ward=build("Dwarf","Mark of Warding","Wizard",3),alarm=spellOf("2014","Alarm"),lock=spellOf("2014","Arcane Lock");
      const grants=[alarm,lock].map(s=>spellPreparationSources(ward,s.n,"2014").find(g=>g.kind==="species"));
      const material=grants.map(g=>[g.noMaterial,g.ab,g.innate]);
      const first=build("Dwarf","Mark of Warding","Wizard",1);
      const levelGate=spellPreparationSources(first,"Arcane Lock","2014").length;
      const healer=build("Halfling","Mark of Healing","Wizard",1),spell=spellOf("2014","Healing Word");
      const available=pcSpellPool(healer,"2014").some(s=>s.n===spell.n);
      const prepared=togglePrep(healer,spell,"2014");
      const reloaded=pcEnsure(JSON.parse(JSON.stringify(healer)));
      const caster=spellCaster(reloaded,spell,"slot1","2014").ab;
      reloaded.sub="Lightfoot Halfling";syncGrantedSpells(reloaded);
      const removed=legacyMarkSpellList(reloaded,spell,"2014");
      const normal=build("Dwarf","Hill Dwarf","Wizard",9);
      return {table,material,levelGate,available,prepared,caster,removed,normal:legacyMarkSpellList(normal,alarm,"2014"),
        revised:legacyMarkSpellList(build("Dwarf",null,"Wizard",9,"2024"),alarm,"2024")};
    });
    for(const entry of markSpellAudit.table)assert.deepEqual(entry.slice(1),[true,true,true,true,0,0,false,false],entry[0]);
    assert.deepEqual(markSpellAudit.material,[[true,"int",true],[true,"int",true]]);
    assert.equal(markSpellAudit.levelGate,0);
    assert.deepEqual([markSpellAudit.available,markSpellAudit.prepared,markSpellAudit.caster,markSpellAudit.removed,markSpellAudit.normal,markSpellAudit.revised],[true,true,"int",false,false,false]);
    console.log("PASS legacy dragonmark expanded class lists, innate material rules and edition isolation");
    const coreSituationalSpeciesAudit=await page.evaluate(()=>{
      const build=(ed,race,sub,level=5)=>pcEnsure(generateCharacter({seed:"CORE-SITUATIONAL-SPECIES",ed,race,sub:sub||"none",level,cls:"Fighter",bg:"Sage",subclass:"none",bonus:"fixed"}));
      const hideCases=[build("2014","Elf","Wood Elf"),build("2014","Halfling","Lightfoot Halfling"),build("2024","Halfling",null)];
      const hides=hideCases.map((c,i)=>{
        const key=i===0?"naturalCoverHide":"creatureCoverHide";
        const eligible=speciesCheckOptions(c).some(x=>x[0]===key);
        const skill=c.skills.find(s=>s.s==="Stealth");ROLL.mode="normal";
        const message=actRun(c,"Roll a conditional species check",key),last=c.rollLog?.[0];
        return {eligible,message,bonus:last?.bonus,expected:skill.v,mode:last?.mode,hidden:!!c.conds?.invisible};
      });
      const excluded=[build("2014","Elf","High Elf"),build("2014","Halfling","Stout Halfling"),build("2024","Elf","Wood Elf")].map(c=>speciesCheckOptions(c).some(x=>["naturalCoverHide","creatureCoverHide"].includes(x[0])));
      const halflings=[build("2014","Halfling","Stout Halfling"),build("2024","Halfling",null)];
      const saves=halflings.map(c=>[speciesSaveSources(c,"wis","frightened"),speciesSaveSources(c,"wis",undefined),speciesSaveSources(c,"con","poison"),c.res.includes("poison")]);
      const forest=build("2014","Gnome","Forest Gnome");
      const communication=actRun(forest,"Speak with Small Beasts","confirm");
      const illusion=spellPreparationSources(forest,"Minor Illusion","2014").find(g=>g.kind==="species");
      const noCommunication=pcAbilities(build("2024","Gnome","Forest Gnome")).some(a=>a.name==="Speak with Small Beasts");
      const tough= ["2014","2024"].map(ed=>{
        const c=build(ed,"Dwarf",ed==="2014"?"Hill Dwarf":null,1);
        const expected=x=>10+x.mods.con+(x.level-1)*(6+x.mods.con)+x.level;
        const first=[c.hp,expected(c)];pcLevelTo(c,5);
        return [first,[c.hp,expected(c)]];
      });
      const ancestry=["2014","2024"].flatMap(ed=>Object.entries(DRAGON_ANCESTRY).map(([name,rule])=>{
        const c=build(ed,"Dragonborn",name);return [ed,name,c.ancestry===name,c.res.includes(rule.type)];
      }));
      const weapons=[["High Elf",["Longsword","Shortsword","Shortbow","Longbow"]],["Wood Elf",["Longsword","Shortsword","Shortbow","Longbow"]],["Drow",["Rapier","Shortsword","Hand Crossbow"]]].map(([sub,expected])=>[speciesWeaponTraining(build("2014","Elf",sub)),expected]);
      return {hides,excluded,saves,communication,illusion:[illusion?.feature,illusion?.ab],noCommunication,tough,ancestry,weapons,
        speed:raceInfo("2014","Elf","Wood Elf").speed,tiefling:build("2014","Tiefling",null).res.includes("fire")};
    });
    for(const h of coreSituationalSpeciesAudit.hides){assert.equal(h.eligible,true);assert.equal(h.bonus,h.expected);assert.equal(h.mode,"normal");assert.equal(h.hidden,false);assert.match(h.message,/DM|table/);}
    assert.deepEqual(coreSituationalSpeciesAudit.excluded,[false,false,false]);
    assert.deepEqual(coreSituationalSpeciesAudit.saves,[[["Brave"],[],["Stout Resilience"],true],[["Brave"],[],[],false]]);
    assert.match(coreSituationalSpeciesAudit.communication,/No spell or resource/);
    assert.deepEqual(coreSituationalSpeciesAudit.illusion,["Natural Illusionist","int"]);
    assert.equal(coreSituationalSpeciesAudit.noCommunication,false);
    for(const pair of coreSituationalSpeciesAudit.tough)for(const [actual,expected] of pair)assert.equal(actual,expected);
    for(const row of coreSituationalSpeciesAudit.ancestry)assert.deepEqual(row.slice(2),[true,true],row.slice(0,2).join(" "));
    for(const [actual,expected] of coreSituationalSpeciesAudit.weapons)assert.deepEqual(actual,expected);
    assert.equal(coreSituationalSpeciesAudit.speed,35);assert.equal(coreSituationalSpeciesAudit.tiefling,true);
    console.log("PASS core species situational actions, resistance, HP progression, weapon training and ancestry");
    const moreLegacyMarks=await page.evaluate(()=>{
      const build=(race,sub,level=1,cls="Wizard")=>pcEnsure(generateCharacter({seed:"ERLW-VARIANT-AUDIT",ed:"2014",race,sub,level,cls,bg:"Sage",subclass:"none",bonus:"fixed"}));
      const finding=["Human","Half-Orc"].map(race=>{
        const c=build(race,"Mark of Finding",3),base=build(race,"Mark of Finding",1),normal=raceInfo("2014",race,"Mark of Finding");
        const grants=["Hunter's Mark","Locate Object"].map(n=>spellPreparationSources(c,n,"2014").find(g=>g.kind==="species"));
        const r=grants[0]?.free,uses=pcResources(c).find(x=>x.key===r);
        c.used={...c.used,[r]:1};pcRest(c,"short");const short=c.used[r];pcRest(c,"long");
        const reload=pcEnsure(JSON.parse(JSON.stringify(c)));
        return {race,asi:normal.asi,skills:normal.skills,extra:normal.extraSkills,traits:normal.traits,langs:fixedLegacyLanguages(c),picks:legacyLanguageCount(c),
          spells:grants.map(g=>[g?.ab,g?.innate]),levelGate:spellPreparationSources(base,"Locate Object","2014").length,
          use:uses?.max,short,long:c.used[r]||0,sub:reload.sub,feat:humanSpeciesFeatEligible("2014",race,c.sub),pool:pcSpellPool(c,"2014").some(s=>s.n==="Longstrider")};
      });
      const sentinel=build("Human","Mark of Sentinel"),before=pcResources(sentinel).find(r=>r.key==="vigilantGuardian");
      const msg=actRun(sentinel,"Vigilant Guardian","confirm");pcRest(sentinel,"short");const short=sentinel.used.vigilantGuardian;
      const spent=actRun(sentinel,"Vigilant Guardian","confirm");pcRest(sentinel,"long");const recovered=sentinel.used.vigilantGuardian||0;
      const shield=spellPreparationSources(sentinel,"Shield","2014").find(g=>g.kind==="species");
      const storm=build("Half-Elf","Mark of Storm",3),stormInfo=raceInfo("2014","Half-Elf","Mark of Storm");
      const headwind=spellPreparationSources(storm,"Gust of Wind","2014").find(g=>g.kind==="species");
      const stormLow=build("Half-Elf","Mark of Storm",1);
      return {finding,sentinel:{asi:raceInfo("2014","Human","Mark of Sentinel").asi,resource:before?.max,msg,short,spent,recovered,shield:[shield?.ab,shield?.innate],feat:humanSpeciesFeatOptions(sentinel).length},
        storm:{asi:stormInfo.asi,plus1:stormInfo.plus1,extra:stormInfo.extraSkills,traits:stormInfo.traits,res:storm.res.includes("lightning"),headwind:[headwind?.ab,headwind?.innate],
          early:spellPreparationSources(stormLow,"Gust of Wind","2014").length,tool:legacyMarkChecks(storm)?.tools,langs:fixedLegacyLanguages(storm),picks:legacyLanguageCount(storm)},
        normal:raceInfo("2014","Half-Orc","Standard Half-Orc").traits.includes("Relentless Endurance")};
    });
    for(const m of moreLegacyMarks.finding){
      assert.deepEqual(m.asi,{wis:2,con:1});assert.deepEqual(m.skills,[]);assert.equal(m.extra,0);
      assert.deepEqual(m.traits,["Darkvision 60 ft","Mark of Finding"]);assert.deepEqual(m.langs,["Common","Goblin"]);assert.equal(m.picks,0);
      assert.deepEqual(m.spells,[["wis",true],["wis",true]]);assert.equal(m.levelGate,0);
      assert.deepEqual([m.use,m.short,m.long,m.sub,m.feat,m.pool],[1,1,0,"Mark of Finding",false,true]);
    }
    assert.deepEqual(moreLegacyMarks.sentinel.asi,{con:2,wis:1});assert.equal(moreLegacyMarks.sentinel.resource,1);
    assert.match(moreLegacyMarks.sentinel.msg,/damage/);assert.equal(moreLegacyMarks.sentinel.short,1);
    assert.match(moreLegacyMarks.sentinel.spent,/Not enough/);assert.equal(moreLegacyMarks.sentinel.recovered,0);
    assert.deepEqual(moreLegacyMarks.sentinel.shield,["wis",true]);assert.equal(moreLegacyMarks.sentinel.feat,0);
    assert.deepEqual(moreLegacyMarks.storm.asi,{cha:2,dex:1});assert.deepEqual([moreLegacyMarks.storm.plus1,moreLegacyMarks.storm.extra],[0,0]);
    assert.deepEqual(moreLegacyMarks.storm.traits,["Darkvision 60 ft","Fey Ancestry","Mark of Storm"]);assert.equal(moreLegacyMarks.storm.res,true);
    assert.deepEqual(moreLegacyMarks.storm.headwind,["cha",true]);assert.equal(moreLegacyMarks.storm.early,0);
    assert.deepEqual(moreLegacyMarks.storm.tool,["Navigator's tools"]);assert.deepEqual(moreLegacyMarks.storm.langs,["Common","Elvish"]);
    assert.equal(moreLegacyMarks.storm.picks,1);assert.equal(moreLegacyMarks.normal,true);
    console.log("PASS additional legacy dragonmark replacement traits, spell grants and reaction recovery");
    const finalLegacyMarks=await page.evaluate(()=>{
      const build=(race,sub,level=1,cls="Wizard",markPlus1="str")=>pcEnsure(generateCharacter({seed:"FINAL-LEGACY-MARKS",ed:"2014",race,sub,level,cls,bg:"Sage",subclass:"none",bonus:"fixed",custom:{base:Object.fromEntries(AB.map(a=>[a,10])),markPlus1}}));
      const cases=[["Half-Elf","Mark of Detection","wis","Detect Magic","Detect Thoughts"],["Human","Mark of Handling","wis","Animal Friendship","Calm Emotions"],["Human","Mark of Making","int","Magic Weapon","Identify"],["Human","Mark of Passage","dex","Misty Step","Jump"]];
      const marks=cases.map(([race,sub,ab,innate,extra])=>{
        const c=build(race,sub,3),sp=spellOf("2014",innate),source=spellPreparationSources(c,innate,"2014").find(g=>g.kind==="species");
        const K=spellCaster(c,sp,source.free,"2014"),S=spellOf("2014",extra),r=pcResources(c).find(r=>r.key===source.free);
        const first=build(race,sub),saved=pcEnsure(JSON.parse(JSON.stringify(c)));pcLevelTo(saved,4);
        const scores=[first.scores[ab],first.scores.str,AB.reduce((sum,a)=>sum+first.scores[a]-10,0)];
        c.used={...c.used,[r.key]:1};pcRest(c,"short");const short=c.used[r.key]||0;pcRest(c,"long");
        return {sub,ab:K.ab,innate:source.innate,free:r.max,short,long:c.used[r.key]||0,expanded:legacyMarkSpellList(c,S,"2014"),scores,chosen:saved.customData?.markPlus1,
          skill:legacyMarkChecks(c).skills[0],noMaterial:!!K.noMaterial,restriction:K.restriction||"",noConcentration:!!K.noConcentration,duration:K.duration||"",speed:raceInfo("2014",race,sub).speed,
          invalid:humanSpeciesFeatOptions(c).length};
      });
      const detection=build("Half-Elf","Mark of Detection",1),d3=build("Half-Elf","Mark of Detection",3);
      const see=spellPreparationSources(d3,"See Invisibility","2014").find(g=>g.kind==="species");
      const handling=build("Human","Mark of Handling"),hs=spellPreparationSources(handling,"Animal Friendship","2014").find(g=>g.kind==="species");
      const making=build("Human","Mark of Making",3);
      making.choices={...making.choices,"Artisan's Gift":["Smith's tools"]};
      const tool=profInfo(making).tools.includes("Smith's tools (Artisan's Gift)");
      const selected=CHOICES["Artisan's Gift"].n(making);
      const magic=spellOf("2014","Magic Weapon"),grant=spellPreparationSources(making,"Magic Weapon","2014").find(g=>g.kind==="species");
      const regular=spellCaster(making,magic,"slot2","2014");
      making.sub="Standard Human";syncGrantedSpells(making);
      const normal=profInfo(making).tools.includes("Smith's tools (Artisan's Gift)");
      const defaultHumans=Array.from({length:25},(_,i)=>generateCharacter({seed:"UNMARKED-"+i,ed:"2014",race:"Human",level:1,cls:"Fighter",bg:"Sage",subclass:"none"}).sub);
      const elemental=spellOf("2014","Elemental Weapon");
      const summary={listed:LEGACY_MARK_SPELLS["Mark of Making"][2].includes("Elemental Weapon"),blocked:!legacyMarkSpellList(build("Human","Mark of Making",5),{n:"Elemental Weapon",l:3,rulesSummary:true},"2014"),actualSummary:!!elemental?.rulesSummary};
      return {defaultHumans,summary,marks,early:spellPreparationSources(detection,"See Invisibility","2014").length,see:[see?.ab,see?.noMaterial],handling:hs?.restriction,tool,selected,normal,slotOverride:!!regular.noConcentration,
        makingOverride:grant?.noConcentration,oldElfSkills:raceInfo("2014","Half-Elf","Mark of Detection").extraSkills};
    });
    const legacyEberronRecharge=await page.evaluate(()=>{
      const make=(ed,race,sub,bg="Sage")=>pcEnsure(generateCharacter({seed:"ERLW-REST-CONTRACT",ed,race,sub,level:3,cls:"Wizard",bg,subclass:"none"}));
      const run=(c,names,mark)=>{
        const ed=edOf(c);
        if(ed==="2024"){c.choices={...c.choices,["Feat casting ability: "+mark]:["int"]};syncGrantedSpells(c);}
        const keys=names.map(name=>ed==="2024"?c.prepared.find(p=>p.n===name)?.sources?.find(g=>g.name===mark&&g.free)?.free:
          spellPreparationSources(c,name,ed).find(g=>g.free)?.free);
        if(keys.some(k=>!k)||new Set(keys).size!==keys.length)throw new Error("Missing separate mark resources: "+names);
        const recharge=keys.map(k=>pcResources(c).find(r=>r.key===k)?.recharge);
        c.used||={};
        for(const k of keys)c.used[k]=1;
        pcRest(c,"short");const afterShort=keys.map(k=>c.used[k]||0);
        for(const k of keys)c.used[k]=1;
        pcRest(c,"long");return [recharge,afterShort,keys.map(k=>c.used[k]||0)];
      };
      return [run(make("2014","Human","Mark of Handling"),["Animal Friendship","Speak with Animals"]),
        run(make("2014","Gnome","Mark of Scribing"),["Comprehend Languages","Magic Mouth"]),
        run(make("2024","Human","none","House Vadalis Heir"),["Animal Friendship"],"Mark of Handling"),
        run(make("2024","Gnome","none","House Sivis Heir"),["Comprehend Languages"],"Mark of Scribing")];
    });
    assert.deepEqual(legacyEberronRecharge,[[["short","short"],[0,0],[0,0]],
      [["short","long"],[0,1],[0,0]],[["long"],[1],[0]],[["long"],[1],[0]]]);
    for(const [i,m] of finalLegacyMarks.marks.entries()){
      assert.deepEqual([m.ab,m.innate,m.free,m.short,m.long,m.expanded,m.chosen,m.invalid],[["wis","wis","int","dex"][i],true,1,i===1?0:1,0,true,"str",0]);
      assert.deepEqual(m.scores,[12,11,3]);
    }
    assert.deepEqual(finalLegacyMarks.marks.map(m=>m.noMaterial),[true,true,false,false]);
    assert.match(finalLegacyMarks.marks[1].restriction,/monstrosity/i);
    assert.deepEqual([finalLegacyMarks.marks[2].noConcentration,finalLegacyMarks.marks[2].duration,finalLegacyMarks.slotOverride,finalLegacyMarks.makingOverride],[true,"1 hour",false,true]);
    assert.equal(finalLegacyMarks.marks[3].speed,35);assert.equal(finalLegacyMarks.early,0);
    assert.ok(finalLegacyMarks.defaultHumans.every(s=>["Standard Human","Variant Human"].includes(s)));
    assert.ok(finalLegacyMarks.summary.listed&&finalLegacyMarks.summary.blocked);
    assert.deepEqual(finalLegacyMarks.see,["wis",true]);assert.match(finalLegacyMarks.handling,/normal spell targeting/);
    assert.deepEqual([finalLegacyMarks.tool,finalLegacyMarks.selected,finalLegacyMarks.normal,finalLegacyMarks.oldElfSkills],[true,1,false,0]);
    console.log("PASS remaining legacy dragonmark variants, selected ASI, tools and cast exceptions");
    const humanRepeatableAudit=await page.evaluate(()=>{
      const build=bg=>pcEnsure(generateCharacter({seed:"HUMAN-REPEATABLE-ORIGIN",ed:"2024",race:"Human",sub:"none",level:1,cls:"Fighter",bg,subclass:"none"}));
      const mi=build("Sage"),base=miLists(mi)[0];
      const baseCan=miSpellOptions(mi,base,0)[0].n,baseOne=miSpellOptions(mi,base,1)[0].n;
      mi.choices={...mi.choices,"Feat: Magic Initiate":["c:"+baseCan,"s:"+baseOne],"Feat casting ability: Magic Initiate":["int"]};
      syncGrantedSpells(mi);
      const offered=humanSpeciesFeatOptions(mi).some(f=>f[0]==="Magic Initiate"),applied=humanSpeciesFeatApply(mi,"Magic Initiate");
      const lists=humanMILists(mi),list=lists[0];
      mi.choices[HUMAN_MI_LIST]=[list];mi.choices[HUMAN_MI_ABILITY]=["wis"];
      const can=humanMISpellOptions(mi,0).slice(0,2).map(s=>s.n),one=humanMISpellOptions(mi,1).find(s=>s.n!==baseOne).n;
      mi.choices[HUMAN_MI_CAN]=can;mi.choices[HUMAN_MI_ONE]=[one];syncGrantedSpells(mi);
      const grants=[baseOne,one].map(name=>spellPreparationSources(mi,name,"2024").find(g=>g.kind==="feat"));
      const resources=pcResources(mi).filter(r=>r.key.startsWith("featMagicInitiate")).map(r=>[r.key,r.max]).sort();
      mi.used={...mi.used,featMagicInitiate:1};const independent=resLeft(mi,pcResources(mi).find(r=>r.key==="featMagicInitiate:humanSpecies"));
      const reloaded=pcEnsure(JSON.parse(JSON.stringify(mi)));pcLevelTo(reloaded,2);
      const survived=humanMIState(reloaded).one;
      reloaded.bonusFeats=reloaded.bonusFeats.filter(b=>b.source!=="humanSpecies");pcLevelTo(reloaded,2);pcRecompute(reloaded);
      const removed=spellPreparationSources(reloaded,one,"2024").every(g=>g.feature!==list+" · Human species");
      const backgroundKept=spellPreparationSources(reloaded,baseOne,"2024").some(g=>g.free==="featMagicInitiate");
      const skilled=build("Sage"),before=skilled.skills.filter(s=>s.p).length;
      const picked=humanSpeciesFeatApply(skilled,"Skilled"),skillNames=humanSkilledOptions(skilled).filter(([id])=>ALL_SKILLS.includes(id)).slice(0,2).map(([id])=>id);
      skilled.choices[HUMAN_SKILLED]=[...skillNames,"tool:Smith's tools"];pcRecompute(skilled);
      const count=skilled.skills.filter(s=>s.p).length,tool=profInfo(skilled).tools.includes("Smith's tools (Human Skilled)");
      pcLevelTo(skilled,2);pcRecompute(skilled);
      const kept=skillNames.every(name=>skilled.skills.find(s=>s.s===name)?.humanSkilledGranted);
      skilled.bonusFeats=skilled.bonusFeats.filter(b=>b.source!=="humanSpecies");pcLevelTo(skilled,2);pcRecompute(skilled);
      return {offered,applied,lists,base,grants:grants.map(g=>[g?.ab,g?.free]),resources,independent,survived,one,removed,backgroundKept,
        picked,before,count,tool,kept,after:skilled.skills.filter(s=>s.p).length,removedTool:!profInfo(skilled).tools.includes("Smith's tools (Human Skilled)")};
    });
    assert.ok(humanRepeatableAudit.offered&&humanRepeatableAudit.applied&&!humanRepeatableAudit.lists.includes(humanRepeatableAudit.base));
    assert.deepEqual(humanRepeatableAudit.grants,[["int","featMagicInitiate"],["wis","featMagicInitiate:humanSpecies"]]);
    assert.deepEqual(humanRepeatableAudit.resources,[["featMagicInitiate",1],["featMagicInitiate:humanSpecies",1]]);
    assert.equal(humanRepeatableAudit.independent,1);assert.deepEqual(humanRepeatableAudit.survived,[humanRepeatableAudit.one]);
    assert.ok(humanRepeatableAudit.removed&&humanRepeatableAudit.backgroundKept);
    assert.ok(humanRepeatableAudit.picked&&humanRepeatableAudit.tool&&humanRepeatableAudit.kept&&humanRepeatableAudit.removedTool);
    assert.equal(humanRepeatableAudit.count,humanRepeatableAudit.before+2);assert.equal(humanRepeatableAudit.after,humanRepeatableAudit.before);
    console.log("PASS independent Human Magic Initiate and Skilled choices and removal");
    const revisedMarkCategoryAudit=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"EFOTA-CATEGORY",ed:"2024",race:"Human",level:1,cls:"Fighter",bg:"Sage",subclass:"none"}));
      const list=featList("2024").filter(f=>f[6]==="efota"&&f[8]==="D");
      return {count:list.length,groups:list.map(f=>f[4]),blocked:list.map(f=>featBlock(f,c,c.scores,1)),
        human:humanSpeciesFeatOptions(c).filter(f=>f[8]==="D").length,greater:featInfo("2024","Greater Mark of Storm")?.[4]};
    });
    assert.ok(revisedMarkCategoryAudit.count>=12);
    assert.ok(revisedMarkCategoryAudit.groups.every(g=>g==="d"));
    assert.ok(revisedMarkCategoryAudit.blocked.every(s=>s.includes("heir background")));
    assert.equal(revisedMarkCategoryAudit.human,0);
    assert.equal(revisedMarkCategoryAudit.greater,"g");
    console.log("PASS revised dragonmark category and level-one eligibility");
    const coreCloseoutAudit=await page.evaluate(()=>{
      const build=(ed,race,sub,level=1,cls="Fighter",options={})=>{
        const c=pcEnsure(generateCharacter({seed:"CORE-CLOSEOUT",ed,race,sub:sub||"none",level,cls,bg:"Sage",bonus:"fixed",subclass:"none",...options}));
        // Fresh generated characters do not yet have saved-sheet resource state.
        c.used=c.used||{};c.active=c.active||{};c.hpCur=c.hpCur??c.hp;
        return c;
      };
      const elf=build("2014","Half-Elf",null),before=elf.skills.filter(s=>s.p).length,initial=[...halfElfOwnedSkills(elf)];
      const selected=halfElfSkillOptions(elf,0).find(s=>s!==initial[0]);
      const swapped=halfElfSkillChange(elf,0,selected),sameCount=elf.skills.filter(s=>s.p).length===before;
      const duplicate=halfElfSkillChange(elf,1,selected);
      const restored=pcEnsure(JSON.parse(JSON.stringify(elf)));pcLevelTo(restored,3);pcRecompute(restored);
      const after=halfElfOwnedSkills(restored);
      const owned=after.every(name=>restored.skills.find(s=>s.s===name)?.p);
      const protectedSkill=restored.skills.find(s=>s.s===after[1]);protectedSkill.x=true;
      const protectedChoice=halfElfSkillOptions(restored,1).length;
      const noSource=pcEnsure(JSON.parse(JSON.stringify(elf)));delete noSource.halfElfSkillChoices;pcLevelTo(noSource,2);
      const noInference=halfElfOwnedSkills(noSource).length;
      const classSkills=classData("2014","Fighter").skills[0].filter(s=>!bgSkills("2014","Sage").includes(s)).slice(0,2);
      const extra=ALL_SKILLS.filter(s=>!classData("2014","Fighter").skills[0].includes(s)&&!bgSkills("2014","Sage").includes(s)).slice(0,2);
      const custom=build("2014","Half-Elf","Standard Half-Elf",1,"Fighter",{custom:{base:Object.fromEntries(AB.map(a=>[a,10])),skills:[...classSkills,...extra]}});
      const variant=build("2014","Human","Variant Human"),variantOwned=variant.speciesBonusSkill;
      const variantNext=humanSpeciesSkillOptions(variant).find(s=>s!==variantOwned);
      const variantChange=humanSpeciesSkillChange(variant,variantNext);
      const marked=["Mark of Detection","Mark of Storm"].map(sub=>halfElfOwnedSkills(build("2014","Half-Elf",sub)).length);
      const saves=[speciesSaveSources(elf,"wis","charmed"),speciesSaveSources(elf,"wis",undefined)];
      const trance=["2014","2024"].map(ed=>{
        const c=build(ed,"Elf","High Elf",5,"Wizard");c.used={slot1:1};c.hpCur=1;
        // Match renderRosterMain initialization before invoking its pure sheet renderer.
        c.coins=c.coins||{cp:0,sp:0,ep:0,gp:0,pp:0};
        pcInvUpgrade(c);pcSubSync(c);pcSubNumbers(c);pcRecompute(c);c.attacks=pcAttacks(c);
        const hours=coreLongRestHours(c),html=rosterHTML(c).includes("4h Trance");
        pcRest(c,"long");return [hours,html,c.hpCur===c.hp,c.used.slot1||0];
      });
      const ordinary=[build("2014","Half-Elf",null),build("2024","Human",null)].map(c=>[coreLongRestHours(c),coreElfTrance(c)]);
      const high=build("2014","Elf","High Elf");
      high.choices={"High Elf Cantrip":["Mage Hand"]};syncGrantedSpells(high);
      const selectedCantrip=spellPreparationSources(high,"Mage Hand","2014").find(g=>g.kind==="species");
      high.choices["High Elf Cantrip"]=["Healing Word"];syncGrantedSpells(high);
      const invalidCantrip=high.prepared.filter(p=>p.sources?.some(g=>g.kind==="species")).map(p=>p.n);
      const drow=[1,3,5].map(level=>{
        const c=build("2014","Elf","Drow",level);
        const sources=c.prepared.filter(p=>p.sources?.some(g=>g.kind==="species")).map(p=>[p.n,p.sources.find(g=>g.kind==="species").ab]).sort((a,b)=>a[0].localeCompare(b[0]));
        const resources=pcResources(c).filter(r=>r.key.startsWith("speciesSpell:"));
        for(const r of resources)c.used[r.key]=1;
        pcRest(c,"short");const short=resources.map(r=>c.used[r.key]);pcRest(c,"long");
        return {sources,max:resources.map(r=>r.max),short,long:resources.map(r=>c.used[r.key]||0)};
      });
      const orc=build("2014","Half-Orc",null);orc.hpCur=0;orc.death={s:0,f:0};orc.conds={unconscious:true};orc.condAuto=true;
      actRun(orc,"Relentless Endurance","confirm");const endurance=[orc.hpCur,orc.used.relent,!orc.conds.unconscious];pcRest(orc,"short");endurance.push(orc.used.relent);pcRest(orc,"long");endurance.push(orc.used.relent||0);
      const killed=build("2014","Half-Orc",null);killed.hpCur=0;killed.death={dead:true,s:0,f:3};
      actRun(killed,"Relentless Endurance","confirm");const dead=[killed.hpCur,killed.used.relent||0];
      const aasimar=build("2024","Aasimar",null,5),heal=actRun(aasimar,"Healing Hands");pcRest(aasimar,"short");const healShort=aasimar.used.hhands;pcRest(aasimar,"long");
      const giants=Object.keys(GIANT_BOONS).map(sub=>{
        const c=build("2024","Goliath",sub,5),r=pcResources(c).find(x=>x.key==="giant");actRun(c,"Giant Ancestry");pcRest(c,"short");const short=c.used.giant;pcRest(c,"long");
        return [r.max,r.recharge,short,c.used.giant||0];
      });
      return {initial,selected,swapped,sameCount,duplicate,after,owned,protectedChoice,noInference,custom:halfElfOwnedSkills(custom),extra,marked,saves,
        variantOwned,variantNext,variantChange,variantFinal:variant.speciesBonusSkill,trance,ordinary,selectedCantrip:selectedCantrip?.ab,invalidCantrip,drow,endurance,dead,
        heal:[heal.kind,heal.amount,aasimar.prof,healShort,aasimar.used.hhands||0,aasimar.res.includes("radiant"),aasimar.res.includes("necrotic")],giants};
    });
    assert.equal(coreCloseoutAudit.initial.length,2);
    assert.ok(coreCloseoutAudit.swapped&&coreCloseoutAudit.sameCount&&coreCloseoutAudit.owned);
    assert.equal(coreCloseoutAudit.duplicate,false);assert.deepEqual(coreCloseoutAudit.after,[coreCloseoutAudit.selected,coreCloseoutAudit.initial[1]]);
    assert.equal(coreCloseoutAudit.protectedChoice,0);assert.equal(coreCloseoutAudit.noInference,0);
    assert.deepEqual(coreCloseoutAudit.custom,coreCloseoutAudit.extra);assert.deepEqual(coreCloseoutAudit.marked,[0,0]);
    assert.deepEqual(coreCloseoutAudit.saves,[["Fey Ancestry"],[]]);assert.ok(coreCloseoutAudit.variantOwned&&coreCloseoutAudit.variantChange);
    assert.equal(coreCloseoutAudit.variantFinal,coreCloseoutAudit.variantNext);
    assert.deepEqual(coreCloseoutAudit.trance,[[4,true,true,0],[4,true,true,0]]);
    assert.deepEqual(coreCloseoutAudit.ordinary,[[8,false],[8,false]]);
    assert.equal(coreCloseoutAudit.selectedCantrip,"int");assert.deepEqual(coreCloseoutAudit.invalidCantrip,[]);
    assert.deepEqual(coreCloseoutAudit.drow.map(x=>x.sources),[[["Dancing Lights","cha"]],[["Dancing Lights","cha"],["Faerie Fire","cha"]],[["Dancing Lights","cha"],["Darkness","cha"],["Faerie Fire","cha"]]]);
    for(const [i,x] of coreCloseoutAudit.drow.entries()){assert.deepEqual(x.max,Array(i).fill(1));assert.deepEqual(x.short,Array(i).fill(1));assert.deepEqual(x.long,Array(i).fill(0));}
    assert.deepEqual(coreCloseoutAudit.endurance,[1,1,true,1,0]);assert.deepEqual(coreCloseoutAudit.dead,[0,0]);
    assert.equal(coreCloseoutAudit.heal[0],"heal");assert.ok(coreCloseoutAudit.heal[1]>=coreCloseoutAudit.heal[2]&&coreCloseoutAudit.heal[1]<=4*coreCloseoutAudit.heal[2]);
    assert.deepEqual(coreCloseoutAudit.heal.slice(3),[1,0,true,true]);
    for(const g of coreCloseoutAudit.giants)assert.deepEqual(g,[3,"long",1,0]);
    console.log("PASS remaining core skill choices, Trance, legacy spell grants, endurance, healing and giant recovery");
    const officialMovementAudit=await page.evaluate(()=>{
      const build=(ed,race,sub)=>pcEnsure(generateCharacter({seed:"OFFICIAL-MOVEMENT",ed,race,sub:sub||"none",level:1,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));
      const halflings=["2014","2024"].map(ed=>{
        const c=build(ed,"Halfling",ed==="2014"?"Lightfoot Halfling":null);
        return {size:characterSpeciesSize(c),pass:["Tiny","Small","Medium","Large","Huge","Gargantuan","invalid"].map(size=>halflingPassThrough(c,size)),hint:pcSpeed(c).other.some(x=>x.includes("Halfling Nimbleness"))};
      });
      const air=build("2014","Genasi","Air Genasi"),earth=build("2014","Genasi","Earth Genasi"),water=build("2014","Genasi","Water Genasi");
      const airBefore=pcSpeed(air).other.some(x=>x.includes("Unending Breath"));air.conds={incapacitated:true};
      const airAfter=pcSpeed(air).other.some(x=>x.includes("Unending Breath"));
      const earthNow=pcSpeed(earth).other.find(x=>x.includes("Earth Walk"));
      const oldEarth=pcSpeed(build("2014",ELEMENTAL_EVIL_GENASI,"Earth Genasi")).other.find(x=>x.includes("Earth Walk"));
      const sea=build("2014","Elf","Sea Elf"),seaAction=pcAbilities(sea).find(a=>a.name==="Friend of the Sea"),seaResult=actRun(sea,"Friend of the Sea","confirm");
      sea.conds={incapacitated:true};const blocked=!pcAbilities(sea).some(a=>a.name==="Friend of the Sea");
      const aasimar=build("2014","Aasimar","Protector Aasimar");
      const light=spellPreparationSources(aasimar,"Light","2014").find(g=>g.kind==="species");
      const scag=[["Dwarf","Duergar"],["Halfling","Ghostwise Halfling"],["Gnome","Deep Gnome"]].map(([race,sub])=>{
        const c=build("2014",race,sub),delta=Object.fromEntries(AB.filter(a=>c.scores[a]!==c.base[a]).map(a=>[a,c.scores[a]-c.base[a]]));
        const reload=pcEnsure(JSON.parse(JSON.stringify(c)));pcLevelTo(reload,2);
        return [delta,Object.fromEntries(AB.filter(a=>reload.scores[a]!==reload.base[a]).map(a=>[a,reload.scores[a]-reload.base[a]]))];
      });
      return {halflings,airBefore,airAfter,earthNow,oldEarth,water:pcSpeed(water).other,sea:!!seaAction,seaResult,blocked,light:[light?.book,light?.ab,!!light?.innate],
        scag,age:featDesc("Genasi lifespan and alignment",build("2014",ELEMENTAL_EVIL_GENASI,"Air Genasi")),
        ordinary:halflingPassThrough(build("2014","Human","Standard Human"),"Large")};
    });
    for(const h of officialMovementAudit.halflings){assert.equal(h.size,"Small");assert.deepEqual(h.pass,[false,false,true,true,true,true,false]);assert.equal(h.hint,true);}
    assert.equal(officialMovementAudit.ordinary,false);
    assert.deepEqual([officialMovementAudit.airBefore,officialMovementAudit.airAfter],[true,false]);
    assert.match(officialMovementAudit.earthNow,/ground or a floor/);
    assert.match(officialMovementAudit.oldEarth,/Earth or stone/);
    assert.ok(officialMovementAudit.water.includes("Breathe air and water (species)"));
    assert.ok(officialMovementAudit.sea&&officialMovementAudit.blocked);
    assert.match(officialMovementAudit.seaResult,/simple idea/);
    assert.deepEqual(officialMovementAudit.light,["vgm","cha",true]);
    for(const [actual,expected] of officialMovementAudit.scag.map((v,i)=>[v,[{con:2,str:1},{dex:2,wis:1},{int:2,dex:1}][i]])){assert.deepEqual(actual[0],expected);assert.deepEqual(actual[1],expected);}
    assert.match(officialMovementAudit.age,/120 years/);
    console.log("PASS official supplemental movement, communication, ability increases and legacy Light");
    const supplementalSpeciesAudit=await page.evaluate(()=>{
      const build=(id,ed,cls="Fighter")=>{
        const race=Object.keys(PC_RACES[ed]).find(key=>PC_RACES[ed][key]?.catalogEntry?.id===id&&PC_RACES[ed][key]?.catalogEntry?.book);
        if(!race)throw Error("Missing catalog species "+id+" "+ed);
        const sub=Object.keys(PC_RACES[ed][race].subs||{})[0]||"none";
        return pcEnsure(generateCharacter({seed:"SUPPLEMENTAL-SENSES",ed,race,sub,level:1,cls,bg:"Sage",bonus:"fixed",subclass:"none"}));
      };
      const tome=[["alseid",60],["catfolk",60],["darakhul",60],["derro",120],["drow",120],["erina",60],["minotaur",60],["mushroomfolk",60],["satarre",60]];
      const other=[["reference-efota-khoravar",60],["reference-efota-shifter",60],["reference-rthw-species-dhampir",60],["reference-rthw-species-hexblood",60],["reference-rthw-species-lupin",60],
        ["reference-lfl-species-lorwyn-changeling",120],["reference-lfl-species-rimekin",60],["reference-wow-species-dracthyr",60],["reference-wow-species-draenei",60],["reference-wow-species-earthen",120],["reference-wow-species-forsaken",60],["reference-wow-species-goblin",60],["reference-wow-species-haranir",120],["reference-wow-species-pandaren",60],["reference-wow-species-troll",60],["reference-wow-species-vulpera",60],["reference-wow-species-worgen",60]];
      const senses=[...tome.flatMap(([id,n])=>["2014","2024"].map(ed=>["book-toh_"+id,n,ed])),...other.map(([id,n])=>[id,n,"2024"])].map(([id,range,ed])=>{
        const c=build(id,ed),reload=pcEnsure(JSON.parse(JSON.stringify(c)));pcLevelTo(reload,3);
        return {id,ed,expected:"Darkvision "+range+" ft",senses:speciesSenses(c),reload:speciesSenses(reload),exported:sheetText(reload)};
      });
      const mechanic=["2014","2024"].map(ed=>{
        const alseid=build("book-toh_alseid",ed),cat=build("book-toh_catfolk",ed),dar=build("book-toh_darakhul",ed),derro=build("book-toh_derro",ed),drow=build("book-toh_drow",ed),erina=build("book-toh_erina",ed),mino=build("book-toh_minotaur",ed),mush=build("book-toh_mushroomfolk",ed),gear=build("book-toh_gearforged",ed);
        const attack=(c,name)=>{const a=pcAttacks(c).find(x=>x.name===name);return [a?.die,a?.type,a?.hit===c.mods.str+c.prof];};
        const sunlight=[dar,derro,drow].map(c=>{c.speciesSunlight="target";return [rollState(c,"attack","str").dis.includes("Sunlight Sensitivity"),rollState(c,"check","wis",{skill:"Perception",speciesCheck:"sunlitSight"}).dis.includes("Sunlight Sensitivity"),rollState(c,"check","wis",{skill:"Perception"}).dis.includes("Sunlight Sensitivity")];});
        const erinaMove=pcSpeed(erina).other;erina.conds={grappled:true};const stopped=pcSpeed(erina).other;
        return {weapon:speciesWeaponTraining(alseid),alseidStealth:alseid.skills.find(s=>s.s==="Stealth").p,catSkills:["Perception","Stealth"].every(n=>cat.skills.find(s=>s.s===n).p),
          moves:pcSpeed(alseid).other,attacks:[attack(cat,"Claws"),attack(dar,"Bite"),attack(mino,"Horns")],sunlight,
          derro:[speciesSaveSources(derro,"con","spell"),speciesSaveSources(derro,"con","magic")],
          drow:["int","wis","cha","con"].map(ab=>speciesSaveSources(drow,ab,"spell")),dar:[speciesSaveSources(dar,"wis","charmed"),speciesSaveSources(dar,"con","poisoned"),dar.res],
          erina:[speciesSaveSources(erina,"con","poison"),erina.res,erinaMove,stopped],
          mush:[speciesSaveSources(mush,"con","poison"),mush.skills.find(s=>s.s==="Survival").p],gear:speciesSaveSources(gear,"con","poisoned")};
      });
      return {senses,mechanic};
    });
    for(const x of supplementalSpeciesAudit.senses){assert.ok(x.senses.includes(x.expected),x.id+" "+x.ed+" initial");assert.ok(x.reload.includes(x.expected),x.id+" reload");assert.ok(x.exported.includes(x.expected),x.id+" export");}
    for(const x of supplementalSpeciesAudit.mechanic){
      assert.deepEqual(x.weapon,["Spear","Shortbow"]);assert.ok(x.alseidStealth&&x.catSkills);
      assert.ok(x.moves.some(s=>s.includes("Quadruped"))&&x.moves.some(s=>s.includes("Woodfriend")));
      assert.deepEqual(x.attacks,[["1d4","slashing",true],["1d4","piercing",true],["1d6","piercing",true]]);
      assert.deepEqual(x.sunlight,Array.from({length:3},()=>[true,true,false]));
      assert.deepEqual(x.derro,[["Eldritch Resilience"],[]]);assert.deepEqual(x.drow,[["Mind of Steel"],["Mind of Steel"],["Mind of Steel"],[]]);
      assert.ok(x.dar[0].includes("Undead Resilience")&&x.dar[1].includes("Undead Resilience")&&x.dar[2].includes("necrotic")&&x.dar[2].includes("poison"));
      assert.deepEqual(x.erina[0],["Hardy"]);assert.ok(x.erina[1].includes("poison")&&x.erina[2].some(s=>s.startsWith("Burrow 20 ft"))&&x.erina[3].some(s=>s.startsWith("Burrow 0 ft")));
      assert.deepEqual(x.mush,[["Fungoid Form"],true]);assert.deepEqual(x.gear,["Construct Resilience"]);
    }
    console.log("PASS supplemental catalog senses, natural strikes, training and contextual saves");
    const tomeActiveAudit=await page.evaluate(()=>{
      const build=(id,ed,sub,level=1)=>{const race=Object.keys(PC_RACES[ed]).find(key=>PC_RACES[ed][key]?.catalogEntry?.id==="book-toh_"+id);const c=pcEnsure(generateCharacter({seed:"TOME-ACTIVE",ed,race,sub:sub||"none",level,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));c.used={};c.active={};return c;};
      return ["2014","2024"].map(ed=>{
        const m=build("minotaur",ed,"Bhain Kwai",11),charge=actRun(m,"Charge (Tome of Heroes)","hit"),blocked=!pcAbilities(m).some(a=>a.name==="Charge (Tome of Heroes)"),r=pcResources(m).find(r=>r.key==="tomeCharge");
        actRun(m,"Begin next Charge turn","next");const ready=pcAbilities(m).some(a=>a.name==="Charge (Tome of Heroes)");
        pcRest(m,"short");const short=m.used.tomeCharge;pcRest(m,"long");const long=m.used.tomeCharge;
        const erina=build("erina",ed),spines=actRun(erina,"Spines (Erina)","grapple");
        const rot=[1,6,11,16].map(level=>{const c=build("satarre",ed,null,level),initial=actRun(c,"Carrier of Rot","target"),ongoing=actRun(c,"Carrier of Rot ongoing damage","rot"),spent=c.used.tomeRot,blocked=actRun(c,"Carrier of Rot","target");pcRest(c,"short");return {expr:initial.expr,dc:initial.dc,expectedDC:8+c.prof+c.mods.con,ongoing:ongoing.amount,spent,blocked,recovered:c.used.tomeRot};});
        const bog=build("minotaur",ed,"Boghaid");
        return {charge,blocked,ready,max:r.max,expectedMax:Math.max(1,m.mods.con),short,long,spines,rot,load:pcLoad(m).cap/(m.scores.str||10),swim:pcSpeed(m).other.includes("Swim 25 ft"),breath:speciesBreathesAirWater(m),bog:bog.skills.find(s=>s.s==="Performance").p,cold:speciesSaveSources(bog,"con","coldDamage")};
      });
    });
    for(const x of tomeActiveAudit){
      assert.ok(x.charge.amount>=1&&x.charge.amount<=6);assert.match(x.charge.msg,/10 ft/);assert.ok(x.blocked&&x.ready);assert.equal(x.max,x.expectedMax);assert.deepEqual([x.short,x.long],[1,0]);
      assert.ok(x.spines.amount>=1&&x.spines.amount<=4);
      assert.deepEqual([x.load,x.swim,x.breath],[20,true,false]);assert.ok(x.bog);assert.deepEqual(x.cold,["Wooly"]);
      for(const [i,r] of x.rot.entries()){assert.equal(r.expr,(i+1)+"d4");assert.equal(r.dc,r.expectedDC);assert.ok(r.ongoing>=i+1&&r.ongoing<=(i+1)*4);assert.equal(r.spent,1);assert.match(r.blocked,/Not enough/);assert.equal(r.recovered,0);}
    }
    console.log("PASS Tome of Heroes Charge, Spines and Carrier of Rot");
    const tomeLineageAudit=await page.evaluate(()=>{
      const build=(id,ed,sub,level=1)=>{const race=Object.keys(PC_RACES[ed]).find(key=>PC_RACES[ed][key]?.catalogEntry?.id==="book-toh_"+id);const c=pcEnsure(generateCharacter({seed:"TOME-LINEAGES",ed,race,sub:sub||"none",level,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));c.used={};c.active={};return c;};
      return ["2014","2024"].map(ed=>{
        const fixed=[["catfolk","Malkin","Investigation"],["derro","Mutated","Athletics"],["derro","Uncorrupted","Insight"],["mushroomfolk","Acid Cap","Athletics"],["mushroomfolk","Favored","Persuasion"],["mushroomfolk","Morel","Stealth"],["darakhul","Elf/Shadow Fey Heritage","Perception"]].map(([id,sub,skill])=>build(id,ed,sub).skills.find(s=>s.s===skill).p);
        const choices=[["satarre",null,"Keeper of Secrets"],["catfolk","Pantheran","One With the Wilds"],["drow","Purified","Born Leader"]].map(([id,sub,key])=>{
          const c=build(id,ed,sub),rule=CHOICES[key],chosen=rule.opts(c).slice(0,rule.n(c)).map(x=>x[0]);c.choices={...c.choices,[key]:chosen};pcRecompute(c);
          const initial=chosen.every(n=>c.skills.find(s=>s.s===n).tomeChoiceGranted),copy=pcEnsure(JSON.parse(JSON.stringify(c)));pcLevelTo(copy,2);pcRecompute(copy);
          const saved=chosen.every(n=>copy.skills.find(s=>s.s===n).p);copy.choices[key]=[];pcRecompute(copy);
          return {count:chosen.length,expected:rule.n(c),initial,saved,removed:chosen.every(n=>!copy.skills.find(s=>s.s===n).p)};
        });
        const bog=build("minotaur",ed,"Boghaid");bog.choices={...bog.choices,"Storied Culture":["Shawm"]};
        const d=build("derro",ed,"Uncorrupted"),far=build("derro",ed,"Far-Touched"),fever=build("drow",ed,"Fever-Bit"),acid=build("mushroomfolk",ed,"Acid Cap",7),sat=build("satarre",ed),dwarf=build("darakhul",ed,"Dwarf Heritage");
        const damage=actRun(acid,"Acid Spores (Mushroomfolk)","hit");pcRest(acid,"short");const short=acid.used.tomeAcidSpores;pcRest(acid,"long");const long=acid.used.tomeAcidSpores;
        const instrument=profInfo(bog).tools.includes("Shawm (Storied Culture)"),planar=rollState(sat,"check","int",{skill:"Arcana",speciesCheck:"planarArcana"}).adv;
        return {fixed,choices,instrument,planar,ordinary:rollState(sat,"check","int",{skill:"Arcana"}).adv,psychic:d.res.includes("psychic"),insanity:speciesSaveSources(d,"wis","insanity"),fear:speciesSaveSources(far,"wis","frightened"),charm:speciesSaveSources(far,"wis","charmed"),necrotic:fever.res.includes("necrotic"),death:rollState(fever,"save","",{deathSave:true}).adv,feverFear:speciesSaveSources(fever,"wis","frightened"),acid:acid.res.includes("acid"),damage:damage.amount,short,long,dwarfHP:raceInfo(ed,dwarf.race,dwarf.sub).hpLv};
      });
    });
    for(const x of tomeLineageAudit){
      assert.ok(x.fixed.every(Boolean));for(const q of x.choices){assert.equal(q.count,q.expected);assert.ok(q.initial&&q.saved&&q.removed);}
      assert.ok(x.instrument&&x.planar.includes("Keeper of Secrets")&&!x.ordinary.includes("Keeper of Secrets"));
      assert.ok(x.psychic&&x.necrotic&&x.acid);assert.deepEqual(x.insanity,["Psychic Barrier"]);assert.deepEqual(x.fear,["Insanity"]);assert.deepEqual(x.charm,["Insanity"]);assert.ok(x.death.includes("Deathly Resilience"));assert.deepEqual(x.feverFear,["Near-Death Experience"]);
      assert.deepEqual([x.damage,x.short,x.long,x.dwarfHP],[4,1,0,1]);
    }
    console.log("PASS Tome lineage proficiencies, resistances, saves and Acid Spores");
    const tomeSpellsReactions=await page.evaluate(()=>{
      const build=(id,ed,sub,level=1)=>{const race=Object.keys(PC_RACES[ed]).find(key=>PC_RACES[ed][key]?.catalogEntry?.id==="book-toh_"+id);const c=pcEnsure(generateCharacter({seed:"TOME-SPELLS",ed,race,sub,level,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));c.used={};c.active={};syncGrantedSpells(c);return c;};
      return ["2014","2024"].map(ed=>{
        const spells=[["derro","Far-Touched","cha","Vicious Mockery","Enthrall","Fear"],["drow","Purified","int","Poison Spray","Suggestion","Tongues"],["mushroomfolk","Favored","cha","Spare the Dying","Bless"]].map(([id,sub,ab,...names])=>{
          const low=build(id,ed,sub,1),high=build(id,ed,sub,5);
          const sources=names.map(name=>spellPreparationSources(high,name,ed).find(s=>s.kind==="species"&&s.book==="toh"));
          const resources=pcResources(high),keys=sources.slice(1).map(s=>s?.free);
          for(const key of keys)if(key)high.used[key]=1;
          pcRest(high,"short");const short=keys.map(key=>high.used[key]);pcRest(high,"long");const long=keys.map(key=>high.used[key]);
          return {ab,known:sources.map(s=>[s?.ab,s?.innate]),early:names.slice(1).every(name=>!spellPreparationSources(low,name,ed).some(s=>s.kind==="species"&&s.book==="toh")),keys,short,long,resources:keys.every(key=>resources.some(r=>r.key===key&&r.max===1&&r.recharge==="long"))};
        });
        const drow=build("darakhul",ed,"Drow Heritage",11),bite=actRun(drow,"Poison Bite (Darakhul)","critical"),blocked=actRun(drow,"Poison Bite (Darakhul)","hit");pcRest(drow,"short");
        const kobold=build("darakhul",ed,"Kobold Heritage"),devious=actRun(kobold,"Devious Bite","hit");
        const gnome=build("darakhul",ed,"Gnome Heritage");actRun(gnome,"Magical Hunger","spell");const temp=gnome.hpTemp;pcRest(gnome,"short");gnome.hpTemp=20;actRun(gnome,"Magical Hunger","spell");
        const tiefling=build("darakhul",ed,"Tiefling Heritage"),rebuke=actRun(tiefling,"Necrotic Rebuke","hit");pcRest(tiefling,"short");const short=tiefling.used.tomeNecroticRebuke;pcRest(tiefling,"long");const long=tiefling.used.tomeNecroticRebuke;
        return {spells,bite:bite.amount,blocked,recovered:drow.used.tomePoisonBite,devious:devious.amount,temp,expectedTemp:Math.max(1,gnome.mods.con),kept:gnome.hpTemp,rebuke:rebuke.amount,expectedRebuke:Math.max(1,tiefling.mods.cha),short,long};
      });
    });
    for(const x of tomeSpellsReactions){
      for(const s of x.spells){assert.ok(s.known.every(([ab,innate])=>ab===s.ab&&innate));assert.ok(s.early&&s.resources);assert.ok(s.short.every(v=>v===1)&&s.long.every(v=>v===0));}
      assert.equal(x.spells[0].keys[0],x.spells[0].keys[1]);assert.notEqual(x.spells[1].keys[0],x.spells[1].keys[1]);
      assert.ok(x.bite>=6&&x.bite<=36);assert.match(x.blocked,/Not enough/);assert.equal(x.recovered,0);assert.ok(x.devious>=1&&x.devious<=4);
      assert.equal(x.temp,x.expectedTemp);assert.equal(x.kept,20);assert.equal(x.rebuke,x.expectedRebuke);assert.deepEqual([x.short,x.long],[1,0]);
    }
    console.log("PASS Tome lineage spell grants and Darakhul reactions");
    const tomeHeritageAudit=await page.evaluate(()=>{
      const build=(id,ed,sub,level=5)=>{const race=Object.keys(PC_RACES[ed]).find(key=>PC_RACES[ed][key]?.catalogEntry?.id==="book-toh_"+id);const c=pcEnsure(generateCharacter({seed:"TOME-HERITAGE",ed,race,sub,level,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));c.used={};c.active={};return c;};
      return ["2014","2024"].map(ed=>{
        const g=build("gearforged",ed,"Gnome Chassis");g.choices={...g.choices,"Mental Fortitude":["wis"]};g.hpCur=Math.ceil(g.hp/2);const unavailable=!pcAbilities(g).some(a=>a.name==="Quick Fix");
        g.hpCur=Math.ceil(g.hp/2)-1;actRun(g,"Quick Fix");const temp=g.hpTemp,spent=g.used.tomeQuickFix;pcRest(g,"short");const recovered=g.used.tomeQuickFix;
        const copy=pcEnsure(JSON.parse(JSON.stringify(g)));pcLevelTo(copy,6);const magic=speciesSaveSources(copy,"wis","magic"),other=speciesSaveSources(copy,"int","magic");copy.choices["Mental Fortitude"]=[];
        const kobold=build("gearforged",ed,"Kobold Chassis"),clutch=actRun(kobold,"Clutch Aide","help");
        const dr=build("darakhul",ed,"Dragonborn Heritage"),corrupt=actRun(dr,"Corrupted Bite","attack"),blocked=actRun(dr,"Corrupted Bite","attack");pcRest(dr,"short");const short=dr.used.tomeCorruptedBite;pcRest(dr,"long");const long=dr.used.tomeCorruptedBite;
        const tr=build("darakhul",ed,"Trollkin Heritage"),regen=actRun(tr,"Regenerative Bite","attack"),raven=build("darakhul",ed,"Ravenfolk"),flight=actRun(raven,"Sudden Bite and Flight","attack");
        return {unavailable,temp,expected:g.prof,spent,recovered,magic,other,removed:speciesSaveSources(copy,"wis","magic"),clutch,corrupt,blocked,short,long,regen,regenSpent:tr.used.tomeRegenerativeBite,flight};
      });
    });
    for(const x of tomeHeritageAudit){
      assert.ok(x.unavailable);assert.deepEqual([x.temp,x.spent,x.recovered],[x.expected,1,0]);assert.deepEqual(x.magic,["Mental Fortitude"]);assert.deepEqual(x.other,[]);assert.deepEqual(x.removed,[]);
      assert.match(x.clutch,/bonus action/);assert.match(x.corrupt,/5 necrotic damage/);assert.match(x.blocked,/Not enough/);assert.deepEqual([x.short,x.long],[1,0]);assert.match(x.regen,/half the actual damage/);assert.equal(x.regenSpent,1);assert.match(x.flight,/Dodge as a reaction/);
    }
    console.log("PASS Tome Gearforged and Darakhul heritage actions");
    const revisedDefenseAudit=await page.evaluate(()=>{
      const build=(id,level=5)=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id===id);if(!race)throw Error("Missing species "+id);const sub=Object.keys(PC_RACES[ed][race].subs||{})[0]||"none";return pcEnsure(generateCharacter({seed:"SUPPLEMENTAL-DEFENSE",ed,race,sub,level,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const defenses=[["reference-rthw-species-dhampir","necrotic"],["reference-wow-species-earthen","poison"],["reference-lfl-species-flamekin","fire"],["reference-wow-species-forsaken","necrotic"],["reference-wow-species-mechagnome","poison"],["reference-lfl-species-rimekin","cold"],["reference-wow-species-vulpera","fire"],["reference-efota-kalashtar","psychic"],["reference-efota-warforged","poison"],["book-toh_satarre","necrotic"],["book-toh_gearforged","poison"]].map(([id,type])=>{const c=build(id);const copy=pcEnsure(JSON.parse(JSON.stringify(c)));pcLevelTo(copy,6);return [id,c.res.includes(type),copy.res.includes(type)];});
      const k=build("reference-efota-kalashtar"),w=build("reference-efota-warforged");
      const dual=["wis","cha","int"].map(ab=>rollState(k,"save",ab).adv.includes("Dual Mind"));
      const telepathy=speciesSenses(k).some(s=>s.includes("Mind Link 50 ft"));
      const protection=pcAC(w).src.includes("Integrated Protection +1"),poison=speciesSaveSources(w,"con","poisoned");
      const picks=[["reference-efota-changeling","Changeling Instincts"],["reference-efota-shifter","Bestial Instincts"],["reference-efota-warforged","Specialized Design skill"]].map(([id,key])=>{
        const c=build(id),rule=CHOICES[key],names=rule.opts(c).slice(0,rule.n(c)).map(x=>x[0]);c.choices={...c.choices,[key]:names};pcRecompute(c);
        const owned=names.every(n=>c.skills.find(s=>s.s===n)?.tomeChoiceGranted),copy=pcEnsure(JSON.parse(JSON.stringify(c)));pcLevelTo(copy,6);pcRecompute(copy);
        const retained=names.every(n=>copy.skills.find(s=>s.s===n)?.p);copy.choices[key]=[];pcRecompute(copy);
        return [key,names.length,rule.n(c),owned,retained,names.every(n=>!copy.skills.find(s=>s.s===n)?.p)];
      });
      w.choices={...w.choices,"Specialized Design tool":["Smith's tools"]};
      const tool=CHOICES["Specialized Design tool"].opts(w)[0][0];w.choices["Specialized Design tool"]=[tool];
      return {defenses,dual,telepathy,protection,poison,picks,tool:profInfo(w).tools.includes(tool+" (Specialized Design)")};
    });
    for(const [id,initial,reload] of revisedDefenseAudit.defenses)assert.ok(initial&&reload,id+" resistance");
    assert.deepEqual(revisedDefenseAudit.dual,[true,true,false]);assert.ok(revisedDefenseAudit.telepathy&&revisedDefenseAudit.protection&&revisedDefenseAudit.tool);assert.deepEqual(revisedDefenseAudit.poison,["Construct Resilience"]);
    for(const [key,count,expected,owned,retained,removed] of revisedDefenseAudit.picks){assert.equal(count,expected,key);assert.ok(owned&&retained&&removed,key);}
    console.log("PASS revised Eberron choices, saves, armor and supplemental damage resistances");
    const revisedTransformAudit=await page.evaluate(()=>{
      const build=(id,sub)=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="reference-efota-"+id);if(!race)throw Error("Missing species "+id);const c=pcEnsure(generateCharacter({seed:"EFOTA-FORMS",ed,race,sub:sub||"none",level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));c.used={};c.active={};c.hpCur=c.hp;return c;};
      const shifts=["Beasthide","Longtooth","Swiftstride","Wildhunt"].map(sub=>{
        const c=build("shifter",sub),resource=pcResources(c).find(r=>r.key==="efotaShift"),baseAC=pcAC(c).ac,baseSpeed=pcSpeed(c).speed;
        actRun(c,REVISED_SHIFT);const active=speciesFormActive(c,REVISED_SHIFT),temp=c.hpTemp,spent=c.used.efotaShift,notes=pcFx(c).notes.some(n=>n.includes(sub)),wis=rollState(c,"check","wis").adv.includes("Wildhunt Shifting");
        const fx=pcFx(c),ac=pcAC(c).ac-baseAC,speed=pcSpeed(c).speed-baseSpeed,bite=fx.attacks.find(a=>a.name.startsWith("Longtooth fangs"));
        const saved=pcEnsure(JSON.parse(JSON.stringify(c)));const reloaded=speciesFormActive(saved,REVISED_SHIFT),reloadedAC=pcAC(saved).ac-baseAC,reloadedSpeed=pcSpeed(saved).speed-baseSpeed; saved.speciesFormUntil=Date.now()-1000;syncSpeciesForm(saved);
        const cleared=pcAC(saved).ac===baseAC&&pcSpeed(saved).speed===baseSpeed&&!pcFx(saved).attacks.some(a=>a.name.startsWith("Longtooth fangs"));
        pcRest(c,"short");const short=c.used.efotaShift,ended=!speciesFormActive(c,REVISED_SHIFT);pcRest(c,"long");
        return {sub,max:resource.max,prof:c.prof,temp,spent,active,notes,wis,reloaded,expired:!speciesFormActive(saved,REVISED_SHIFT),short,ended,long:c.used.efotaShift,ac,speed,reloadedAC,reloadedSpeed,cleared,bite:bite?[bite.die,bite.type,bite.hit,bite.mod]:null,str:c.mods.str};
      });
      const ch=build("changeling"),stats=JSON.stringify(ch.scores);actRun(ch,"Shape-Shifter","Small");const small=characterSpeciesSize(ch),adv=rollState(ch,"check","cha").adv.includes("Shape-Shifter"),save=rollState(ch,"save","cha").adv.includes("Shape-Shifter");
      pcRest(ch,"long");const persisted=characterSpeciesSize(ch);actRun(ch,"Shape-Shifter","Medium");const medium=characterSpeciesSize(ch);actRun(ch,"Shape-Shifter","original");
      const k=build("kalashtar"),before=pcAbilities(k).some(a=>a.name==="Select dream skill");pcRest(k,"long");const option=k.skills.find(s=>!s.p).s;actRun(k,"Select dream skill",option);
      const gained=k.skills.find(s=>s.s===option).p,locked=!pcAbilities(k).some(a=>a.name==="Select dream skill");pcRest(k,"short");const shortSkill=k.skills.find(s=>s.s===option).p;pcRest(k,"long");
      const kh=build("khoravar");actRun(kh,"Lethargy Resilience","failed");const cooldown=kh.efotaLethargyRests;pcRest(kh,"short");const unchanged=kh.efotaLethargyRests===cooldown,blocked=!pcAbilities(kh).some(a=>a.name==="Lethargy Resilience");
      for(let i=0;i<cooldown;i++)pcRest(kh,"long");
      const w=build("warforged");
      return {shifts,shape:[small,adv,save,persisted,medium,!ch.efotaShape,JSON.stringify(ch.scores)===stats],dream:[before,gained,locked,shortSkill,!k.skills.find(s=>s.s===option).p,pcAbilities(k).some(a=>a.name==="Select dream skill")],lethargy:[cooldown,unchanged,blocked,kh.efotaLethargyRests,pcAbilities(kh).some(a=>a.name==="Lethargy Resilience")],hours:coreLongRestHours(w),warforgedHints:pcAbilities(w).some(a=>a.name==="Sentry’s Rest")&&pcAbilities(w).some(a=>a.name==="Tireless (Warforged)"),ac:pcAC(w).src.includes("Integrated Protection +1")};
    });
    for(const x of revisedTransformAudit.shifts){
      assert.equal(x.max,x.prof);assert.equal(x.spent,1);assert.ok(x.active&&x.notes&&x.reloaded&&x.expired&&x.ended&&x.cleared);
      if(x.sub==="Beasthide")assert.ok(x.temp>=2*x.prof+1&&x.temp<=2*x.prof+6);else assert.equal(x.temp,2*x.prof);
      assert.deepEqual([x.ac,x.reloadedAC],[x.sub==="Beasthide"?1:0,x.sub==="Beasthide"?1:0]);
      assert.deepEqual([x.speed,x.reloadedSpeed],[x.sub==="Swiftstride"?10:0,x.sub==="Swiftstride"?10:0]);
      assert.deepEqual(x.bite,x.sub==="Longtooth"?["1d6","piercing",x.str+x.prof,x.str]:null);
      assert.equal(x.wis,x.sub==="Wildhunt");assert.deepEqual([x.short,x.long],[1,0]);
    }
    assert.deepEqual(revisedTransformAudit.shape,["Small",true,false,"Small","Medium",true,true]);
    assert.deepEqual(revisedTransformAudit.dream,[false,true,true,true,true,true]);
    assert.ok(revisedTransformAudit.lethargy[0]>=1&&revisedTransformAudit.lethargy[0]<=4);assert.deepEqual(revisedTransformAudit.lethargy.slice(1),[true,true,0,true]);
    assert.equal(revisedTransformAudit.hours,6);assert.ok(revisedTransformAudit.warforgedHints&&revisedTransformAudit.ac);
    console.log("PASS revised Eberron transformations and rest-dependent features");
    const khoravarGiftAudit=await page.evaluate(()=>{
      const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="reference-efota-khoravar");
      const c=pcEnsure(generateCharacter({seed:"KHORAVAR",ed,race,sub:"none",level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));
      const grants=pc=>pc.prepared.filter(p=>p.sources?.some(s=>s.kind==="species"&&s.feature==="Fey Gift")).map(p=>p.n);
      const starting=grants(c),alternate=CHOICES["Fey Gift Cantrip"].opts(c).find(([id])=>id!=="Friends")[0];
      const early=feyGiftCantripChange(c,alternate);
      pcRest(c,"short");const shortLocked=!c.efotaFeyGiftSwap;
      pcRest(c,"long");const swapped=feyGiftCantripChange(c,alternate),again=feyGiftCantripChange(c,"Friends");
      const saved=pcEnsure(JSON.parse(JSON.stringify(c)));
      return {starting,early,shortLocked,swapped,again,alternate,granted:grants(saved),
        fey:speciesSaveSources(c,"wis","charmed").includes("Fey Ancestry")&&!speciesSaveSources(c,"wis","frightened").includes("Fey Ancestry")};
    });
    assert.deepEqual(khoravarGiftAudit.starting,["Friends"]);assert.deepEqual(khoravarGiftAudit.granted,[khoravarGiftAudit.alternate]);
    assert.equal(khoravarGiftAudit.early,false);assert.equal(khoravarGiftAudit.again,false);
    assert.ok(khoravarGiftAudit.shortLocked&&khoravarGiftAudit.swapped&&khoravarGiftAudit.fey);
    console.log("PASS Khoravar rest-gated cantrip and Fey Ancestry");
    const khoravarSkillAudit=await page.evaluate(()=>{
      const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="reference-efota-khoravar");
      const c=pcEnsure(generateCharacter({seed:"KHORAVAR-SKILL",ed,race,sub:"none",level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));
      const initialSkill=c.skills.find(s=>!s.p).s,base=c.skills.filter(s=>s.p).map(s=>s.s);
      actRun(c,"Choose Skill Versatility",initialSkill);
      const initial=c.skills.find(s=>s.s===initialSkill).p,locked=!pcAbilities(c).some(a=>a.name==="Choose Skill Versatility");
      pcRest(c,"short");const shortLocked=!c.efotaVersatilitySwap;
      pcRest(c,"long");const tool=khoravarVersatilityOptions(c).find(([id])=>id.startsWith("tool:"))[0];
      actRun(c,"Choose Skill Versatility",tool);
      const saved=pcEnsure(JSON.parse(JSON.stringify(c)));
      return {initial,locked,shortLocked,skillRemoved:!saved.skills.find(s=>s.s===initialSkill).p,
        basePreserved:base.every(name=>saved.skills.find(s=>s.s===name).p),toolOwned:profInfo(saved).tools.includes(tool.slice(5)+" (Skill Versatility)"),
        toolLocked:!pcAbilities(saved).some(a=>a.name==="Choose Skill Versatility")};
    });
    for(const [key,ok] of Object.entries(khoravarSkillAudit))assert.ok(ok,key);
    console.log("PASS Khoravar rest-gated skill/tool proficiency replacement");
    const warforgedProtectionAudit=await page.evaluate(()=>{
      const build=(id,cls="Fighter")=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="reference-efota-"+id);return pcEnsure(generateCharacter({seed:"WARFORGED-PROTECTION",ed,race,sub:"none",level:10,cls,bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const w=build("warforged","Ranger"),kh=build("khoravar"),saved=pcEnsure(JSON.parse(JSON.stringify(w)));
      const causes=["dehydration","malnutrition","suffocation","other"].map(cause=>!!speciesConditionProtection(saved,"exhaustion",cause));
      const sleep=[!!speciesConditionProtection(saved,"unconscious","magicalSleep"),!!speciesConditionProtection(saved,"unconscious","other"),!!speciesConditionProtection(kh,"unconscious","magicalSleep")];
      const armor=[speciesArmorRemovalProtection(saved,true),speciesArmorRemovalProtection(saved,false)];saved.death={dead:true};armor.push(speciesArmorRemovalProtection(saved,true));
      const passive=pcAbilities(w).find(a=>a.name==="Tireless (Warforged)"),ranger=pcAbilities(w).find(a=>a.name==="Tireless");
      const e={},who={t:"pc",id:"warforged-protection-test",pc:w};
      const blocked=[fightAddCond({},e,who,{k:"exhaustion",cause:"suffocation"}),fightAddCond({},e,who,{k:"unconscious",cause:"magicalSleep"})];
      return {causes,sleep,armor,fightBlocked:blocked.every(v=>v===null)&&!e.pcConds,collision:!!passive&&!actSpec(passive)&&!!ranger&&ranger.res==="rangerTireless"&&!!actSpec(ranger)};
    });
    assert.deepEqual(warforgedProtectionAudit.causes,[true,true,true,false]);
    assert.deepEqual(warforgedProtectionAudit.sleep,[true,false,false]);
    assert.deepEqual(warforgedProtectionAudit.armor,[true,false,false]);
    assert.ok(warforgedProtectionAudit.collision&&warforgedProtectionAudit.fightBlocked);
    console.log("PASS Warforged cause-specific protections and Ranger Tireless separation");
    const tomeVitalityAudit=await page.evaluate(()=>{
      const build=(ed,id,sub)=>{const race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="book-toh_"+id);return pcEnsure(generateCharacter({seed:"TOME-VITALITY",ed,race,sub:sub||"none",level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      return ["2014","2024"].map(ed=>{
        const states=[build(ed,"darakhul","Derro Heritage"),build(ed,"gearforged","Gnome Chassis")].map(c=>{
          pcInvUpgrade(c);
          c.coins ||= {cp:0,sp:0,ep:0,gp:0,pp:0};
          const hours=coreLongRestHours(c),hint=rosterHTML(c).includes("6h dormancy");
          const normal=rollState(c,"check","wis",{skill:"Perception"}).dis.includes("Dormant state");
          c.tomeDormant=true;
          const saved=pcEnsure(JSON.parse(JSON.stringify(c))),dormant=tomeDormant(saved);
          const perception=rollState(saved,"check","wis",{skill:"Perception"}).dis.includes("Dormant state");
          const other=rollState(saved,"check","wis",{skill:"Insight"}).dis.includes("Dormant state");
          pcRest(saved,"long");return [hours,hint,normal,dormant,perception,other,!tomeDormant(saved)];
        });
        const erina=build(ed,"erina"),mino=build(ed,"minotaur","Bhain Kwai");
        const erinaCopy=pcEnsure(JSON.parse(JSON.stringify(erina)));pcLevelTo(erinaCopy,6);
        return {ed,states,keen:[erina,erinaCopy].every(c=>c.skills.some(s=>s.s==="Perception"&&s.p)),labyrinth:pcSpeed(mino).other.some(s=>s.includes("Labyrinth Sense")&&s.includes("without a check"))};
      });
    });
    for(const x of tomeVitalityAudit){for(const state of x.states)assert.deepEqual(state,[6,true,false,true,true,false,true]);assert.ok(x.keen&&x.labyrinth,x.ed);}
    console.log("PASS Tome of Heroes dormancy, Erina skill and Minotaur navigation");
    const coreSleepAudit=await page.evaluate(()=>{
      const make=(ed,race,sub)=>pcEnsure(generateCharacter({seed:"CORE-SPECIES-SLEEP",ed,race,sub,level:5,cls:"Fighter",bg:"Sage",subclass:"none"}));
      const elves=["2014","2024"].flatMap(ed=>["High Elf","Wood Elf","Drow"].map(sub=>make(ed,"Elf",sub)));
      const half=make("2014","Half-Elf","Standard Half-Elf"), human=make("2024","Human","none");
      const checks=[...elves,half].map(original=>{
        const c=pcEnsure(JSON.parse(JSON.stringify(original))),e={enemies:[]},w={t:"pc",id:"sleep-test",pc:c};
        const label=speciesMagicalSleepProtection(c);
        const blocked=fightAddCond({},e,w,{k:"unconscious",cause:"magicalSleep"})===null&&!e.pcConds&&!condOn(c,"unconscious");
        const ordinary=fightAddCond({},e,w,{k:"unconscious",cause:"other"});
        const applied=!!ordinary&&condOn(c,"unconscious");if(ordinary)fightRemoveCond({},e,w,ordinary.id);
        c.hpCur=0;pcDamaged(c,1,false);
        return [label,blocked,applied,condOn(c,"unconscious")];
      });
      human.traits=[...(human.traits||[]),"Fey Ancestry","Trance"];
      return {checks,unrelated:!speciesMagicalSleepProtection(human)};
    });
    assert.deepEqual(coreSleepAudit.checks.map(x=>x[0]),["Fey Ancestry","Fey Ancestry","Fey Ancestry","Trance","Trance","Trance","Fey Ancestry"]);
    assert.ok(coreSleepAudit.checks.every(x=>x.slice(1).every(Boolean)));
    assert.ok(coreSleepAudit.unrelated);
    console.log("PASS core Elf and legacy Half-Elf sleep protection is distinct from other unconsciousness");
    const tomeFeyAudit=await page.evaluate(()=>{
      const build=(ed,id,sub)=>{const race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="book-toh_"+id);return pcEnsure(generateCharacter({seed:"TOME-FEY",ed,race,sub,level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      return ["2014","2024"].map(ed=>{
        const d=build(ed,"drow","Delver"),h=build(ed,"darakhul","Halfling Heritage"),other=build(ed,"darakhul","Derro Heritage"),e={};
        const saved=pcEnsure(JSON.parse(JSON.stringify(d)));
        const blocked=fightAddCond({},e,{t:"pc",id:"drow-test",pc:saved},{k:"unconscious",cause:"magicalSleep"})===null&&!e.pcConds;
        const action=pcAbilities(h).find(a=>a.name==="Ill Fortune"),damage=actRun(h,"Ill Fortune","miss");
        return {ed,save:speciesSaveSources(saved,"wis","charmed").includes("Fey Ancestry"),sleep:!!speciesConditionProtection(saved,"unconscious","magicalSleep"),normal:!speciesConditionProtection(saved,"unconscious","other"),blocked,other:!speciesConditionProtection(other,"unconscious","magicalSleep"),fortune:!!action&&damage.amount===Math.max(2,2*h.mods.con)&&!pcAbilities(other).some(a=>a.name==="Ill Fortune")};
      });
    });
    for(const x of tomeFeyAudit)for(const [key,value] of Object.entries(x))if(key!=="ed")assert.ok(value,x.ed+" "+key);
    console.log("PASS Tome of Heroes Drow Fey Ancestry and Halfling Heritage Ill Fortune");
    const calculatingInsanityAudit=await page.evaluate(()=>{
      const build=(ed,sub)=>{const race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="book-toh_darakhul");return pcEnsure(generateCharacter({seed:"CALCULATING-INSANITY",ed,race,sub,level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const legacy=build("2014","Derro Heritage"),modern=build("2024","Derro Heritage"),other=build("2014","Halfling Heritage");
      const spell=legacy.prepared.find(p=>p.n==="True Strike"),grant=spell?.sources?.find(s=>s.free==="tomeCalculatingInsanity"),res=c=>pcResources(c).find(r=>r.key==="tomeCalculatingInsanity");
      const max=res(modern).max,hasAction=pcAbilities(modern).some(a=>a.name==="Record Calculating Insanity");actRun(modern,"Record Calculating Insanity","cast");
      const saved=pcEnsure(JSON.parse(JSON.stringify(modern))),used=saved.used.tomeCalculatingInsanity;pcRest(saved,"short");const short=saved.used.tomeCalculatingInsanity;pcRest(saved,"long");
      return {grant:!!grant&&grant.ab==="cha"&&grant.castingTime==="Bonus action",legacyMax:res(legacy).max===Math.max(1,legacy.mods.cha),max:max===Math.max(1,modern.mods.cha),hasAction,used,short,long:saved.used.tomeCalculatingInsanity,isolated:!res(other)};
    });
    assert.ok(calculatingInsanityAudit.grant&&calculatingInsanityAudit.legacyMax&&calculatingInsanityAudit.max&&calculatingInsanityAudit.hasAction&&calculatingInsanityAudit.isolated);
    assert.deepEqual([calculatingInsanityAudit.used,calculatingInsanityAudit.short,calculatingInsanityAudit.long],[1,1,0]);
    console.log("PASS Darakhul Calculating Insanity, legacy grant and rest recovery");
    const darakhulHungerAudit=await page.evaluate(()=>{
      const build=(ed,id,sub)=>{const race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="book-toh_"+id);return pcEnsure(generateCharacter({seed:"TOME-HUNGER",ed,race,sub,level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      return ["2014","2024"].map(ed=>{
        const c=build(ed,"darakhul","Halfling Heritage"),gear=build(ed,"gearforged","Gnome Chassis");
        c.hpCur=Math.max(1,c.hp-5);const hp=c.hpCur;
        actRun(c,"Record Hunger for Flesh","missed");
        const saved=pcEnsure(JSON.parse(JSON.stringify(c)));
        const blocked=darakhulHungerBlocked(saved)&&exhOf(saved)===1&&healSelf(saved,5)===0;
        pcRest(saved,"long");const restBlocked=saved.hpCur===hp&&exhOf(saved)===1;
        actRun(saved,"Record Hunger for Flesh","fed");const normalMealBlocked=darakhulHungerBlocked(saved);
        actRun(saved,"Record Hunger for Flesh","feast");const mealUnlocked=!darakhulHungerBlocked(saved)&&exhOf(saved)===1;
        const healing=healSelf(saved,5)>0;pcRest(saved,"short");
        return {ed,blocked,restBlocked,normalMealBlocked,mealUnlocked,healing,shortRecovery:exhOf(saved)===0,undead:pcAbilities(saved).some(a=>a.name==="Imperfect Undeath"),construct:pcAbilities(gear).some(a=>a.name==="Living Construct")&&!darakhulHungerBlocked(gear)};
      });
    });
    for(const row of darakhulHungerAudit)for(const [key,value] of Object.entries(row))if(key!=="ed")assert.ok(value,row.ed+" "+key);
    console.log("PASS Darakhul hunger and recovery, undead and construct targeting guidance");
    const tomeProficiencyAudit=await page.evaluate(()=>{
      const build=(ed,id,sub)=>{const race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="book-toh_"+id);return pcEnsure(generateCharacter({seed:"TOME-PROF",ed,race,sub,level:5,cls:"Wizard",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      return ["2014","2024"].flatMap(ed=>[["drow","Delver","Delver training","Delver tool",1],["darakhul","Human/Half-Elf Heritage","Darakhul Versatility","Darakhul Versatility tool",2]].map(([id,sub,skillKey,toolKey,count])=>{
        const c=build(ed,id,sub),skills=CHOICES[skillKey].opts(c).slice(0,count).map(x=>x[0]),tool=CHOICES[toolKey].opts(c)[0][0],baseline=c.skills.filter(s=>s.p).map(s=>s.s);
        c.choices={...c.choices,[skillKey]:skills,[toolKey]:[tool]};pcRecompute(c);
        const saved=pcEnsure(JSON.parse(JSON.stringify(c))),gained=skills.length===count&&skills.every(n=>saved.skills.find(s=>s.s===n).p),toolOwned=profInfo(saved).tools.includes(tool+" ("+toolKey+")");
        saved.choices[skillKey]=[];saved.choices[toolKey]=[];pcRecompute(saved);
        return {ed,id,gained,toolOwned,removed:skills.every(n=>!saved.skills.find(s=>s.s===n).p)&&!profInfo(saved).tools.includes(tool+" ("+toolKey+")"),preserved:baseline.every(n=>saved.skills.find(s=>s.s===n).p)};
      }));
    });
    for(const r of tomeProficiencyAudit)assert.ok(r.gained&&r.toolOwned&&r.removed&&r.preserved,r.ed+" "+r.id);
    console.log("PASS Tome of Heroes lineage skill and tool proficiency");
    const tomeMartialAudit=await page.evaluate(()=>{
      const build=(ed,id,sub)=>{const race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="book-toh_"+id);return pcEnsure(generateCharacter({seed:"TOME-MARTIAL",ed,race,sub,level:5,cls:"Wizard",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      return ["2014","2024"].flatMap(ed=>[["drow","Delver","Delver martial proficiency",1],["gearforged","Dwarf Chassis","Remembered Training",2]].map(([id,sub,key,count])=>{
        const c=build(ed,id,sub),choices=CHOICES[key].opts(c).slice(0,count).map(x=>x[0]);
        c.choices={...c.choices,[key]:choices};pcRecompute(c);
        const saved=pcEnsure(JSON.parse(JSON.stringify(c))),armor=armorTraining(saved);
        const selected=choices.length===count&&choices.every(n=>speciesWeaponTraining(saved).includes(n)&&eqProficient(saved,{n,cat:"Martial Melee",st:[]}));
        saved.choices[key]=[];pcRecompute(saved);
        return {ed,id,selected,removed:choices.every(n=>!speciesWeaponTraining(saved).includes(n)),armor:armor.has("light")&&armor.has("medium")===(id==="gearforged")};
      }));
    });
    for(const r of tomeMartialAudit)assert.ok(r.selected&&r.removed&&r.armor,r.ed+" "+r.id);
    console.log("PASS Tome of Heroes martial and armor training");
    const gearAcumenAudit=await page.evaluate(()=>{
      return ["2014","2024"].map(ed=>{
        const race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="book-toh_gearforged");
        const c=pcEnsure(generateCharacter({seed:"ACUMEN",ed,race,sub:"Human Chassis",level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));
        const opts=gearAcumenOptions(c),skill=opts.find(([id])=>ALL_SKILLS.includes(id))[0],tool=opts.find(([id])=>id.startsWith("tool:"))[0];
        c.choices={...c.choices,"Adaptable Acumen":[skill,tool],"Adaptable Acumen expertise":[skill]};pcRecompute(c);
        const saved=pcEnsure(JSON.parse(JSON.stringify(c))),trained=saved.skills.find(s=>s.s===skill),skillExpert=trained.p&&trained.x&&trained.v===saved.mods[trained.ab]+2*saved.prof;
        const toolOwned=profInfo(saved).tools.includes(tool.slice(5)+" (Adaptable Acumen)");
        saved.choices["Adaptable Acumen expertise"]=[tool];pcRecompute(saved);
        const toolExpert=gearAcumenExpertise(saved)===tool&&pcAbilities(saved).some(a=>a.name==="Adaptable Acumen tool check")&&!saved.skills.find(s=>s.s===skill).x;
        const bad=actRun(saved,"Inspired Ingenuity","10"),good=actRun(saved,"Inspired Ingenuity","4"),used=saved.used.tomeInspiredIngenuity;pcRest(saved,"short");
        return {ed,skillExpert,toolOwned,toolExpert,invalid:bad==="That option is unavailable.",reaction:good.includes("by 6")&&used===1&&saved.used.tomeInspiredIngenuity===0};
      });
    });
    for(const r of gearAcumenAudit)for(const [k,v] of Object.entries(r))if(k!=="ed")assert.ok(v,r.ed+" "+k);
    console.log("PASS Gearforged Human Chassis skill/tool expertise and Inspired Ingenuity");
    const gearAlwaysArmedAudit=await page.evaluate(()=>{
      return ["2014","2024"].map(ed=>{
        const race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="book-toh_gearforged");
        const c=pcEnsure(generateCharacter({seed:"ALWAYS-ARMED",ed,race,sub:"Dwarf Chassis",level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));pcInvUpgrade(c);
        c.inv=[{id:"arm-a",n:"Dagger",qty:1,eq:true},{id:"arm-b",n:"Longsword",qty:1,eq:true},{id:"arm-c",n:"Greatsword",qty:1,eq:true},{id:"arm-stack",n:"Dagger",qty:2,eq:false}];
        const pick=(arm,id)=>JSON.stringify([arm,id]);
        const options=gearIntegrationChoices(c),filtered=!options.some(([id])=>id.includes("arm-c")||id.includes("arm-stack"));
        actRun(c,"Integrate weapon",pick("left","arm-a"));actRun(c,"Integrate weapon",pick("right","arm-b"));
        const copy=pcEnsure(JSON.parse(JSON.stringify(c))),arms=gearIntegratedArms(copy),persisted=arms.left==="arm-a"&&arms.right==="arm-b"&&gearIntegratedItem(copy,"arm-a");
        const adv=rollState(copy,"check","dex",{skill:"Sleight of Hand",speciesCheck:"integratedConceal"}).adv.includes("Always Armed");
        const normal=!rollState(copy,"check","dex",{skill:"Sleight of Hand"}).adv.includes("Always Armed");
        pcRest(copy,"short");const retained=gearIntegratedItem(copy,"arm-b");actRun(copy,"Remove integrated weapon","left");
        const removed=!gearIntegratedItem(copy,"arm-a")&&copy.inv.some(i=>i.id==="arm-a");
        return {ed,filtered,persisted,adv,normal,retained,removed};
      });
    });
    for(const r of gearAlwaysArmedAudit)for(const [k,v] of Object.entries(r))if(k!=="ed")assert.ok(v,r.ed+" "+k);
    console.log("PASS Gearforged Always Armed integrated inventory and concealment");
    const tomeRequiredLineageAudit=await page.evaluate(()=>{
      const build=(ed,id,sub)=>{const race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="book-toh_"+id);return pcEnsure(generateCharacter({seed:"TOME-LINEAGE-RECONCILE",ed,race,sub,level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      return ["2014","2024"].map(ed=>{
        const all=[["darakhul","Derro Heritage",12],["gearforged","Dwarf Chassis",4],["mushroomfolk","Morel",3]].map(([id,sub,count])=>{
          const c=build(ed,id,sub),info=tomeRequiredLineage(c),valid=info.valid&&info.options.length===count&&info.options.every(name=>tomeRequiredLineage(build(ed,id,name)).valid);
          const saved=pcEnsure(JSON.parse(JSON.stringify(c)));pcLevelTo(saved,6);const retained=tomeRequiredLineage(saved).valid&&saved.sub===sub;
          saved.sub="invalid-import-lineage";return valid&&retained&&!tomeRequiredLineage(saved).valid&&characterReadiness(saved).some(([label])=>label.includes(info.label));
        });
        const morel=build(ed,"mushroomfolk","Morel"),favored=build(ed,"mushroomfolk","Favored"),context={skill:"Stealth",speciesCheck:"morelCamouflage"};
        const before=!rollState(morel,"check","dex",context).adv.includes("Adaptable Camouflage");actRun(morel,"Adaptable Camouflage","adapt");
        const saved=pcEnsure(JSON.parse(JSON.stringify(morel))),active=rollState(saved,"check","dex",context).adv.includes("Adaptable Camouflage"),ordinary=!rollState(saved,"check","dex",{skill:"Stealth"}).adv.includes("Adaptable Camouflage");
        actRun(saved,"End Adaptable Camouflage");const ended=!rollState(saved,"check","dex",context).adv.includes("Adaptable Camouflage");
        favored.hpCur=1;const noHeal=mushroomRestfulSelf(favored,0)===0,extra=mushroomRestfulSelf(favored,1)===favored.prof,once=mushroomRestfulSelf(favored,1)===0;
        pcRest(favored,"short");const shortLocked=mushroomRestfulSelf(favored,1)===0;pcRest(favored,"long");favored.hpCur=1;const reset=mushroomRestfulSelf(favored,1)===favored.prof;
        return {ed,all:all.every(Boolean),before,active,ordinary,ended,noHeal,extra,once,shortLocked,reset};
      });
    });
    for(const r of tomeRequiredLineageAudit)for(const [key,value] of Object.entries(r))if(key!=="ed")assert.ok(value,r.ed+" "+key);
    console.log("PASS Tome required lineages, Morel camouflage and Favored self-rest healing");
    const ravenloftKnowledgeAudit=await page.evaluate(()=>{
      const build=id=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="reference-rthw-species-"+id);return pcEnsure(generateCharacter({seed:"RTHW-KNOWLEDGE",ed,race,sub:"none",level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const r=build("reborn"),l=build("lupin"),d=build("dhampir"),choices=[[r,"Knowledge from a Past Life"],[l,"Werewolf Instincts"]].map(([pc,key])=>{
        const skill=CHOICES[key].opts(pc)[0][0];pc.choices={...pc.choices,[key]:[skill]};pcRecompute(pc);const copy=pcEnsure(JSON.parse(JSON.stringify(pc)));pcLevelTo(copy,6);pcRecompute(copy);
        const gained=copy.skills.find(s=>s.s===skill).p;copy.choices[key]=[];pcRecompute(copy);return gained&&!copy.skills.find(s=>s.s===skill).p;
      });
      const death=rollState(r,"save","",{deathSave:true}).adv.includes("Escaped Death"),normal=!rollState(r,"save","wis").adv.includes("Escaped Death"),isolated=!rollState(d,"save","",{deathSave:true}).adv.includes("Escaped Death");
      const max=pcResources(r).find(x=>x.key==="rthwPastLife").max;
      const invalid=actRun(r,"Recall a Past Life","success");const good=actRun(r,"Recall a Past Life","failed"),bonus=r.rollLog[0].total,spent=r.used.rthwPastLife;
      pcRest(r,"short");const short=r.used.rthwPastLife;pcRest(r,"long");
      return {choices:choices.every(Boolean),death,normal,isolated,max:max===r.prof,invalid:invalid==="That option is unavailable.",bonus:bonus>=1&&bonus<=6&&good.includes("Add "+bonus),recharge:spent===1&&short===1&&r.used.rthwPastLife===0};
    });
    for(const [key,value] of Object.entries(ravenloftKnowledgeAudit))assert.ok(value,key);
    console.log("PASS revised Ravenloft skill choices, death saves and Past Life resource");
    const ravenloftMovementAudit=await page.evaluate(()=>{
      const build=(id,level)=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="reference-rthw-species-"+id);return pcEnsure(generateCharacter({seed:"RTHW-MOVEMENT",ed,race,sub:"none",level,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const dh=build("dhampir",1),l=build("lupin",5),r=build("reborn",5);
      const sp=pcSpeed(dh),early=sp.other.includes("Climb "+sp.speed+" ft")&&!sp.other.some(x=>x.includes("hands-free"));
      pcLevelTo(dh,3);const later=pcSpeed(dh).other.some(x=>x.includes("hands-free"));
      dh.fx={...dh.fx,longstrider:true};const faster=pcSpeed(dh),tracks=faster.other.includes("Climb "+faster.speed+" ft");
      pcInvUpgrade(l);const attacks=pcAttacks(l),slash=attacks.some(a=>a.unarmed&&a.type==="slashing"),notOther=!pcAttacks(r).some(a=>a.unarmed&&a.type==="slashing");
      actRun(l,"Feral Pounce","hit");const saved=pcEnsure(JSON.parse(JSON.stringify(l))),locked=!pcAbilities(saved).some(a=>a.name==="Feral Pounce");
      actRun(saved,"Begin next Feral Pounce turn","next");const again=pcAbilities(saved).some(a=>a.name==="Feral Pounce");
      const max=pcResources(saved).find(x=>x.key==="rthwHowl").max,howl=actRun(saved,"Howl","confirm"),dc=8+saved.mods.con+saved.prof;
      pcRest(saved,"short");const short=saved.used.rthwHowl;pcRest(saved,"long");
      return {early,later,tracks,slash,notOther,locked,again,howl:howl.includes("DC "+dc)&&max===saved.prof&&short===1&&saved.used.rthwHowl===0};
    });
    for(const [key,value] of Object.entries(ravenloftMovementAudit))assert.ok(value,key);
    console.log("PASS revised Ravenloft Spider Climb, Feral Pounce and Howl");
    const ravenloftEverlastingAudit=await page.evaluate(()=>{
      const build=(id)=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="reference-rthw-species-"+id);return pcEnsure(generateCharacter({seed:"RTHW-EVERLASTING",ed,race,sub:"none",level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const r=build("reborn"),d=build("dhampir"),copy=pcEnsure(JSON.parse(JSON.stringify(r)));pcInvUpgrade(copy);copy.coins||={cp:0,sp:0,ep:0,gp:0,pp:0};
      pcLevelTo(copy,6);
      const causes=["dehydration","malnutrition","suffocation","other"].map(cause=>!!speciesConditionProtection(copy,"exhaustion",cause));
      const sleep=["magicalSleep","other"].map(cause=>!!speciesConditionProtection(copy,"unconscious",cause));
      const e={},who={t:"pc",id:"reborn-audit",pc:copy};
      const blocked=fightAddCond({},e,who,{k:"exhaustion",cause:"suffocation"})===null&&fightAddCond({},e,who,{k:"unconscious",cause:"magicalSleep"})===null&&!e.pcConds;
      return {hours:coreLongRestHours(copy),ordinary:coreLongRestHours(d),hint:rosterHTML(copy).includes("4h Everlasting"),causes,sleep,blocked,isolated:!speciesConditionProtection(d,"exhaustion","suffocation")&&!speciesConditionProtection(d,"unconscious","magicalSleep")};
    });
    assert.deepEqual(ravenloftEverlastingAudit.causes,[true,true,true,false]);
    assert.deepEqual(ravenloftEverlastingAudit.sleep,[true,false]);
    assert.deepEqual([ravenloftEverlastingAudit.hours,ravenloftEverlastingAudit.ordinary],[4,8]);
    assert.ok(ravenloftEverlastingAudit.hint&&ravenloftEverlastingAudit.blocked&&ravenloftEverlastingAudit.isolated);
    console.log("PASS revised Ravenloft Everlasting rest and cause-specific protections");
    const ravenloftHexbloodAudit=await page.evaluate(()=>{
      const build=id=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="reference-rthw-species-"+id);return pcEnsure(generateCharacter({seed:"RTHW-HEXBLOOD",ed,race,sub:"none",level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const h=build("hexblood"),other=build("reborn");
      const grants=["Disguise Self","Hex"].map(name=>spellPreparationSources(h,name,"2024").find(s=>s.kind==="species"&&s.feature==="Hex Magic"));
      const keys=grants.map(g=>g?.free),resources=pcResources(h);
      const spells=grants.every(g=>g?.book==="rthw")&&keys.every(k=>k&&resources.some(r=>r.key===k&&r.max===1&&r.recharge==="long"))&&keys[0]!==keys[1];
      h.choices={...h.choices,"Species Spellcasting":["Charisma"]};syncGrantedSpells(h);const casting=speciesSpellAbility(h)==="cha";
      actRun(h,"Create Eerie Token","create");const saved=pcEnsure(JSON.parse(JSON.stringify(h))),created=!!saved.rthwEerieToken&&saved.used.rthwEerieToken===1;
      actRun(saved,"Distant Message","confirm");const message=!!saved.rthwEerieToken&&!saved.rthwEerieToken.viewing;
      pcRest(saved,"short");const retained=!!saved.rthwEerieToken;actRun(saved,"Remote Viewing","confirm");const viewing=saved.rthwEerieToken?.viewing===true;
      actRun(saved,"End Remote Viewing","end");const destroyed=!saved.rthwEerieToken,locked=/Not enough/.test(actRun(saved,"Create Eerie Token","create"));
      for(const k of keys)saved.used[k]=1;pcRest(saved,"long");const recovered=saved.used.rthwEerieToken===0&&keys.every(k=>saved.used[k]===0);
      actRun(saved,"Create Eerie Token","create");actRun(saved,"Remote Viewing","confirm");pcFellUnconscious(saved);const incapacitated=!saved.rthwEerieToken;
      const isolated=!pcAbilities(other).some(a=>a.name==="Create Eerie Token")&&!spellPreparationSources(other,"Hex","2024").some(g=>g.feature==="Hex Magic");
      return {spells,casting,created,message,retained,viewing,destroyed,locked,recovered,incapacitated,isolated};
    });
    for(const [key,value] of Object.entries(ravenloftHexbloodAudit))assert.ok(value,key);
    console.log("PASS revised Hexblood token lifecycle and Hex Magic");
    const ravenloftBiteAudit=await page.evaluate(()=>{
      const build=id=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="reference-rthw-species-"+id);return pcEnsure(generateCharacter({seed:"RTHW-BITE",ed,race,sub:"none",level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const dh=build("dhampir"),other=build("reborn"),bite=pcAttacks(dh).find(a=>a.name==="Vampiric Bite");
      const attack=bite?.die==="1d4"&&bite.type==="piercing"&&bite.hit===dh.mods.str+dh.prof&&bite.mod===dh.mods.con;
      dh.hpCur=1;const invalid=rthwBiteEmpower(dh,4,"drain",false).startsWith("Confirm")&&!dh.used?.rthwBiteEmpower;
      const before=dh.hpCur;rthwBiteEmpower(dh,4,"drain",true);const drain=dh.hpCur===before+4;
      rthwBiteEmpower(dh,3,"strengthen",true);const saved=pcEnsure(JSON.parse(JSON.stringify(dh)));rollD20(saved,"Bite save test",0,"save","wis");const saveRetains=saved.rthwBiteBonus===3;
      rollD20(saved,"Bite check test",0,"check","wis");const consumed=!saved.rthwBiteBonus&&saved.rollLog[0].note.includes("Vampiric Bite: +3");
      const max=pcResources(saved).find(x=>x.key==="rthwBiteEmpower").max;pcRest(saved,"short");const short=saved.used.rthwBiteEmpower;pcRest(saved,"long");
      return {attack,invalid,drain,saveRetains,consumed,max:max===saved.prof,recovery:short===2&&saved.used.rthwBiteEmpower===0,isolated:!pcAttacks(other).some(a=>a.name==="Vampiric Bite")};
    });
    for(const [key,value] of Object.entries(ravenloftBiteAudit))assert.ok(value,key);
    console.log("PASS revised Dhampir bite damage and empowerment");
    const ravenloftEnduranceAudit=await page.evaluate(()=>{
      const build=id=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="reference-rthw-species-"+id);return pcEnsure(generateCharacter({seed:"RTHW-ENDURANCE",ed,race,sub:"none",level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const r=build("reborn"),d=build("dhampir"),choices=CHOICES["Strange Endurance"].opts(r).map(([id])=>id);
      const readiness=characterReadiness(r).some(([label])=>label.includes("Strange Endurance"));
      r.res=["fire","poison"];r.choices={...r.choices,"Strange Endurance":["cold"]};pcRecompute(r);
      const selected=r.res.includes("cold")&&r.res.includes("fire")&&r.res.includes("poison");
      const saved=pcEnsure(JSON.parse(JSON.stringify(r)));pcLevelTo(saved,6);pcRecompute(saved);const persisted=saved.res.includes("cold")&&rebornEnduranceChoice(saved)==="cold";
      saved.choices["Strange Endurance"]=["necrotic"];pcRecompute(saved);const changed=saved.res.includes("necrotic")&&!saved.res.includes("cold");
      const display=defList(saved).find(([label])=>label==="Resistant")?.[1].includes("necrotic");
      saved.choices["Strange Endurance"]=[];pcRecompute(saved);const removed=!saved.res.includes("necrotic");
      r.choices["Strange Endurance"]=["poison"];pcRecompute(r);r.choices["Strange Endurance"]=[];pcRecompute(r);const independent=r.res.includes("poison")&&r.res.includes("fire")&&!r.res.includes("cold");
      d.choices={...d.choices,"Strange Endurance":["cold"]};pcRecompute(d);const isolated=!d.res.includes("cold")&&d.res.includes("necrotic");
      return {options:choices.join(",")==="cold,necrotic,poison",readiness,selected,persisted,changed,display,removed,independent,isolated};
    });
    for(const [key,value] of Object.entries(ravenloftEnduranceAudit))assert.ok(value,key);
    console.log("PASS revised Reborn Strange Endurance selectable resistance");
    const lorwynChangelingAudit=await page.evaluate(()=>{
      const build=(id)=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id===id);return pcEnsure(generateCharacter({seed:"LFL-CHANGELING",ed,race,sub:"none",level:5,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const c=build("reference-lfl-species-lorwyn-changeling"),r=build("reference-lfl-species-rimekin"),base=JSON.stringify(c.scores),size=characterSpeciesSize(c);
      const skill=CHOICES["Delightful Imitator"].opts(c)[0][0];
      c.choices={...c.choices,"Delightful Imitator":[skill]};pcRecompute(c);
      const trained=c.skills.some(s=>s.s===skill&&s.p);
      actRun(c,"Shape Self","beast");const copy=pcEnsure(JSON.parse(JSON.stringify(c)));
      const retained=lorwynShape(copy)==="beast"&&JSON.stringify(copy.scores)===base&&characterSpeciesSize(copy)===size;
      pcRest(copy,"long");const rest=lorwynShape(copy)==="beast";actRun(copy,"Shape Self","humanoid");
      const returned=lorwynShape(copy)==="humanoid";
      copy.active={...copy.active,"Unrelated test marker":true};
      const speed=pcSpeed(copy).speed,normal=lorwynInitiativeMovement(copy,"normal")===Math.floor(speed/2),dis=lorwynInitiativeMovement(copy,"dis")===0;
      const roll=rollD20(copy,"Lorwyn initiative",copy.init,"init","dex");
      const logged=roll.mode==="dis"?!roll.lorwynMove:roll.lorwynMove===Math.floor(speed/2)&&copy.rollLog[0].note.includes("Unpredictable Movement");
      copy.choices["Delightful Imitator"]=[];pcRecompute(copy);
      return {trained,retained,rest,returned,normal,dis,logged,removed:!copy.skills.some(s=>s.s===skill&&s.p),isolated:!CHOICES["Delightful Imitator"].n(r)&&!pcAbilities(r).some(a=>a.name==="Shape Self")&&lorwynInitiativeMovement(r,"normal")===0};
    });
    for(const [key,value] of Object.entries(lorwynChangelingAudit))assert.ok(value,key);
    console.log("PASS Lorwyn Changeling shape, proficiency and initiative movement");
    const rimekinMagicAudit=await page.evaluate(()=>{
      const build=(id,level)=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id===id);return pcEnsure(generateCharacter({seed:"LFL-RIMEKIN",ed,race,sub:"none",level,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const c=build("reference-lfl-species-rimekin",1),other=build("reference-lfl-species-lorwyn-changeling",5);
      const names=pc=>pc.prepared.filter(p=>p.sources?.some(g=>g.book==="lfl"&&g.feature==="Cold Fire Magic")).map(p=>p.n).sort();
      const stages=[names(c)];pcLevelTo(c,3);stages.push(names(c));pcLevelTo(c,5);stages.push(names(c));
      c.choices={...c.choices,"Species Spellcasting":["Wisdom"]};pcRecompute(c);
      const ice=c.prepared.find(p=>p.n==="Ice Knife").sources.find(g=>g.feature==="Cold Fire Magic"),blade=c.prepared.find(p=>p.n==="Flame Blade").sources.find(g=>g.feature==="Cold Fire Magic");
      const resource=key=>pcResources(c).find(r=>r.key===key);
      const uses=ice.free!==blade.free&&resource(ice.free)?.max===1&&resource(blade.free)?.max===1;
      const sp=spellOf("2024","Flame Blade"),K=spellCaster(c,sp,blade.free,"2024");
      const correct=K.coldFireBlade&&K.ab==="wis"&&K.atk===c.prof+c.mods.wis&&castPreview(c,sp,blade.free,"2024").includes("cold");
      startColdFireBlade(c,K,3);const copy=pcEnsure(JSON.parse(JSON.stringify(c))),attack=pcAttacks(copy).find(a=>a.name==="Cold Fire Blade");
      const active=attack?.type==="cold"&&attack.die==="4d6"&&attack.mod===copy.mods.wis&&attack.hit===copy.prof+copy.mods.wis;
      concStart(copy,"Hex");const ended=!pcAttacks(copy).some(a=>a.name==="Cold Fire Blade");
      startColdFireBlade(copy,K,2);pcRest(copy,"short");const restEnds=!pcAttacks(copy).some(a=>a.name==="Cold Fire Blade");
      c.used={...c.used,[ice.free]:1,[blade.free]:1};pcRest(c,"short");const short=c.used[ice.free]===1&&c.used[blade.free]===1;pcRest(c,"long");
      return {stages,uses,correct,active,ended,restEnds,short,recovered:c.used[ice.free]===0&&c.used[blade.free]===0,isolated:names(other).length===0&&!startColdFireBlade(other,K,2)};
    });
    assert.deepEqual(rimekinMagicAudit.stages,[["Ray of Frost"],["Ice Knife","Ray of Frost"],["Flame Blade","Ice Knife","Ray of Frost"]]);
    for(const [key,value] of Object.entries(rimekinMagicAudit))if(key!=="stages")assert.ok(value,key);
    console.log("PASS Rimekin Cold Fire Magic level grants, casting source and cold blade attacks");
    const dracthyrAudit=await page.evaluate(()=>{
      const build=(id,level)=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id===id);return pcEnsure(generateCharacter({seed:"WOW-DRACTHYR",ed,race,sub:"none",level,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const c=build("reference-wow-species-dracthyr",1),other=build("reference-lfl-species-rimekin",5),name="Draconic Flight (Dracthyr)",base=JSON.stringify(c.scores),size=characterSpeciesSize(c);
      const noEarly=!pcResources(c).some(r=>r.key==="wowDracthyrFlight"),g=dracthyrGlide(c,130),shortGlide=dracthyrGlide(c,30);
      const shove=actRun(c,"Natural Weaponry","shove").includes("DC "+(8+c.prof+c.mods.str));
      actRun(c,"Visage","visage");const copy=pcEnsure(JSON.parse(JSON.stringify(c)));
      const visage=!dracthyrNatural(copy)&&!dracthyrGlide(copy,130)&&!pcAbilities(copy).some(a=>a.name==="Natural Weaponry")&&JSON.stringify(copy.scores)===base&&characterSpeciesSize(copy)===size;
      pcLevelTo(copy,5);const res=pcResources(copy).find(r=>r.key==="wowDracthyrFlight"),notVisageFlight=!pcAbilities(copy).some(a=>a.name===name);
      actRun(copy,"Visage","natural");actRun(copy,name);
      const speed=pcSpeed(copy),flight=speciesFormActive(copy,name)&&speed.other.includes("Fly "+speed.speed+" ft")&&copy.used.wowDracthyrFlight===1;
      const saved=pcEnsure(JSON.parse(JSON.stringify(copy))),persisted=speciesFormActive(saved,name);
      saved.speciesFormUntil=Date.now()-1000;syncSpeciesForm(saved);const expired=!speciesFormActive(saved,name);
      pcRest(saved,"short");const short=saved.used.wowDracthyrFlight===1;pcRest(saved,"long");const recovered=saved.used.wowDracthyrFlight===0;
      actRun(saved,name);actRun(saved,"Visage","visage");const ended=!speciesFormActive(saved,name)&&saved.used.wowDracthyrFlight===1;
      actRun(saved,"Visage","natural");saved.conds={...saved.conds,incapacitated:true};const incap=!dracthyrGlide(saved,30)&&!pcAbilities(saved).some(a=>a.name==="Natural Weaponry");
      return {noEarly,glide:g.effectiveFall===30&&g.horizontal===260&&shortGlide.effectiveFall===0,shove,visage,notVisageFlight,resource:res.max===1&&res.recharge==="long",flight,persisted,expired,short,recovered,ended,incap,isolated:!dracthyrGlide(other,30)&&!pcResources(other).some(r=>r.key==="wowDracthyrFlight")};
    });
    for(const [key,value] of Object.entries(dracthyrAudit))assert.ok(value,key);
    console.log("PASS Warcraft Dracthyr visage, gliding, natural shove and flight");
    const earthenForsakenAudit=await page.evaluate(()=>{
      const build=(id,level)=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="reference-wow-species-"+id);return pcEnsure(generateCharacter({seed:"WOW-EARTHEN-FORSAKEN",ed,race,sub:"none",level,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const a=build("earthen",1),z=build("forsaken",5),other=build("dracthyr",5);
      const dice=[azeriteDice(a)];for(const lv of [5,11,17]){pcLevelTo(a,lv);dice.push(azeriteDice(a));}
      const poison=a.res.includes("poison")&&speciesSaveSources(a,"con","poisoned").includes("Earthen Resilience")&&!speciesSaveSources(a,"con","poison").includes("Earthen Resilience");
      const hunger=!!speciesConditionProtection(a,"exhaustion","malnutrition")&&!speciesConditionProtection(a,"exhaustion","dehydration")&&!speciesConditionProtection(a,"exhaustion","suffocation");
      const surge=actRun(a,"Azerite Surge","confirm").includes("DC "+(8+a.mods.con+a.prof))&&a.used.wowAzerite===1&&pcResources(a).find(r=>r.key==="wowAzerite").max===a.prof;
      pcRest(a,"short");const short=a.used.wowAzerite===1;pcRest(a,"long");const long=a.used.wowAzerite===0;
      const saves=["charmed","frightened"].every(k=>speciesSaveSources(z,"wis",k).includes("Will of the Forsaken"));
      const eternal=coreLongRestHours(z)===4&&["dehydration","malnutrition","suffocation"].every(k=>!!speciesConditionProtection(z,"exhaustion",k))&&!speciesConditionProtection(z,"exhaustion","other")&&!!speciesConditionProtection(z,"unconscious","magicalSleep")&&!speciesConditionProtection(z,"unconscious","other");
      z.hpCur=1;actRun(z,"Touch of the Grave","damage");const pending=z.wowGravePending,copy=pcEnsure(JSON.parse(JSON.stringify(z)));
      const grave=pending>=z.prof&&pending<=4*z.prof&&copy.wowGravePending===pending&&resolveGraveHealing(copy,pending+1)===0&&resolveGraveHealing(copy,Math.min(2,pending))===Math.min(2,pending)&&!copy.wowGravePending;
      pcRest(copy,"short");const locked=copy.used.wowGrave===1;pcRest(copy,"long");
      return {dice,poison,hunger,surge,short,long,saves,eternal,grave,locked,recovered:copy.used.wowGrave===0,necrotic:z.res.includes("necrotic"),quiet:quietContemplationBonus(a,3)===3&&quietContemplationBonus(z,3)===0,isolated:!pcResources(other).some(r=>["wowAzerite","wowGrave"].includes(r.key))&&!speciesConditionProtection(other,"exhaustion","malnutrition")};
    });
    assert.deepEqual(earthenForsakenAudit.dice,["1d10","2d10","3d10","4d10"]);
    for(const [key,value] of Object.entries(earthenForsakenAudit))if(key!=="dice")assert.ok(value,key);
    console.log("PASS Earthen and Forsaken species traits");
    const draeneiAudit=await page.evaluate(()=>{
      const build=(id,level)=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id===id);return pcEnsure(generateCharacter({seed:"WOW-DRAENEI",ed,race,sub:"none",level,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const all=Object.entries(EREDAR_LINEAGES).map(([lineage,def])=>{
        const c=build("reference-wow-species-draenei",1),ready=characterReadiness(c).some(([label])=>label.includes("Eredar Lineage"));
        c.choices={...c.choices,"Eredar Lineage":[lineage],"Species Spellcasting":["Wisdom"]};pcRecompute(c);
        const names=pc=>pc.prepared.filter(p=>p.sources?.some(g=>g.book==="wow"&&g.feature==="Eredar Lineage")).map(p=>p.n).sort();
        const early=names(c).join()===def.track[1].join()&&c.res.includes(def.res);
        pcLevelTo(c,3);const mid=names(c).join()===[...def.track[1],...def.track[3]].sort().join();
        pcLevelTo(c,5);const copy=pcEnsure(JSON.parse(JSON.stringify(c)));pcRecompute(copy);
        const spells=names(copy).join()===Object.values(def.track).flat().sort().join()&&copy.res.includes(def.res);
        const sources=copy.prepared.filter(p=>p.l>0&&p.sources?.some(g=>g.feature==="Eredar Lineage")).map(p=>p.sources.find(g=>g.feature==="Eredar Lineage"));
        const free=sources.length===2&&sources[0].free!==sources[1].free&&sources.every(g=>pcResources(copy).some(r=>r.key===g.free&&r.max===1&&r.recharge==="long"));
        const cantrip=spellOf("2024",def.track[1][0]),caster=spellCaster(copy,cantrip,"free","2024"),ability=caster.ab==="wis";
        copy.heroicInspiration=true;const existing=!eredarHeroicPresence(copy,cantrip)&&!copy.used?.wowHeroicPresence;
        delete copy.heroicInspiration;const gained=eredarHeroicPresence(copy,cantrip)&&copy.heroicInspiration&&copy.used.wowHeroicPresence===1;
        delete copy.heroicInspiration;const locked=!eredarHeroicPresence(copy,cantrip);
        pcRest(copy,"short");delete copy.heroicInspiration;const recovered=eredarHeroicPresence(copy,cantrip);
        copy.choices["Eredar Lineage"]=[];pcRecompute(copy);const removed=!copy.res.includes(def.res)&&names(copy).length===0;
        return {lineage,ready,early,mid,spells,free,ability,existing,gained,locked,recovered,removed};
      });
      const other=build("reference-wow-species-earthen",5);return {all,isolated:!eredarHeroicPresence(other,{n:"Fire Bolt"})&&!CHOICES["Eredar Lineage"].n(other)};
    });
    for(const row of draeneiAudit.all)for(const [key,value] of Object.entries(row))if(key!=="lineage")assert.ok(value,row.lineage+" "+key);
    assert.ok(draeneiAudit.isolated);console.log("PASS Warcraft Draenei four lineages, spell progression, resistances and Heroic Presence");
    const wowFinalSpeciesAudit=await page.evaluate(()=>{
      const build=(id,level=5)=>{const ed="2024",race=Object.keys(PC_RACES[ed]).find(k=>PC_RACES[ed][k]?.catalogEntry?.id==="reference-wow-species-"+id);return pcEnsure(generateCharacter({seed:"WOW-FINAL-SPECIES",ed,race,sub:"none",level,cls:"Fighter",bg:"Sage",bonus:"fixed",subclass:"none"}));};
      const gob=build("goblin"),h=build("haranir",1),m=build("mechagnome");
      const fey=speciesSaveSources(gob,"wis","charmed").includes("Fey Ancestry"),nimble=actRun(gob,"Nimble Escape","disengage").includes("bonus action");
      const fury=actRun(gob,"Fury of the Small","confirm").includes(String(gob.prof))&&gob.used.wowFurySmall===1&&!pcAbilities(gob).some(a=>a.name==="Fury of the Small");
      actRun(gob,"Reset Fury turn","confirm");const reset=pcAbilities(gob).some(a=>a.name==="Fury of the Small");pcRest(gob,"long");
      const skills=["Nature","Survival"].every(n=>h.skills.some(s=>s.s===n&&s.p));
      const names=pc=>pc.prepared.filter(p=>p.sources?.some(g=>g.feature==="Haranir Magic")).map(p=>p.n).sort().join(",");
      const magicEarly=names(h)==="Druidcraft,Thorn Whip";pcLevelTo(h,3);const magicMid=names(h)==="Druidcraft,Entangle,Thorn Whip";pcLevelTo(h,5);const magic=names(h)==="Druidcraft,Entangle,Spike Growth,Thorn Whip";
      const mechanical=speciesSaveSources(m,"con","paralyzed").includes("Mechanical Nature")&&speciesSaveSources(m,"con","poisoned").includes("Mechanical Nature")&&!!speciesConditionProtection(m,"exhaustion","suffocation")&&!speciesConditionProtection(m,"exhaustion","other")&&m.res.includes("poison");
      const tools=CHOICES["Mechagnome Specialized Design"].opts(m).slice(0,2).map(x=>x[0]);m.choices={...m.choices,"Mechagnome Specialized Design":tools};pcRecompute(m);
      const copy=pcEnsure(JSON.parse(JSON.stringify(m)));const tool=tools.length===2&&tools.every(n=>profInfo(copy).tools.includes(n+" (Mechagnome Specialized Design)"));
      const built=actRun(copy,"Built for Success","confirm").includes("Add ")&&copy.used.wowBuiltSuccess===1;
      copy.hpCur=1;const emergency=actRun(copy,"Emergency Fail-Safe","confirm").includes("healed")&&copy.used.hd===1&&copy.used.wowFailSafe===1&&copy.hpCur>1;
      pcRest(copy,"short");const mechRest=coreLongRestHours(copy)===6&&copy.used.wowFailSafe===0&&copy.used.wowBuiltSuccess===1;
      const pan=build("pandaren"),taur=build("tauren"),tr=build("troll"),v=build("vulpera"),w=build("worgen");
      const panRules=wowFallDamage(pan,11)===5&&wowFallDamage(gob,11)===11&&quietContemplationBonus(pan,3)===3&&actRun(pan,"Quaking Palm","hit").includes("until this turn ends");
      const horns=pcAttacks(taur).some(a=>a.name==="Tauren Horns"&&a.die==="1d6"&&a.mod===taur.mods.str&&a.type==="piercing");
      const rush=actRun(taur,"Goring Rush","dash").includes("bonus action")&&actRun(taur,"Hammering Horns","hit").includes("10 feet");
      const ac=pcAC(taur).ac;taur.choices={...taur.choices,"Tauren Lineage":["Taunka"]};pcRecompute(taur);
      const taunka=pcAC(taur).ac===ac+1&&pcFx(taur).res.has("cold");
      taur.choices["Tauren Lineage"]=["Mulgore Tauren"];taur.choices["Tauren Lineage Ability"]=["Wisdom"];pcRecompute(taur);
      const mulgore=actRun(taur,"War Stomp","grounded").includes("DC "+(8+taur.prof+taur.mods.wis))&&!pcFx(taur).res.has("cold");
      taur.choices["Tauren Lineage"]=["Highmountain Tauren"];pcRecompute(taur);const high=actRun(taur,"Highmountain Charge","charge").includes("Prone");
      tr.hpCur=Math.floor(tr.hp/2);const frenzy=rollState(tr,"attack","str").adv.includes("Bloodied Frenzy");tr.hpCur=tr.hp;
      const trollHeal=wowRestDie(tr,1)===Math.max(0,tr.hd+tr.mods.con)&&!rollState(tr,"attack","str").adv.includes("Bloodied Frenzy");
      tr.choices={...tr.choices,"Troll Lineage":["Amani Troll"]};tr.heroicInspiration=true;tr.used={...tr.used,hd:2};actRun(tr,"Heroic Inspiration");const amani=tr.used.hd===1&&!tr.heroicInspiration;
      tr.choices["Troll Lineage"]=["Darkspear Troll"];const darkspear=actRun(tr,"Darkspear Dash","dash").includes("undergrowth");
      tr.choices["Troll Lineage"]=["Zandalari Troll"];tr.wowZandalariPending=true;actRun(tr,"Resolve Zandalari Inspiration","end");const zandalari=tr.heroicInspiration&&!tr.wowZandalariPending;
      wowInitiative(v);const nose=wowNoseDamage(v,8)===3&&wowNoseDamage(v,8)===8&&pcAbilities(v).some(a=>a.name==="Vulpera Nimbleness");
      const speed=pcSpeed(w).speed;wowInitiative(w);const pending=w.wowShiftInitiative;actRun(w,"Use Instinctual Shift","confirm");
      const shifted=speciesFormActive(w,"Darkflight")&&w.used.wowDarkflight===1&&+w.hpTemp===2*w.prof&&pcSpeed(w).speed===speed+10&&pcFx(w).res.has("necrotic");
      const saved=pcEnsure(JSON.parse(JSON.stringify(w))),persist=speciesFormActive(saved,"Darkflight")&&pcAbilities(saved).some(a=>a.name==="Darkflight movement");
      actRun(saved,"Darkflight");const reverted=!speciesFormActive(saved,"Darkflight")&&!pcFx(saved).res.has("necrotic");pcRest(saved,"long");
      return {fey,nimble,fury,reset,furyRest:gob.used.wowFurySmall===0,skills,magicEarly,magicMid,magic,mechanical,tool,built,emergency,mechRest,panRules,horns,rush,taunka,mulgore,high,frenzy,trollHeal,amani,darkspear,zandalari,nose,pending,shifted,persist,reverted,worgenRest:saved.used.wowDarkflight===0};
    });
    for(const [key,value] of Object.entries(wowFinalSpeciesAudit))assert.ok(value,key);
    console.log("PASS final Warcraft species Goblin Haranir Mechagnome Pandaren Tauren Troll Vulpera Worgen");
    const phase4PrerequisiteAudit=await page.evaluate(()=>{
      const build=(ed,cls,bg,level)=>pcEnsure(generateCharacter({seed:"PHASE4-PREREQ",ed,race:"Human",sub:"none",cls,bg,level,subclass:"none",bonus:"fixed"}));
      const fighter=build("2024","Fighter","Soldier",4),wizard=build("2024","Wizard","Soldier",4),scribe=build("2024","Wizard","Scribe",4);
      const block=(c,n,lv=totalLv(c))=>featBlock(featInfo(edOf(c),n),c,c.scores,lv);
      const general=!block(fighter,"Durable",4)&&!!block(fighter,"Durable",3),origin=!block(fighter,"Tough",1);
      const heavy=!!block(wizard,"Heavily Armored")&&!block(fighter,"Heavily Armored"),shield=!!block(wizard,"Shield Master")&&!block(fighter,"Shield Master");
      const ins=!!block(wizard,"Inscription Adept")&&!block(scribe,"Inscription Adept")&&!!block(scribe,"Inscription Adept",3);
      const commandant=!block(fighter,"Purple Dragon Commandant",4)&&!!block(fighter,"Purple Dragon Commandant",3)&&!!block(wizard,"Purple Dragon Commandant",4);
      wizard.choices={...wizard.choices,"Feat: Crafter":["Calligrapher's supplies","Smith's tools"]};const stale=!!block(wizard,"Inscription Adept")&&!featTrainingTool(wizard,"Smith's tools");
      wizard.feats=[...wizard.feats,{f:"Feat: Crafter"}];const trained=!!block(wizard,"Inscription Adept")&&featTrainingTool(wizard,"Smith's tools")&&!featTrainingTool(wizard,"Calligrapher's supplies");wizard.feats=wizard.feats.filter(f=>f.f!=="Feat: Crafter");
      wizard.feats.push({f:"Feat: Lightly Armored"});const light=armorTraining(wizard).has("light")&&armorTraining(wizard).has("shield")&&!armorTraining(wizard).has("medium");
      wizard.feats=wizard.feats.filter(f=>f.f!=="Feat: Lightly Armored");wizard.feats.push({f:"Feat: Moderately Armored"});const med=armorTraining(wizard).has("medium")&&!armorTraining(wizard).has("shield")&&!armorTraining(wizard).has("light");
      const legacy=build("2014","Wizard","Sage",4);legacy.feats.push({f:"Feat: Moderately Armored"});const legacyMed=armorTraining(legacy).has("medium")&&armorTraining(legacy).has("shield");
      const name="Phase 4 edition isolation fixture";HB_BG[name]={name,ed:"2024",book:true,skills:["Arcana"],ab:["int","wis","cha"]};BACKGROUNDS[name]=["Arcana"];
      let edition;try{edition=bgInfo("2014",name)===null&&bgSkills("2014",name).length===0&&!bgList("2014").includes(name)&&bgList("2024").includes(name);}finally{delete HB_BG[name];delete BACKGROUNDS[name];}
      return {general,origin,heavy,shield,ins,commandant,stale,trained,light,med,legacyMed,edition};
    });
    for(const [key,value] of Object.entries(phase4PrerequisiteAudit))assert.ok(value,"Phase 4 "+key);
    console.log("PASS Phase 4 prerequisite, armor training and background edition isolation");
    const phase4OriginRuntimeAudit=await page.evaluate(()=>{
      const build=(ed,cls,bg)=>pcEnsure(generateCharacter({seed:"PHASE4-ORIGIN",ed,race:"Human",sub:"none",cls,bg,level:4,subclass:"none",bonus:"fixed"}));
      const modern=build("2024","Fighter","Soldier"),legacy=build("2014","Fighter","Soldier"),monk=build("2024","Monk","Soldier");
      for(const c of [modern,legacy,monk]){
        const d=eqGear(edOf(c),"Dagger");
        c.inv=[{id:"origin-dagger",ref:d.id,n:d.n,qty:1,eq:true}];
        c.feats.push({f:"Feat: Tavern Brawler"});
      }
      const a=pcAttacks(modern),b=pcAttacks(legacy),m=pcAttacks(monk).find(x=>x.name==="Unarmed strike");
      const modernStrike=a.find(x=>x.name==="Unarmed strike"),legacyStrike=b.find(x=>x.name==="Unarmed strike");
      const equipped=a.some(x=>x.iid==="origin-dagger")&&modernStrike?.die==="1d4"&&modernStrike.mod===modern.mods.str&&modernStrike.tavernBrawlerReroll===true;
      const legacyRules=legacyStrike?.die==="1d4"&&!legacyStrike.tavernBrawlerReroll&&legacyStrike.altNote.includes("grapple");
      const monkDie=!!m&&m.die==="1d"+maDie(monk);
      let sequence=[1,1,3];const reroll=tavernBrawlerDamageDice(2,4,()=>sequence.shift());
      const once=reroll.total===4&&reroll.rerolls.length===1&&sequence.length===0;
      modern.feats=modern.feats.filter(f=>f.f!=="Feat: Tavern Brawler");
      const removed=!pcAttacks(modern).some(x=>x.tavernBrawlerReroll);
      const choiceTests={};
      for(const [name,options] of [["Crafter",Object.keys(CRAFTER_FAST_TABLE)],["Musician",INSTRUMENTS]]){
        const key="Feat: "+name,missing=()=>characterReadiness(modern).some(([label])=>label.startsWith(name+" ·"));
        modern.choices={...modern.choices,[key]:[options[0],options[0],"Unavailable tool"]};
        modern.feats.push({f:key});
        choiceTests[name+" invalid"]=missing();
        modern.choices[key]=options.slice(0,3);
        choiceTests[name+" complete"]=!missing();
        modern.feats=modern.feats.filter(f=>f.f!==key);
        choiceTests[name+" removed"]=!missing()&&CHOICES[key].n(modern)===0;
      }
      return {equipped,legacyRules,monkDie,once,removed,...choiceTests};
    });
    for(const [key,value] of Object.entries(phase4OriginRuntimeAudit))assert.ok(value,"Phase 4 origin runtime "+key);
    console.log("PASS Phase 4 Tavern Brawler and origin tool readiness");
    const phase4HealerAudit=await page.evaluate(()=>{
      const build=ed=>pcEnsure(generateCharacter({seed:"PHASE4-HEALER",ed,race:"Human",sub:"none",cls:"Cleric",bg:ed==="2024"?"Soldier":"Acolyte",level:4,subclass:"none",bonus:"fixed"}));
      const c=build("2024"),legacy=build("2014");
      c.feats.push({f:"Feat: Healer"});legacy.feats.push({f:"Feat: Healer"});
      const rolls=[1,1,4],r=rollLifeHealing("2d8+2",{bonus:3,maximum:false},c,()=>rolls.shift());
      const reroll=r.total===10&&rolls.length===0&&r.text.includes("Healer");
      const maximum=rollLifeHealing("2d8+2",{bonus:3,maximum:true},c,()=>{throw Error("maximum must not roll");}).total===21;
      const visible=pcAbilities(c).some(a=>a.name==="Battle Medic")&&!pcAbilities(legacy).some(a=>a.name==="Battle Medic");
      c.used={};c.hpCur=1;c.hp=Math.max(c.hp,20);c.hdList=[8,8,8,8];c.hd=8;
      const before=c.hpCur,seq=[1,1],msg=battleMedicUse(c,"self",()=>seq.shift());
      const self=c.used.hd===1&&c.hpCur===before+1+c.prof&&seq.length===0&&msg.includes("kit charge");
      const otherBefore=c.hpCur,otherUsed=c.used.hd;
      const external=battleMedicUse(c,"d10",()=>6).includes(String(6+c.prof)+" HP")&&c.hpCur===otherBefore&&c.used.hd===otherUsed;
      c.used.hd=totalLv(c);
      const depleted=!battleMedicChoices(c).some(([id])=>id==="self");
      c.used.hd=0;c.hdList=[8,10];
      const mixed=!battleMedicChoices(c).some(([id])=>id==="self");
      c.feats=c.feats.filter(f=>f.f!=="Feat: Healer");
      const removed=!revisedHealer(c)&&!battleMedicChoices(c).length&&!pcAbilities(c).some(a=>a.name==="Battle Medic");
      return {reroll,maximum,visible,self,external,depleted,mixed,removed,legacy:!revisedHealer(legacy)};
    });
    for(const [key,value] of Object.entries(phase4HealerAudit))assert.ok(value,"Phase 4 Healer "+key);
    console.log("PASS Phase 4 revised Healer healing rerolls and Battle Medic");
    const phase4CrafterMusicianAudit=await page.evaluate(()=>{
      const build=ed=>pcEnsure(generateCharacter({seed:"PHASE4-CRAFT-SONG",ed,race:"Human",sub:"none",cls:"Fighter",bg:"Soldier",level:4,subclass:"none",bonus:"fixed"}));
      const c=build("2024"),legacy=build("2014");
      for(const pc of [c,legacy]){pc.feats.push({f:"Feat: Crafter"},{f:"Feat: Musician"});pc.choices={...pc.choices,"Feat: Crafter":["Smith's tools","Carpenter's tools","Tinker's tools"],"Feat: Musician":["Lute","Flute","Drum"]};}
      const gear={id:"test-gear",kind:"gear",gp:10},magic={id:"test-magic",kind:"magic",gp:10};
      const price=crafterPurchasePrice(c,gear,gear),discount=price===8&&crafterPurchasePrice(legacy,gear,gear)===10&&crafterPurchasePrice(c,magic,magic)===10&&crafterPurchasePrice(c,gear,magic)===10;
      const cash={coins:{gp:10}};const wallet=payCoins(cash,price)&&cash.coins.gp===2;
      const choices=CHOICES["Feat: Crafter"].opts(c).length===8&&!CHOICES["Feat: Crafter"].opts(c).some(([id])=>id==="Calligrapher's supplies");
      const before=!crafterFastChoices(c).length&&!musicianSongChoices(c).length;
      pcRest(c,"short");
      const song=musicianSongChoices(c),songLimit=song.some(([id])=>id==="Lute|"+c.prof)&&!song.some(([id])=>id==="Lute|"+(c.prof+1))&&!song.some(([id])=>id.startsWith("Viol|"));
      musicianSongUse(c,"Lute|"+c.prof);
      const onceSong=!musicianSongChoices(c).length&&!crafterFastChoices(c).length;
      pcRest(c,"long");
      const fast=crafterFastChoices(c),toolGate=fast.some(([id])=>id==="Smith's tools|Bucket")&&!fast.some(([id])=>id==="Mason's tools|Block and Tackle");
      crafterFastUse(c,"Smith's tools|Bucket");
      const onceCraft=c.crafterCrafted?.item==="Bucket"&&!crafterFastChoices(c).length;
      pcRest(c,"short");const shortKeeps=c.crafterCrafted?.item==="Bucket"&&!!musicianSongChoices(c).length;
      pcRest(c,"long");const expiry=!c.crafterCrafted&&!!crafterFastChoices(c).length;
      c.feats=c.feats.filter(f=>!["Feat: Crafter","Feat: Musician"].includes(f.f));
      const removed=!crafterFastChoices(c).length&&!musicianSongChoices(c).length&&crafterPurchasePrice(c,gear,gear)===10;
      pcRest(legacy,"long");const edition=!crafterFastChoices(legacy).length&&!musicianSongChoices(legacy).length;
      return {discount,wallet,choices,before,songLimit,onceSong,toolGate,onceCraft,shortKeeps,expiry,removed,edition};
    });
    for(const [key,value] of Object.entries(phase4CrafterMusicianAudit))assert.ok(value,"Phase 4 Crafter/Musician "+key);
    console.log("PASS Phase 4 Crafter purchase pricing, Fast Crafting and Musician rest limits");
    const phase4CombatOriginAudit=await page.evaluate(()=>{
      const build=ed=>pcEnsure(generateCharacter({seed:"PHASE4-COMBAT-ORIGIN",ed,race:"Human",sub:"none",cls:"Fighter",bg:"Soldier",level:4,subclass:"none",bonus:"fixed"}));
      const c=build("2024"),legacy=build("2014");
      for(const pc of [c,legacy]){pc.feats.push({f:"Feat: Lucky"},{f:"Feat: Savage Attacker"},{f:"Feat: Alert"});pc.used={};}
      const max=pcResources(c).find(r=>r.key==="luckfeat").max===c.prof;
      c.luckyNext=true;const state={adv:[],dis:["test"],fail:""};
      const spend=luckyApplyNext(c,"save",state)&&state.adv.includes("Lucky feat")&&c.used.luckfeat===1&&!c.luckyNext;
      c.luckyNext=true;const fail=!luckyApplyNext(c,"save",{adv:[],fail:"automatic"})&&c.used.luckfeat===1;
      c.used.luckfeat=c.prof;c.luckyNext=true;const depleted=!luckyApplyNext(c,"attack",{adv:[]})&&c.used.luckfeat===c.prof;
      const legacyGate=!revisedLuckySpend(legacy);
      const weapon={iid:"test",dmg:"2d6+3",melee:true},ranged={...weapon,melee:false};
      const gate=savageAttackerEligible(c,ranged)&&!savageAttackerEligible(legacy,ranged)&&savageAttackerEligible(legacy,weapon)&&!savageAttackerEligible(c,{...weapon,unarmed:true});
      let values=[2,3,6,1];const r=savageAttackerDice(2,6,()=>values.shift());
      const pair=r.total===7&&r.first.join(",")==="2,3"&&r.second.join(",")==="6,1"&&!values.length;
      c.savageAttackerUsed=true;const once=!savageAttackerEligible(c,weapon);
      actRun(c,"Reset Savage Attacker","confirm");const reset=savageAttackerEligible(c,weapon);
      c.alertSwapReady=true;const alert=pcAbilities(c).some(a=>a.name==="Initiative Swap")&&!pcAbilities(legacy).some(a=>a.name==="Initiative Swap");
      actRun(c,"Initiative Swap","confirm");const alertOnce=!c.alertSwapReady;
      pcRest(c,"long");const rest=!c.used.luckfeat&&!c.luckyNext&&!c.savageAttackerUsed;
      return {max,spend,fail,depleted,legacyGate,gate,pair,once,reset,alert,alertOnce,rest};
    });
    for(const [key,value] of Object.entries(phase4CombatOriginAudit))assert.ok(value,"Phase 4 combat origin "+key);
    console.log("PASS Phase 4 Lucky, Savage Attacker and Alert controls");
    const phase4RepeatGrantAudit=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"PHASE4-REPEAT",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg:"Soldier",level:4,subclass:"none",bonus:"fixed"}));
      c.bonusFeats=[{n:"Magic Initiate",l:4,repeatId:"mi-a"},{n:"Magic Initiate",l:4,repeatId:"mi-b"},{n:"Skilled",l:4,repeatId:"sk-a"},{n:"Skilled",l:4,repeatId:"sk-b"}];pcLevelTo(c,4);
      const [a,b]=repeatFeatEntries(c,"Magic Initiate"),[s,t]=repeatFeatEntries(c,"Skilled");
      c.choices={...c.choices,[repeatFeatKey(a,"list")]:["Cleric"],[repeatFeatKey(a,"ability")]:["wis"],[repeatFeatKey(b,"list")]:["Wizard"],[repeatFeatKey(b,"ability")]:["int"]};
      const listGate=!repeatMILists(c,a).includes("Wizard")&&!repeatMILists(c,b).includes("Cleric")&&!normalMagicInitiate(c);
      for(const g of [a,b])for(const part of ["can","one"]){const k=repeatFeatKey(g,part),rule=featRepeatChoiceRule(c,k);c.choices[k]=rule.opts(c).slice(0,rule.n(c)).map(([id])=>id);}
      syncGrantedSpells(c);
      const grants=c.prepared.flatMap(p=>p.grants||[]);
      const independent=["mi-a","mi-b"].every(id=>pcResources(c).some(r=>r.key==="featMagicInitiate:"+id&&r.max===1));
      const opts=repeatSkilledOptions(c,s).map(([id])=>id),skills=opts.filter(x=>ALL_SKILLS.includes(x)).slice(0,2),tool=opts.find(x=>x.startsWith("tool:"));
      c.choices[repeatFeatKey(s,"skilled")]=[...skills,tool];pcRecompute(c);
      const second=repeatSkilledOptions(c,t).map(([id])=>id);
      const disjoint=[...skills,tool].every(n=>!second.includes(n));
      const applied=skills.every(n=>c.skills.find(x=>x.s===n)?.p)&&featTrainingTool(c,tool.slice(5));
      c.used={...c.used,"featMagicInitiate:mi-a":1};c.bonusFeats=c.bonusFeats.filter(g=>g.repeatId!=="mi-a"&&g.repeatId!=="sk-a");pcLevelTo(c,4);pcRecompute(c);syncGrantedSpells(c);
      const removed=!pcResources(c).some(r=>r.key==="featMagicInitiate:mi-a")&&pcResources(c).some(r=>r.key==="featMagicInitiate:mi-b")&&!featTrainingTool(c,tool.slice(5))&&skills.every(n=>!c.skills.find(x=>x.s===n)?.repeatSkilledGranted);
      return {listGate,independent,disjoint,applied,removed};
    });
    for(const [key,value] of Object.entries(phase4RepeatGrantAudit))assert.ok(value,"Phase 4 repeat grant "+key);
    console.log("PASS Phase 4 independent repeatable feat grant choices and resources");
    const phase4GeneralCombatAudit=await page.evaluate(()=>{
      const build=ed=>pcEnsure(generateCharacter({seed:"PHASE4-GENERAL-COMBAT",ed,race:"Human",sub:"none",cls:"Fighter",bg:"Soldier",level:4,subclass:"none",bonus:"fixed"}));
      const c=build("2024"),old=build("2014");
      for(const pc of [c,old]){
        pc.feats.push(...["Great Weapon Master","Polearm Master","Defensive Duelist","Sentinel","Shield Master"].map(n=>({f:"Feat: "+n})));
        pc.inv=["Glaive","Longbow","Spear","Rapier","Shield"].map(n=>{const g=eqGear(edOf(pc),n);return {id:"test-"+n,ref:g.id,n:g.n,qty:1,eq:true};});
      }
      const attacks=pcAttacks(c),legacy=pcAttacks(old);
      const glaive=attacks.find(a=>a.iid==="test-Glaive"&&!a.poleStrike),bow=attacks.find(a=>a.iid==="test-Longbow"),spear=attacks.find(a=>a.iid==="test-Spear"&&!a.poleStrike);
      const heavy=revisedHeavyMasteryEligible(c,glaive)&&revisedHeavyMasteryEligible(c,bow)&&!revisedHeavyMasteryEligible(c,spear)&&!legacy.some(a=>revisedHeavyMasteryEligible(old,a));
      const poles=attacks.filter(a=>a.poleStrike),pole=poles.length===2&&poles.every(a=>a.die==="1d4"&&a.type==="bludgeoning"&&!revisedHeavyMasteryEligible(c,a))&&!legacy.some(a=>a.poleStrike);
      const parry=defensiveDuelistAC(c)===pcAC(c).ac+c.prof&&defensiveDuelistAC(old)===null;
      const action=pcAbilities(c).some(a=>a.name==="Reactive Strike")&&pcAbilities(c).some(a=>a.name==="Hew")&&pcAbilities(c).some(a=>a.name==="Guardian / Halt");
      const bash=shieldBashUse(c,"push").includes("DC "+(8+c.mods.str+c.prof))&&c.shieldBashUsed&&shieldBashUse(c,"prone")==="Shield Bash unavailable.";
      actRun(c,"Reset Shield Bash","confirm");const reset=!c.shieldBashUsed;
      c.inv=c.inv.filter(i=>!["test-Shield","test-Rapier"].includes(i.id));
      const removed=defensiveDuelistAC(c)===null&&!pcAbilities(c).some(a=>a.name==="Shield Bash"||a.name==="Interpose Shield");
      c.feats=c.feats.filter(f=>!["Feat: Great Weapon Master","Feat: Polearm Master"].includes(f.f));
      const featRemoved=!pcAttacks(c).some(a=>a.poleStrike||revisedHeavyMasteryEligible(c,a));
      return {heavy,pole,parry,action,bash,reset,removed,featRemoved};
    });
    for(const [key,value] of Object.entries(phase4GeneralCombatAudit))assert.ok(value,"Phase 4 general combat "+key);
    console.log("PASS Phase 4 general combat feat weapon and shield eligibility");
    const phase4ArmorAndDualAudit=await page.evaluate(()=>{
      const build=ed=>pcEnsure(generateCharacter({seed:"PHASE4-ARMOR-DUAL",ed,race:"Human",sub:"none",cls:"Fighter",bg:"Soldier",level:4,subclass:"none",bonus:"fixed"}));
      const c=build("2024"),old=build("2014");
      for(const pc of [c,old]){
        pc.feats.push(...["Heavy Armor Master","Dual Wielder","Crossbow Expert","Sharpshooter","War Caster"].map(n=>({f:"Feat: "+n})));
        pc.inv=["Chain Mail","Dagger","Rapier","Greatsword","Hand Crossbow","Longbow"].map(n=>{const g=eqGear(edOf(pc),n);return {id:"test-"+n,ref:g.id,n:g.n,qty:1,eq:true};});
      }
      const reduced=heavyArmorMasterDamage(c,10,"slashing","attack")===10-c.prof&&heavyArmorMasterDamage(c,1,"piercing","attack")===0&&heavyArmorMasterDamage(c,10,"other","attack")===10&&heavyArmorMasterDamage(c,10,"bludgeoning","nonmagicalOther")===10;
      const legacy=heavyArmorMasterDamage(old,10,"slashing","attack")===10&&heavyArmorMasterDamage(old,10,"slashing","nonmagicalAttack")===7;
      const attacks=pcAttacks(c),dual=attacks.filter(a=>a.extraAttack==="dual"),cross=attacks.filter(a=>a.extraAttack==="crossbow");
      const eligible=dual.some(a=>a.weaponName.toLowerCase()==="rapier")&&!dual.some(a=>a.twoH||!a.melee)&&cross.length===1&&cross[0].crossbow;
      const base=attacks.find(a=>a.iid==="test-Rapier"&&!a.extraAttack),extra=dual.find(a=>a.iid===base.iid),expected=base.mod+(base.dmgB||0)+(base.duel||0)-(hasStyle(c,"Two-Weapon Fighting")?0:Math.max(0,base.abilityMod));
      const damage=extra.dmg===base.die+(expected?sgn(expected):"");
      const notes=attacks.find(a=>a.iid==="test-Hand Crossbow"&&!a.extraAttack).alt.includes("ignore Loading")&&attacks.find(a=>a.iid==="test-Longbow").alt.includes("long-range");
      const casting=rollState(c,"save","con",{conc:true}).adv.includes("War Caster")&&!rollState(c,"save","wis",{conc:true}).adv.includes("War Caster")&&pcAbilities(c).some(a=>a.name==="Reactive Spell");
      c.inv=c.inv.filter(i=>i.id!=="test-Chain Mail");
      const removed=heavyArmorMasterDamage(c,10,"piercing","attack")===10&&!pcAbilities(c).some(a=>a.name==="Heavy Armor Master reduction");
      return {reduced,legacy,eligible,damage,notes,casting,removed};
    });
    for(const [key,value] of Object.entries(phase4ArmorAndDualAudit))assert.ok(value,"Phase 4 armor and dual wield "+key);
    console.log("PASS Phase 4 armor, dual wielding, ranged and War Caster feat controls");
    const phase4TypedHitAudit=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"PHASE4-TYPED-HIT",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg:"Soldier",level:4,subclass:"none",bonus:"fixed"}));
      c.feats.push(...["Crusher","Piercer","Slasher","Charger","Grappler"].map(n=>({f:"Feat: "+n})));
      const a={iid:"test",type:"piercing",dmg:"2d6+3",melee:true};
      const gate=piercerEligible(c,a)&&!piercerEligible(c,{...a,type:"slashing"})&&chargerDamageEligible(c,a)&&!chargerDamageEligible(c,{...a,melee:false})&&!chargerDamageEligible(c,{...a,extraAttack:"dual"});
      const dice=[4,5,1],r=piercerRerollDice(2,6,()=>dice.shift());
      const reroll=r.old===4&&r.replacement===1&&r.total===6&&!dice.length;
      const action=["Crusher Push","Hamstring","Punch and Grab","Charge Push"].every(n=>pcAbilities(c).some(a=>a.name===n));
      const used=["Crusher Push","Hamstring","Punch and Grab","Charge Push"].every(n=>generalHitFeatUse(c,n)!=="Feat action unavailable."&&generalHitFeatUse(c,n)==="Feat action unavailable.");
      c.piercerUsed=true;const mutual=!chargerDamageEligible(c,a);
      actRun(c,"Reset hit feats","confirm");
      const newTurn=!c.crusherPushUsed&&!c.slasherSlowUsed&&!c.piercerUsed&&c.chargerUsed&&c.grapplerUsed;
      actRun(c,"Reset own-turn feats","confirm");const ownTurn=chargerDamageEligible(c,a)&&!c.grapplerUsed;
      c.feats=c.feats.filter(f=>f.f!=="Feat: Piercer");const removal=!piercerEligible(c,a);
      return {gate,reroll,action,used,mutual,newTurn,ownTurn,removal};
    });
    for(const [key,value] of Object.entries(phase4TypedHitAudit))assert.ok(value,"Phase 4 typed hit "+key);
    console.log("PASS Phase 4 Crusher, Piercer, Slasher, Charger and Grappler controls");
    const phase4MobilitySkillAudit=await page.evaluate(()=>{
      const build=ed=>pcEnsure(generateCharacter({seed:"PHASE4-MOBILITY-SKILL",ed,race:"Human",sub:"none",cls:"Fighter",bg:"Soldier",level:4,subclass:"none",bonus:"fixed"}));
      const c=build("2024"),old=build("2014");
      const baseline=pcSpeed(c).speed;old.feats.push({f:"Feat: Observant"});
      const oldPer=old.skills.find(s=>s.s==="Perception");pcRecompute(old);
      const legacy=old.passive===15+oldPer.v;
      c.bonusFeats=["Athlete","Speedy","Durable","Keen Mind","Observant","Skill Expert"].map(n=>({n,l:4}));pcLevelTo(c,4);pcRecompute(c);
      const mobility=pcSpeed(c).speed===baseline+10&&pcSpeed(c).other.some(x=>x==="Climb "+(baseline+10)+" ft");
      const opts=key=>CHOICES[key].opts(c).map(x=>x[0]);
      const trained=opts("Feat: Skill Expert").find(n=>!["Arcana","History","Investigation","Nature","Religion","Insight","Perception"].includes(n));
      const keen=opts("Feat: Keen Mind")[0],observant=opts("Feat: Observant").find(n=>n!==keen);
      const kWas=c.skills.find(s=>s.s===keen).p,oWas=c.skills.find(s=>s.s===observant).p;
      c.choices={...c.choices,"Feat: Skill Expert":[trained],"Skill Expert expertise":[trained],"Feat: Keen Mind":[keen],"Feat: Observant":[observant]};
      pcRecompute(c);
      const skill=c.skills.find(s=>s.s===trained),k=c.skills.find(s=>s.s===keen),o=c.skills.find(s=>s.s===observant);
      const applied=skill.p&&skill.x&&k.p&&k.x===kWas&&o.p&&o.x===oWas;
      const death=rollState(c,"save","",{deathSave:true}).adv.includes("Durable")&&!rollState(c,"save","con",{}).adv.includes("Durable");
      c.hpCur=c.hp-5;c.used={};const ready=durableRecoveryDie(c)>0;
      const before=c.hpCur;durableRecoveryUse(c,()=>3);const recovered=ready&&c.hpCur===before+3&&c.used.hd===1;
      c.bonusFeats=c.bonusFeats.filter(b=>!["Skill Expert","Keen Mind","Observant","Athlete","Speedy","Durable"].includes(b.n));pcLevelTo(c,4);pcRecompute(c);
      const removed=!c.skills.find(s=>s.s===trained).p&&!c.skills.find(s=>s.s===trained).x&&!durableRecoveryDie(c)&&pcSpeed(c).speed===baseline;
      return {legacy,mobility,applied,death,recovered,removed};
    });
    for(const [key,value] of Object.entries(phase4MobilitySkillAudit))assert.ok(value,"Phase 4 mobility and skill "+key);
    console.log("PASS Phase 4 mobility, Durable, and skill feat grant ownership");
    const phase4SupportFeatAudit=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"PHASE4-SUPPORT-FEATS",ed:"2024",race:"Human",sub:"none",cls:"Cleric",bg:"Soldier",level:4,subclass:"none",bonus:"fixed"}));
      const saves=[...c.saves],F=featInfo("2024","Resilient"),eligible=featAbilityOptions(c,F,c.scores,20),resilient=eligible.length>0&&eligible.every(a=>!saves.includes(a));
      c.bonusFeats=[{n:"Chef",l:4,a:"wis"},{n:"Inspiring Leader",l:4,a:"cha"},{n:"Resilient",l:4,a:eligible[0]},{n:"Elemental Adept",l:4,a:"wis",repeatId:"element-a"},{n:"Elemental Adept",l:4,a:"wis",repeatId:"element-b"}];pcLevelTo(c,4);pcRecompute(c);
      const savesApplied=c.saves.includes(eligible[0]),cook=featTrainingTool(c,"Cook's utensils");
      const [a,b]=repeatFeatEntries(c,"Elemental Adept");c.choices={...c.choices,[repeatFeatKey(a,"element")]:["fire"],[repeatFeatKey(b,"element")]:["cold"]};
      const distinct=elementalAdeptTypes(c).sort().join(",")==="cold,fire"&&!elementalGrantOptions(c,a).includes("cold");
      let seq=[1,4];const roll=elementalSpellRoll(c,"2d6+3","fire",()=>seq.shift());const damage=roll.total===9&&!seq.length;
      pcRest(c,"long");const amount=totalLv(c)+c.mods.cha;c.hpTemp=amount+1;const inspire=inspiringLeaderAmount(c)===amount&&inspiringLeaderUse(c,"self").includes(String(amount))&&!c.inspiringRestReady&&c.hpTemp===amount+1&&inspiringLeaderUse(c,"self")==="Performance unavailable.";
      chefTreatMake(c,"rest");const batch=chefTreatBatches(c)[0],made=batch?.count===c.prof&&chefTreatMake(c,"rest")==="Treat preparation unavailable.";
      chefTreatUse(c,batch.id,"self");const ate=chefTreatBatches(c)[0].count===c.prof-1;
      chefTreatUse(c,batch.id,"expire");const expired=chefTreatBatches(c).length===0;
      c.bonusFeats=c.bonusFeats.filter(x=>x.repeatId!=="element-a"&&x.n!=="Resilient");pcLevelTo(c,4);pcRecompute(c);
      const removed=elementalAdeptTypes(c).join(",")==="cold"&&!c.saves.includes(eligible[0]);
      return {resilient,savesApplied,cook,distinct,damage,inspire,made,ate,expired,removed};
    });
    for(const [key,value] of Object.entries(phase4SupportFeatAudit))assert.ok(value,"Phase 4 support feats "+key);
    console.log("PASS Phase 4 Chef, Inspiring Leader, Resilient and Elemental Adept controls");
    const phase4ContextFeatAudit=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"PHASE4-CONTEXT",ed:"2024",race:"Human",sub:"none",cls:"Wizard",bg:"Soldier",level:4,subclass:"none",bonus:"fixed"}));
      c.bonusFeats=[{n:"Poisoner",l:4,a:"int"},{n:"Actor",l:4,a:"cha"},{n:"Skulker",l:4,a:"dex"},{n:"Mounted Combatant",l:4,a:"wis"},{n:"Mage Slayer",l:4,a:"str"},{n:"Spell Sniper",l:4,a:"int"}];pcLevelTo(c,4);pcRecompute(c);
      const actor=rollState(c,"check","cha",{skill:"Deception",featContext:"Actor"}).adv.includes("Actor")&&!rollState(c,"check","cha",{skill:"Deception"}).adv.includes("Actor");
      const skulker=rollState(c,"check","dex",{skill:"Stealth",featContext:"Skulker"}).adv.includes("Skulker")&&!rollState(c,"check","dex",{skill:"Stealth"}).adv.includes("Skulker");
      const sniper=spellSniperNotes(c,{at:"ranged",r:"120 ft"}).some(s=>s.includes("180 ft"))&&spellSniperNotes(c,{at:"melee",r:"5 ft"}).length===1;
      const gear=eqGear("2024","Dagger");c.inv=[{id:"test-dagger",n:gear.n,ref:gear.id,qty:1,eq:true},{id:"test-kit",n:"Poisoner's Kit",qty:1}];c.coins={gp:100};
      const dc=poisonerDC(c)===8+c.prof+c.mods.int,tool=featTrainingTool(c,"Poisoner's Kit");
      const brewed=poisonerBrew(c).includes("Brewed")&&c.coins.gp===50&&poisonerDoseCount(c)===c.prof;
      const applied=poisonerApply(c,"test-dagger").includes("Dose applied")&&poisonerDoseCount(c)===c.prof-1&&poisonerApply(c,"test-dagger")==="Coating unavailable.";
      const resolved=poisonerResolve(c,"test-dagger",false,()=>4).includes("8 poison damage")&&poisonerCoatings(c).length===0;
      c.used={};const guarded=actRun(c,"Guarded Mind","wis").includes("succeeds")&&c.used.featGuardedMind===1;
      pcRest(c,"short");const recharge=!c.used.featGuardedMind;
      return {actor,skulker,sniper,dc,tool,brewed,applied,resolved,guarded,recharge};
    });
    for(const [key,value] of Object.entries(phase4ContextFeatAudit))assert.ok(value,"Phase 4 contextual feat "+key);
    console.log("PASS Phase 4 Poisoner, Actor, Skulker, Mage Slayer and Spell Sniper controls");
    const phase4ReadinessRegression=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"PHASE4-READINESS-REGRESSION",ed:"2024",race:"Human",cls:"Wizard",bg:"Soldier",level:4,bonus:"fixed"}));
      c.feats.push({f:"Feat: Telekinetic"},{f:"Feat: Telepathic"});
      const keys=["Telekinetic","Telepathic"].flatMap(n=>featSpellChoiceKeys(c,n));
      const choices=keys.every(k=>!!CHOICES[k])&&!keys.some(k=>k.startsWith("Feat spells:"));
      const readiness=Array.isArray(characterReadiness(c));
      const armor=["2014","2024"].every(ed=>{const a=eqGear(ed,"Half Plate");return !!a&&armorKind(a)==="medium"&&/half.?plate/i.test(a.n);});
      const unknown=eqProficient(c,null)===false&&mediumArmorMasterFormula(c,null,{base:15,dex:true,cap:2}).cap===2;
      return {choices,readiness,armor,unknown};
    });
    for(const [key,value] of Object.entries(phase4ReadinessRegression))assert.ok(value,"Phase 4 readiness regression "+key);
    const phase4TrainingFeatAudit=await page.evaluate(()=>{
      const build=ed=>pcEnsure(generateCharacter({seed:"PHASE4-TRAINING",ed,race:"Human",sub:"none",cls:"Wizard",bg:"Soldier",level:4,subclass:"none",bonus:"fixed"}));
      const c=build("2024"),old=build("2014"),sword=eqGear("2024","Longsword"),dagger=eqGear("2024","Dagger"),armor=eqGear("2024","Half Plate");
      if(!sword||!dagger||!armor)throw Error("Missing training gear fixtures: "+JSON.stringify({sword:!!sword,dagger:!!dagger,armor:!!armor}));
      const baseline=!eqProficient(c,sword);
      c.feats.push(...["Lightly Armored","Moderately Armored","Heavily Armored","Medium Armor Master","Martial Weapon Training","Weapon Master"].map(n=>({f:"Feat: "+n})));
      const training=["light","medium","heavy","shield"].every(k=>armorTraining(c).has(k))&&eqProficient(c,sword)&&profInfo(c).weapons.some(n=>n.includes("Martial weapons (feat)"));
      c.scores.dex=16;c.mods.dex=3;const formula={base:15,dex:true,cap:2},raised=mediumArmorMasterFormula(c,armor,formula).cap===3&&formula.cap===2;
      c.choices={...c.choices,"Feat: Weapon Master":[dagger.n]};const initial=!!activeMastery(c,dagger)&&!activeMastery(c,sword)&&weaponMasterChange(c,sword.n)==="Mastery change unavailable.";
      pcRest(c,"short");const short=!c.weaponMasterRestReady;pcRest(c,"long");const changed=weaponMasterChange(c,sword.n).includes("changed")&&!!activeMastery(c,sword)&&!activeMastery(c,dagger)&&!c.weaponMasterRestReady;
      old.feats.push({f:"Feat: Weapon Master"},{f:"Feat: Medium Armor Master"});const oldSword=eqGear("2014","Longsword");old.choices={...old.choices,"Feat: Weapon Master":[oldSword.n]};
      const legacy=eqProficient(old,oldSword)&&!activeMastery(old,oldSword);
      c.feats=c.feats.filter(f=>!["Feat: Martial Weapon Training","Feat: Weapon Master","Feat: Medium Armor Master"].includes(f.f));
      const removed=!eqProficient(c,sword)&&!activeMastery(c,sword)&&mediumArmorMasterFormula(c,armor,formula).cap===2;
      return {baseline,training,raised,initial,short,changed,legacy,removed};
    });
    for(const [key,value] of Object.entries(phase4TrainingFeatAudit))assert.ok(value,"Phase 4 training feats "+key);
    console.log("PASS Phase 4 armor training and weapon mastery feat controls");
    const phase4StyleBoonAudit=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"PHASE4-STYLE-BOON",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg:"Soldier",level:19,subclass:"none",bonus:"fixed"}));
      c.feats.push(...["Boon of Combat Prowess","Boon of Speed","Boon of Dimensional Travel","Boon of Truesight"].map(n=>({f:"Feat: "+n})));
      const speed=pcSpeed(c).speed;c.feats=c.feats.filter(f=>f.f!=="Feat: Boon of Speed");const speedBonus=speed===pcSpeed(c).speed+30;c.feats.push({f:"Feat: Boon of Speed"});
      c.conds={grappled:true,poisoned:true};const escape=escapeArtistUse(c).includes("Grappled ended")&&!condOn(c,"grappled")&&condOn(c,"poisoned");
      const peerless=peerlessAimUse(c).includes("becomes a hit")&&peerlessAimUse(c)==="Peerless Aim unavailable.";
      actRun(c,"Reset Peerless Aim","confirm");const reset=!c.boonPeerlessUsed;
      const actions=["Blink Steps","Truesight","Escape Artist"].every(n=>pcAbilities(c).some(a=>a.name===n));
      c.fightStyles=["Great Weapon Fighting"];const gate=greatWeaponStyleEligible(c,{iid:"w",melee:true,twoH:true})&&!greatWeaponStyleEligible(c,{iid:"w",melee:true,twoH:false});
      let seq=[1,2];const revised=greatWeaponStyleDie("2024",6,()=>seq.shift())===3&&seq.length===1;
      seq=[1,2];const legacy=greatWeaponStyleDie("2014",6,()=>seq.shift())===2&&seq.length===0;
      c.inv=[];c.fightStyles=["Unarmed Fighting"];const unarmed=pcAttacks(c).find(a=>a.name==="Unarmed strike")?.die==="1d8";
      return {speedBonus,escape,peerless,reset,actions,gate,revised,legacy,unarmed};
    });
    for(const [key,value] of Object.entries(phase4StyleBoonAudit))assert.ok(value,"Phase 4 fighting style and boon "+key);
    console.log("PASS Phase 4 fighting style and first epic boon controls");
    const phase4BoonFollowup=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"PHASE4-BOON-FOLLOWUP",ed:"2024",race:"Human",sub:"none",cls:"Wizard",bg:"Sage",level:19,subclass:"none",bonus:"fixed"}));
      c.feats.push(...["Boon of Fate","Boon of Recovery","Boon of Fortitude","Boon of Energy Resistance","Boon of Skill","Boon of Spell Recall"].map(n=>({f:"Feat: "+n})));
      c.used={slot1:2,slot2:1,slot5:1,boonFate:1,boonVitality:3};
      const refund=boonRecallRoll(c,"slot1",1,()=>1).includes("retained")&&c.used.slot1===1;
      const spend=boonRecallRoll(c,"slot2",2,()=>3).includes("expended")&&c.used.slot2===1&&!boonRecallRoll(c,"slot5",5,()=>{throw Error("should not roll");});
      const pool=boonRecoveryChoices(c).length===7;
      const chosenSkill=c.skills.find(s=>!s.x&&!s.p);
      c.choices={...c.choices,"Feat: Boon of Skill":[chosenSkill.s],"Feat: Boon of Energy Resistance":["fire","cold","fire","invalid"]};pcRecompute(c);
      const skill=c.skills.every(s=>s.p)&&c.skills.find(s=>s.s===chosenSkill.s).x;
      const types=boonEnergyTypes(c).join(",")==="fire,cold";
      pcRest(c,"short");const short=!c.used.boonFate&&c.used.boonVitality===3;
      pcRest(c,"long");const long=!c.used.boonVitality;
      c.feats=c.feats.filter(x=>!["Feat: Boon of Skill","Feat: Boon of Energy Resistance","Feat: Boon of Spell Recall"].includes(x.f));pcRecompute(c);
      const removed=!c.skills.find(s=>s.s===chosenSkill.s).p&&!boonEnergyTypes(c).length&&!boonRecallRoll(c,"slot1",1,()=>1);
      return {refund,spend,pool,skill,types,short,long,removed};
    });
    for(const [key,value] of Object.entries(phase4BoonFollowup))assert.ok(value,"Phase 4 Epic Boon "+key);
    console.log("PASS Phase 4 Epic Boon resources, slot refund, and skill ownership");
    const phase4LegacySupplementBackgroundAudit=await page.evaluate(()=>{
      const make=bg=>({ed:"2014",bg,race:"Human",sub:"none",cls:"Fighter",choices:{}});
      const court=make("Court Servant"),rules=legacySupplementRules(court),tool=rules.find(q=>q.id==="artisan"),language=rules.find(q=>q.id==="language");
      const applied=!!tool&&!!language&&backgroundSelectionChange(court,tool.key,tool.options[0])&&backgroundSelectionChange(court,language.key,language.options[0])&&backgroundSelectionEffects(court).tool[0]===tool.options[0]&&backgroundSelectionEffects(court).language[0]===language.options[0];
      const duplicate=!backgroundSelectionChange(court,tool.key,tool.options[0])&&!backgroundSelectionChange(court,tool.key,"not a tool");
      const isolation=backgroundSelectionRules({...court,bg:"Diplomat"}).every(q=>q.key!==tool.key)&&!legacySupplementBackground("2024","Court Servant");
      const fixed=fixedLegacyLanguages(make("Forest Dweller")).includes("Sylvan")&&fixedLegacyLanguages(make("Crime Syndicate Member")).includes("Thieves' Cant")&&bgInfo("2014","Freebooter").tools.includes("Water vehicles");
      const mixed=legacySupplementRules(make("Mysterious Origins"))[0],con=legacySupplementRules(make("Con Artist"))[0];
      const choices=mixed.options.includes(ARTISAN[0])&&mixed.options.includes(INSTRUMENTS[0])&&mixed.count===1&&con.count===2;
      const fate=!bgList("2014").includes("Fate-Touched")&&!bgList("2024").includes("Fate-Touched");
      return {applied,duplicate,isolation,fixed,choices,fate};
    });
    for(const [key,value] of Object.entries(phase4LegacySupplementBackgroundAudit))assert.ok(value,"Phase 4 legacy supplemental background "+key);
    console.log("PASS Phase 4 supplemental background tool and language grants");
    const phase4SupplementKitAudit=await page.evaluate(()=>{
      const make=bg=>{const c=pcEnsure(generateCharacter({seed:"PHASE4-LEGACY-KIT",ed:"2014",race:"Human",sub:"none",cls:"Fighter",bg,level:1,bonus:"fixed"}));pcInvUpgrade(c);return c;};
      const c=make("Innkeeper"),origin=backgroundKitOrigin("2014",c.bg),before=+c.coins?.gp||0;
      const pending=c.backgroundEquipmentOrigin===origin&&backgroundEquipmentPlan(c)?.ready===false;
      const rules=backgroundSelectionRules(c),tool=rules.find(q=>q.id==="kit-utensils"),weapon=rules.find(q=>q.id==="kit-weapon");
      const selected=backgroundSelectionChange(c,tool.key,"Cook's utensils")&&backgroundSelectionChange(c,weapon.key,"Dagger");
      const plan=backgroundEquipmentPlan(c),exact=plan.ready&&plan.coins.gp===20&&plan.gear.includes("Cook's utensils")&&plan.gear.includes("Dagger");
      const claimed=backgroundEquipmentClaim(c)&&c.coins.gp===before+20&&!backgroundEquipmentClaim(c)&&!backgroundSelectionChange(c,tool.key,"Cook's utensils",true);
      const imported=make("Destined");imported.importedFrom="test";const importGate=!backgroundEquipmentPlan(imported);
      const older=make("Gamekeeper");delete older.backgroundEquipmentOrigin;const olderGate=!backgroundEquipmentPlan(older);
      const synd=make("Crime Syndicate Member"),q=backgroundSelectionRules(synd).find(r=>r.id==="syndicate");
      const linked=!backgroundEquipmentPlan(synd).ready&&backgroundSelectionChange(synd,q.key,"Forgery Kit")&&backgroundEquipmentPlan(synd).gear.includes("Forgery Kit")&&backgroundEquipmentClaim(synd)&&!backgroundSelectionChange(synd,q.key,"Forgery Kit",true);
      const rebuilt=c.backgroundEquipmentClaimed;pcLevelTo(c,2);const persist=c.backgroundEquipmentClaimed===rebuilt&&!backgroundEquipmentClaim(c);
      return {pending,selected,exact,claimed,importGate,olderGate,linked,persist};
    });
    for(const [key,value] of Object.entries(phase4SupplementKitAudit))assert.ok(value,"Phase 4 supplemental equipment "+key);
    console.log("PASS Phase 4 legacy supplemental starting equipment claims");
    const phase4LegacyFeatureAudit=await page.evaluate(()=>{
      const make=bg=>pcEnsure(generateCharacter({seed:"PHASE4-LEGACY-FEATURE",ed:"2014",race:"Human",sub:"none",cls:"Fighter",bg,level:1,bonus:"fixed"}));
      const court=make("Court Servant"),cult=make("Recovered Cultist"),warden=make("Elemental Warden");
      const count=Object.keys(LEGACY_SUPPLEMENT_FEATURES).length===24&&Object.keys(LEGACY_SUPPLEMENT_BG).every(k=>!!LEGACY_SUPPLEMENT_FEATURES[k]);
      const dc=pcAbilities(court).some(x=>x.name==="Servant's Invisibility"&&x.text.includes("DC "+(8+court.mods.cha+court.prof)));
      const contextual=rollState(cult,"check","wis",{bgContext:"wickedAwareness"}).adv.includes("Wicked Awareness")&&!rollState(cult,"check","wis",{}).adv.includes("Wicked Awareness")&&!rollState(court,"check","wis",{bgContext:"wickedAwareness"}).adv.includes("Wicked Awareness");
      const tribe=backgroundSelectionRules(warden).find(x=>x.id==="elemental-tribe"),element=!!tribe&&backgroundSelectionChange(warden,tribe.key,"Water")&&elementalHarmonyChoice(warden)==="Water"&&pcAbilities(warden).some(x=>x.name==="Elemental Harmony"&&x.text.includes("small glass"));
      const bg=court.bg;court.fateTouchedAwarded=true;const single=pcResources(court).find(x=>x.key==="luckfeat")?.max===1&&court.bg===bg;
      court.feats.push({f:"Feat: Lucky"});const shared=pcResources(court).filter(x=>x.key==="luckfeat").length===1&&pcResources(court).find(x=>x.key==="luckfeat").max===4;
      court.used={luckfeat:2};pcRest(court,"long");const recharge=!court.used.luckfeat;
      delete court.fateTouchedAwarded;const removed=pcResources(court).find(x=>x.key==="luckfeat").max===3;
      return {count,dc,contextual,element,single,shared,recharge,removed};
    });
    for(const [key,value] of Object.entries(phase4LegacyFeatureAudit))assert.ok(value,"Phase 4 legacy background feature "+key);
    console.log("PASS Phase 4 legacy background features and Fate-Touched overlay");
    const phase4EberronBackgroundAudit=await page.evaluate(()=>{
      const make=(bg,level=1)=>pcEnsure(generateCharacter({seed:"PHASE4-EBERRON",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg,level,bonus:"fixed"}));
      const fixes=[["House Agent","artisan",20],["House Cannith Heir","artisan",17],["House Deneith Heir","gaming",1],["House Tharashk Heir","gaming",2],["House Thuranni Heir","instrument",13]];
      const kits=fixes.every(([name,id,gp])=>{const c=make(name),rule=backgroundSelectionRules(c).find(r=>r.id===id);if(!rule||backgroundEquipmentPlan(c)?.ready!==false)return false;const v=rule.options[0];return backgroundSelectionChange(c,rule.key,v)&&backgroundEquipmentPlan(c).gear.includes(v)&&backgroundEquipmentPlan(c).coins.gp===gp;});
      const c=make("House Lyrandar Heir",3),d=make("House Medani Heir",3);
      const source=!!revisedDragonmarkDefinition(c,"Mark of Storm")&&!!revisedDragonmarkDefinition(d,"Mark of Detection");
      c.choices={...c.choices,"Feat casting ability: Mark of Storm":["cha"]};d.choices={...d.choices,"Feat casting ability: Mark of Detection":["wis"]};syncGrantedSpells(c);syncGrantedSpells(d);
      const storm=c.prepared.some(p=>p.n==="Thunderclap"&&p.sources?.some(s=>s.name==="Mark of Storm"&&s.ab==="cha"))&&c.prepared.some(p=>p.n==="Gust of Wind"&&p.sources?.some(s=>s.free));
      const detect=["Detect Magic","Detect Poison and Disease","See Invisibility"].every(n=>d.prepared.some(p=>p.n===n&&p.sources?.some(s=>s.name==="Mark of Detection"&&s.ab==="wis"&&s.free)));
      const check=revisedDragonmarkCheck(c,"check","dex",{skill:"Acrobatics"})?.feature==="Windwright's Intuition"&&!revisedDragonmarkCheck(c,"save","dex",{skill:"Acrobatics"})&&revisedDragonmarkCheck(d,"check","wis",{skill:"Insight"})?.feature==="Deductive Intuition";
      const res=pcFx(c).res.has("lightning"),list=revisedDragonmarkListEligible(c,{n:"Fog Cloud",l:1},"2024")&&!c.prepared.some(p=>p.n==="Fog Cloud"&&p.bookGrant);
      c.feats=c.feats.filter(x=>!x.f.startsWith("Feat: Mark of Storm"));syncGrantedSpells(c);
      const removed=!revisedDragonmarkDefinition(c,"Mark of Storm")&&!pcFx(c).res.has("lightning")&&!c.prepared.some(p=>p.sources?.some(s=>s.name==="Mark of Storm"));
      return {kits,source,storm,detect,check,res,list,removed};
    });
    for(const [key,value] of Object.entries(phase4EberronBackgroundAudit))assert.ok(value,"Phase 4 Eberron background "+key);
    console.log("PASS Phase 4 revised Eberron background and Dragonmark controls");
    const phase4AdditionalDragonmarkAudit=await page.evaluate(()=>{
      const cases=[
        ["House Tharashk Heir","Mark of Finding","Hunter's Mark","Locate Object","Perception","wis","Faerie Fire",1],
        ["House Vadalis Heir","Mark of Handling","Animal Friendship",null,"Nature","int","Find Familiar",1],
        ["House Jorasco Heir","Mark of Healing","Cure Wounds","Lesser Restoration","Medicine","wis","Healing Word",1],
        ["House Ghallanda Heir","Mark of Hospitality","Unseen Servant","Calm Emotions","Persuasion","cha","Goodberry",1]
      ];
      const make=(bg,lv)=>pcEnsure(generateCharacter({seed:"PHASE4-MARKS",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg,level:lv,bonus:"fixed"}));
      const run=(row)=>{const [bg,name,first,later,skill,ab,expanded,l]=row,c=make(bg,1);
        c.choices={...c.choices,["Feat casting ability: "+name]:[ab]};syncGrantedSpells(c);
        const owns=(n)=>c.prepared.some(p=>p.n===n&&p.sources?.some(s=>s.name===name&&s.ab===ab&&s.free));
        const initial=owns(first)&&(!later||!owns(later));
        const key=c.prepared.find(p=>p.n===first)?.sources?.find(s=>s.name===name)?.free;
        const res=pcResources(c).find(x=>x.key===key),available=!!res&&res.max===1;
        if(key)c.used={...c.used,[key]:1};pcRest(c,"long");const recharged=!!key&&!c.used[key];
        const check=!!revisedDragonmarkCheck(c,"check",ab,{skill})&&!revisedDragonmarkCheck(c,"save",ab,{skill});
        const extension=revisedDragonmarkListEligible(c,{n:expanded,l},"2024")&&!c.prepared.some(p=>p.n===expanded&&p.bookGrant);
        const higher=make(bg,3);higher.choices={...higher.choices,["Feat casting ability: "+name]:[ab]};syncGrantedSpells(higher);
        const unlock=!later||higher.prepared.some(p=>p.n===later&&p.sources?.some(s=>s.name===name&&s.free));
        return initial&&available&&recharged&&check&&extension&&unlock;
      };
      const h=make("House Vadalis Heir",3),low=make("House Vadalis Heir",1);
      return {finding:run(cases[0]),handling:run(cases[1]),healing:run(cases[2]),hospitality:run(cases[3]),handlingContext:!!revisedDragonmarkCastNote(h,{n:"Speak with Animals"}).includes("Monstrosity")&&!revisedDragonmarkCastNote(low,{n:"Speak with Animals"})&&!revisedDragonmarkCastNote(h,{n:"Cure Wounds"})};
    });
    for(const [key,value] of Object.entries(phase4AdditionalDragonmarkAudit))assert.ok(value,"Phase 4 additional Dragonmark "+key);
    console.log("PASS Phase 4 Finding, Handling, Healing and Hospitality");
    const phase4StandardDragonmarkAudit=await page.evaluate(()=>{
      const make=(bg,level=1)=>pcEnsure(generateCharacter({seed:"PHASE4-OTHER-MARKS",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg,level,bonus:"fixed"}));
      const cases=[
        ["House Cannith Heir","Mark of Making","Magic Weapon","Mending",null,"Arcana","int","Identify",1],
        ["House Orien Heir","Mark of Passage","Misty Step",null,null,"Athletics","str","Jump",1],
        ["House Sivis Heir","Mark of Scribing","Comprehend Languages","Message","Magic Mouth","History","int","Sending",3],
        ["House Deneith Heir","Mark of Sentinel","Shield",null,null,"Insight","wis","Warding Bond",2],
        ["House Phiarlan Heir","Mark of Shadow","Invisibility","Minor Illusion",null,"Stealth","dex","Darkness",2],
        ["House Kundarak Heir","Mark of Warding","Alarm",null,"Arcane Lock","Investigation","int","Sanctuary",1]
      ];
      const results={};for(const [bg,name,first,can,later,skill,ab,expanded,l] of cases){
        const c=make(bg),own=(p)=>p.sources?.some(s=>s.name===name&&s.ab==="wis");
        c.choices={...c.choices,["Feat casting ability: "+name]:["wis"]};syncGrantedSpells(c);
        const spell=c.prepared.find(p=>p.n===first&&own(p)),key=spell?.sources?.find(s=>s.name===name)?.free;
        const grant=!!key&&pcResources(c).some(r=>r.key===key&&r.max===1)&&(!can||c.prepared.some(p=>p.n===can&&own(p)))&&(!later||!c.prepared.some(p=>p.n===later&&own(p)));
        const check=!!revisedDragonmarkCheck(c,"check",ab,{skill})&&!revisedDragonmarkCheck(c,"save",ab,{skill});
        const ext=revisedDragonmarkListEligible(c,{n:expanded,l},"2024")&&!c.prepared.some(p=>p.n===expanded&&p.bookGrant);
        const h=make(bg,3);h.choices={...h.choices,["Feat casting ability: "+name]:["wis"]};syncGrantedSpells(h);
        const unlocked=!later||h.prepared.some(p=>p.n===later&&own(p)&&p.sources.some(s=>s.free));
        results[name]=grant&&check&&ext&&unlocked;
      }
      const making=make("House Cannith Heir"),passage=make("House Orien Heir"),sentinel=make("House Deneith Heir",5);
      results.artisan=!!revisedDragonmarkCheck(making,"check","dex",{markTool:"Smith’s Tools"})&&!revisedDragonmarkCheck(making,"check","dex",{markTool:"Disguise Kit"});
      const withMark=pcSpeed(passage).speed;passage.feats=passage.feats.filter(x=>!x.f.startsWith("Feat: Mark of Passage"));results.speed=withMark-pcSpeed(passage).speed===5;
      const resource=pcResources(sentinel).find(x=>x.key==="vigilantGuardian");const used=actRun(sentinel,"Vigilant Guardian","confirm");results.guardian=resource?.max===sentinel.prof&&!!used&&sentinel.used.vigilantGuardian===1;
      pcRest(sentinel,"short");const short=sentinel.used.vigilantGuardian===1;pcRest(sentinel,"long");results.guardianRest=short&&!sentinel.used.vigilantGuardian;
      return results;
    });
    for(const [key,value] of Object.entries(phase4StandardDragonmarkAudit))assert.ok(value,"Phase 4 standard Dragonmark "+key);
    console.log("PASS Phase 4 remaining six standard Dragonmarks");
    const phase4GreaterMarkAudit=await page.evaluate(()=>{
      const make=(bg,name,lv=4)=>{const c=pcEnsure(generateCharacter({seed:"PHASE4-GREATER",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg,level:lv,bonus:"fixed"}));c.feats.push({f:"Feat: Greater "+name});c.choices={...c.choices,["Feat casting ability: "+name]:["wis"]};syncGrantedSpells(c);return c;};
      const h=make("House Jorasco Heir","Mark of Healing"),d=make("House Medani Heir","Mark of Detection"),f=make("House Tharashk Heir","Mark of Finding");
      const mark=REVISED_DRAGONMARKS["Mark of Healing"],key=spellPreparationSources(h,"Cure Wounds").find(g=>g.name==="Mark of Healing")?.free;
      const before=!!key&&pcResources(h).find(r=>r.key===key)?.max===h.prof;
      const less=spellPreparationSources(h,"Lesser Restoration").find(g=>g.name==="Mark of Healing")?.free;
      const independent=!!less&&pcResources(h).find(r=>r.key===less)?.max===1;
      const low=make("House Jorasco Heir","Mark of Healing",3);
      const gates=revisedMarkIntuitionDie(h,mark)===6&&revisedMarkIntuitionDie(low,mark)===4&&!revisedGreaterMark(low,"Mark of Healing");
      let dice=[1,2];const cure=spellOf("2024","Cure Wounds");
      const floor=greaterMarkHealingFloor(h,cure)&&rollLifeHealing("2d8+2",{bonus:0,maximum:false},h,()=>dice.shift(),true).total===8;
      const dSpell=spellOf("2024","See Invisibility"),fSpell=spellOf("2024","Hunter's Mark");
      const dKey=spellPreparationSources(d,dSpell.n).find(g=>g.name==="Mark of Detection")?.free,fKey=spellPreparationSources(f,fSpell.n).find(g=>g.name==="Mark of Finding")?.free;
      const castNotes=!!dKey&&!!fKey&&greaterMarkCastNote(d,dSpell,dKey).includes("30 ft")&&greaterMarkCastNote(f,fSpell,fKey).includes("Invisible")&&!greaterMarkCastNote(d,dSpell,"slot2")&&!greaterMarkCastNote(f,fSpell,"slot1");
      h.used={...h.used,[key]:1};pcRest(h,"short");const short=h.used[key]===1;pcRest(h,"long");const rest=short&&!h.used[key];
      h.feats=h.feats.filter(x=>x.f!=="Feat: Greater Mark of Healing");syncGrantedSpells(h);
      const removed=revisedMarkIntuitionDie(h,mark)===4&&!greaterMarkHealingFloor(h,cure)&&pcResources(h).find(r=>r.key===key)?.max===1;
      return {before,independent,gates,floor,castNotes,rest,removed};
    });
    for(const [key,value] of Object.entries(phase4GreaterMarkAudit))assert.ok(value,"Phase 4 greater Dragonmark "+key);
    console.log("PASS Phase 4 greater Detection Finding and Healing");
    const phase4GreaterHandlingPassageAudit=await page.evaluate(()=>{
      const make=(bg,name,lv=4)=>{const c=pcEnsure(generateCharacter({seed:"PHASE4-GREATER-HP",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg,level:lv,bonus:"fixed"}));c.feats.push({f:"Feat: Greater "+name});c.choices={...c.choices,["Feat casting ability: "+name]:["cha"]};syncGrantedSpells(c);return c;};
      const h=make("House Vadalis Heir","Mark of Handling"),p=make("House Orien Heir","Mark of Passage"),low=make("House Vadalis Heir","Mark of Handling",3);
      const r=()=>pcResources(h).find(x=>x.key==="greaterHandlingSubdue"),ability=()=>pcAbilities(h).find(a=>a.name==="Subdue Animal");
      const gates=revisedGreaterMark(h,"Mark of Handling")&&revisedGreaterMark(p,"Mark of Passage")&&!revisedGreaterMark(low,"Mark of Handling")&&!pcResources(low).some(x=>x.key==="greaterHandlingSubdue");
      const dice=revisedMarkIntuitionDie(h,REVISED_DRAGONMARKS["Mark of Handling"])===6&&revisedMarkIntuitionDie(p,REVISED_DRAGONMARKS["Mark of Passage"])===6;
      const resource=r()?.max===h.prof&&r()?.recharge==="long"&&ability()?.text.includes("DC "+(8+h.mods.wis+h.prof));
      actRun(h,"Subdue Animal","confirm");const spent=h.used.greaterHandlingSubdue===1;
      pcRest(h,"short");const short=h.used.greaterHandlingSubdue===1;pcRest(h,"long");const reset=!h.used.greaterHandlingSubdue;
      for(let i=0;i<h.prof;i++)actRun(h,"Subdue Animal","confirm");const cap=h.used.greaterHandlingSubdue===h.prof;actRun(h,"Subdue Animal","confirm");const capped=cap&&h.used.greaterHandlingSubdue===h.prof;
      const spell=spellOf("2024","Misty Step"),key=spellPreparationSources(p,spell.n).find(g=>g.name==="Mark of Passage")?.free;
      const free=!!key&&greaterMarkCastNote(p,spell,key).includes("Inspired Passage")&&!greaterMarkCastNote(p,spell,"slot2")&&!greaterMarkCastNote(p,spell,key,"2014");
      h.feats=h.feats.filter(x=>x.f!=="Feat: Greater Mark of Handling");p.feats=p.feats.filter(x=>x.f!=="Feat: Greater Mark of Passage");syncGrantedSpells(h);syncGrantedSpells(p);
      const removed=!r()&&!ability()&&!greaterMarkCastNote(p,spell,key)&&revisedMarkIntuitionDie(h,REVISED_DRAGONMARKS["Mark of Handling"])===4;
      return {gates,dice,resource,spent,short,reset,capped,free,removed};
    });
    for(const [key,value] of Object.entries(phase4GreaterHandlingPassageAudit))assert.ok(value,"Phase 4 greater Handling/Passage "+key);
    console.log("PASS Phase 4 greater Handling and Passage");
    // The other seven Greater Marks (owner's pick, 2026-12-08): the d6 intuition die, their once-per-rest uses, the level 3
    // free casts of Magic Weapon and Invisibility, and the casting notes, all gone again when the feat is removed.
    const greaterSevenAudit=await page.evaluate(()=>{
      const make=(bg,name,lv=4,ab="wis")=>{const c=pcEnsure(generateCharacter({seed:"GREATER-SEVEN-"+name,ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg,level:lv,bonus:"fixed"}));c.feats.push({f:"Feat: Greater "+name});c.choices={...c.choices,["Feat casting ability: "+name]:[ab]};syncGrantedSpells(c);return c;};
      const marks={"Mark of Hospitality":"House Ghallanda Heir","Mark of Making":"House Cannith Heir","Mark of Scribing":"House Sivis Heir","Mark of Sentinel":"House Deneith Heir","Mark of Shadow":"House Phiarlan Heir","Mark of Storm":"House Lyrandar Heir","Mark of Warding":"House Kundarak Heir"};
      const pc={};for(const [name,bg] of Object.entries(marks))pc[name]=make(bg,name);
      const out={};
      out.gates=Object.entries(marks).every(([name,bg])=>revisedGreaterMark(pc[name],name)&&revisedMarkIntuitionDie(pc[name],REVISED_DRAGONMARKS[name])===6&&!revisedGreaterMark(make(bg,name,3),name));
      const free=(c,base,spell)=>spellPreparationSources(c,spell).find(g=>g.name===base&&g.free);
      const res=(c,key)=>pcResources(c).find(r=>r.key===key),ability=(c,n)=>pcAbilities(c).find(a=>a.name===n);
      const making=pc["Mark of Making"],shadow=pc["Mark of Shadow"],storm=pc["Mark of Storm"],scribing=pc["Mark of Scribing"],hosp=pc["Mark of Hospitality"],sentinel=pc["Mark of Sentinel"],warding=pc["Mark of Warding"];
      out.levelThree=free(making,"Mark of Making","Magic Weapon")?.castLevel===3&&free(shadow,"Mark of Shadow","Invisibility")?.castLevel===3
        &&castSlotLevel(making,spellOf("2024","Magic Weapon"),free(making,"Mark of Making","Magic Weapon").free)===3;
      const gust=spellOf("2024","Gust of Wind"),gustKey=free(storm,"Mark of Storm","Gust of Wind")?.free;
      out.storm=!!gustKey&&greaterMarkCastNote(storm,gust,gustKey).includes("Fly Speed of 60 feet")&&!greaterMarkCastNote(storm,gust,"slot2");
      const comp=spellOf("2024","Comprehend Languages");
      out.scribing=res(scribing,"greaterScribing")?.max===1&&res(scribing,"greaterScribing")?.recharge==="long"&&!!ability(scribing,"Inspired Scribing")
        &&greaterMarkCastNote(scribing,comp,"slot1").includes("Inspired Scribing")&&!greaterMarkCastNote(sentinel,comp,"slot1");
      hosp.choices={...hosp.choices,"Greater Mark of Hospitality ability":["cha"]};
      const purify=spellOf("2024","Purify Food and Drink");
      out.hospitality=res(hosp,"greaterHospitality")?.max===1&&(ability(hosp,"Improved Hospitality")?.text||"").includes((hosp.prof+hosp.mods.cha)+" temporary HP")
        &&greaterMarkCastNote(hosp,purify,"slot1").includes("Improved Hospitality")&&CHOICES["Greater Mark of Hospitality ability"].n(hosp)===1&&CHOICES["Greater Mark of Hospitality ability"].n(sentinel)===0;
      out.sentinel=(ability(sentinel,"Vigilant Guardian")?.text||"").includes("one attack with a weapon or an Unarmed Strike")&&!(ability(make("House Deneith Heir","Mark of Sentinel",3),"Vigilant Guardian")?.text||"").includes("Unarmed Strike");
      const w=()=>res(warding,"greaterWarding");
      out.warding=w()?.max===warding.prof&&w()?.recharge==="long"&&!!actRun(warding,"Improved Warding","confirm")&&warding.used.greaterWarding===1;
      pcRest(warding,"short");const short=warding.used.greaterWarding===1;pcRest(warding,"long");out.wardingRest=short&&!warding.used.greaterWarding;
      actRun(scribing,"Inspired Scribing","confirm");pcRest(scribing,"short");const kept=scribing.used.greaterScribing===1;pcRest(scribing,"long");out.scribingRest=kept&&!scribing.used.greaterScribing;
      for(const [name,c] of Object.entries(pc)){c.feats=c.feats.filter(x=>x.f!=="Feat: Greater "+name);syncGrantedSpells(c);}
      out.removed=!revisedGreaterMark(making,"Mark of Making")&&free(making,"Mark of Making","Magic Weapon")?.castLevel!==3&&!greaterMarkCastNote(storm,gust,gustKey)
        &&!res(scribing,"greaterScribing")&&!res(hosp,"greaterHospitality")&&!w()&&!greaterMarkCastNote(scribing,comp,"slot1")
        &&!(ability(sentinel,"Vigilant Guardian")?.text||"").includes("Unarmed Strike")&&revisedMarkIntuitionDie(warding,REVISED_DRAGONMARKS["Mark of Warding"])===4;
      return out;
    });
    for(const [key,value] of Object.entries(greaterSevenAudit))assert.ok(value,"Greater Marks (seven) "+key);
    console.log("PASS the other seven Greater Marks");
    // Potent Dragonmark and Boon of Siberys (owner's pick, 2026-12-08).
    const potentSiberysAudit=await page.evaluate(()=>{
      const out={};
      const make=(lv,feats,choices={})=>{const c=pcEnsure(generateCharacter({seed:"POTENT-SIBERYS",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg:"House Cannith Heir",level:lv,bonus:"fixed"}));
        for(const f of feats)c.feats.push({f:"Feat: "+f});c.choices={...c.choices,"Feat casting ability: Mark of Making":["int"],...choices};syncGrantedSpells(c);return c;};
      const prepared=(c,n,feat)=>c.prepared.some(p=>p.n===n&&p.sources?.some(s=>s.name===feat));
      // Potent Dragonmark at level 5: a level 3 Dragonmark slot (half the level, rounded up) that comes back on a Short Rest,
      // the Mark of Making's whole list always prepared (review, 2026-12-08: no level limit), and the slot casts only those spells
      // of its level or lower.
      const p=make(5,["Potent Dragonmark"]),slot=()=>pcResources(p).find(r=>r.key==="potentDragonmark");
      out.slot=potentDragonmark(p)&&slot()?.max===1&&slot()?.recharge==="short"&&/level 3/.test(slot()?.name||"")&&potentSlotLevel(p)===3;
      out.prepared=prepared(p,"Identify","Potent Dragonmark")&&prepared(p,"Elemental Weapon","Potent Dragonmark")&&prepared(p,"Fabricate","Potent Dragonmark")&&prepared(p,"Creation","Potent Dragonmark")
        &&!castOpts(p,spellOf("2024","Fabricate")).some(o=>o[0]==="potentDragonmark");
      const identify=spellOf("2024","Identify"),weapon=spellOf("2024","Magic Weapon"),opt=(c,sp)=>castOpts(c,sp).find(o=>o[0]==="potentDragonmark");
      out.cast=!!opt(p,identify)&&!opt(p,identify)[3]&&!!opt(p,weapon)&&castSlotLevel(p,identify,"potentDragonmark")===3&&spellCaster(p,identify,"potentDragonmark").ab==="int";
      p.used={...p.used,potentDragonmark:1};out.spent=!!opt(p,identify)?.[3];pcRest(p,"short");out.shortRest=!p.used.potentDragonmark;
      out.levels=potentSlotLevel(make(9,["Potent Dragonmark"]))===5&&potentSlotLevel(make(10,["Potent Dragonmark"]))===5&&!potentDragonmark(make(3,["Potent Dragonmark"]));
      p.feats=p.feats.filter(x=>x.f!=="Feat: Potent Dragonmark");syncGrantedSpells(p);
      out.removed=!slot()&&!prepared(p,"Identify","Potent Dragonmark")&&!opt(p,identify);
      // Boon of Siberys: one Sorcerer spell of level 8 or lower or a Siberys Dragonmark spell, always prepared, free once per
      // Short Rest, with the chosen spellcasting ability; an epic boon, so its ability score goes up to 30.
      const b=make(19,["Boon of Siberys"],{"Boon of Siberys spell":["Teleport"],"Boon of Siberys ability":["cha"]});
      const ids=CHOICES["Boon of Siberys spell"].opts(b).map(o=>o[0]);
      out.choices=ids.includes("Teleport")&&ids.includes("Fireball")&&ids.includes("Heroes' Feast")&&!ids.includes("Wish")&&!ids.includes("Cure Wounds")&&!ids.includes("Fire Bolt")
        &&CHOICES["Boon of Siberys spell"].n(b)===1&&CHOICES["Boon of Siberys spell"].n(p)===0&&featSpellChoiceKeys(b,"Boon of Siberys").length===2;
      const teleport=spellOf("2024","Teleport"),src=spellPreparationSources(b,"Teleport").find(g=>g.name==="Boon of Siberys");
      out.siberys=!!src&&src.ab==="cha"&&src.free==="boonSiberys"&&pcResources(b).find(r=>r.key==="boonSiberys")?.recharge==="short"
        &&castOpts(b,teleport).some(o=>o[0]==="boonSiberys"&&!o[3])&&greaterMarkCastNote(b,teleport,"boonSiberys").includes("without a spell slot or components");
      out.cap=featInfo("2024","Boon of Siberys")?.[4]==="b";
      b.used={...b.used,boonSiberys:1};pcRest(b,"short");out.siberysRest=!b.used.boonSiberys;
      b.feats=b.feats.filter(x=>x.f!=="Feat: Boon of Siberys");syncGrantedSpells(b);
      out.siberysRemoved=!spellPreparationSources(b,"Teleport").some(g=>g.name==="Boon of Siberys")&&!pcResources(b).some(r=>r.key==="boonSiberys");
      return out;
    });
    for(const [key,value] of Object.entries(potentSiberysAudit))assert.ok(value,"Potent Dragonmark / Boon of Siberys "+key);
    console.log("PASS Potent Dragonmark and Boon of Siberys");
    // C4 QA (2026-12-09): Boon of Spell Recall's prerequisite text names Level 19 and Pact Magic, like the other epic boons.
    const recallReq=await page.evaluate(()=>featReqText(featInfo("2024","Boon of Spell Recall")));
    assert.match(recallReq,/Level 19/,"Boon of Spell Recall shows Level 19");
    assert.match(recallReq,/Spellcasting or Pact Magic/,"Boon of Spell Recall names Pact Magic");
    console.log("PASS Boon of Spell Recall prerequisite text");
    // C4 QA (2026-12-09): an older book's background under the 2024 rules asks for an Origin feat, and keeps it on level-up.
    const legacyOrigin=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"LEGACY-ORIGIN",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg:"Sentry",level:1,bonus:"fixed"}));
      const q=backgroundSelectionRules(c).find(r=>r.id==="origin-feat"),asked=characterReadiness(c).some(x=>x[0]==="Background · Origin feat");
      const picked=!!q&&q.options.includes("Tough")&&!q.options.includes("Grappler")&&backgroundSelectionChange(c,q.key,"Tough");
      pcLevelTo(c,4);
      const sage=pcEnsure(generateCharacter({seed:"LEGACY-ORIGIN",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg:"Sage",level:1,bonus:"fixed"}));
      return {asked,picked,kept:c.feats.some(f=>f.f==="Feat: Tough"&&f.bgFeat),done:!characterReadiness(c).some(x=>/Origin feat/.test(x[0])),
        count:bgList("2024").filter(n=>legacyOriginFeatBackground("2024",n)).length,core:!backgroundSelectionRules(sage).some(r=>r.id==="origin-feat"),
        older:!legacyOriginFeatBackground("2014","Sentry"),line:bgLines("2024","Sentry").some(x=>x[0]==="Origin feat")};
    });
    for(const [key,value] of Object.entries(legacyOrigin))assert.ok(key==="count"?value===24:value,"Legacy background Origin feat "+key+" "+value);
    console.log("PASS older backgrounds choose an Origin feat under the 2024 rules");
    const phase4AberrantAudit=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"PHASE4-ABERRANT",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg:"Aberrant Heir",level:4,bonus:"fixed"}));
      const source=!!revisedAberrantMark(c),can=CHOICES["Aberrant cantrip"].opts(c)[0]?.[0],one=CHOICES["Aberrant spell"].opts(c)[0]?.[0];
      c.choices={...c.choices,"Aberrant cantrip":[can],"Aberrant spell":[one]};syncGrantedSpells(c);
      const granted=c.prepared.some(p=>p.n===can&&p.sources?.some(s=>s.name==="Aberrant Dragonmark"&&s.ab==="con"))&&c.prepared.some(p=>p.n===one&&p.sources?.some(s=>s.free==="aberrantMagic"&&s.ab==="con"&&s.recharge==="short"));
      const base=pcResources(c).find(r=>r.key==="aberrantFortitude")?.recharge==="long"&&aberrantFortitudeChoices(c).length===1;
      c.used={aberrantMagic:1,aberrantFortitude:1};pcRest(c,"short");const short=!c.used.aberrantMagic&&c.used.aberrantFortitude===1;
      const triggered=!!recordAberrantCast(c,{n:one,l:1},{cls:"Aberrant Dragonmark"},"2024");
      const even=aberrantSurgeUse(c,"target",()=>4).includes("4 temporary HP")&&c.used.hd===1&&c.hpTemp>=4&&!c.aberrantSurgeReady;
      const noDouble=aberrantSurgeUse(c,"target",()=>4)==="Aberrant Surge unavailable.";
      c.feats.push({f:"Feat: Greater Aberrant Mark"});const greater=greaterAberrantMark(c)&&aberrantFortitudeChoices(c).length===2&&pcResources(c).find(r=>r.key==="aberrantFortitude")?.recharge==="short";
      pcRest(c,"short");const refresh=!c.used.aberrantFortitude;
      recordAberrantCast(c,{n:can,l:0},{cls:"Aberrant Dragonmark"},"2024");
      const before=c.used.hd||0,inspire=aberrantInspirationUse(c,"2",()=>3).includes("6 Force damage")&&c.used.hd===before+2&&!c.aberrantInspirationReady;
      const resource=pcResources(c).find(r=>r.key==="aberrantInspiration")?.max===c.prof;
      return {source,granted,base,short,triggered,even,noDouble,greater,refresh,inspire,resource};
    });
    for(const [key,value] of Object.entries(phase4AberrantAudit))assert.ok(value,"Phase 4 Aberrant Dragonmark "+key);
    console.log("PASS Phase 4 Aberrant Dragonmark and Greater Aberrant Mark");
    const phase4SourcePrerequisiteAudit=await page.evaluate(()=>{
      const build=(cls,ed="2024")=>pcEnsure(generateCharacter({seed:"PHASE4-SOURCE-PREREQ",ed,race:"Human",sub:"none",cls,bg:ed==="2024"?"Soldier":"Soldier",level:4,subclass:"none",bonus:"fixed"}));
      const fighter=build("Fighter"),wizard=build("Wizard"),warlock=build("Warlock"),legacy=build("Fighter","2014");
      const block=(c,n)=>featBlock(featInfo(edOf(c),n),c,c.scores,totalLv(c));
      const featureGate=!!block(fighter,"Spellfire Adept")&&!block(wizard,"Spellfire Adept")&&!block(warlock,"Spellfire Adept");
      fighter.bonusFeats=[...fighter.bonusFeats||[],{n:"Spellfire Spark"}];
      const alternateFeat=!block(fighter,"Spellfire Adept");
      fighter.bonusFeats=[{n:"Magic Initiate"}];
      const coreSource=!block(fighter,"Magic Connoisseur")&&featOwnedRequirement(fighter,new Set(["magic initiate"]),"magic initiate|xphb")&&!featOwnedRequirement(legacy,new Set(["magic initiate"]),"magic initiate|xphb");
      fighter.bonusFeats=[{n:"Mark of Healing"}];
      const aliases=!block(fighter,"Greater Mark of Healing")&&!block(fighter,"Potent Dragonmark")&&!!block(fighter,"Mark of Detection");
      const collision={kind:"feat",name:"Mark of Healing",ed:"2024",group:"o",desc:"Test-only same-name homebrew"};
      HB.list.push(collision);
      let isolated;
      try{isolated=!!block(fighter,"Greater Mark of Healing")&&!!block(fighter,"Potent Dragonmark")&&!block(fighter,"Mark of Detection");}
      finally{HB.list.splice(HB.list.indexOf(collision),1);}
      return {featureGate,alternateFeat,coreSource,aliases,isolated};
    });
    for(const [key,value] of Object.entries(phase4SourcePrerequisiteAudit))assert.ok(value,"Phase 4 source prerequisite "+key);
    console.log("PASS Phase 4 source-qualified feat and class-feature prerequisites");
    const phase4BackgroundAudit=await page.evaluate(()=>{
      const build=(ed,bg,cls="Fighter")=>pcEnsure(generateCharacter({seed:"PHASE4-BACKGROUND",ed,race:ed==="2014"?"Dwarf":"Human",sub:ed==="2014"?"Hill Dwarf":"none",cls,bg,level:1,subclass:"none",bonus:"fixed"}));
      const base=Object.fromEntries(AB.map(a=>[a,15])),sum=o=>Object.values(o||{}).reduce((a,b)=>a+b,0);
      const allowed=bgAbilityPlan(base,"2024","Soldier",AB,{plus2:"str",plus1:"dex"});
      const repaired=bgAbilityPlan(base,"2024","Soldier",AB,{plus2:"str",plus1:"int"});
      const triple=bgAbilityPlan(base,"2024","Soldier",AB,{tri:true});
      const capped=bgAbilityPlan({...base,str:20,dex:19,con:18},"2024","Soldier",AB,{plus2:"str",plus1:"dex"});
      const impossible=bgAbilityPlan({...base,str:20,dex:20,con:20},"2024","Soldier",AB,{plus2:"str",plus1:"dex"});
      const oldTriple=bgAbilityPlan(base,"2024","Outlander",AB,{tri:true,triAbilities:["int","wis","cha"]});
      const a=build("2024","Artisan"),q=backgroundSelectionRules(a).find(x=>x.id==="artisan");
      const missing=characterReadiness(a).some(([label])=>label.includes("Artisan’s tool proficiency"));
      const rejects=!backgroundSelectionChange(a,q.key,"invalid")&&backgroundSelectionChange(a,q.key,"Smith's tools")&&!backgroundSelectionChange(a,q.key,"Brewer's supplies");
      const copy=pcEnsure(JSON.parse(JSON.stringify(a)));pcLevelTo(copy,2);
      const persists=backgroundSelectionEffects(copy).tool.includes("Smith's tools")&&profInfo(copy).tools.includes("Smith's tools (background)");
      const sourceBound=!backgroundSelectionChange({...copy,bg:"Soldier"},q.key,"Smith's tools");
      const remove=backgroundSelectionChange(copy,q.key,"Smith's tools",true)&&!backgroundSelectionEffects(copy).tool.length;
      const l=build("2014","Acolyte"),language=backgroundSelectionRules(l).find(x=>x.id==="language");
      const langs=!language.options.includes("Common")&&!language.options.includes("Dwarvish")&&language.count===2&&backgroundSelectionChange(l,language.key,"Elvish")&&!backgroundSelectionChange(l,language.key,"elvish")&&backgroundSelectionChange(l,language.key,"Giant")&&profInfo(l).langs.includes("Giant");
      const origin=build("2024","Sage","Wizard");const originFeat=origin.feats.filter(x=>x.bgFeat&&x.f==="Feat: Magic Initiate"&&x.note==="Wizard").length===1;pcLevelTo(origin,3);
      return {allowed:allowed.str===2&&allowed.dex===1,repaired:sum(repaired)===3&&!repaired.int,triple:sum(triple)===3&&Object.values(triple).every(x=>x===1),capped:capped.con===2&&capped.dex===1,impossible:impossible===null,oldTriple:oldTriple.int===1&&oldTriple.wis===1&&oldTriple.cha===1,missing,rejects,persists,sourceBound,remove,langs,originFeat:originFeat&&origin.feats.filter(x=>x.bgFeat&&x.f==="Feat: Magic Initiate").length===1};
    });
    for(const [key,value] of Object.entries(phase4BackgroundAudit))assert.ok(value,"Phase 4 background "+key);
    console.log("PASS Phase 4 background allocation, tool and language choices, and origin feat persistence");
    const phase4EquipmentOriginAudit=await page.evaluate(()=>{
      const build=(bg,gold=false)=>pcEnsure(generateCharacter({seed:"PHASE4-EQUIPMENT",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg,level:1,subclass:"none",bonus:"fixed",bgGold50:gold}));
      const a=build("Artisan");pcInvUpgrade(a);const q=backgroundSelectionRules(a).find(x=>x.id==="artisan");
      const before=!a.inv.some(i=>i.n==="Artisan's Tools")&&backgroundEquipmentPlan(a)?.ready===false&&(+a.coins?.gp||0)===4; /* the Fighter kit's own 4 gp (C7) */
      const select=backgroundSelectionChange(a,q.key,"Smith's tools");const plan=backgroundEquipmentPlan(a);
      const claim=select&&plan.ready&&plan.gear.includes("Smith's tools")&&backgroundEquipmentClaim(a);
      const copy=pcEnsure(JSON.parse(JSON.stringify(a))),count=copy.inv.length,gp=copy.coins.gp;pcLevelTo(copy,2);
      const once=claim&&!backgroundEquipmentClaim(copy)&&copy.inv.length===count&&copy.coins.gp===gp&&gp===36&&!backgroundSelectionChange(copy,q.key,"Smith's tools",true);
      const gold=build("Artisan",true);pcInvUpgrade(gold);
      const cash=gold.coins.gp===54&&!backgroundEquipmentPlan(gold)&&backgroundSelectionRules(gold).some(r=>r.id==="artisan");
      const old=build("Artisan");delete old.backgroundEquipmentOrigin;pcInvUpgrade(old);const imported=build("Artisan");imported.importedFrom="fixture";pcInvUpgrade(imported);
      const noRetro=!backgroundEquipmentPlan(old)&&!backgroundEquipmentPlan(imported);
      const way=build("Wayfarer");pcInvUpgrade(way);const wg=backgroundSelectionRules(way).find(x=>x.id==="kit-gaming");const equipmentOnly=!!wg&&backgroundSelectionChange(way,wg.key,"Dice Set")&&backgroundEquipmentClaim(way)&&!backgroundSelectionEffects(way).tool.includes("Dice Set");
      const genie=build("Genie Touched"),genieFeat=genie.feats.some(f=>f.bgFeat&&f.f==="Feat: Magic Initiate"&&f.note==="Wizard");
      const mist=build("Mist Wanderer"),spirit=build("Spirit Medium"),m=backgroundSelectionRules(mist).find(x=>x.effect==="feat"),s=backgroundSelectionRules(spirit).find(x=>x.effect==="feat");
      const darkChoices=m?.options.length===9&&s?.options.length===9&&!m.options.includes("Tough")&&m.key!==s.key;
      const choose=backgroundSelectionChange(mist,m.key,"Mist Walker")&&mist.feats.some(f=>f.bgFeat&&f.f==="Feat: Mist Walker")&&!backgroundSelectionChange(mist,m.key,"Living Shadow");
      const saved=pcEnsure(JSON.parse(JSON.stringify(mist)));pcLevelTo(saved,2);
      const persists=saved.feats.filter(f=>f.bgFeat&&f.f==="Feat: Mist Walker").length===1;
      const removed=backgroundSelectionChange(saved,m.key,"Mist Walker",true)&&!saved.feats.some(f=>f.bgFeat&&f.f==="Feat: Mist Walker");
      return {before,claim,once,cash,noRetro,equipmentOnly,genieFeat,darkChoices,choose,persists,removed,wrongSource:!backgroundSelectionChange(spirit,m.key,"Mist Walker"),toolOptions:backgroundSelectionRules(mist).some(r=>r.id==="artisan")&&backgroundSelectionRules(spirit).some(r=>r.id==="gaming")};
    });
    for(const [key,value] of Object.entries(phase4EquipmentOriginAudit))assert.ok(value,"Phase 4 equipment/origin "+key);
    console.log("PASS Phase 4 selectable starting kits, one-time claims and source-bound background feats");
    const phase4OptionalGiftAudit=await page.evaluate(()=>{
      const build=bg=>pcEnsure(generateCharacter({seed:"PHASE4-OPTIONAL-GIFT",ed:"2024",race:"Human",sub:"none",cls:"Fighter",bg,level:1,subclass:"none",bonus:"fixed"}));
      const out={};
      for(const [bg,defaultFeat] of [["Haunted One","Survivor"],["Investigator","Sharp Eye"]]){
        const c=build(bg),q=backgroundSelectionRules(c).find(r=>r.effect==="feat");
        out[bg+" default"]=q?.optional&&c.feats.some(f=>f.bgFeat&&f.f==="Feat: "+defaultFeat)&&!characterReadiness(c).some(([label])=>label.includes("Optional Dark Gift"));
        out[bg+" replacement"]=backgroundSelectionChange(c,q.key,"Mist Walker")&&c.feats.filter(f=>f.bgFeat).length===1&&c.feats.some(f=>f.bgFeat&&f.f==="Feat: Mist Walker");
        const copy=pcEnsure(JSON.parse(JSON.stringify(c)));pcLevelTo(copy,2);
        out[bg+" persistence"]=copy.feats.some(f=>f.bgFeat&&f.f==="Feat: Mist Walker");
        out[bg+" restore"]=backgroundSelectionChange(copy,q.key,"Mist Walker",true)&&copy.feats.filter(f=>f.bgFeat).length===1&&copy.feats.some(f=>f.bgFeat&&f.f==="Feat: "+defaultFeat);
      }
      const h=build("Haunted One");pcInvUpgrade(h);const tool=backgroundSelectionRules(h).find(q=>q.id==="gaming");out.kit=!!tool&&backgroundSelectionChange(h,tool.key,"Dice Set")&&backgroundEquipmentPlan(h)?.gear.includes("Dice Set")&&backgroundEquipmentClaim(h)&&!backgroundEquipmentClaim(h);
      out.moonwell=build("Moonwell Pilgrim").feats.some(f=>f.bgFeat&&f.f==="Feat: Magic Initiate"&&f.note==="Druid");
      return out;
    });
    for(const [key,value] of Object.entries(phase4OptionalGiftAudit))assert.ok(value,"Phase 4 optional gift "+key);
    console.log("PASS Phase 4 optional Ravenloft Dark Gifts and Moonwell spell list");
    const elvesAndGenasi=await page.evaluate(()=>{
      const build=(race,sub,level=5,cls="Wizard")=>pcEnsure(generateCharacter({
        seed:"ELF-GENASI",ed:"2014",race,sub,level,cls,bg:"Sage",subclass:"none"
      }));
      const eladrin=build("Elf","Eladrin",3);
      eladrin.scores.cha=4;
      pcRecompute(eladrin);
      const firstSeason=changeEladrinSeason(eladrin,"Summer");
      const directChange=changeEladrinSeason(eladrin,"Winter");
      const summer=actRun(eladrin,"Fey Step","self");
      const spent=actRun(eladrin,"Fey Step","self");
      pcRest(eladrin,"short");
      const shortChange=changeEladrinSeason(eladrin,"Winter");
      const afterShort=actRun(eladrin,"Fey Step","self");
      const otherSeasons={};
      for(const season of ["Autumn","Winter","Spring"]){
        pcRest(eladrin,"long");
        if(!changeEladrinSeason(eladrin,season))throw new Error("Eladrin season unavailable after a long rest");
        otherSeasons[season]=actRun(eladrin,"Fey Step",season==="Spring"?"ally":"self");
      }
      const lowEladrin=build("Elf","Eladrin",2);
      changeEladrinSeason(lowEladrin,"Spring");
      const lowAlly=actRun(lowEladrin,"Fey Step","ally");
      const lowSelf=actRun(lowEladrin,"Fey Step","self");
      const seaElf=build("Elf","Sea Elf");
      const sea={speed:pcSpeed(seaElf).other, languages:profInfo(seaElf).langs,
        trained:["Trident","Net","Longsword"].map(n=>eqProficient(seaElf,{cat:"Martial",n,st:[]}))};
      seaElf.conds={grappled:true};
      sea.grappled=pcSpeed(seaElf).other;
      const shadar=build("Elf","Shadar-kai",3);
      actRun(shadar,RAVEN_QUEEN_BLESSING,"confirm");
      const shadarReload=pcEnsure(JSON.parse(JSON.stringify(shadar)));
      const ward=[...pcFx(shadarReload).res];
      actRun(shadarReload,"End Raven Queen resistance","turn");
      pcRest(shadarReload,"short");
      const shadarShort=actRun(shadarReload,RAVEN_QUEEN_BLESSING,"confirm");
      pcRest(shadarReload,"long");
      const shadarLong=actRun(shadarReload,RAVEN_QUEEN_BLESSING,"confirm");
      const lowShadar=build("Elf","Shadar-kai",2);
      actRun(lowShadar,RAVEN_QUEEN_BLESSING,"confirm");
      const shadarGates=[shadar.res,ward.includes("force"),ward.length,pcFx(lowShadar).res.size];

      const genasi=["Air Genasi","Earth Genasi","Fire Genasi","Water Genasi"].map(sub=>{
        const tracks=[1,3,5].map(level=>build("Genasi",sub,level).prepared
          .filter(spell=>spell.sources?.some(source=>source.book==="mpmm")).map(spell=>spell.n).sort());
        const c=build("Genasi",sub);
        c.choices={...c.choices,[sub]:["Wisdom"],"Genasi language":["Primordial"]};
        syncGrantedSpells(c);
        const spells=c.prepared.filter(p=>p.l>0).map(p=>{
          const sp=spellOf("2014",p.n), grant=p.sources.find(g=>g.book==="mpmm");
          const slot="slot"+sp.l;
          return [sp.n,spellCaster(c,sp,grant.free).ab,
            !!spellCaster(c,sp,grant.free).noMaterial,!!spellCaster(c,sp,slot).noMaterial,
            castOpts(c,sp).some(([key])=>key===slot),
            castOpts(c,sp).some(([key])=>key==="free"||key==="ritual")];
        });
        if(sub==="Water Genasi")c.fx={longstrider:true};
        return {tracks,spells,defense:c.res,walk:pcSpeed(c).speed,movement:pcSpeed(c).other,language:profInfo(c).langs};
      });
      const earth=build("Genasi","Earth Genasi",5,"Fighter");
      const wardRef=earth.prepared.find(p=>p.n==="Blade Ward");
      for(let i=0;i<earth.prof;i++)actRun(earth,"Record a bonus-action Blade Ward","cast");
      const wardSpent=actRun(earth,"Record a bonus-action Blade Ward","cast");
      pcRest(earth,"short");
      const wardShort=earth.used[GENASI_BLADE_WARD_BONUS];
      pcRest(earth,"long");
      const wardLong=earth.used[GENASI_BLADE_WARD_BONUS];
      earth.sub="Air Genasi";
      syncGrantedSpells(earth);
      const cleaned=!earth.prepared.some(p=>p.n==="Blade Ward")&&!pcResources(earth).some(r=>r.key===GENASI_BLADE_WARD_BONUS);
      const sample=(name,source)=>compImport({jsonType:"character",name:"Imported",jobs:[{jobId:"wizard",level:5}],
        requiredRace:JSON.stringify({name,source}),
        ...Object.fromEntries(Object.keys(AB_WORD).map(ability=>[ability,{score:10}]))},"2014");
      const imported=[sample("Sea Elf","MToF"),sample("Water Genasi [MPMM]",undefined),sample("Water Genasi","Unknown printing"),
        sample("Water Genasi","EEPC"),sample("Fire Genasi [EEPC]",undefined)]
        .map(d=>[d.opts.race,d.opts.sub,d.report.matched.some(item=>item.startsWith("Species printing:")),d.report.differ.some(item=>item.startsWith("Species source"))]);
      const noPrinting=sample("Earth Genasi",undefined);
      const reviewPrinting=noPrinting.opts.race==="Genasi"&&noPrinting.report.differ.some(item=>item.startsWith("Species printing needs review."));
      return {firstSeason,directChange,summer,spent,shortChange,afterShort,otherSeasons,lowAlly,lowSelf,sea,wardRef:[!!wardRef?.reference,JSON.parse(wardRef?.catalogKey||"[]")[0],castOpts(earth,spellByCatalogKey("2014",wardRef?.catalogKey)).some(([key])=>key==="free")],
        shadarShort,shadarLong,shadarGates,genasi,wardSpent,wardShort,wardLong,cleaned,imported,reviewPrinting};
    });
    assert.equal(elvesAndGenasi.firstSeason,true);
    assert.equal(elvesAndGenasi.directChange,false);
    assert.match(elvesAndGenasi.summer,/1 fire damage/);
    assert.match(elvesAndGenasi.spent,/Not enough/);
    assert.equal(elvesAndGenasi.shortChange,false);
    assert.match(elvesAndGenasi.afterShort,/1 fire damage/);
    assert.match(elvesAndGenasi.otherSeasons.Autumn,/two chosen creatures.*DC 7 Wisdom.*1 minute/);
    assert.match(elvesAndGenasi.otherSeasons.Winter,/5 ft of departure.*DC 7 Wisdom.*end of your next turn/);
    assert.match(elvesAndGenasi.otherSeasons.Spring,/you stay in place/);
    assert.match(elvesAndGenasi.lowAlly,/unavailable/);
    assert.doesNotMatch(elvesAndGenasi.lowSelf,/Spring/);
    assert.deepEqual(elvesAndGenasi.sea,{speed:["Swim 30 ft","Breathe air and water (species)"],
      languages:["Common","Elvish","Aquan"],trained:[true,true,false],grappled:["Swim 0 ft","Breathe air and water (species)"]});
    assert.deepEqual(elvesAndGenasi.shadarGates,[["necrotic"],true,13,0]);
    assert.match(elvesAndGenasi.shadarShort,/Not enough/);
    assert.match(elvesAndGenasi.shadarLong,/until your next turn starts/);
    const [air,earth,fire,water]=elvesAndGenasi.genasi;
    assert.deepEqual(air.tracks,[["Shocking Grasp"],["Feather Fall","Shocking Grasp"],["Feather Fall","Levitate","Shocking Grasp"]]);
    assert.deepEqual(earth.tracks,[["Blade Ward"],["Blade Ward"],["Blade Ward","Pass Without Trace"]]);
    assert.deepEqual(fire.tracks,[["Produce Flame"],["Burning Hands","Produce Flame"],["Burning Hands","Flame Blade","Produce Flame"]]);
    assert.deepEqual(water.tracks,[["Acid Splash"],["Acid Splash","Create or Destroy Water"],["Acid Splash","Create or Destroy Water","Water Walk"]]);
    const exceptionRows=[...air.spells,...earth.spells,...fire.spells,...water.spells];
    assert.ok(exceptionRows.every(([,ab, ,slotWaiver,hasSlot,bypass])=>ab==="wis"&&!slotWaiver&&hasSlot&&!bypass));
    assert.deepEqual(exceptionRows.filter(([, ,waiver])=>waiver).map(([name])=>name),
      ["Feather Fall","Levitate","Pass Without Trace","Flame Blade","Water Walk"]);
    assert.deepEqual([air.defense,earth.defense,fire.defense,water.defense],[["lightning"],[],["fire"],["acid"]]);
    assert.equal(air.walk,35);
    assert.ok(water.movement.includes("Swim 40 ft"));
    assert.deepEqual(water.language,["Common","Primordial"]);
    /* C5 (2026-12-07): Blade Ward has full Player's Handbook rules now, so the grant is a playable printing with its free use */
    assert.deepEqual(elvesAndGenasi.wardRef,[false,"phb-2014",true]);
    assert.match(elvesAndGenasi.wardSpent,/Not enough/);
    assert.deepEqual([elvesAndGenasi.wardShort,elvesAndGenasi.wardLong,elvesAndGenasi.cleaned],[3,0,true]);
    assert.deepEqual(elvesAndGenasi.imported,[["Elf","Sea Elf",true,false],["Genasi","Water Genasi",true,false],
      ["Genasi","Water Genasi",false,true],["species-print:book-eepc-genasi","Water Genasi",true,false],
      ["species-print:book-eepc-genasi","Fire Genasi",true,false]]);
    assert.equal(elvesAndGenasi.reviewPrinting,true);

    await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"SEASON-SHEET",ed:"2014",race:"Elf",sub:"Eladrin",level:3,cls:"Fighter",bg:"Sage"}));
      PCS.roster.push(c);
      RC.id=c.id;
      renderRosterMain();
    });
    const seasonPicker=page.getByLabel("Eladrin season");
    await seasonPicker.selectOption("Spring");
    assert.equal(await seasonPicker.count(),0);
    await page.locator('[data-actsel="Fey Step"]').selectOption("ally");
    await page.locator('[data-act="Fey Step"]').click();
    assert.equal(await page.evaluate(()=>rosterCur().used.eladrinFeyStep),1);
    await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"GENASI-CAST",ed:"2014",race:"Genasi",sub:"Air Genasi",level:5,cls:"Druid",bg:"Sage"}));
      PCS.roster.push(c);
      RC.id=c.id;
      renderRosterMain();
    });
    await page.locator('#rcPrepared [data-spell="2014|Levitate"]').click();
    const freeLevitate=page.locator('#actModal [data-castlv^="speciesSpell:"]');
    const freeLevitateKey=await freeLevitate.getAttribute("data-castlv");
    await freeLevitate.click();
    assert.match(await page.locator("#castFx").textContent(),/no material component/);
    await page.locator("#actModal [data-castgo]").click();
    const recorded=await page.evaluate(key=>{
      const c=rosterCur(), result=[c.used[key],c.conc?.spell];
      pcRest(c,"short");
      result.push(c.used[key]);
      pcRest(c,"long");
      result.push(c.used[key]);
      return result;
    },freeLevitateKey);
    assert.deepEqual(recorded,[1,"Levitate",1,0]);
    console.log("PASS Tome of Foes elf actions and Multiverse Genasi movement, casting and recovery");

    const legacySpecies=await page.evaluate(async()=>{
      const build=(race,sub,level=5,ed="2014",cls="Fighter")=>pcEnsure(generateCharacter({
        seed:"LEGACY-SPECIES",ed,race,sub,level,cls,bg:"Sage",subclass:"none"
      }));
      const grants=(c,book)=>c.prepared
        .filter(p=>p.sources?.some(g=>g.book===book)).map(p=>p.n).sort();
      const duergar=build("Dwarf","Duergar",5,"2014","Wizard");
      const enlarge=spellOf("2014","Enlarge/Reduce");
      const grant=spellPreparationSources(duergar,enlarge.n,"2014").find(g=>g.book==="scag");
      const racialOption=()=>castOpts(duergar,enlarge).find(x=>x[0]===grant.free);
      const exposures=["","target","self"].map(exposure=>{
        duergar.speciesSunlight=exposure;
        return [rollState(duergar,"attack","str").dis,!!racialOption()[3]];
      });
      duergar.prepared.push({n:enlarge.n,ed:"2014",l:2});
      syncGrantedSpells(duergar);
      const classCast=castOpts(duergar,enlarge).some(([key,,,disabled])=>key==="slot2"&&!disabled);
      const classWaiver=!!spellCaster(duergar,enlarge,"slot2").noMaterial;
      const conditionalSave=["poison","illusion","charmed","paralyzed","magic"].map(speciesSaveContext=>
        rollState(duergar,"save","wis",{speciesSaveContext}).adv);
      const perception=[{}, {speciesCheck:"sunlitSight"}].map(o=>rollState(duergar,"check","wis",{skill:"Perception",...o}).dis);
      const deepGnome=build("Gnome","Deep Gnome");
      const ghostwise=build("Halfling","Ghostwise Halfling");
      const stealth=[{}, {speciesCheck:"rockyStealth"}].map(o=>rollState(deepGnome,"check","dex",{skill:"Stealth",...o}).adv);
      ROLL.mode="normal";
      actRun(deepGnome,"Roll a conditional species check","rockyStealth");
      const deepGnomeRoll=deepGnome.rollLog[0];
      const drow=["2014","2024"].map(ed=>{
        const c=build("Elf","Drow",1,ed);
        c.speciesSunlight="target";
        return [rollState(c,"attack","dex").dis,speciesCheckOptions(c).length];
      });
      const darkvision=[
        ["2014","Dwarf","Hill Dwarf",60],["2014","Elf","Wood Elf",60],["2014","Elf","Drow",120],
        ["2014","Gnome","Forest Gnome",60],["2014","Half-Elf",null,60],["2014","Half-Orc",null,60],
        ["2014","Tiefling",null,60],["2014","Aasimar","Protector Aasimar",60],
        ["2014","Genasi","Water Genasi",60],["2014","Shifter","Beasthide Shifter",60],
        ["2024","Aasimar",null,60],["2024","Dragonborn",null,60],["2024","Dwarf",null,120],
        ["2024","Elf","High Elf",60],["2024","Elf","Drow",120],["2024","Gnome","Rock Gnome",60],
        ["2024","Orc",null,120],["2024","Tiefling","Infernal",60]
      ].map(([ed,race,sub,range])=>{
        const c=pcEnsure(JSON.parse(JSON.stringify(build(race,sub,1,ed))));
        return {who:[ed,race,sub],actual:speciesSenses(c),expected:"Darkvision "+range+" ft",text:sheetText(c)};
      });
      const genasi=["Air Genasi","Earth Genasi","Fire Genasi","Water Genasi"].map(sub=>{
        const c=build(ELEMENTAL_EVIL_GENASI,sub,5,"2014","Wizard");
        c.hbSpeed=10;
        const {speed,other}=pcSpeed(c), info=raceInfo(c.ed,c.race,sub);
        c.conds={incapacitated:true};
        const incapacitated=pcSpeed(c).other;
        c.conds={};
        const spells=grants(c,"eepc").map(name=>{
          const sp=spellOf("2014",name),g=spellPreparationSources(c,name).find(s=>s.book==="eepc");
          const method=g.free||"free", caster=spellCaster(c,sp,method);
          return [name,caster.ab,!!caster.noMaterial,castSlotLevel(c,sp,method),castOpts(c,sp).map(o=>o[0].split(":")[0])];
        });
        return {tracks:[1,3,5].map(level=>grants(build(ELEMENTAL_EVIL_GENASI,sub,level),"eepc")),
          spells, speed, other, incapacitated, asi:info.asi, resistance:c.res,senses:speciesSenses(c),
          languages:profInfo(c).langs, sizes:speciesSizeOptions(c.ed,c.race),castChoice:CHOICES[sub].n(c)};
      });
      const water=build(ELEMENTAL_EVIL_GENASI,"Water Genasi");
      const {rows:search}=await compendiumMatches({query:"Water Genasi",ed:"2014",type:"Species"});
      const shapeWater=spellOf("2014","Shape Water");
      const duergarProgression=progressionRows("2014","species","Dwarf","Duergar");
      const waterProgression=progressionRows("2014","species",ELEMENTAL_EVIL_GENASI,"Water Genasi");
      return {duergar:{senses:speciesSenses(duergar),langs:profInfo(duergar).langs,resistance:duergar.res,
          tracks:[1,3,5].map(level=>grants(build("Dwarf","Duergar",level),"scag")),
          exposures,classCast,classWaiver,conditionalSave,perception,progress:[duergarProgression[2],duergarProgression[4]]},
        deepGnome:{senses:speciesSenses(deepGnome),langs:profInfo(deepGnome).langs,stealth,roll:deepGnomeRoll.mode},
        ghostwise:speciesSenses(ghostwise),drow,darkvision,genasi,
        search:search.filter(row=>row.name==="Water Genasi"&&row.group==="Genasi").map(row=>row.source),
        sourceIssues:characterSourceIssues(water,{edition:"2014",books:["eepc"],homebrew:false}),
        waterProgress:waterProgression[2],shapeWater:{text:shapeWater.d,manual:shapeWater.manualEffects,source:shapeWater.src,incomplete:spellRulesIncomplete(shapeWater)}};
    });
    assert.deepEqual(legacySpecies.duergar.senses,["Darkvision 120 ft"]);
    assert.deepEqual(legacySpecies.duergar.langs,["Common","Dwarvish","Undercommon"]);
    assert.deepEqual(legacySpecies.duergar.resistance,["poison"]);
    assert.deepEqual(legacySpecies.duergar.tracks,[[],["Enlarge/Reduce"],["Enlarge/Reduce","Invisibility"]]);
    assert.deepEqual(legacySpecies.duergar.exposures,[[[],false],[["Sunlight Sensitivity"],false],[["Sunlight Sensitivity"],true]]);
    assert.deepEqual([legacySpecies.duergar.classCast,legacySpecies.duergar.classWaiver],[true,false]);
    assert.deepEqual(legacySpecies.duergar.conditionalSave,[["Dwarven Resilience"],["Duergar Resilience"],["Duergar Resilience"],["Duergar Resilience"],[]]);
    assert.deepEqual(legacySpecies.duergar.perception,[[],["Sunlight Sensitivity"]]);
    assert.deepEqual(legacySpecies.duergar.progress.map(features=>features[0][0]),["Enlarge/Reduce","Invisibility"]);
    assert.deepEqual(legacySpecies.deepGnome,{senses:["Darkvision 120 ft"],langs:["Common","Gnomish","Undercommon"],stealth:[[],["Stone Camouflage"]],roll:"adv"});
    assert.deepEqual(legacySpecies.ghostwise,["Silent Speech 30 ft (one creature sharing a language)"]);
    assert.deepEqual(legacySpecies.drow,[[["Sunlight Sensitivity"],1],[[],0]]);
    for(const {who,actual,expected,text} of legacySpecies.darkvision){
      assert.deepEqual(actual,[expected],who.join(" "));
      assert.ok(text.includes(expected),who.join(" ")+" sheet text");
    }
    const [originalAir,originalEarth,originalFire,originalWater]=legacySpecies.genasi;
    assert.deepEqual(originalAir.tracks,[["Levitate"],["Levitate"],["Levitate"]]);
    assert.deepEqual(originalEarth.tracks,[["Pass Without Trace"],["Pass Without Trace"],["Pass Without Trace"]]);
    assert.deepEqual(originalFire.tracks,[["Produce Flame"],["Burning Hands","Produce Flame"],["Burning Hands","Produce Flame"]]);
    assert.deepEqual(originalWater.tracks,[["Shape Water"],["Create or Destroy Water","Shape Water"],["Create or Destroy Water","Shape Water"]]);
    assert.deepEqual(legacySpecies.genasi.flatMap(g=>g.spells),[
      ["Levitate","con",true,2,["speciesSpell"]],["Pass Without Trace","con",true,2,["speciesSpell"]],
      ["Burning Hands","con",false,1,["speciesSpell"]],["Produce Flame","con",false,0,["free"]],
      ["Create or Destroy Water","con",false,2,["speciesSpell"]],["Shape Water","con",false,0,["free"]] /* a playable cantrip since C5 gave Xanathar's Shape Water full rules (2026-12-07), like Produce Flame */
    ]);
    assert.deepEqual(legacySpecies.genasi.map(g=>g.asi),[{con:2,dex:1},{con:2,str:1},{con:2,int:1},{con:2,wis:1}]);
    assert.deepEqual(legacySpecies.genasi.map(g=>g.resistance),[[],[],["fire"],["acid"]]);
    assert.deepEqual(legacySpecies.genasi.map(g=>g.senses),[[],[],["Darkvision 60 ft (red tones)"],[]]);
    assert.ok(legacySpecies.genasi.every(g=>g.speed===40&&!g.castChoice&&g.sizes.length===1&&g.sizes[0]==="Medium"));
    assert.ok(legacySpecies.genasi.every(g=>g.languages.join(",")==="Common,Primordial"));
    assert.deepEqual(originalAir.other,["Hold your breath indefinitely (Unending Breath)"]);
    assert.deepEqual(originalAir.incapacitated,[]);
    assert.deepEqual(originalEarth.other,["Earth or stone difficult terrain costs no extra movement (Earth Walk)"]);
    assert.deepEqual(originalWater.other,["Swim 30 ft","Breathe air and water (species)"]);
    assert.deepEqual(legacySpecies.search.sort(),["Elemental Evil Player’s Companion","Mordenkainen Presents: Monsters of the Multiverse"].sort());
    assert.ok(!legacySpecies.sourceIssues.includes("Shape Water"));
    assert.equal(legacySpecies.waterProgress[0][0],"Create or Destroy Water");
    assert.equal(legacySpecies.shapeWater.source,"xge");
    assert.equal(legacySpecies.shapeWater.incomplete,false); /* full rules since C5 (2026-12-07); its effects stay manual */
    assert.equal(legacySpecies.shapeWater.manual,true);
    assert.match(legacySpecies.shapeWater.text,/5-foot cube[\s\S]*5 feet[\s\S]*1 hour[\s\S]*no creatures[\s\S]*two.*effects/i);

    await page.evaluate(()=>{
      actClose();
      const c=pcEnsure(generateCharacter({seed:"DUERGAR-CAST",ed:"2014",race:"Dwarf",sub:"Duergar",level:5,cls:"Fighter",bg:"Sage"}));
      PCS.roster.push(c);
      RC.id=c.id;
      renderRosterMain();
    });
    const sunlight=page.getByLabel("Direct sunlight");
    const enlargeChip=page.locator('#rcPrepared [data-spell="2014|Enlarge/Reduce"]');
    const innateEnlarge=page.locator('#actModal [data-castlv^="speciesSpell:"]');
    await sunlight.selectOption("self");
    await enlargeChip.click();
    assert.equal(await innateEnlarge.isDisabled(),true);
    assert.match(await innateEnlarge.textContent(),/Unavailable in direct sunlight/);
    await page.locator("#actModal [data-actclose]").first().click();
    await sunlight.selectOption("target");
    await enlargeChip.click();
    await innateEnlarge.click();
    const enlargeKey=await innateEnlarge.getAttribute("data-castlv");
    assert.match(await page.locator("#castFx").textContent(),/no material component.*Target yourself and use Enlarge/);
    await page.locator("#actModal [data-castgo]").click();
    assert.match(await page.locator("#actModal").textContent(),/Target yourself and use Enlarge/);
    await page.locator("#actModal [data-actclose]").first().click();
    await sunlight.selectOption("self");
    const persistentEnlarge=await page.evaluate(key=>{
      const saved=pcEnsure(JSON.parse(JSON.stringify(rosterCur())));
      const counts=[saved.used[key]];
      pcRest(saved,"short");counts.push(saved.used[key]);
      pcRest(saved,"long");counts.push(saved.used[key]);
      return {sun:rosterCur().speciesSunlight,conc:rosterCur().conc?.spell,counts};
    },enlargeKey);
    assert.deepEqual(persistentEnlarge,{sun:"self",conc:"Enlarge/Reduce",counts:[1,1,0]});
    await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"EEPC-CAST",ed:"2014",race:ELEMENTAL_EVIL_GENASI,sub:"Water Genasi",level:3,cls:"Fighter",bg:"Sage"}));
      PCS.roster.push(c);
      RC.id=c.id;
      renderRosterMain();
    });
    await page.locator('#rcPrepared [data-spell="2014|Create or Destroy Water"]').click();
    const createWater=page.locator('#actModal [data-castlv^="speciesSpell:"]');
    const createWaterKey=await createWater.getAttribute("data-castlv");
    await createWater.click();
    await page.locator("#actModal [data-castgo]").click();
    assert.deepEqual(await page.evaluate(key=>{
      const c=rosterCur(), result=[c.used[key],c.rollLog[0].total];
      pcRest(c,"long");result.push(c.used[key]);
      return result;
    },createWaterKey),[1,"L2",0]);
    await page.evaluate(()=>actClose());
    {
      const comparison=await page.evaluate(async ()=>{
        const source=dmBook("mpmm").name, ee=dmBook("eepc").name;
        const found=(await compendiumMatches({ed:"2014",type:"Species",query:"Aarakocra"})).rows;
        const details=label=>{
          const row=found.find(x=>x.source===label);
          if(!row)return null;
          row.open(null);
          const dialog=document.querySelector("#characterReference"), detail=dialog.textContent;
          dialog.close();
          return detail;
        };
        const byAlias=(await compendiumMatches({ed:"2014",type:"Species",query:"Genasi (Air)"})).rows.filter(r=>r.source===source);
        const all=(await compendiumMatches({ed:"2014",type:"Species",query:"Genasi"})).rows;
        return {modern:details(source),legacy:details(ee),allSources:found.length,chooser:campaignRaceChoices("2014").some(k=>/aarakocra/i.test(k)),
          genasi:all.filter(r=>r.source===source).map(r=>r.name).sort(),genasiLegacy:all.some(r=>r.source===ee),
          alias:byAlias.map(r=>[r.name,r.group]),literal:compendiumSpeciesReferenceName("eepc","Genasi (Air)")};
      });
      assert.equal(comparison.allSources,3);
      assert.equal(comparison.chooser,false);
      assert.match(comparison.modern,/Reference only.*30 feet.*flying speed equal to your walking speed.*1d6.*Wind Caller.*3rd level.*long rest.*Intelligence, Wisdom, or Charisma/is);
      assert.doesNotMatch(comparison.modern,/flying speed of 50 feet/i);
      assert.match(comparison.legacy,/Reference only.*Dexterity \+2.*25 feet.*flying speed of 50 feet.*1d4.*Auran/is);
      assert.doesNotMatch(comparison.legacy,/Wind Caller/i);
      assert.deepEqual(comparison.genasi,["Air Genasi","Earth Genasi","Fire Genasi","Genasi","Water Genasi"]);
      assert.equal(comparison.genasiLegacy,true);
      assert.deepEqual(comparison.alias,[["Air Genasi","Genasi"]]);
      assert.equal(comparison.literal,"Genasi (Air)");
    }
    {
      const referenceOnly=await page.evaluate(async titles=>{
        const source=dmBook("mpmm").name;
        const texts=[];
        for(const name of titles){
          const match=(await compendiumMatches({ed:"2014",type:"Species",query:name})).rows.find(r=>r.name===name&&r.source===source);
          if(!match)throw new Error("Missing exact Multiverse species "+name);
          match.open(null);
          const dialog=document.querySelector("#characterReference");
          texts.push({name,group:match.group,text:dialog.textContent});
          dialog.close();
        }
        return texts;
      },["Aasimar","Bugbear","Centaur","Changeling","Deep Gnome"]);
      assert.ok(referenceOnly.every(x=>x.group==="Book reference"&&/Reference only/i.test(x.text)));
      const [aasimar,bugbear,centaur,changeling,gnome]=referenceOnly.map(x=>x.text);
      assert.match(aasimar,/Healing Hands.*d4s equal to your proficiency bonus.*Necrotic Shroud.*Radiant Consumption.*Radiant Soul/is);
      assert.match(bugbear,/Long-Limbed.*5 feet.*Sneaky.*without squeezing.*Surprise Attack.*2d6 damage if it hasn't taken a turn yet/is);
      assert.match(centaur,/40 feet.*30 feet straight.*4 extra feet.*1d6/is);
      assert.match(changeling,/Fey.*Medium or Small.*two of the following skills.*basic arrangement of limbs.*equipment/is);
      assert.match(gnome,/120 feet.*3rd level.*5th level.*nondetection.*Intelligence, Wisdom, and Charisma saving throws against spells/is);
    }
    {
      const texts=await page.evaluate(async names=>{
        const output=[];
        for(const name of names){
          const rows=(await compendiumMatches({ed:"2014",type:"Species",query:name})).rows;
          const row=rows.find(r=>r.name===name&&r.source===dmBook("mpmm").name);
          if(!row)throw new Error("Missing Multiverse printing for "+name);
          row.open(null);
          const dialog=document.querySelector("#characterReference");
          output.push([row.group,dialog.textContent]);
          dialog.close();
        }
        return output;
      },["Duergar","Eladrin","Fairy","Firbolg","Githyanki","Githzerai"]);
      assert.ok(texts.every(([group,text])=>group==="Book reference"&&/Reference only/i.test(text)));
      const [duergar,eladrin,fairy,firbolg,githyanki,githzerai]=texts.map(([,text])=>text);
      assert.match(duergar,/120 feet.*enlarge\/reduce spell on yourself.*invisibility spell on yourself.*Charmed or Stunned/is);
      assert.match(eladrin,/Autumn.*up to two creatures of your choice that you can see.*Winter.*before you teleport.*Spring.*teleports instead of you.*Summer.*Fire damage.*long rest in 4 hours/is);
      assert.match(fairy,/Fey.*Druidcraft.*Faerie Fire.*Enlarge\/Reduce.*medium or heavy armor/is);
      assert.match(firbolg,/3 feet shorter or taller.*until the start of your next turn.*make a damage roll.*Charisma checks you make to influence/is);
      assert.match(githyanki,/one skill of your choice and with one weapon or tool.*invisible.*Jump.*Misty Step.*None of these spells require spell components/is);
      assert.match(githzerai,/invisible.*Shield.*Detect Thoughts.*charmed and frightened.*Psychic damage/is);
    }
    {
      const texts=await page.evaluate(async speciesNames=>{
        const output=[];
        for(const title of speciesNames){
          const options=(await compendiumMatches({ed:"2014",type:"Species",query:title})).rows;
          const entry=options.find(row=>row.name===title&&row.source===dmBook("mpmm").name);
          if(!entry)throw new Error("Missing Multiverse book reference: "+title);
          entry.open(null);
          const d=document.querySelector("#characterReference");
          output.push([entry.group,d.textContent]);d.close();
        }
        return output;
      },["Goblin","Goliath","Harengon","Hobgoblin","Kenku","Kobold"]);
      assert.ok(texts.every(([group,text])=>group==="Book reference"&&/Reference only/i.test(text)));
      const [goblin,goliath,harengon,hobgoblin,kenku,kobold]=texts.map(([,text])=>text);
      assert.match(goblin,/Fury of the Small.*larger than yours.*no more than once per turn.*Nimble Escape/is);
      assert.match(goliath,/20,000 feet.*Stone's Endurance.*roll a d12.*Constitution/is);
      assert.match(harengon,/Hare-Trigger.*Perception.*roll a d4.*Prone.*five times your proficiency bonus.*without provoking/is);
      assert.match(hobgoblin,/Fey Gift.*3rd level.*Hospitality.*1d6.*Passage.*Spite.*next attack roll.*maximum bonus of \+3/is);
      assert.match(kenku,/copy writing or craftwork.*two skills.*Before rolling.*DC of 8.*Charisma modifier/is);
      assert.match(kobold,/Draconic Cry.*10 feet.*could hear you.*Defiance.*Draconic Sorcery.*sorcerer spell list/is);
    }
    {
      const exact=await page.evaluate(async printings=>{
        const result=[];
        for(const name of printings) {
          const rows=(await compendiumMatches({ed:"2014",type:"Species",query:name})).rows;
          const row=rows.find(r=>r.name===name&&r.source===dmBook("mpmm").name);
          if(!row)throw new Error("Missing Multiverse species reference "+name);
          row.open(null);const dialog=document.querySelector("#characterReference");
          result.push([row.group,dialog.textContent]);dialog.close();
        }
        return result;
      },["Lizardfolk","Minotaur","Orc","Satyr","Sea Elf","Shadar-Kai","Shifter","Tabaxi","Tortle","Triton","Yuan-Ti"]);
      assert.ok(exact.every(([group,t])=>group==="Book reference"&&/Reference only/i.test(t)));
      const [li,mi,orc,sa,se,sh,shift,tab,tor,tri,yuan]=exact.map(([,text])=>text);
      assert.match(li,/swimming speed.*Hungry Jaws.*temporary hit points.*13 \+ Dexterity modifier/is);
      assert.match(mi,/Dash.*20 feet.*Hammering Horns.*up to 10 feet.*Labyrinthine Recall/is);
      assert.match(orc,/Adrenaline Rush.*long rest.*0 hit points.*1 hit point/is);
      assert.match(sa,/Medium.*35 feet.*Fey.*against spells.*roll a d8.*costs movement/is);
      assert.match(se,/Cold damage.*Friend of the Sea.*any Beast that has a swimming speed.*long rest in 4 hours/is);
      assert.match(sh,/30 feet.*3rd level.*Resistance to all damage.*Necrotic Resistance.*long rest in 4 hours/is);
      assert.match(shift,/2 × your proficiency bonus.*Beasthide.*Longtooth.*Swiftstride.*Wildhunt.*30 feet.*Incapacitated/is);
      assert.match(tab,/climbing speed equal to your walking speed.*double your speed.*move 0 feet/is);
      assert.match(tor,/base AC of 17.*shield.*Shell Defense.*\+4 bonus to your AC.*Bonus Action to emerge/is);
      assert.match(tri,/Fog Cloud.*Gust of Wind.*5th level.*Water Walk.*Beast, Elemental, or Monstrosity/is);
      assert.match(yuan,/Poison Resilience.*animal friendship.*target only snakes.*3rd level.*Suggestion/is);
    }
    {
      const volo=await page.evaluate(async printings=>{
        const rows=[];
        for(const name of printings){
          const item=(await compendiumMatches({ed:"2014",type:"Species",query:name})).rows
            .find(r=>r.name===name&&r.source===dmBook("vgm").name);
          if(!item)throw new Error("Missing exact Volo printing "+name);
          item.open(null);const dialog=document.querySelector("#characterReference");
          rows.push([item.group,dialog.textContent]);dialog.close();
        }
        return rows;
      },["Bugbear","Firbolg","Goblin","Goliath","Hobgoblin","Kenku","Kobold"]);
      assert.ok(volo.every(([g,t])=>g==="Book reference"&&/Reference only/i.test(t)));
      const [bug,fir,gob,gol,hob,ken,kob]=volo.map(([,t])=>t);
      assert.match(bug,/surprise a creature.*first turn.*2d6.*Once per combat/is);
      assert.match(fir,/disguise self with this trait, using Wisdom.*Short or Long Rest.*3 feet shorter/is);
      assert.match(gob,/Fury of the Small.*equals your level.*Short or Long Rest/is);
      assert.match(gol,/Stone's Endurance.*roll a d12.*Short or Long Rest.*Mountain Born.*resistance to cold damage/is);
      assert.match(hob,/Martial Training.*Saving Face.*maximum bonus of \+5/is);
      assert.match(ken,/Kenku Training.*Wisdom \(Insight\) check opposed by your Charisma \(Deception\).*only speak using your Mimicry/is);
      assert.match(kob,/Dexterity \+2.*Pack Tactics.*Sunlight Sensitivity/is);
    }
    {
      const legacyVolo=await page.evaluate(async names=>{
        const out=[];
        for(const name of names){
          const item=(await compendiumMatches({ed:"2014",type:"Species",query:name})).rows.find(r=>r.name===name&&r.source===dmBook("vgm").name);
          if(!item)throw new Error("Missing exact Volo printing "+name);
          item.open(null);const dialog=document.querySelector("#characterReference");
          out.push([item.group,dialog.textContent]);dialog.close();
        }
        return out;
      },["Lizardfolk","Orc","Tabaxi","Triton","Yuan-ti Pureblood"]);
      assert.ok(legacyVolo.every(([g,t])=>g==="Book reference"&&/Reference only/i.test(t)));
      const [li,orc,tab,tri,yuan]=legacyVolo.map(([,t])=>t);
      assert.match(li,/Bite.*Piercing.*Hunter's Lore.*Hungry Jaws.*Constitution modifier/is);
      assert.match(orc,/Strength \+2.*Aggressive.*Primal Intuition.*two of the following skills/is);
      assert.match(tab,/Feline Agility.*0 feet.*climbing speed of 20 feet.*1d4/is);
      assert.match(tri,/Fog Cloud.*Wall of Water.*Charisma.*Darkvision.*resistance to cold damage/is);
      assert.match(yuan,/animal friendship.*target only snakes.*Suggestion.*other magical effects.*Poison Immunity/is);
    }
    {
      const aasimar=await page.evaluate(async()=>{
        const book=dmBook("vgm").name;
        const all=(await compendiumMatches({ed:"2014",type:"Species"})).rows.filter(r=>r.source===book);
        const byAlias=(await compendiumMatches({ed:"2014",type:"Species",query:"Aasimar (Fallen)"})).rows.filter(r=>r.source===book);
        const matched=(await compendiumMatches({ed:"2014",type:"Species",query:"Aasimar"})).rows;
        return {n:all.length,refs:all.filter(x=>x.group==="Book reference").length,aliases:byAlias.map(x=>[x.name,x.group]),other:matched.some(x=>x.source===dmBook("mpmm").name),
          literal:compendiumSpeciesReferenceName("mpmm","Aasimar (Fallen)")};
      });
      assert.deepEqual(aasimar,{n:16,refs:12,aliases:[["Fallen Aasimar","Aasimar"]],other:true,literal:"Aasimar (Fallen)"});
    }
    {
      const oldRavenloft=await page.evaluate(async names=>{
        const out=[];
        for(const name of names){
          const result=(await compendiumMatches({ed:"2014",type:"Species",query:name})).rows.find(x=>x.name===name&&x.source===dmBook("vrgr").name);
          if(!result)throw new Error("Missing original Ravenloft reference "+name);
          result.open(null);const d=document.querySelector("#characterReference");out.push([result.group,d.textContent]);d.close();
        }
        return out;
      },["Dhampir","Hexblood","Reborn"]);
      assert.ok(oldRavenloft.every(([g,t])=>g==="Book reference"&&/Reference only/i.test(t)));
      const [dh,hx,rb]=oldRavenloft.map(([,t])=>t);
      assert.match(dh,/Walking 35 feet.*Spider Climb.*3rd level.*Vampiric Bite.*next ability check/is);
      assert.match(hx,/Fey.*Ancestral Legacy.*Eerie Token.*10 miles.*twenty-five words.*Hex Magic/is);
      assert.match(rb,/Deathless Nature.*4 hours.*Knowledge from a Past Life.*roll a d6 immediately after seeing the number on the d20/is);
    }
    {
      const fizz=await page.evaluate(async names=>{
        const out=[];
        for(const name of names){
          const result=(await compendiumMatches({ed:"2014",type:"Species",query:name})).rows.find(x=>x.name===name&&x.source===dmBook("ftd").name);
          if(!result)throw new Error("Missing original Fizban Dragonborn reference "+name);
          result.open(null);const d=document.querySelector("#characterReference");out.push([result.group,d.textContent]);d.close();
        }
        return out;
      },["Dragonborn (Chromatic)","Dragonborn (Gem)","Dragonborn (Metallic)"]);
      assert.ok(fizz.every(([group,t])=>group==="Book reference"&&/Reference only/i.test(t)));
      const [ch,gem,met]=fizz.map(([,t])=>t);
      assert.match(ch,/30-foot line that is 5 feet wide.*17th level \(4d10\).*Chromatic Warding.*become immune/is);
      assert.match(gem,/Topaz \| Necrotic.*15-foot cone.*Psionic Mind.*30 feet.*Gem Flight.*Bonus Action.*hover/is);
      assert.match(met,/Brass \| Fire.*Metallic Breath Weapon.*Constitution saving throw.*Incapacitated.*Strength saving throw.*20 feet.*Prone/is);
    }
    {
      const tomeSpeciesAliases=await page.evaluate(async pairs=>{
        const source=dmBook("mtf").name, modern=dmBook("mpmm").name;
        return await Promise.all(pairs.map(async ([oldName,canonical])=>{
          const all=(await compendiumMatches({ed:"2014",type:"Species",query:oldName})).rows;
          const exact=all.filter(r=>r.source===source);
          const sameName=(await compendiumMatches({ed:"2014",type:"Species",query:canonical})).rows;
          const match=exact.find(r=>r.name===canonical);let text="";
          if(match){match.open(null);const d=document.querySelector("#characterReference");text=d.textContent;d.close();}
          return {canonical:!!match,old:exact.some(r=>r.name===oldName),modern:sameName.some(r=>r.name.toLowerCase()===canonical.toLowerCase()&&r.source===modern),text,
            route:compendiumSpeciesReferenceName("mtf",oldName),foreign:compendiumSpeciesReferenceName("mpmm",oldName)};
        }));
      },[["Elf (Eladrin)","Eladrin"],["Elf (Sea)","Sea Elf"],["Elf (Shadar-kai)","Shadar-kai"],["Gith (Githyanki)","Githyanki"],["Gith (Githzerai)","Githzerai"]]);
      for(const row of tomeSpeciesAliases){
        assert.ok(row.canonical&&!row.old&&row.modern);
        assert.notEqual(row.route,row.foreign);assert.doesNotMatch(row.text,/Reference only/i);
      }
      assert.match(tomeSpeciesAliases[0].text,/Fey Step/);
      assert.match(tomeSpeciesAliases[3].text,/Githyanki Psionics|invisible Mage Hand/i);
      assert.match(tomeSpeciesAliases[4].text,/Githzerai Psionics|Detect Thoughts/i);
    }
    {
      const mtfDetails=await page.evaluate(async names=>{
        const exact=dmBook("mtf").name,out=[];
        for(const name of names){
          const results=(await compendiumMatches({ed:"2014",type:"Species",query:name})).rows;
          const row=results.find(r=>r.name===name&&r.source===exact);
          if(!row)throw new Error("Missing original Tome of Foes reference "+name);
          row.open(null);const d=document.querySelector("#characterReference");
          out.push([row.group,d.textContent,results.some(r=>r.source===dmBook("scag").name)]);d.close();
        }
        return out;
      },["Dwarf (Duergar)","Gnome (Deep)","Tiefling (Asmodeus)","Tiefling (Baalzebul)","Tiefling (Dispater)","Tiefling (Fierna)",
        "Tiefling (Glasya)","Tiefling (Levistus)","Tiefling (Mammon)","Tiefling (Mephistopheles)","Tiefling (Zariel)"]);
      assert.ok(mtfDetails.every(([group,t])=>group==="Book reference"&&/Reference only/i.test(t)));
      assert.equal(mtfDetails[0][2],true);
      const [dwarf,gnome,...tieflings]=mtfDetails.map(([,body])=>body);
      assert.match(dwarf,/120 feet.*Illusions.*Undercommon.*using only the spell's enlarge option.*Direct sunlight.*Disadvantage/is);
      assert.match(gnome,/120 feet.*hide in rocky terrain.*Undercommon/is);
      const checks=[/Player's Handbook.*hellish rebuke spell as a 2nd-level spell.*Darkness/is,/ray of sickness spell as a 2nd-level spell.*Crown of Madness/is,
        /Disguise Self.*Detect Thoughts/is,/Friends.*charm person spell as a 2nd-level spell.*Suggestion/is,
        /Minor Illusion.*Disguise Self.*Invisibility/is,/Ray of Frost.*armor of Agathys spell as a 2nd-level spell.*Darkness/is,
        /Floating Disk.*Short or Long Rest.*arcane lock spell once with this trait, requiring no material component/is,
        /burning hands spell as a 2nd-level spell.*Flame Blade/is,/searing smite spell as a 2nd-level spell.*Branding Smite/is];
      for(let i=0;i<checks.length;i++)assert.match(tieflings[i],checks[i]);
      console.log("PASS eleven original Tome of Foes species references preserve printing and spell timings");
    }
    {
      const scagVariantRefs=await page.evaluate(async names=>{
        const source=dmBook("scag").name,out=[];
        for(const name of names){
          const all=(await compendiumMatches({ed:"2014",type:"Species",query:name})).rows;
          const row=all.find(r=>r.name===name&&r.source===source);
          if(!row)throw new Error("Missing original Sword Coast reference "+name);
          row.open(null);const d=document.querySelector("#characterReference");out.push([row.group,d.textContent]);d.close();
        }
        const ghost=(await compendiumMatches({ed:"2014",type:"Species",query:"Halfling (Ghostwise)"})).rows.filter(r=>r.source===source);
        const canonical=ghost.find(r=>r.name==="Ghostwise Halfling");if(!canonical)throw new Error("Missing Ghostwise alias redirect");
        canonical.open(null);const dialog=document.querySelector("#characterReference"),ghostText=dialog.textContent;dialog.close();
        return {out,ghost:ghost.map(r=>r.name),ghostText,other:compendiumSpeciesReferenceName("mpmm","Halfling (Ghostwise)")};
      },["Half-Elf (Variant; Aquatic Elf Descent)","Half-Elf (Variant; Drow Descent)","Half-Elf (Variant; Moon Elf or Sun Elf Descent)",
        "Half-Elf (Variant; Wood Elf Descent)","Tiefling (Variant; Infernal Legacy)","Tiefling (Variant; Devil's Tongue)","Tiefling (Variant; Hellfire)","Tiefling (Variant; Winged)"]);
      assert.ok(scagVariantRefs.out.every(([group,t])=>group==="Book reference"&&/Reference only/i.test(t)));
      assert.ok(scagVariantRefs.out.slice(0,4).every(([,t])=>/Exchange Skill Versatility/i.test(t)&&!/Keen Senses/i.test(t)));
      const checks=[/swimming speed of 30 ft/is,/Dancing Lights.*3rd level.*faerie fire.*5th level.*darkness/is,
        /Choose 1.*wizard spell list. Intelligence is your spellcasting ability/is,/Choose 1.*increases to 35 feet.*lightly obscured/is,
        /Dexterity \+2 instead.*hellish rebuke spell as a 2nd-level spell.*Darkness/is,/Vicious Mockery.*charm person spell as a 2nd-level spell.*Enthrall/is,
        /Hellfire in place of Infernal Legacy.*thaumaturgy.*burning hands spell once per day as a 2nd-level spell.*darkness/is,
        /Fly 30 feet.*flying speed of 30 feet while you aren't wearing heavy armor/is];
      for(let i=0;i<checks.length;i++)assert.match(scagVariantRefs.out[i][1],checks[i]);
      assert.deepEqual(scagVariantRefs.ghost,["Ghostwise Halfling"]);assert.match(scagVariantRefs.ghostText,/Silent Speech.*30 ft/is);
      assert.equal(scagVariantRefs.other,"Halfling (Ghostwise)");
      console.log("PASS original Sword Coast half-elf and tiefling options and exact Ghostwise alias");
    }
    {
      const wardingPreview=await page.evaluate(async()=>{
        const result=await compendiumMatches({ed:"2014",type:"Species",query:"Dwarf (Mark of Warding)"});
        const row=result.rows.find(r=>r.name==="Dwarf (Mark of Warding)"&&r.source===dmBook("erlw").name);
        if(!row)throw new Error("Missing original Warding reference");
        row.open(null);const d=document.querySelector("#characterReference");const value=[row.group,d.textContent];d.close();return value;
      });
      assert.equal(wardingPreview[0],"Book reference");
      assert.match(wardingPreview[1],/Warder's Intuition.*Investigation.*thieves' tools.*d4.*alarm and mage armor spells.*3rd level.*arcane lock.*Intelligence.*material components.*Spells of the Mark/is);
      console.log("PASS original Warding reference shows verified innate spells without adding grants");
    }
    console.log("PASS legacy Genasi and Sword Coast traits, senses, sunlight restrictions, and source-specific Compendium results");

    const sporesSpawn=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"SPORES-CORPSES",ed:"2014",cls:"Druid",level:6,subclass:"Circle of Spores",race:"Human",bg:"Sage"}));
      c.scores.wis=16;pcRecompute(c);PCS.roster.push(c);RC.id=c.id;renderRosterMain();
      const camp=blankCampaign("Spores encounter");
      camp.party=[{id:"druid",pcId:c.id,name:"Druid"},{id:"ally",name:"Ally"}];
      const e=newEncounter(null,"A fallen wolf",5,[
        {name:"Wolf",stat:"Wolf",cr:0.25,count:1},{name:"Zombie",stat:"Zombie",cr:0.25,count:1},
      ],{status:"Active",turn:"druid",round:1,pcInit:{druid:15,ally:15}});
      e.enemies.forEach(row=>Object.assign(row,{hp:0,init:10,statEdition:"2014"}));
      camp.encounters=[e];Store.save(camp);
      const options=fungalCorpseChoices(c),xp=encMath(camp,e).raw;
      renderRosterMain();
      return {campId:camp.id,encId:e.id,choice:options[1][0],available:options.map(x=>x[1]),xp};
    });
    assert.equal(sporesSpawn.available.length,2);assert.match(sporesSpawn.available[1],/Wolf/);
    await page.locator('[data-actsel="Fungal Infestation"]').selectOption(sporesSpawn.choice);
    await page.locator('[data-act="Fungal Infestation"]').click();
    const animated=await page.evaluate(({campId,encId,choice})=>{
      const camp=Store.get(campId),e=findEnc(camp,encId),z=e.enemies.find(row=>row.fungal),c=rosterCur();
      const order=encOrder(camp,e),down=actRun(c,"Fungal Infestation",choice);
      const targets=actTargets(c).foes.filter(t=>t.ally),ref=fightMonster(z);
      const first=[z.hp,z.max,ref.ed,order[1].key===z.id,order[1].ally,e.enemies[0].hp,targets.length,encMath(camp,e).raw,down];
      e.round=z.fungal.endRound;
      const end=!encOrder(camp,e).some(row=>row.key===z.id)&&!actTargets(c).foes.some(t=>t.ally);
      return {first,end,counter:c.used.fungalInfestation};
    },sporesSpawn);
    assert.deepEqual(animated.first,[1,22,"2014",true,true,0,1,sporesSpawn.xp,"That option is unavailable."]);
    assert.deepEqual([animated.end,animated.counter],[true,1]);
    await page.locator('[data-actsel="Fungal Infestation"]').selectOption("sheet");
    await page.locator('[data-act="Fungal Infestation"]').click();
    assert.equal(await page.locator("[data-fungal-hp]").inputValue(),"1");
    await page.locator('[data-fungal-action="hit"]').click();
    assert.match(await page.locator("#toast").textContent(),/Fungal Zombie.*Slam/);
    await page.locator('[data-fungal-action="expire"]').click();
    assert.equal(await page.locator("[data-fungal-hp]").count(),0);
    const fighterAudit=await page.evaluate(()=>{
      const make=(name,level,ed="2014")=>{
        const c=pcEnsure(generateCharacter({seed:"XGE-FIGHTER-ARCHETYPE",ed,cls:"Fighter",level,subclass:name,race:"Human",bg:"Sage"}));
        c.kitMoved=true;c.inv=["Longsword","Longbow"].map(name=>({id:name,n:name,eq:true,qty:1}));
        Object.assign(c.scores,{str:8,con:16,wis:16});
        const training=name==="Cavalier"?"Animal Handling":"Persuasion",skill=c.skills.find(s=>s.s===training);
        skill.p=false;skill.x=false;
        c.choices={"Cavalier or Samurai Training":[training]};
        pcSubNumbers(c);pcRecompute(c);return c;
      };
      const max=(c,key)=>pcResources(c).find(r=>r.key===key)?.max;
      const a=make("Cavalier",15);
      const training=a.skills.find(s=>s.s==="Animal Handling").xgeTrainingGranted;
      const pools=[max(a,"unwaveringMark"),max(a,"wardingManeuver")];
      const ward=actRun(a,"Warding Maneuver","hit");
      const markOptions=actChoices(a,ACT["Unwavering Mark"]).map(([id])=>id);
      const originalRandom=Math.random;
      let mark;
      try{Math.random=()=>0.5;mark=actRun(a,"Unwavering Mark","Longsword");}finally{Math.random=originalRandom;}
      const markRoll=a.rollLog[0];
      pcRest(a,"short");const short=[a.used.wardingManeuver,a.used.unwaveringMark];
      pcRest(a,"long");const long=[a.used.wardingManeuver,a.used.unwaveringMark];
      a.inv[0].eq=false;pcRecompute(a);
      const noWard=actRun(a,"Warding Maneuver","hit");
      a.inv.push({id:"shield",n:"Shield",eq:true,qty:1});pcRecompute(a);
      const shieldWard=actRun(a,"Warding Maneuver","hit");
      a.choices["Cavalier or Samurai Training"]=["language:Undercommon"];pcRecompute(a);
      const language=[profInfo(a).langs.includes("Undercommon"),!a.skills.find(s=>s.s==="Animal Handling").p];
      const charger=pcAbilities(a).find(x=>x.name==="Ferocious Charger").text;
      const b=make("Samurai",15,"2024"),persuasion=b.skills.find(x=>x.s==="Persuasion");
      const court=[b.saves.includes("wis"),persuasion.xgeTrainingGranted,persuasion.v-b.mods.cha-b.prof];
      const fighting=actRun(b,"Fighting Spirit","turn");pcRecompute(b);
      const advantage=b.attacks.every(at=>rollState(b,"attack",at.ab,{tags:at.tags}).adv.includes("Fighting Spirit"));
      actRun(b,"Fighting Spirit");pcRecompute(b);
      const ended=[b.hpTemp,!b.attacks.some(at=>at.tags?.some(t=>t.includes("Fighting Spirit")))];
      b.used.fightingSpirit=2;const partial=samuraiInitiative(b);
      b.used.fightingSpirit=3;const exhausted=samuraiInitiative(b),remaining=b.used.fightingSpirit;
      const e=make("Samurai",7);e.saves.push("wis");delete e.samuraiSaveGrant;e.saves=[...new Set(e.saves)];
      e.choices["Elegant Courtier"]=["cha"];pcSubNumbers(e);
      const alternate=[e.saves.includes("wis"),e.saves.includes("cha"),e.samuraiSaveGrant];
      e.subclass="Champion";pcSubSync(e);pcSubNumbers(e);pcRecompute(e);
      const removed=[e.saves.includes("wis"),!e.saves.includes("cha"),!e.skills.find(s=>s.s==="Persuasion").xgeTrainingGranted];
      const low=make("Samurai",3);actRun(low,"Fighting Spirit","turn");
      const middle=make("Samurai",10);actRun(middle,"Fighting Spirit","turn");
      return {training,pools,ward,markOptions,mark,markRoll,short,long,noWard,shieldWard,language,charger,court,fighting,advantage,ended,partial,exhausted,remaining,alternate,removed,temp:[low.hpTemp,middle.hpTemp]};
    });
    assert.deepEqual([fighterAudit.training,fighterAudit.pools,fighterAudit.markOptions],[true,[1,3],["Longsword"]]);
    assert.match(fighterAudit.ward,/resistance/);assert.match(fighterAudit.mark,/add 7 damage/);assert.equal(fighterAudit.markRoll.mode,"adv");
    assert.deepEqual([fighterAudit.short,fighterAudit.long],[[1,1],[0,0]]);
    assert.match(fighterAudit.noWard,/No eligible/);assert.match(fighterAudit.shieldWard,/resistance/);
    assert.deepEqual(fighterAudit.language,[true,true]);assert.match(fighterAudit.charger,/DC 12/);
    assert.deepEqual(fighterAudit.court,[true,true,3]);assert.match(fighterAudit.fighting,/15 temporary HP/);
    assert.deepEqual([fighterAudit.advantage,fighterAudit.ended,fighterAudit.partial,fighterAudit.exhausted,fighterAudit.remaining],[true,[15,true],false,true,2]);
    assert.deepEqual([fighterAudit.alternate,fighterAudit.removed,fighterAudit.temp],[[true,true,"cha"],[true,true,true],[5,10]]);
    const samuraiDeathAudit=await page.evaluate(()=>{
      const create=()=>{
        const c=pcEnsure(generateCharacter({seed:"SAMURAI-REACTION",ed:"2014",cls:"Fighter",subclass:"Samurai",level:18,race:"Human",bg:"Sage"}));
        c.hp=90;c.hpCur=4;
        PCS.roster.push(c);pcPersist();return c;
      };
      const damage=(c,n)=>actApply("pc:"+c.id,n,"damage");
      const state=c=>[c.hpCur,c.samuraiDeathTurn||null,condOn(c,"unconscious"),+c.used?.strengthBeforeDeath||0,+c.death?.f||0,!!c.death?.dead];
      const c=create();concStart(c,"A test spell");
      const early=actRun(c,"Strength before Death","reaction");
      damage(c,4);const pending=state(c),concPending=[!!c.conc,c.concCheck];
      actRun(c,"Strength before Death","reaction");const active=state(c);
      damage(c,1);const hurt=state(c);
      actRun(c,"End Strength before Death turn");const ended=state(c),concEnded=!!c.conc;
      pcRest(c,"long");const recovered=c.used.strengthBeforeDeath;
      const b=create();damage(b,3);const safe=state(b);
      damage(b,1);actRun(b,"Decline Strength before Death");const declined=state(b);
      const d=create();const fatal=damage(d,94),massive=state(d);
      const e=create();damage(e,4);actRun(e,"Strength before Death","reaction");damage(e,1);damage(e,1);damage(e,1);const dead=state(e);
      const f=create();damage(f,4);actRun(f,"Strength before Death","reaction");actApply("pc:"+f.id,5,"heal");
      actRun(f,"End Strength before Death turn");const healed=state(f);
      return {early,pending,concPending,active,hurt,ended,concEnded,recovered,safe,declined,fatal,massive,dead,healed};
    });
    assert.match(samuraiDeathAudit.early,/No eligible/);
    assert.deepEqual(samuraiDeathAudit.pending,[0,"pending",false,0,0,false]);
    assert.deepEqual(samuraiDeathAudit.concPending,[true,10]);
    assert.deepEqual(samuraiDeathAudit.active,[0,"active",false,1,0,false]);
    assert.deepEqual(samuraiDeathAudit.hurt,[0,"active",false,1,1,false]);
    assert.deepEqual(samuraiDeathAudit.ended,[0,null,true,1,1,false]);
    assert.deepEqual([samuraiDeathAudit.concEnded,samuraiDeathAudit.recovered],[false,0]);
    assert.deepEqual([samuraiDeathAudit.safe,samuraiDeathAudit.declined],[[1,null,false,0,0,false],[0,null,true,0,0,false]]);
    assert.match(samuraiDeathAudit.fatal,/massive damage/);
    assert.deepEqual([samuraiDeathAudit.massive,samuraiDeathAudit.dead,samuraiDeathAudit.healed],[[0,null,false,0,0,true],[0,null,false,1,3,true],[5,null,false,1,0,false]]);
    const artificerDeathAudit=await page.evaluate(()=>{
      return ["2014","2024"].map(ed=>{
        const revised=ed==="2024",name=revised?"Cheat Death":"Soul of Artifice survival";
        const create=()=>{
          const c=pcEnsure(generateCharacter({seed:"ARTIFICER-FATAL-HIT",ed,cls:"Artificer",subclass:"none",level:20,race:"Human",bg:"Sage"}));
          c.hp=90;c.hpCur=4;c.kitMoved=true;c.inv=[];c.used={};
          if(revised){
            const plan=artificerPlanOptions(c).map(([id])=>id).find(id=>["uncommon","rare"].includes(itFind(id)?.r?.toLowerCase()));
            c.choices={"Replicate Magic Item":[plan]};
            artificerCreateReplica(c,plan);
          }else{
            c.inv=[{id:"shield",n:"Shield",qty:1,eq:true}];
            c.choices={"Infuse Item":["Enhanced Defense"]};
            artificerApplyInfusion(c,JSON.stringify(["Enhanced Defense","shield"]));
          }
          const item=c.inv[0].id;
          const selection=revised?JSON.stringify([item]):item;
          PCS.roster.push(c);pcPersist();
          return {c,selection};
        };
        const hit=(c,n)=>actApply("pc:"+c.id,n,"damage");
        const held=c=>revised?artificerReplicas(c).length:artificerInfusions(c).length;
        const fatal=create(),fatalResult=hit(fatal.c,94);
        const fatalChoices=actChoices(fatal.c,ACT[name]).length;
        actRun(fatal.c,name,fatal.selection);
        const survivable=create();hit(survivable.c,93);
        const liveChoices=actChoices(survivable.c,ACT[name]).map(([id])=>id);
        actRun(survivable.c,name,survivable.selection);
        const shielded=create();shielded.c.hpTemp=1;hit(shielded.c,94);
        return {ed,fatalResult,fatal:[fatal.c.hpCur,!!fatal.c.death?.dead,held(fatal.c),fatalChoices],
          success:[survivable.c.hpCur,!!survivable.c.death?.dead,held(survivable.c),liveChoices.length,liveChoices[0]===survivable.selection,survivable.c.inv.length],
          shielded:[shielded.c.hpCur,!!shielded.c.death?.dead,held(shielded.c),actChoices(shielded.c,ACT[name]).length]};
      });
    });
    for(const a of artificerDeathAudit){
      assert.match(a.fatalResult,/massive damage/);
      assert.deepEqual(a.fatal,[0,true,1,0]);
      assert.deepEqual(a.success,a.ed==="2014"?[1,false,0,1,true,1]:[20,false,0,1,true,0]);
      assert.deepEqual(a.shielded,[0,false,1,1]);
    }
    console.log("PASS: both Artificer editions reject capstone recovery from massive damage without sacrificing items");
    // Core Relentless Endurance: adjudicate recorded damage, not manual edits to HP.
    const coreOrcLethalAudit=await page.evaluate(()=>{
      return [["2014","Half-Orc"],["2024","Orc"]].map(([ed,race])=>{
        const make=(species=race)=>{
          const c=pcEnsure(generateCharacter({seed:"CORE-ORC-RECORDED-DAMAGE",ed,cls:"Fighter",subclass:"none",level:1,race:species,bg:"Soldier"}));
          c.id=uid("pc");c.hp=20;c.hpCur=4;c.hpTemp=0;c.conds={};c.used={};
          PCS.roster.push(c);
          return c;
        };
        const hit=(c,n)=>actApply("pc:"+c.id,n,"damage");
        const choices=c=>actChoices(c,ACT["Relentless Endurance"]).length;
        const resolve=c=>actRun(c,"Relentless Endurance","confirm");
        const state=c=>[c.hpCur,!!c.death?.dead,c.used.relent||0];
        const fatal=make(),message=hit(fatal,24),fatalChoices=choices(fatal);
        resolve(fatal);
        const less=make();hit(less,23);const lessChoices=choices(less);resolve(less);
        const shielded=make();shielded.hpTemp=1;hit(shielded,24);
        const alreadyDown=make();hit(alreadyDown,4);hit(alreadyDown,20);
        const human=make("Human");hit(human,23);resolve(human);
        return {ed,message,fatal:state(fatal),fatalChoices,less:state(less),lessChoices,shielded:state(shielded),
          shieldedChoices:choices(shielded),alreadyDown:state(alreadyDown),unrelated:state(human)};
      });
    });
    for(const a of coreOrcLethalAudit){
      assert.match(a.message,/massive damage/);
      assert.deepEqual([a.fatal,a.fatalChoices],[[0,true,0],0]);
      assert.deepEqual([a.less,a.lessChoices],[[1,false,1],1]);
      assert.deepEqual([a.shielded,a.shieldedChoices],[[0,false,0],1]);
      assert.deepEqual(a.alreadyDown,[0,true,0]);
      assert.deepEqual(a.unrelated,[0,false,0]);
    }
    console.log("PASS: core Orc and Half-Orc Relentless Endurance excludes recorded fatal damage");
    // Book overview starter entries: ensure lore never replaces the exact rules or applies to a different printing.
    const bookDialogs=["Wizard","Dwarf","Cat"];
    for(const ed of ["2014","2024"]){
      for(const [i,name] of bookDialogs.entries()){
        const didOpen=await page.evaluate(async ({ed,name,i})=>{
          const type=["Class","Species","Monster"][i];
          const {rows}=await compendiumMatches({ed,type,query:name});
          const row=rows.find(x=>x.name===name);
          if(!row)return false;
          await row.open(null);
          return !!document.querySelector("#characterReference[open]");
        },{ed,name,i});
        assert.ok(didOpen, name+" Compendium reference opens");
        const dialog=page.locator("#characterReference[open]");
        const about=dialog.getByRole("tab",{name:"Overview",exact:true});
        const rules=dialog.getByRole("tab",{name:i===2?"Stat block":"Progression",exact:true});
        if (i === 2) {
          assert.equal(await rules.getAttribute("aria-selected"),"true","Monsters open on Stat Block");
          assert.equal(await about.getAttribute("aria-selected"),"false");
          assert.match(await dialog.getByRole("tabpanel").textContent(),ed==="2024"?/Jumper/:/Keen Smell/);
          await rules.focus();
          await page.keyboard.press("ArrowRight");
          assert.equal(await about.evaluate(el=>el===document.activeElement),true);
        }
        assert.equal(await about.getAttribute("aria-selected"),"true");
        const content=await dialog.getByRole("tabpanel").textContent();
        assert.match(content,i===0?/spellbook/i:i===1?/four to five feet/i:/does not specify a breed, coat color/);
        const label=await dialog.getByRole("tabpanel").getByRole("link").textContent();
        assert.match(label,i===2?(ed==="2024"?/Revised Cat/:/2014 Basic Rules: Cat/):new RegExp(ed+" Basic Rules: "+name));
        if(i===2) assert.match(content,ed==="2024"?/see in darkness/:/sense of smell/);
        await about.focus();
        await page.keyboard.press("ArrowRight");
        assert.equal(await rules.getAttribute("aria-selected"),"true");
        assert.equal(await rules.evaluate(el=>el===document.activeElement),true);
        if(i===2) assert.match(await dialog.getByRole("tabpanel").textContent(),ed==="2024"?/Jumper/:/Keen Smell/);
        else assert.equal(await dialog.locator(".progression-table tbody tr").count(),20);
        await page.keyboard.press("Home");
        const first = i === 2 ? rules : about;
        assert.equal(await first.getAttribute("aria-selected"),"true");
        assert.equal(await first.evaluate(el=>el===document.activeElement),true);
        await dialog.getByRole("button",{name:"Close",exact:true}).click();
      }
    }
    for(const ed of ["2014","2024"]){
      for(const [name,words,action] of [
        ["Wolf",ed==="2014"?/acute hearing and smell/:/can follow prey in darkness/,/Bite/],
        ["Brown Bear",ed==="2014"?/keen sense of smell/:/claw can knock a Large/,/Claw/],
        ["Owl",ed==="2014"?/keen hearing and sight/:/long-range darkvision/,/Talons/],
        ["Giant Eagle",ed==="2014"?/speak its own language/:/is a Celestial, not a Beast/,ed==="2014"?/Keen Sight/:/Rend/],
        ["Giant Wolf Spider",ed==="2014"?/pinpoint creatures touching the same web/:/bite deals poison damage on a hit/,ed==="2014"?/Web Sense/:/Spider Climb/],
        ["Riding Horse",ed==="2014"?/carrying riders over land/:/fast land mount/,/Hooves/],
        ["Raven",ed==="2014"?/simple noise it can repeat/:/repeat simple sounds/,/Mimicry/],
        ["Spider",ed==="2014"?/target fails a saving throw/:/poison on a hit/,ed==="2014"?/Web Sense/:/Web Walker/]
      ]){
        const found=await page.evaluate(async ({ed,name})=>{
          const {rows}=await compendiumMatches({ed,type:"Monster",query:name});
          const row=rows.find(x=>x.name===name&&x.source.startsWith("SRD"));
          if(row)await row.open(null);
          return !!row;
        },{ed,name});
        assert.ok(found);
        const dialog=page.locator("#characterReference[open]");
        const stats = dialog.getByRole("tab",{name:"Stat block",exact:true});
        assert.equal(await stats.getAttribute("aria-selected"),"true",name+" opens on Stat Block");
        assert.match(await dialog.getByRole("tabpanel").textContent(),action);
        await dialog.getByRole("tab",{name:"Overview",exact:true}).click();
        assert.match(await dialog.getByRole("tabpanel").textContent(),words);
        assert.equal(await dialog.getByRole("tabpanel").getByRole("link").textContent(),ed+" Basic Rules: "+name);
        await dialog.getByRole("tab",{name:"Stat block",exact:true}).click();
        assert.match(await dialog.getByRole("tabpanel").textContent(),action);
        if(name==="Raven"||name==="Spider") assert.match(await dialog.locator(".sb-sub").textContent(),/^Tiny beast/);
        await dialog.getByRole("button",{name:"Close",exact:true}).click();
      }
    }
    // Exact 2014 core subclass Overviews stay separate from the revised and alternate printings.
    for (const [cls, name, overviewPattern, feature] of [
      ["Cleric", "Life Domain", /begins at Cleric level 1/, /Disciple of Life/],
      ["Fighter", "Champion", /longer running long jump/, /Remarkable Athlete/],
      ["Rogue", "Thief", /opening a lock/, /Fast Hands/],
      ["Wizard", "School of Evocation", /begins at Wizard level 2/, /Sculpt Spells/],
      ["Barbarian", "Path of the Berserker", /leaves the Barbarian exhausted/, /Frenzy/],
      ["Bard", "College of Lore", /at Bard level 6/i, /Additional Magical Secrets/],
      ["Druid", "Circle of the Land", /restores some spent spell slots during a short rest/, /Natural Recovery/],
      ["Monk", "Way of the Open Hand", /prevent their reactions/, /Open Hand Technique/],
      ["Paladin", "Oath of Devotion", /turn fiends and undead/, /Sacred Weapon/],
      ["Ranger", "Hunter", /choose a technique instead of granting them all/, /Colossus Slayer/],
      ["Sorcerer", "Draconic Bloodline", /chooses a dragon ancestor at level 1/, /Dragon Ancestor/],
      ["Warlock", "The Fiend", /this Warlock brings a hostile creature to 0 HP/, /Dark One.s Blessing/],
    ]) {
      const found = await page.evaluate(async ({cls, name}) => {
        const {rows} = await compendiumMatches({ed:"2014",type:"Subclass",query:name});
        const row = rows.find(r => r.name===name && r.group===cls && r.source.startsWith("SRD"));
        if (row) await row.open(null);
        return !!row;
      }, {cls,name});
      assert.ok(found, `legacy core Compendium row: ${cls} / ${name}`);
      const dialog = page.locator("#characterReference[open]");
      assert.match(await dialog.getByRole("tabpanel").textContent(), overviewPattern);
      /* since 2026-12-07 the summary also names the printed page */
      assert.match(await dialog.getByRole("tabpanel").getByRole("link").textContent(), new RegExp(`^2014 ${cls}: ${name} \\(printed in Player’s Handbook \\(2014\\), p\\. \\d+\\)$`));
      await dialog.getByRole("tab", {name:"Progression",exact:true}).click();
      assert.equal(await dialog.locator(".progression-table tbody tr").count(), 20);
      assert.match(await dialog.getByRole("tabpanel").textContent(), feature);
      await dialog.getByRole("button", {name:"Close",exact:true}).click();
    }
    const legacyUnresolved = await page.evaluate(() => {
      openProgression("2014", "subclass", "Fighter", "Champion", null, {printing:"unresolved-alternate",overviewFirst:true});
      const d = document.querySelector("#characterReference[open]");
      const leaks = !!d.querySelector("[data-book-overview]");
      d.close();
      return leaks;
    });
    assert.equal(legacyUnresolved, false);
    // Original non-SRD PHB reading panes use that book, not a similarly named option.
    for (const [cls, name, pageNumber, expected, feature] of [
      ["Bard", "College of Valor", "55", /extra weapon damage/, /Combat Inspiration/],
      ["Druid", "Circle of the Moon", "69", /heal while transformed/, /Combat Wild Shape/],
      ["Fighter", "Battle Master", "73–74", /limited selection of maneuvers/, /Combat Superiority/],
      ["Fighter", "Eldritch Knight", "74–75", /action cantrip/, /Weapon Bond/],
      ["Paladin", "Oath of the Ancients", "86–87", /damage from spells/, /Aura of Warding/],
      ["Paladin", "Oath of Vengeance", "87–88", /one chosen foe/, /Relentless Avenger/],
      ["Ranger", "Beast Master", "93", /qualifying beast/, /Ranger.s Companion/],
      ["Rogue", "Arcane Trickster", "97–98", /enchantment or illusion/, /Mage Hand Legerdemain/],
    ]) {
      const found = await page.evaluate(async ({cls, name}) => {
        const {rows} = await compendiumMatches({ed: "2014", type: "Subclass", query: name});
        const matching = rows.filter(r => r.name === name && r.group === cls);
        const exact = matching.filter(r => r.source === dmBook("phb-2014").name);
        if (exact.length === 1) await exact[0].open(null);
        return { count: exact.length, generic: matching.some(r => r.source.startsWith("SRD")) };
      }, {cls, name});
      assert.deepEqual(found, { count: 1, generic: false }, "Original PHB printing: " + cls + " / " + name);
      const dialog = page.locator("#characterReference[open]");
      assert.match(await dialog.getByRole("tabpanel").textContent(), expected);
      const link = dialog.getByRole("tabpanel").getByRole("link");
      assert.equal(await link.textContent(), "2014 Player’s Handbook, " + (pageNumber.includes("–") ? "pp. " : "p. ") + pageNumber + ": " + name);
      assert.equal(await link.getAttribute("href"), "https://www.dndbeyond.com/sources/dnd/phb-2014");
      await dialog.getByRole("tab", {name:"Progression", exact:true}).click();
      assert.equal(await dialog.locator(".progression-table tbody tr").count(),20);
      assert.match(await dialog.getByRole("tabpanel").textContent(), feature);
      await dialog.getByRole("button", {name:"Close", exact:true}).click();
    }
    assert.deepEqual(await page.evaluate(() => [
      legacyCoreSubclassOverview("2024", "Ranger", "Beast Master", ["Beast Master"]),
      legacyCoreSubclassOverview("2014", "Ranger", "Beast Master", ["Beast Master"], "tasha", {src:"tce", ed:"2014"}),
      legacyCoreSubclassOverview("2014", "Bard", "College of Valor", ["College of Valor", "", true]),
    ]), [null, null, null]);
    console.log("PASS: exact non-SRD 2014 PHB subclass Overviews link the book and retain Progression");
    // Finish the 2014 PHB built-in roster without misattributing any PHB row to the SRD.
    for (const [cls, name, printedPages, expected] of [
      ["Barbarian", "Path of the Totem Warrior", "p. 50", /first animal/],
      ["Cleric", "Knowledge Domain", "pp. 59–63", /temporary proficiency/],
      ["Cleric", "Light Domain", "pp. 59–63", /sudden flare/],
      ["Cleric", "Nature Domain", "pp. 59–63", /Druid cantrip/],
      ["Cleric", "Tempest Domain", "pp. 59–63", /maximize a roll/],
      ["Cleric", "Trickery Domain", "pp. 59–63", /apparent origin/],
      ["Cleric", "War Domain", "pp. 59–63", /ally’s attack/],
      ["Monk", "Way of Shadow", "pp. 80–81", /places of dim light or darkness/],
      ["Monk", "Way of the Four Elements", "pp. 80–81", /selected techniques/],
      ["Rogue", "Assassin", "pp. 97–98", /not the same thing/],
      ["Sorcerer", "Wild Magic", "pp. 103–104", /DM’s call/],
      ["Warlock", "The Archfey", "pp. 108–110", /rather than automatic spells/],
      ["Warlock", "The Great Old One", "pp. 108–110", /matching reply/],
      ["Wizard", "School of Abjuration", "pp. 115–119", /before the wizard/],
      ["Wizard", "School of Conjuration", "pp. 115–119", /temporary copy/],
      ["Wizard", "School of Divination", "pp. 115–119", /records rolls in advance/],
      ["Wizard", "School of Enchantment", "pp. 115–119", /spends actions to sustain/],
      ["Wizard", "School of Illusion", "pp. 115–119", /one inanimate part/],
      ["Wizard", "School of Necromancy", "pp. 115–119", /signature animation spell/],
      ["Wizard", "School of Transmutation", "pp. 115–119", /selected benefit/],
    ]) {
      const attributed = await page.evaluate(async ({cls, name}) => {
        const {rows} = await compendiumMatches({ed:"2014", type:"Subclass", query:name});
        const matching = rows.filter(row=>row.group===cls && row.name===name);
        const native = matching.filter(row=>row.source===dmBook("phb-2014").name);
        if (native.length === 1) await native[0].open(null);
        return [native.length, matching.some(row=>row.source==="SRD 5.1")];
      }, {cls, name});
      assert.deepEqual(attributed, [1,false], cls + " / " + name);
      const dialog = page.locator("#characterReference[open]");
      assert.match(await dialog.getByRole("tabpanel").textContent(), expected);
      const sourceLink = dialog.getByRole("tabpanel").getByRole("link");
      assert.equal(await sourceLink.textContent(), "2014 Player’s Handbook, " + printedPages + ": " + name);
      assert.equal(await sourceLink.getAttribute("href"), "https://www.dndbeyond.com/sources/dnd/phb-2014");
      await dialog.getByRole("tab", {name:"Progression", exact:true}).click();
      assert.equal(await dialog.locator(".progression-table tbody tr").count(),20);
      await dialog.getByRole("button", {name:"Close", exact:true}).click();
    }
    const coreLegacyOverviewRoster = await page.evaluate(() => {
      const builtIns=Object.entries(SUBCLASSES["2014"]).flatMap(([cls, subs])=>subs.map(([name])=>cls+"|"+name));
      const allCovered=builtIns.every(key=>Object.hasOwn(LEGACY_CORE_SUBCLASS_OVERVIEWS,key));
      return {count: builtIns.length, phb: builtIns.filter(key=>LEGACY_CORE_SUBCLASS_OVERVIEWS[key]?.phbOnly).length, allCovered};
    });
    assert.deepEqual(coreLegacyOverviewRoster, {count:40, phb:28, allCovered:true});
    console.log("PASS: all 40 original built-in subclass Overviews distinguish the 12 public rules entries and 28 other Handbook printings");
    // Handbook labels must also respect the actual campaign book selection.
    assert.deepEqual(await page.evaluate(async () => {
      const previous=activeId, id="c-legacy-handbook-proof";
      const measure=async books=>{
        Store.cache.set(id,{id,sourceRules:{edition:"2014",books,homebrew:false,strict:true}});
        const {rows}=await compendiumMatches({ed:"2014",type:"Subclass"});
        return {
          champion:rows.some(r=>r.group==="Fighter"&&r.name==="Champion"&&r.source==="SRD 5.1"),
          battleMaster:rows.some(r=>r.group==="Fighter"&&r.name==="Battle Master"&&r.source===dmBook("phb-2014").name),
          roleplayChoice:campaignSubclassChoices("2014","Fighter").some(([n])=>n==="Battle Master"),
        };
      };
      try { activeId=id; return [await measure([]),await measure(["phb-2014"])]; }
      finally { activeId=previous; Store.cache.delete(id); }
    }),[
      {champion:true,battleMaster:false,roleplayChoice:true},
      {champion:true,battleMaster:true,roleplayChoice:true},
    ]);
    console.log("PASS: legacy Handbook-only references respect enabled campaign books without changing character-builder choices");
    // Distinguish the 36 Handbook-only subclasses from the 12 revised public SRD printings.
    const allRevisedSubclasses = await page.evaluate(async () => {
      const pick = await compendiumMatches({ed:"2024",type:"Subclass",query:""});
      const entries=Object.entries(SUBCLASSES["2024"]).flatMap(([cls, rows])=>rows.map(([name])=>({cls,name})));
      const result=[];
      for (const {cls,name} of entries) {
        const srd=Object.hasOwn(SRD_REVISED_SUBCLASS_SOURCES,name);
        const matches=pick.rows.filter(row=>row.group===cls && row.name===name);
        const correct=matches.filter(row=>row.source===(srd?"SRD 5.2":dmBook("phb-2024").name));
        if (correct.length!==1) throw Error("Native subclass source is missing or duplicated: "+cls+" / "+name);
        if (!srd && matches.some(row=>row.source==="SRD 5.2")) throw Error("Handbook subclass also mislabeled SRD: "+name);
        await correct[0].open(null);
        const dialog=document.querySelector("#characterReference[open]");
        const tabs=[...dialog.querySelectorAll('[role="tab"]')];
        const link=dialog.querySelector('[role="tabpanel"]:not([hidden]) a');
        const words=dialog.querySelector('[role="tabpanel"]:not([hidden])')?.textContent || "";
        const progress=tabs.find(tab=>tab.textContent==="Progression");
        progress?.click();
        result.push({ name, srd, tabs:tabs.map(t=>t.textContent), label:link?.textContent || "", href:link?.href || "",
          enough:words.trim().length>140, rows:dialog.querySelectorAll(".progression-table tbody tr").length,
          progress:progress?.getAttribute("aria-selected")==="true" });
        dialog.close();
      }
      return result;
    });
    assert.equal(allRevisedSubclasses.length,48);
    assert.equal(allRevisedSubclasses.filter(row=>row.srd).length,12);
    for (const row of allRevisedSubclasses) {
      assert.deepEqual(row.tabs,["Overview","Progression"], row.name);
      assert.ok(row.enough && row.rows===20 && row.progress, row.name);
      /* since 2026-12-07 the label also gives the page */
      if (!row.srd) assert.deepEqual([row.label.replace(/ \(p\. \d+\)$/,""),row.href],["2024 Player’s Handbook: "+row.name,"https://www.dndbeyond.com/sources/dnd/phb-2024"]);
      if (!row.srd) assert.match(row.label,/ \(p\. \d+\)$/);
    }
    assert.deepEqual(await page.evaluate(()=>[
      revisedPHBSubclassOverview("2014","Fighter","Battle Master",["Battle Master"]),
      revisedPHBSubclassOverview("2024","Ranger","Fey Wanderer",["Fey Wanderer"],"original-tasha",{src:"tce",ed:"2014"}),
      revisedPHBSubclassOverview("2024","Fighter","Battle Master",["Battle Master"],"unknown-alternate",null),
      revisedPHBSubclassOverview("2024","Fighter","Battle Master",["Battle Master","",true]),
      revisedPHBSubclassOverview("2024","Fighter","Champion",["Champion"]),
    ]),Array(5).fill(null));
    console.log("PASS: all 48 revised built-in subclass Overviews differentiate SRD and Handbook sources");
    // Revised Handbook references also inherit the campaign’s source selection.
    assert.deepEqual(await page.evaluate(async () => {
      const previous=activeId, id="c-revised-handbook-proof";
      const measure=async books=>{
        Store.cache.set(id,{id,sourceRules:{edition:"2024",books,homebrew:false,strict:true}});
        const {rows}=await compendiumMatches({ed:"2024",type:"Subclass"});
        return {
          champion:rows.some(r=>r.group==="Fighter"&&r.name==="Champion"&&r.source==="SRD 5.2"),
          battleMaster:rows.some(r=>r.group==="Fighter"&&r.name==="Battle Master"&&r.source===dmBook("phb-2024").name),
          builderChoice:campaignSubclassChoices("2024","Fighter").some(([n])=>n==="Battle Master"),
        };
      };
      try { activeId=id; return [await measure(["phb-2014"]),await measure(["phb-2024"])]; }
      finally { activeId=previous; Store.cache.delete(id); }
    }),[
      {champion:true,battleMaster:false,builderChoice:true},
      {champion:true,battleMaster:true,builderChoice:true},
    ]);
    console.log("PASS: revised Handbook-only references follow the actual enabled edition and book");
    const bookTabsScope=await page.evaluate(()=>{
      bsLoad();
      const cat=BS.data["2024"].find(x=>x.n==="Cat"&&!x.src);
      openProgression("2024","class","Wizard","Evoker",null);
      const dialog=document.querySelector("#characterReference");
      const actionButtonDefault=dialog.querySelector('[aria-selected="true"]').textContent;
      const comparison=dialog.querySelector("[data-progression-compare]").value;
      dialog.close();
      const eagle=BS.data["2024"].find(x=>x.n==="Giant Eagle"&&!x.src);
      return [actionButtonDefault,comparison,
        bsReadingHTML({...cat,id:"custom-0"},"2024").includes("data-book-overview"),
        bsReadingHTML({...eagle,src:"xmm"},"2024").includes("data-book-overview"),
        bsReadingHTML({...eagle,type:"beast"},"2024").includes("data-book-overview")];
    });
    assert.deepEqual(bookTabsScope,["Progression","Evoker",false,false,false]);
    const oldOverviewViewport=page.viewportSize();
    try{
      await page.setViewportSize({width:390,height:844});
      await page.evaluate(()=>{ CB.ed="2024"; CB.gestalt=false; cbStart(); });
      await page.locator('[data-cbrace="Dwarf"]').click();
      const guide=page.locator("#characterReference[open]");
      assert.equal(await guide.getByRole("tab",{name:"Overview",exact:true}).getAttribute("aria-selected"),"true");
      await guide.locator("[data-reference-next]").click();
      await page.locator('[data-cbcls="Wizard"]').click();
      assert.equal(await guide.getByRole("tab",{name:"Overview",exact:true}).getAttribute("aria-selected"),"true");
      assert.equal(await guide.evaluate(el=>el.getBoundingClientRect().width<=document.documentElement.clientWidth),true);
      await guide.getByRole("tab",{name:"Progression",exact:true}).click();
      assert.equal(await guide.locator(".progression-table tbody tr").count(),20);
      await guide.locator("[data-reference-next]").click();
      assert.match(await page.locator("#pcOut [aria-current=step]").textContent(),/Background/);
      await page.locator("[data-cbquit]").click();
    }finally{ if(oldOverviewViewport)await page.setViewportSize(oldOverviewViewport); }
    for(const ed of ["2014","2024"]){
      for(const [name,phrasing] of [["Fighter",ed==="2024"?/Weapon Mastery/:/shield-bearing defender/],["Cleric",ed==="2024"?/another immortal power/:/divine power through devotion/],["Rogue",ed==="2024"?/a shortbow/:/thieves’ tools/],["Barbarian",ed==="2024"?/primal energy/:/intense fury/],["Bard",ed==="2024"?/through performance/:/sounds of creation/],["Druid",ed==="2024"?/herbalism kit/:/nonmetal/],["Monk",ed==="2024"?/Focus Points/:/harness ki/],["Paladin",ed==="2024"?/binding promise/:/sacred oath/],["Ranger",ed==="2024"?/wilderness specialist/:/boundary between settled places and the wild/],["Sorcerer",ed==="2024"?/Innate Sorcery/:/magic comes from within/],["Warlock",ed==="2024"?/supernatural patron/:/Pact Boon/]]){
        await page.evaluate(({ed,name})=>openProgression(ed,"class",name,"",null,{overviewFirst:true}),{ed,name});
        const dialog=page.locator("#characterReference[open]");
        assert.equal(await dialog.getByRole("tab",{name:"Overview",exact:true}).getAttribute("aria-selected"),"true");
        assert.match(await dialog.getByRole("tabpanel").textContent(),phrasing);
        assert.match(await dialog.getByRole("tabpanel").getByRole("link").textContent(),new RegExp("^"+ed+" Basic Rules: "+name+" \\(printed in Player.s Handbook \\("+ed+"\\), p\\. \\d+\\)$"));
        await dialog.getByRole("tab",{name:"Progression",exact:true}).click();
        assert.equal(await dialog.locator(".progression-table tbody tr").count(),20);
        await dialog.getByRole("button",{name:"Close",exact:true}).click();
      }
    }
    for(const [name,words,variant] of [["Dragonborn",/wingless dragons/,"Red"],["Elf",/pointed ears/,"Wood Elf"],["Halfling",/two to three feet/,""],["Gnome",/large eyes and pointed ears/,"Rock Gnome"],["Goliath",/seven to eight feet/,"Stone Giant"],["Human",/City of Doors/,""],["Orc",/little tusks/,""],["Tiefling",/gold-colored eyes/,"Chthonic"]]){
      await page.evaluate(({name,variant})=>openProgression("2024","species",name,variant,null,{overviewFirst:true}),{name,variant});
      const dialog=page.locator("#characterReference[open]");
      assert.equal(await dialog.getByRole("tab",{name:"Overview",exact:true}).getAttribute("aria-selected"),"true");
      assert.match(await dialog.getByRole("tabpanel").textContent(),words);
      assert.match(await dialog.getByRole("tabpanel").getByRole("link").textContent(),new RegExp("^2024 Basic Rules: "+name+" \\(printed in Player's Handbook \\(2024\\), p\\. \\d+\\)$"));
      await dialog.getByRole("tab",{name:"Progression",exact:true}).click();
      assert.equal(await dialog.locator(".progression-table tbody tr").count(),20);
      await dialog.getByRole("button",{name:"Close",exact:true}).click();
    }
    for(const [name,words,variant] of [
      ["Dragonborn",/neither a tail nor wings/,"Red"],["Elf",/finely defined features/,""],
      ["Gnome",/carefully shaped beard/,""],["Half-Elf",/can also grow a beard/,"Standard Half-Elf"],
      ["Half-Orc",/gray-toned skin/,""],["Halfling",/wavy brown or sandy hair/,""],
      ["Human",/no single physical template/,"Variant Human"],["Tiefling",/pact that left the influence of Asmodeus/,""]
    ]){
      await page.evaluate(({name,variant})=>openProgression("2014","species",name,variant,null,{overviewFirst:true}),{name,variant});
      const dialog=page.locator("#characterReference[open]");
      assert.equal(await dialog.getByRole("tab",{name:"Overview",exact:true}).getAttribute("aria-selected"),"true");
      assert.match(await dialog.getByRole("tabpanel").textContent(),words);
      assert.match(await dialog.getByRole("tabpanel").getByRole("link").textContent(),new RegExp("^2014 Basic Rules: "+name+" \\(printed in Player’s Handbook \\(2014\\), p\\. \\d+\\)$"));
      await dialog.getByRole("tab",{name:"Progression",exact:true}).click();
      assert.equal(await dialog.locator(".progression-table tbody tr").count(),20);
      await dialog.getByRole("button",{name:"Close",exact:true}).click();
    }
    await page.evaluate(()=>openProgression("2024","species","Aasimar","",null,{overviewFirst:true}));
    const aasimarCore=page.locator("#characterReference[open]");
    assert.match(await aasimarCore.getByRole("tabpanel").textContent(),/light streaming from the eyes and mouth/);
    assert.match(await aasimarCore.getByRole("tabpanel").getByRole("link").textContent(),/Player’s Handbook, p. 186/);
    await aasimarCore.getByRole("tab",{name:"Progression",exact:true}).click();
    assert.equal(await aasimarCore.locator(".progression-table tbody tr").count(),20);
    await aasimarCore.getByRole("button",{name:"Close",exact:true}).click();
    for(const [species,words] of [["Aarakocra",/Wind Dukes of Aaqa/],["Aasimar",/metallic freckles/],
      ["Bugbear",/coarse hair, sharp teeth/],["Centaur",/upper half resembles an elf/],
      ["Changeling",/natural form has a faded look/],["Deep Gnome",/magical camouflage/],
      ["Duergar",/experiments by mind flayers/],["Eladrin",/Seasonal affinity can shape/],
      ["Firbolg",/distant relatives of giants/],["Kenku",/ravenlike feathered people/],
      ["Tabaxi",/no fur at all/],["Tortle",/decorate the shell/],
      ["Fairy",/small elves with insect wings/],
      ["Githyanki",/tall, lean build/],
      ["Githzerai",/speckled skin/],
      ["Goblin",/Queen of Air and Darkness/],
      ["Goliath",/seven to eight feet tall/],
      ["Harengon",/long feet associated with rabbits/],
      ["Hobgoblin",/noses that can flush/],
      ["Kobold",/Rust is a common scale color/],
      ["Lizardfolk",/Scale colors and patterns vary widely/],
      ["Minotaur",/split hooves and tufted tails/],
      ["Orc",/In Eberron, that included protection/],
      ["Satyr",/legs end in cloven hooves/],
      ["Sea Elf",/followed currents across worlds/],
      ["Shadar-Kai",/more wizened appearance/],
      ["Shifter",/does not fully transform/],
      ["Triton",/fins along the calves/],
      ["Yuan-Ti",/snake-like eyes/]]){
      const entries=await page.evaluate(async species=>{
        const {rows}=await compendiumMatches({ed:"2014",type:"Species",query:species});
        const found=[];
        for(const row of rows.filter(r=>r.name===species&&r.group==="Book reference")){
          await row.open(null);
          const dialog=document.querySelector("#characterReference[open]");
          const pane=dialog.querySelector('[role="tabpanel"]:not([hidden])');
          found.push({source:row.source,body:pane?.textContent||""});
          dialog.close();
        }
        return found;
      },species);
      assert.equal(entries.filter(x=>words.test(x.body)&&/Monsters of the Multiverse/.test(x.source)).length,1,species+": "+JSON.stringify(entries));
      assert.ok(entries.filter(x=>!/Monsters of the Multiverse/.test(x.source)).every(x=>!words.test(x.body)),species+" does not inherit the other book's Overview");
    }
    for (const [name, pageNumber, words] of [
      ["Genasi",16,/each have their own features/],["Air Genasi",16,/look like vapor/],
      ["Earth Genasi",17,/flecks like ground gems/],["Fire Genasi",17,/ember-like markings/],
      ["Water Genasi",17,/sheen like fine scales/]
    ]) {
      await page.evaluate(async name=>{
        const {rows}=await compendiumMatches({ed:"2014",type:"Species",query:name});
        const row=rows.find(r=>r.name===name&&r.source===dmBook("mpmm").name&&r.group!=="Book reference");
        if (!row) throw new Error("Missing playable Multiverse printing "+name);
        row.open(null);
      },name);
      const genasi=page.locator("#characterReference[open]");
      assert.match(await genasi.getByRole("tabpanel").textContent(),words);
      assert.equal(await genasi.getByRole("tabpanel").getByRole("link").textContent(),"Monsters of the Multiverse, p. "+pageNumber+": "+name);
      await genasi.getByRole("tab",{name:"Progression",exact:true}).click();
      assert.equal(await genasi.locator(".progression-table tbody tr").count(),20);
      await genasi.locator("[data-progression-compare]").selectOption(name==="Air Genasi"?"Water Genasi":"Air Genasi");
      await genasi.getByRole("tab",{name:"Overview",exact:true}).click();
      assert.match(await genasi.getByRole("tabpanel").textContent(),name==="Air Genasi"?/sheen like fine scales/:/look like vapor/);
      await genasi.getByRole("button",{name:"Close",exact:true}).click();
    }
    for (const [ancestry, mustShow] of [["Cloud Giant",/up to 30 ft to an unoccupied space you can see/],["Fire Giant",/After dealing damage with a hit from an attack roll/],["Storm Giant",/within 60 ft damages you/]]) {
      await page.evaluate(ancestry=>openProgression("2024","species","Goliath",ancestry,null), ancestry);
      const giant=page.locator("#characterReference[open]");
      assert.match(await giant.getByRole("tabpanel").textContent(),mustShow);
      assert.equal(await giant.locator(".progression-table tbody tr").count(),20);
      await giant.getByRole("button",{name:"Close",exact:true}).click();
    }
    for (const [ed, source, words, progression] of [
      ["2014","tce",/infusions let them/,/Infuse Item/],
      ["2024","efota",/learned plan into a replicated magic item/,/Replicate Magic Item/]
    ]) {
      await page.evaluate(async ([ed,source])=>{
        const {rows}=await compendiumMatches({ed,type:"Class",query:"Artificer"});
        const entry=rows.find(r=>r.name==="Artificer"&&r.source===dmBook(source).name&&r.group!=="Book reference");
        if (!entry) throw new Error("Missing playable Artificer printing "+source);
        entry.open(null);
      },[ed,source]);
      const inventor=page.locator("#characterReference[open]");
      assert.match(await inventor.getByRole("tabpanel").textContent(),words);
      await inventor.getByRole("tab",{name:"Progression",exact:true}).click();
      assert.equal(await inventor.locator(".progression-table tbody tr").count(),20);
      assert.match(await inventor.getByRole("tabpanel").textContent(),progression);
      await inventor.getByRole("button",{name:"Close",exact:true}).click();
    }
    const artificerPrintingGuards=await page.evaluate(()=>[
      artificerBookOverview("2014","Artificer",classData("2024","Artificer")),
      artificerBookOverview("2024","Artificer",classData("2014","Artificer")),
      artificerBookOverview("2014","Artificer",{hbx:{ed:"2014",id:"reference-tce-artificer",src:"tce"}}),
      artificerBookOverview("2014","Artificer",{hbx:{book:true,ed:"2014",id:"reference-tce-artificer",src:"erlw"}})
    ]);
    assert.deepEqual(artificerPrintingGuards,Array(4).fill(null));
    const genasiPrintingGuards=await page.evaluate(()=>[
      multiverseGenasiBookOverview("2024","Genasi","Air Genasi",PC_RACES["2014"].Genasi),
      multiverseGenasiBookOverview("2014",ELEMENTAL_EVIL_GENASI,"Air Genasi",PC_RACES["2014"][ELEMENTAL_EVIL_GENASI]),
      multiverseGenasiBookOverview("2014","Genasi","Air Genasi",{src:"mpmm",hb:true,subs:{}}),
      multiverseGenasiBookOverview("2014","Genasi","Air Genasi",{src:"mpmm",subs:{"Air Genasi":{src:"eepc"}}})
    ]);
    assert.deepEqual(genasiPrintingGuards,Array(4).fill(null));
    for (const [name, pageNumber, words] of [
      ["Firbolg",107,/firbolg strongholds/],["Goliath",109,/rock carved from a mountainside/],
      ["Kenku",111,/lost freedom of flight/],["Lizardfolk",113,/colorful frills/],
      ["Tabaxi",115,/Maztica/],["Triton",117,/averaging about five feet in height/],
      ["Bugbear",119,/groups of relatives/],["Goblin",119,/between three and four feet/],
      ["Hobgoblin",119,/record their history/],["Kobold",119,/two to three feet tall/],
      ["Orc",120,/leave home as an ambassador/],["Yuan-ti Pureblood",120,/appearance is closest to human/]
    ]) {
      await page.evaluate(async name=>{
        const {rows}=await compendiumMatches({ed:"2014",type:"Species",query:name});
        const row=rows.find(r=>r.name===name&&r.source===dmBook("vgm").name&&r.group==="Book reference");
        if (!row) throw new Error("Missing exact Volo book reference "+name);
        row.open(null);
      },name);
      const volo=page.locator("#characterReference[open]");
      assert.match(await volo.getByRole("tabpanel").textContent(),words);
      assert.equal(await volo.getByRole("tabpanel").getByRole("link").textContent(),"Volo’s Guide to Monsters, p. "+pageNumber+": "+name);
      await volo.getByRole("tab",{name:"Rules",exact:true}).click();
      assert.match(await volo.getByRole("tabpanel").textContent(),/Reference only/i);
      await volo.getByRole("button",{name:"Close",exact:true}).click();
    }
    for (const [name, pageNumber, words] of [
      ["Centaur",15,/Ravnican centaurs/],["Goblin",16,/warty texture/],
      ["Loxodon",17,/breathe like a snorkel/],["Minotaur",18,/decorate them with rings/],
      ["Simic Hybrid",20,/Guardian Project/],["Vedalken",21,/no external ears/]
    ]) {
      const exactSources=await page.evaluate(async name=>{
        const {rows}=await compendiumMatches({ed:"2014",type:"Species",query:name});
        const result=[];
        for (const row of rows.filter(r=>r.name===name&&r.group==="Book reference")) {
          row.open(null);
          const dialog=document.querySelector("#characterReference[open]");
          const pane=dialog.querySelector('[role="tabpanel"]:not([hidden])');
          result.push([row.source===dmBook("ggr").name,pane?.textContent||"",pane?.querySelector("a")?.textContent||""]);
          dialog.close();
        }
        return result;
      },name);
      const ravnica=exactSources.filter(([match])=>match);
      assert.equal(ravnica.length,1,"Expected exactly one Ravnica reference for "+name);
      assert.match(ravnica[0][1],words);
      assert.equal(ravnica[0][2],"Guildmasters’ Guide to Ravnica, p. "+pageNumber+": "+name);
      assert.ok(exactSources.filter(([match])=>!match).every(([,body])=>!words.test(body)),name+" leaked a Ravnica Overview to another printing");
    }
    for (const [name, pageNumber, words] of [
      ["Aasimar",104,/send advice through dreams/],["Protector Aasimar",105,/wings can carry them aloft/],
      ["Scourge Aasimar",105,/streams from their eyes and mouth/],["Fallen Aasimar",105,/skeletal wings appear/]
    ]) {
      await page.evaluate(async name=>{
        const {rows}=await compendiumMatches({ed:"2014",type:"Species",query:name});
        const row=rows.find(r=>r.name===name&&r.source===dmBook("vgm").name&&r.group!=="Book reference");
        if (!row) throw new Error("Missing playable Volo Aasimar "+name);
        row.open(null);
      },name);
      const aasimar=page.locator("#characterReference[open]");
      assert.match(await aasimar.getByRole("tabpanel").textContent(),words);
      assert.equal(await aasimar.getByRole("tabpanel").getByRole("link").textContent(),"Volo’s Guide to Monsters, p. "+pageNumber+": "+name);
      await aasimar.getByRole("tab",{name:"Progression",exact:true}).click();
      assert.equal(await aasimar.locator(".progression-table tbody tr").count(),20);
      await aasimar.locator("[data-progression-compare]").selectOption(name==="Protector Aasimar"?"Fallen Aasimar":"Protector Aasimar");
      await aasimar.getByRole("tab",{name:"Overview",exact:true}).click();
      assert.match(await aasimar.getByRole("tabpanel").textContent(),name==="Protector Aasimar"?/skeletal wings appear/:/wings can carry them aloft/);
      await aasimar.getByRole("button",{name:"Close",exact:true}).click();
    }
    await page.evaluate(()=>openProgression("2014","species","Elf","Drow",null));
    const darkElf=page.locator("#characterReference[open]");
    const drowRules=await darkElf.getByRole("tabpanel").textContent();
    assert.match(drowRules,/if you or your target are in direct sunlight/);
    assert.match(drowRules,/if you or what you are trying to see are in direct sunlight/);
    assert.match(drowRules,/Charisma is the spellcasting ability/);
    await darkElf.getByRole("button",{name:"Close",exact:true}).click();
    for (const [species, variant, words] of [
      ["Elf","Drow",/The original Drow draws innate magic from the Underdark/],
      ["Elf","High Elf",/sun elves often have bronze complexions/],
      ["Elf","Wood Elf",/wood elf’s speed/],
      ["Gnome","Forest Gnome",/keep woodland settlements hidden/],
      ["Halfling","Lightfoot Halfling",/crowded place/],
      ["Halfling","Stout Halfling",/possible dwarven connection/]
    ]) {
      await page.evaluate(([species, variant])=>openProgression("2014","species",species,variant,null,{overviewFirst:true}),[species,variant]);
      const lineage=page.locator("#characterReference[open]");
      assert.match(await lineage.getByRole("tabpanel").textContent(),words);
      await lineage.getByRole("tab",{name:"Progression",exact:true}).click();
      assert.equal(await lineage.locator(".progression-table tbody tr").count(),20);
      await lineage.locator("[data-progression-compare]").selectOption("");
      await lineage.getByRole("tab",{name:"Overview",exact:true}).click();
      const parent=lineage.getByRole("tabpanel");
      assert.doesNotMatch(await parent.textContent(),words);
      assert.match(await parent.getByRole("link").textContent(),new RegExp("^2014 Basic Rules: "+species+" \\(printed in Player’s Handbook \\(2014\\), p\\. \\d+\\)$"));
      await lineage.getByRole("button",{name:"Close",exact:true}).click();
    }
    for (const [name, num, words, rule] of [
      ["Changeling",42,/pass from one Changeling to another/,/different basic arrangement of limbs/],
      ["Kalashtar",43,/renegade quori spirit/,/reply for an hour/],
      ["Khoravar",44,/between worlds such as Thelanis/,/1d4 Long Rests/],
      ["Shifter",45,/does not turn them into an animal/,/return to normal early as a Bonus Action/],
      ["Warforged",46,/cordlike muscles/,/Dehydration, malnutrition, and suffocation/]
    ]) {
      await page.evaluate(async name=>{
        const {rows}=await compendiumMatches({ed:"2024",type:"Species",query:name});
        const r=rows.find(x=>x.name===name&&x.source===dmBook("efota").name&&x.group!=="Book reference");
        if (!r) throw new Error("Missing playable Eberron printing "+name);
        r.open(null);
      },name);
      const origin=page.locator("#characterReference[open]");
      assert.match(await origin.getByRole("tabpanel").textContent(),words);
      assert.equal(await origin.getByRole("tabpanel").getByRole("link").textContent(),"Eberron: Forge of the Artificer, p. "+num+": "+name);
      await origin.getByRole("tab",{name:"Progression",exact:true}).click();
      assert.equal(await origin.locator(".progression-table tbody tr").count(),20);
      assert.match(await origin.getByRole("tabpanel").textContent(),rule);
      await origin.getByRole("button",{name:"Close",exact:true}).click();
    }
    for (const [name, printedPage, words] of [
      ["Dracthyr",70,/Forbidden Reach/],["Draenei",72,/aboard the Exodar/],
      ["Dwarf (Azeroth)",74,/carved out Ironforge/],["Earthen",75,/fine mineral growth/],
      ["Elf (Azeroth)",76,/Great Sundering/],["Forsaken",78,/Desolate Council/],
      ["Gnome (Azeroth)",80,/Gnomeregan/],["Goblin (Azeroth)",81,/island of Kezan/],
      ["Haranir",83,/ears shaped like a bat’s/],["Human (Azeroth)",84,/kingdom of Arathor/],
      ["Mechagnome",80,/experiments in fully reversing/],["Orc (Azeroth)",86,/mountain called Grond/],
      ["Pandaren",87,/August Celestials/],["Tauren",88,/plains of Mulgore/],
      ["Troll",91,/beings called loa/],["Vulpera",92,/alpaca-drawn wagons/],["Worgen",93,/Ritual of Balance/]
    ]) {
      await page.evaluate(async name=>{
        const {rows}=await compendiumMatches({ed:"2024",type:"Species",query:name});
        const r=rows.find(x=>x.name===name&&x.source===dmBook("wow").name&&x.group!=="Book reference");
        if (!r) throw new Error("Missing playable Warcraft printing "+name);
        r.open(null);
      },name);
      const result=page.locator("#characterReference[open]");
      assert.match(await result.getByRole("tabpanel").textContent(),words);
      assert.equal(await result.getByRole("tabpanel").getByRole("link").textContent(),"D&D: World of Warcraft Gameplay Expansion, p. "+printedPage+": "+name);
      await result.getByRole("tab",{name:"Progression",exact:true}).click();
      assert.equal(await result.locator(".progression-table tbody tr").count(),20);
      await result.getByRole("button",{name:"Close",exact:true}).click();
    }
    assert.deepEqual(await page.evaluate(()=>[
      azerothSpeciesBookOverview("2024","",PC_RACES["2024"].Elf),
      azerothSpeciesBookOverview("2014","",{catalogEntry:{ed:"2014",book:true,src:"wow",id:"reference-wow-species-dwarf",name:"Dwarf (Azeroth)",page:74}}),
      azerothSpeciesBookOverview("2024","",{catalogEntry:{ed:"2024",src:"wow",id:"reference-wow-species-dwarf",name:"Dwarf (Azeroth)",page:74}})
    ]),Array(3).fill(null));
    const exactWarcraftTraitText=await page.evaluate(()=>{
      const fromBook=(name)=>Object.values(PC_RACES["2024"]).find(r=>r.catalogEntry?.src==="wow"&&r.catalogEntry?.name===name)?.catalogEntry;
      return {
        ranges:["Dracthyr","Draenei","Earthen","Forsaken","Goblin (Azeroth)","Haranir","Pandaren","Troll","Vulpera","Worgen"].map(name=>catalogSpeciesDarkvision(fromBook(name))),
        data:["Earthen","Forsaken","Mechagnome","Pandaren","Vulpera"].map(name=>(fromBook(name)?.traits||[]).filter(t=>["Ingest Minerals","Everlasting","Specialized Design","Bouncy","Vulpera Nimbleness"].includes(t.n)).map(t=>t.d).join(" "))
      };
    });
    assert.deepEqual(exactWarcraftTraitText.ranges,[60,60,120,60,60,120,60,60,60,60]);
    for(const [text,expected] of exactWarcraftTraitText.data.map((text,i)=>[text,[/Exhaustion from malnutrition/,/four hours still and inactive/,/Choose two tool proficiencies/,/bludgeoning damage caused by falling/,/cannot stop within its space/][i]]))assert.match(text,expected);
    const remainingWarcraftRules=await page.evaluate(()=>{
      const fromBook=(name)=>Object.values(PC_RACES["2024"]).find(r=>r.catalogEntry?.src==="wow"&&r.catalogEntry?.name===name)?.catalogEntry;
      return {
        rules:[["Dracthyr","Gliding Wings"],["Draenei","Eredar Lineage"],["Earthen","Azerite Surge"],["Tauren","Tauren Lineage"],["Troll","Troll Lineage"],["Worgen","Instinctual Shift"]].map(([name,trait])=>fromBook(name)?.traits.find(t=>t.n===trait)?.d||""),
        tracks:[...Object.entries(EREDAR_LINEAGES)].map(([name,info])=>[name,info.res,info.track[3][0],info.track[5][0]])
      };
    });
    for(const [i,pattern] of [/100 fewer feet/,/Guiding Bolt and Aid/,/2d10, 3d10 and 4d10/,/Taunka: \+1 AC and cold resistance/,/natural 1 on your D20 Test/,/without taking an action/].entries()) assert.match(remainingWarcraftRules.rules[i],pattern);
    assert.deepEqual(remainingWarcraftRules.tracks,[
      ["Draenei","necrotic","Healing Word","Prayer of Healing"],["Krokul","poison","Ray of Sickness","Hold Person"],
      ["Lightforged","radiant","Guiding Bolt","Aid"],["Man’ari","fire","Hellish Rebuke","Darkness"]]);
    for (const ed of ["2014","2024"]) {
      for (const [name,words] of [
        ["Alseid",/lower body of a deer/],["Catfolk",/mobile feline ears/],["Darakhul",/former life/],
        ["Derro",/small people shaped by life underground/],["Drow",/Delver’s training/],["Erina",/sharp quills/],
        ["Gearforged",/soul gem/],["Minotaur",/bovine heads/],["Mushroomfolk",/distinct caps/],
        ["Satarre",/not as a form of dragonborn/],["Shade",/less solid/]
      ]) {
        await page.evaluate(async ([ed,name])=>{
          const {rows}=await compendiumMatches({ed,type:"Species",query:name});
          const row=rows.find(x=>x.name===name&&x.group!=="Book reference"&&x.source===dmBook("toh").name);
          if(!row) throw Error("Missing exact Tome species "+ed+":"+name);
          row.open(null);
        },[ed,name]);
        const origin=page.locator("#characterReference[open]");
        assert.match(await origin.getByRole("tabpanel").textContent(),words);
        const label=await origin.getByRole("tabpanel").getByRole("link").textContent();
        assert.ok(/^Tome of Heroes, p[.] [0-9]+: /.test(label)&&label.endsWith(": "+name));
        await origin.getByRole("tab",{name:"Progression",exact:true}).click();
        assert.equal(await origin.locator(".progression-table tbody tr").count(),20);
        await origin.getByRole("button",{name:"Close",exact:true}).click();
      }
    }
    assert.deepEqual(await page.evaluate(()=>{
      const base={book:true, ed:"both", src:"toh", id:"book-toh_catfolk", name:"Catfolk"};
      return [
        tomeSpeciesBookOverview("2024","",{catalogEntry:{...base, src:"core"}}),
        tomeSpeciesBookOverview("2014","",{catalogEntry:{...base, pend:true}}),
        tomeSpeciesBookOverview("2014","",{catalogEntry:{...base, name:"Tabaxi"}}),
        tomeSpeciesBookOverview("2024","Not a lineage",{catalogEntry:base})
      ];
    }),Array(4).fill(null));
    for (const [name,words] of [
      ["Blood Domain",/2 ounces of blood spilled within the past week/],
      ["Path of the Juggernaut",/advance 5 feet into the space it left/],
      ["Runechild",/six charged runes/],
      ["Way of the Cerulean Spirit",/prints this tradition as Way of the Cobalt Soul/]
    ]) {
      await page.evaluate(async name=>{
        const {rows}=await compendiumMatches({ed:"2014",type:"Subclass",query:name});
        const row=rows.find(x=>x.name===name && x.source===dmBook("tdcs").name);
        if (!row) throw Error("Missing original Tal’Dorei reference for "+name);
        row.open(null);
      },name);
      const exact=page.locator("#characterReference[open]");
      assert.match(await exact.textContent(),words);
      assert.equal(await exact.locator(".progression-table tbody tr").count(),20);
      await exact.getByRole("button",{name:"Close",exact:true}).click();
    }
    const gearforgedChassis=await page.evaluate(()=>{
      const expected=["Dwarf Chassis","Gnome Chassis","Human Chassis","Kobold Chassis"];
      return ["2014","2024"].map(ed=>{
        const race=Object.keys(PC_RACES[ed]).find(key=>PC_RACES[ed][key]?.catalogEntry?.id==="book-toh_gearforged");
        const generate=sub=>pcEnsure(generateCharacter({seed:"CHASSIS",ed,race,sub,level:1,cls:"Fighter",subclass:"none",bg:"Sage",bonus:"fixed"}));
        const result=expected.map(sub=>{
          const c=generate(sub);
          const copy=pcEnsure(JSON.parse(JSON.stringify(c)));
          pcLevelTo(copy,2);
          const rows=progressionRows(ed,"species",race,sub)[0];
          return [characterSpeciesSize(c),c.speed,speciesSenses(c),characterSpeciesSize(copy),copy.speed,speciesSenses(copy),
            rows.find(([name])=>name==="Size")?.[1],rows.find(([name])=>name==="Walking speed")?.[1]];
        });
        const fallback=raceInfo(ed,race,"Unknown Chassis").speed;
        const otherRace=raceInfo(ed,"Human","Dwarf Chassis").speed;
        return {result,fallback,otherRace};
      });
    });
    for(const {result,fallback,otherRace} of gearforgedChassis){
      assert.deepEqual(result,[
        ["Medium",25,["Darkvision 60 ft"],"Medium",25,["Darkvision 60 ft"],"Medium","25 ft"],
        ["Small",25,["Darkvision 60 ft"],"Small",25,["Darkvision 60 ft"],"Small","25 ft"],
        ["Medium",30,[],"Medium",30,[],"Medium","30 ft"],
        ["Small",30,["Darkvision 60 ft"],"Small",30,["Darkvision 60 ft"],"Small","30 ft"]
      ]);
      assert.equal(fallback,30);
      assert.equal(otherRace,30);
    }
    const gearforgedTongues=await page.evaluate(()=>{
      const make=(ed,sub)=>{
        const race=Object.keys(PC_RACES[ed]).find(key=>PC_RACES[ed][key]?.catalogEntry?.id==="book-toh_gearforged");
        return pcEnsure(generateCharacter({seed:"CHASSIS-LANG",ed,race,sub,level:1,cls:"Fighter",subclass:"none",bg:"Sage",bonus:"fixed"}));
      };
      const old=["Dwarf Chassis","Gnome Chassis","Human Chassis","Kobold Chassis"].map(sub=>make("2014",sub));
      const fixed=old.map(c=>profInfo(c).langs);
      const c=old[2], choice="Legacy extra language";
      const counts=old.map(c=>CHOICES[choice].n(c));
      c.choices={...c.choices,[choice]:["Common","Machine Speech","Elvish","Draconic"]};
      c.langs="Celestial (imported)";
      const saved=pcEnsure(JSON.parse(JSON.stringify(c)));
      pcLevelTo(saved,2);
      const selected=recordedOriginLanguages(saved,choice), printed=sheetText(saved);
      saved.sub="Dwarf Chassis";
      const changed=profInfo(saved).langs;
      const modern=make("2024","Human Chassis");
      modern.choices={...modern.choices,"Origin languages":["Gnomish","Elvish"],[choice]:["Draconic"]};
      return {fixed,counts,selected,printed,changed,modern:profInfo(modern).langs,modernCount:CHOICES[choice].n(modern)};
    });
    assert.deepEqual(gearforgedTongues.fixed,[
      ["Common","Machine Speech","Dwarvish"],["Common","Machine Speech","Gnomish"],
      ["Common","Machine Speech"],["Common","Machine Speech","Draconic"]
    ]);
    assert.deepEqual(gearforgedTongues.counts,[0,0,1,0]);
    assert.deepEqual(gearforgedTongues.selected,["Elvish"]);
    assert.match(gearforgedTongues.printed,/Languages: Common, Machine Speech, Elvish, Celestial \(imported\)/);
    assert.deepEqual(gearforgedTongues.changed,["Common","Machine Speech","Dwarvish"]);
    assert.deepEqual(gearforgedTongues.modern,["Common","Gnomish","Elvish"]);
    assert.equal(gearforgedTongues.modernCount,0);
    const tomeDarakhulBonuses=await page.evaluate(()=>{
      const find=ed=>Object.keys(PC_RACES[ed]).find(key=>PC_RACES[ed][key].catalogEntry?.id==="book-toh_darakhul");
      return ["2014","2024"].map(ed=>{
        const race=find(ed), entries=PC_RACES[ed][race].subs;
        const heritage=sub=>raceInfo(ed,race,sub).asi;
        return [heritage("Dwarf Heritage"),heritage("Tiefling Heritage"),
          /Wisdom score increases by 2/.test(entries["Dwarf Heritage"].d),
          /Charisma score increases by 2/.test(entries["Tiefling Heritage"].d)];
      });
    });
    assert.deepEqual(tomeDarakhulBonuses,[
      [{con:1,wis:2},{con:1,cha:2},true,true],[{},{},true,true]
    ]);
    for (const [name, mark, pageNo, intro, rule, other] of [
      ["Elf","Mark of Shadow",49,/Phiarlan and House Thuranni/,/Minor Illusion/,"Drow"],
      ["Dwarf","Mark of Warding",51,/House Kundarak/,/Arcane Lock/,"Duergar"]
    ]) {
      await page.evaluate(([name,mark])=>openProgression("2014","species",name,mark,null,{overviewFirst:true}),[name,mark]);
      const dialog=page.locator("#characterReference[open]");
      const pane=dialog.getByRole("tabpanel");
      assert.match(await pane.textContent(),intro);
      assert.equal(await pane.getByRole("link").textContent(),"Eberron: Rising from the Last War, p. "+pageNo+": "+mark);
      await dialog.getByRole("tab",{name:"Progression",exact:true}).click();
      assert.match(await pane.textContent(),rule);
      assert.equal(await dialog.locator(".progression-table tbody tr").count(),20);
      await dialog.locator("[data-progression-compare]").selectOption(other);
      const tab=dialog.getByRole("tab",{name:"Overview",exact:true});
      if (await tab.count()) {
        await tab.click();
        assert.doesNotMatch(await pane.textContent(),intro);
      }
      await dialog.getByRole("button",{name:"Close",exact:true}).click();
    }
    assert.deepEqual(await page.evaluate(()=>[
      coreSpeciesBookOverview("2024","Elf","Mark of Shadow",PC_RACES["2024"].Elf),
      coreSpeciesBookOverview("2014","Dwarf","Mark of Shadow",PC_RACES["2014"].Dwarf),
      coreSpeciesBookOverview("2014","Elf","Mark of Shadow",{...PC_RACES["2014"].Elf})
    ]),Array(3).fill(null));
    for (const [src, name, words, rule] of [
      ["rthw","Dhampir",/Fangs can reveal/,/other than a Construct or Undead/],
      ["rthw","Hexblood",/a window into a place/,/up to 25 words/],
      ["rthw","Lupin",/a pounce can push/,/saving throws until your next turn starts/],
      ["rthw","Reborn",/Traces of an earlier life/,/four hours/],
      ["lfl","Boggart",/Mudbutton/,/Walking speed 30 ft/],
      ["lfl","Faerie",/insectlike characteristics/,/Walking speed 30 ft/],
      ["lfl","Flamekin",/Mount Tanufel/,/Damage resistances fire/i],
      ["lfl","Kithkin",/Dundoolin draws scholars/,/Walking speed 30 ft/],
      ["lfl","Lorwyn Changeling",/persona-focused changelings of Eberron/,/four-legged Beast shape/],
      ["lfl","Rimekin",/an icy blade/,/cold instead of fire damage/]
    ]) {
      await page.evaluate(async ([src,name])=>{
        const {rows}=await compendiumMatches({ed:"2024",type:"Species",query:name});
        const r=rows.find(x=>x.name===name&&x.source===dmBook(src).name&&x.group!=="Book reference");
        if (!r) throw new Error("Missing exact playable species "+src+":"+name);
        r.open(null);
      },[src,name]);
      const origin=page.locator("#characterReference[open]");
      assert.match(await origin.getByRole("tabpanel").textContent(),words);
      const label=await origin.getByRole("tabpanel").getByRole("link").textContent();
      assert.ok(label.startsWith(src==="rthw"?"Ravenloft: The Horrors Within":"Lorwyn: First Light"));
      await origin.getByRole("tab",{name:"Progression",exact:true}).click();
      assert.equal(await origin.locator(".progression-table tbody tr").count(),20);
      assert.match(await origin.getByRole("tabpanel").textContent(),rule);
      const rules = origin.locator("[data-adapted-source-rules]");
      const expected = {
        Boggart: [/Fury of the Small/, /once per turn/, /Long Rest/],
        Faerie: [/medium or heavy armor/, /Enlarge\/Reduce at level 5/, /Shadowmoor faerie has Darkvision 120 feet/],
        Flamekin: [/Burning Hands at level 3/, /waives Flame Blade’s material component/, /Long Rest/],
        Kithkin: [/Frightened/, /natural 1 on a D20 Test/, /Shadowmoor kithkin has Darkvision 120 feet/]
      };
      if (src === "lfl" && Object.hasOwn(expected, name)) {
        await rules.locator("summary").click();
        assert.equal(await rules.getAttribute("open"), "");
        const description = await rules.innerText();
        assert.match(description, /does not apply them to the character/);
        for (const pattern of expected[name]) assert.match(description, pattern);
      } else {
        assert.equal(await rules.count(), 0);
      }
      await origin.getByRole("button",{name:"Close",exact:true}).click();
    }
    assert.equal(await page.evaluate(()=>ravenloftLorwynBookOverview("2024","",{catalogEntry:{book:true,ed:"2024",src:"lfl",name:"Elf",id:"reference-lfl-species-elf"}})),null);
    assert.deepEqual(await page.evaluate(() => {
      const base = {book:true, ed:"2024", src:"lfl", id:"reference-lfl-species-boggart", name:"Boggart"};
      return [
        lorwynAdaptedRules("2014",{catalogEntry:base}),
        lorwynAdaptedRules("2024",{catalogEntry:{...base, src:"mpmm"}}),
        lorwynAdaptedRules("2024",{catalogEntry:{...base, name:"Goblin"}}),
        lorwynAdaptedRules("2024",{catalogEntry:{...base, pend:true}}),
        lorwynAdaptedRules("2024",{catalogEntry:{...base, id:"reference-lfl-species-elf", name:"Elf"}})
      ];
    }), Array(5).fill(null));
    await page.evaluate(async()=>{
      const {rows}=await compendiumMatches({ed:"2014",type:"Species",query:"Warforged"});
      const row=rows.find(x=>x.name==="Warforged"&&x.source===dmBook("erlw").name&&x.group==="Book reference");
      if (!row) throw new Error("Missing original Eberron Warforged reference");
      row.open(null);
    });
    const originalWarforged=page.locator("#characterReference[open]");
    assert.match(await originalWarforged.getByRole("tabpanel").textContent(),/a life apart from their creators/);
    assert.equal(await originalWarforged.getByRole("tabpanel").getByRole("link").textContent(),"Eberron: Rising from the Last War, p. 35: Warforged");
    await originalWarforged.getByRole("tab",{name:"Rules",exact:true}).click();
    assert.match(await originalWarforged.getByRole("tabpanel").textContent(),/Integrated Protection/);
    await originalWarforged.getByRole("button",{name:"Close",exact:true}).click();
    for (const [ed, source, options] of [
      ["2014","tce",[["Alchemist",/mixtures and reagents/],["Armorer",/wearing a second skin/],["Artillerist",/woodcarver/i],["Battle Smith",/two legs or four/]]],
      ["2024","efota",[["Alchemist",/herbalism kit/],["Armorer",/new Dreadnaught/],["Artillerist",/separate inventions/],["Battle Smith",/fights alongside a Steel Defender/],["Cartographer",/magical atlas links companions/]]]
    ]) {
      for(const [name,words] of options){
        await page.evaluate(async ([ed,source,name])=>{
          const {rows}=await compendiumMatches({ed,type:"Subclass",query:name});
          const r=rows.find(x=>x.name===name&&x.group==="Artificer"&&x.source===dmBook(source).name);
          if (!r) throw new Error("Missing exact Artificer specialist "+source+":"+name);
          r.open(null);
        },[ed,source,name]);
        const specialist=page.locator("#characterReference[open]");
        assert.match(await specialist.getByRole("tabpanel").textContent(),words);
        const label=await specialist.getByRole("tabpanel").getByRole("link").textContent();
        assert.ok(label.startsWith(ed==="2014"?"Tasha’s Cauldron of Everything":"Eberron: Forge of the Artificer"));
        await specialist.getByRole("tab",{name:"Progression",exact:true}).click();
        assert.equal(await specialist.locator(".progression-table tbody tr").count(),20);
        await specialist.getByRole("button",{name:"Close",exact:true}).click();
      }
    }
    assert.deepEqual(await page.evaluate(()=>[
      artificerSpecialistBookOverview("2024","Artificer","Armorer",{ed:"2014",src:"tce",id:"reference-tce-artificer-armorer",cls:"Artificer"}),
      artificerSpecialistBookOverview("2014","Wizard","Armorer",{ed:"2014",src:"tce",id:"reference-tce-artificer-armorer",cls:"Artificer"}),
      artificerSpecialistBookOverview("2024","Artificer","Reanimator",{ed:"2024",src:"rthw",id:"reference-rthw-reanimator",cls:"Artificer"})
    ]),Array(3).fill(null));
    for (const [name,words] of [
      ["Death Knight",/Knights of the Ebon Blade/],["Demon Hunter",/unnatural sense/],["Evoker",/all five dragonflights/],
      ["Hunter",/favored tool/],["Mage",/enchantments rather than armor/],["Priest",/Light and the Void/],
      ["Shaman",/negotiates with elemental forces/],["Warrior",/different weapon style/]
    ]) {
      await page.evaluate(async name=>{
        const {rows}=await compendiumMatches({ed:"2024",type:"Class",query:name});
        const row=rows.find(r=>r.name===name&&r.source===dmBook("wow").name&&r.group!=="Book reference");
        if (!row) throw new Error("Missing playable Azeroth class "+name);
        row.open(null);
      },name);
      const hero=page.locator("#characterReference[open]");
      assert.match(await hero.getByRole("tabpanel").textContent(),words);
      assert.match(await hero.getByRole("tabpanel").getByRole("link").textContent(),new RegExp("^D&D: World of Warcraft Gameplay Expansion: "+name+" \\(p\\. \\d+\\)$"));
      await hero.getByRole("tab",{name:"Progression",exact:true}).click();
      assert.equal(await hero.locator(".progression-table tbody tr").count(),20);
      await hero.getByRole("button",{name:"Close",exact:true}).click();
    }
    assert.deepEqual(await page.evaluate(()=>[
      azerothClassBookOverview("2014","Mage",classData("2024","Mage")),
      azerothClassBookOverview("2024","Wizard",classData("2024","Wizard")),
      azerothClassBookOverview("2024","Mage",{hbx:{src:"wow",book:false,ed:"2024",id:"book-wow-class-mage",name:"Mage",bookBase:"Wizard"}})
    ]),Array(3).fill(null));
    const efotaOverviewGuards=await page.evaluate(()=>[
      revisedEberronBookOverview("2014","",{catalogEntry:{ed:"2014",book:true,id:"reference-efota-warforged",name:"Warforged",src:"efota",page:46}}),
      revisedEberronBookOverview("2024","",{catalogEntry:{ed:"2024",id:"reference-efota-warforged",name:"Warforged",src:"efota",page:46}}),
      revisedEberronBookOverview("2024","",{catalogEntry:{ed:"2024",book:true,id:"reference-efota-warforged",name:"Warforged",src:"efota",page:45}}),
      revisedEberronBookOverview("2024","",{catalogEntry:{ed:"2024",book:true,id:"reference-efota-warforged",name:"Warforged",src:"erlw",page:46}})
    ]);
    assert.deepEqual(efotaOverviewGuards,Array(4).fill(null));
    const voloAasimarGuards=await page.evaluate(()=>[
      playableSpeciesBookOverview("2024","Aasimar","",PC_RACES["2024"].Aasimar),
      playableSpeciesBookOverview("2014","Aasimar","",{src:"mpmm"}),
      playableSpeciesBookOverview("2014","Aasimar","Fallen Aasimar",{src:"vgm",subs:{"Fallen Aasimar":{src:"homebrew"}}})
    ]);
    assert.deepEqual(voloAasimarGuards,Array(3).fill(null));
    const multiverseIdentityGuards=await page.evaluate(()=>[
      supplementalSpeciesBookOverview("2024",{name:"Fairy",kind:"Species",src:"mpmm",page:14}),
      supplementalSpeciesBookOverview("2014",{name:"Fairy",kind:"Species",src:"wbw",page:14}),
      supplementalSpeciesBookOverview("2014",{name:"Fairy",kind:"Species",src:"mpmm",page:15}),
      supplementalSpeciesBookOverview("2014",{name:"Fairy",kind:"Monster",src:"mpmm",page:14}),
      supplementalSpeciesBookOverview("2014",{name:"Genasi (Air)",kind:"Species",src:"mpmm",page:16})
    ]);
    assert.deepEqual(multiverseIdentityGuards,Array(5).fill(null));
    const revisedSpeciesGuards=await page.evaluate(()=>[
      coreSpeciesBookOverview("2014","Tiefling","Abyssal",{}),
      coreSpeciesBookOverview("2014","Half-Elf","Mark of Detection",{}),
      coreSpeciesBookOverview("2024","Aasimar","Unknown lineage",{}),
      coreSpeciesBookOverview("2024","Goliath","Stone Giant",{src:"MPMM"}),
      coreSpeciesBookOverview("2024","Goliath","Stone Giant",{subs:{"Stone Giant":{src:"homebrew"}}}),
      coreSpeciesBookOverview("2024","Human","",{hb:true}),
      coreSpeciesBookOverview("2024","Tiefling","Custom",{})
    ]);
    assert.deepEqual(revisedSpeciesGuards,Array(7).fill(null));
    const remainingOverviewPilot=[
      ["Subclass","Life Domain","Cleric",/restores and protects life/],
      ["Subclass","Path of the Berserker","Barbarian",/fighting recklessly/],
      ["Subclass","College of Lore","Bard",/forgotten knowledge to be heard/],
      ["Subclass","Circle of the Land","Druid",/Arid, polar, temperate and tropical/],
      ["Subclass","Champion","Fighter",/athletic contest/],
      ["Subclass","Warrior of the Open Hand","Monk",/well-placed open-handed strike/],
      ["Subclass","Oath of Devotion","Paladin",/honesty, courage and responsibility/],
      ["Subclass","Hunter","Ranger",/read.*responding to an opponent/],
      ["Subclass","Thief","Rogue",/Fast hands and practiced climbing/],
      ["Subclass","Draconic Sorcery","Sorcerer",/manifested wings/],
      ["Subclass","Fiend Patron","Warlock",/as nearby enemies fall/],
      ["Subclass","Evoker","Wizard",/protected space/],
      ["Background","Acolyte",null,/prayer book/i],
      ["Feat","Alert",null,/exchange their Initiative/],
      ["Background","Criminal",null,/small crew for protection/],
      ["Background","Sage",null,/manor libraries and monasteries/],
      ["Background","Soldier",null,/healer’s kit/],
      ["Feat","Magic Initiate",null,/two cantrips and a first-level spell/],
      ["Feat","Savage Attacker",null,/second roll of the weapon’s damage dice/],
      ["Feat","Skilled",null,/three chosen proficiencies/],
      ["Spell","Magic Missile",null,/particular color/],
      ["Spell","Cure Wounds",null,/caster can touch/],
      ["Spell","Eldritch Blast",null,/energy crackles/],
      ["Spell","Fire Bolt",null,/small piece of flame/],
      ["Spell","Fireball",null,/roaring explosion/],
      ["Spell","Healing Word",null,/uses a spoken component/],
      ["Spell","Mage Hand",null,/floating, ghostlike hand/],
      ["Spell","Minor Illusion",null,/does not|produces no sound/],
      ["Spell","Shield",null,/barrier itself is imperceptible/],
      ["Spell","Aid",null,/current Hit Points/],
      ["Spell","Bane",null,/not ability checks/],
      ["Spell","Bless",null,/not just the first/],
      ["Spell","Command",null,/fixed set of options/],
      ["Spell","Guidance",null,/one skill selected/],
      ["Spell","Guiding Bolt",null,/next attack against the creature/],
      ["Spell","Hold Person",null,/creature’s type matters/],
      ["Spell","Lesser Restoration",null,/uses a bonus action/],
      ["Spell","Counterspell",null,/Constitution save/],
      ["Spell","Detect Magic",null,/visible aura/],
      ["Spell","Dispel Magic",null,/already running/],
      ["Spell","Feather Fall",null,/ends separately/],
      ["Spell","Fly",null,/take off and hover/],
      ["Spell","Invisibility",null,/deals damage/],
      ["Spell","Mirror Image",null,/one d6 per surviving/],
      ["Spell","Misty Step",null,/unoccupied destination/],
      ["Item","Backpack",null,/serve as a saddlebag/],
      ["Item","Bedroll",null,/one Small or Medium traveler/],
      ["Item","Grappling Hook",null,/does not make any wall climbable/],
      ["Item","Healer's Kit",null,/does not itself restore Hit Points/],
      ["Item","Rope",null,/tying a knot, breaking the rope/],
      ["Item","Thieves' Tools",null,/opening a lock and disarming a trap/],
      ["Item","Potion of Healing",null,/liquid inside the vial as red/],
      ["Other rules","Disadvantage","Rules glossary",/keep the lower result/],
      ["Other rules","Concentration","Rules glossary",/cannot maintain two/],
      ["Other rules","Cover","Rules glossary",/low wall can shield/],
      ["Other rules","Difficult Terrain","Rules glossary",/costs 10 feet of movement/],
      ["Other rules","Temporary Hit Points","Rules glossary",/not the same thing as being healed/],
      ["Other rules","Prone [Condition]","Rules glossary",/to crawl or spend/],
      ["Other rules","Grappled [Condition]","Rules glossary",/does not mean helpless/],
      ["Other rules","Help [Action]","Rules glossary",/two distinct uses/],
      ["Other rules","Dodge [Action]","Rules glossary",/getting through the next exchange/],
      ["Other rules","Advantage","Rules glossary",/higher result/],
    ];
    for(const [type,name,group,expected] of remainingOverviewPilot){
      const results=await page.evaluate(async ({type,name,group})=>{
        const {rows}=await compendiumMatches({ed:"2024",type,query:name});
        const entries=rows.filter(r=>r.name===name&&(!group||r.group===group));
        const details=[];
        for(const r of entries){
          await r.open(null);
          const dialog=document.querySelector("#characterReference[open]");
          const tabs=[...dialog.querySelectorAll('[role="tab"]')].map(b=>b.textContent);
          /* read the Overview panel whichever tab opens first (spells open on Rules since 2026-12-07) */
          const overviewTab=[...dialog.querySelectorAll('[role="tab"]')].find(b=>b.textContent==="Overview");
          const current=overviewTab?document.getElementById(overviewTab.getAttribute("aria-controls")):dialog.querySelector('[role="tabpanel"]:not([hidden])');
          const opened=dialog.querySelector('[role="tab"][aria-selected="true"]')?.textContent||"";
          details.push({group:r.group,source:r.source,tabs,opened,lore:current?.textContent.trim()||"",progression:!!dialog.querySelector('.progression-table')});
          dialog.close();
        }
        return details;
      },{type,name,group});
      assert.equal(results.filter(row=>row.tabs.includes("Overview")&&expected.test(row.lore)).length,1,JSON.stringify({type,name,results}));
      assert.ok(results.some(row=>row.tabs.includes(type==="Subclass"?"Progression":"Rules")), name+" rules remain available");
      if(type==="Spell") assert.ok(results.filter(row=>row.tabs.includes("Overview")).every(row=>row.tabs[0]==="Rules"&&row.opened==="Rules"), name+": spells open on Rules, with Overview second (owner, 2026-12-07)");
      else assert.ok(results.filter(row=>row.tabs.includes("Overview")).every(row=>row.opened==="Overview"), name+": other kinds still open on Overview");
      if(type==="Item"&&name==="Potion of Healing") assert.ok(results.some(row=>!/SRD/.test(row.source)&&!row.tabs.includes("Overview")), "same-name DMG item does not inherit the equipment text");
    }
    assert.deepEqual(await page.evaluate(()=>[
      revisedCoreBookOverview("2014","Background","Sage",true),
      revisedCoreBookOverview("2024","Background","Sage",false),
      revisedCoreBookOverview("2014","Feat","Skilled",true),
      revisedCoreBookOverview("2024","Feat","Magic Initiate",false),
      revisedCoreBookOverview("2014","Spell","Fireball",true),
      revisedCoreBookOverview("2024","Spell","Shield",false),
      revisedCoreBookOverview("2014","Spell","Guidance",true),
      revisedCoreBookOverview("2024","Spell","Lesser Restoration",false),
      revisedCoreBookOverview("2014","Subclass","Fighter|Champion",true),
      revisedCoreBookOverview("2024","Subclass","Mage|Evoker",true),
      revisedCoreBookOverview("2024","Subclass","Wizard|Evoker",false)
    ]),Array(11).fill(null));
    const revisedUtilitySpells = await page.evaluate(async names => {
      const receipts = [];
      for (const name of names) for (const ed of ["2014", "2024"]) {
        const { rows } = await compendiumMatches({ ed, type: "Spell", query: name });
        for (const row of rows.filter(r => r.name === name)) {
          await row.open(null);
          const dialog = document.querySelector("#characterReference[open]");
          const tabs = [...dialog.querySelectorAll('[role="tab"]')];
          const overview = tabs.find(tab => tab.textContent === "Overview");
          /* spells open on Rules since 2026-12-07, so read the link from the Overview's own panel */
          const link = overview && document.getElementById(overview.getAttribute("aria-controls"))?.querySelector("a");
          const rules = tabs.find(tab => tab.textContent === "Rules");
          const href = link?.href || null;
          const label = link?.textContent || null;
          if (overview && rules) rules.click();
          const rulesOpen = !!rules && rules.getAttribute("aria-selected") === "true" &&
            !!dialog.querySelector('[role="tabpanel"]:not([hidden])');
          receipts.push({ name, ed, href, label, rulesOpen, overview: !!overview });
          dialog.close();
        }
      }
      return receipts;
    }, ["Counterspell", "Detect Magic", "Dispel Magic", "Feather Fall", "Fly", "Invisibility", "Mirror Image", "Misty Step"]);
    for (const name of ["Counterspell", "Detect Magic", "Dispel Magic", "Feather Fall", "Fly", "Invisibility", "Mirror Image", "Misty Step"]) {
      const legacy = revisedUtilitySpells.filter(r => r.name === name && r.ed === "2014");
      const revised = revisedUtilitySpells.filter(r => r.name === name && r.ed === "2024").filter(r => r.overview);
      assert.ok(legacy.length > 0 && legacy.every(r => !r.overview), name + " keeps legacy separate");
      assert.deepEqual(revised.map(r => [r.href, r.label, r.rulesOpen]), [
        ["https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#" + name.replaceAll(" ", ""),
          "2024 Basic Rules: " + name, true],
      ]);
    }
    console.log("PASS: eight revised spell Overviews match exact publisher links and retain Rules tabs");
    console.log("PASS: edition-matched book Overview tabs retain Wizard and Dwarf progression and Cat stat blocks");
    const warcraftSubclassAudit=await page.evaluate(()=>{
      const make=(cls,name,level)=>{
        const c=pcEnsure(generateCharacter({seed:"AZEROTH-SUBCLASS",ed:"2024",cls,subclass:name,level,race:"Human",bg:"Sage"}));
        c.scores.wis=16;pcRecompute(c);syncGrantedSpells(c);return c;
      };
      const fragments=["Ranger","Demon Hunter"].map(cls=>{
        const c=make(cls,"Demon Hunter",17),owner=demonHunterOwner(c);
        c.choices={"Demon Hunter specialization":["Havoc"]};syncGrantedSpells(c);
        const cap=pcResources(c).find(r=>r.key==="soulFragments").max;
        const f=c.feats.find(f=>f.f==="Illidari Knowledge"),sights=c.feats.filter(f=>f.f.includes("Spectral Sight")).map(f=>f.f);
        const a=actRun(c,"Soul Cleave","attack"),again=actRun(c,"Soul Cleave","attack");
        actRun(c,"Begin Demon Hunter turn","turn");
        const restored=actRun(c,"Regain Soul Fragment","kill");
        c.used.soulFragments=cap;const initiative=demonHunterInitiative(c);
        const jump=castOpts(c,spellOf("2024","Jump"),"2024").find(x=>x[0]==="soulFragment");
        const counter=castOpts(c,spellOf("2024","Counterspell"),"2024").find(x=>x[0]==="soulFragment");
        return {owner,cap,l:f.l,sights,dc:a.dc,expectedDC:8+c.prof+c.mods.wis,
          cleave:[a.expr,a.dtype,a.healPerFailedTarget,a.noneOnSave],again,restored,initiative,remaining:c.used.soulFragments,
          fragmentCast:[jump[3],counter[3]],havoc:c.prepared.some(p=>p.n==="Fel Rush")};
      });
      const aura=["Paladin","Death Knight"].map(cls=>{
        const c=make(cls,"Oath of the Ebon Blade",7);c.choices={Runeforging:["Frost"]};syncGrantedSpells(c);
        const f=pcFx(c),spells=["Death Grip","Chains of Ice","Frostscythe"].every(name=>c.prepared.some(p=>p.n===name));
        c.conds={stunned:true};
        return [[...f.res],spells,pcFx(c).res.has("cold")];
      });
      const guardian=["Barbarian","Shaman"].map(cls=>{
        const c=make(cls,"Path of the Spiritual Guardian",10);c.active={Rage:true};pcRecompute(c);
        const shield=actRun(c,"Spirit Shield (Spiritual Guardian)","confirm");
        const element=actRun(c,"Spiritual Protectors","cold");
        const consult=pcResources(c).find(r=>r.key==="consultSpirits");
        return [shield,element,consult.max,consult.recharge,c.prepared.some(p=>p.n==="Augury")];
      });
      const castActor=make("Ranger","Demon Hunter",11);PCS.roster.push(castActor);RC.id=castActor.id;renderRoster();renderRosterMain();
      return {fragments,aura,guardian,actor:castActor.id};
    });
    for(const [i,d] of warcraftSubclassAudit.fragments.entries()){
      assert.deepEqual([d.owner.cls,d.cap,d.l,d.sights],[i===0?"Ranger":"Demon Hunter",5,11,["Spectral Sight"]]);
      assert.deepEqual(d.cleave,["2d12+3","psychic",3,true]);assert.equal(d.dc,d.expectedDC);
      assert.match(d.again,/eligible/);assert.match(d.restored,/Recovered/);
      assert.deepEqual([d.initiative,d.remaining,d.fragmentCast,d.havoc],[true,4,[false,true],true]);
    }
    for(const a of warcraftSubclassAudit.aura)assert.deepEqual(a,[["cold","necrotic","psychic"],true,false]);
    for(const [shield,element,max,recharge,augury] of warcraftSubclassAudit.guardian){
      assert.match(shield,/3d6/);assert.match(element,/1d4.*Cold/);assert.deepEqual([max,recharge,augury],[1,"short",true]);
    }
    await page.evaluate(id=>castDialog(PCS.roster.find(c=>c.id===id),"2024","Counterspell",{prefer:"soulFragment"}),warcraftSubclassAudit.actor);
    assert.equal(await page.locator("#castSlot").inputValue(),"soulFragment");
    await page.locator("#actModal [data-castgo]").click();
    const fragmentCost=await page.evaluate(id=>{
      const c=PCS.roster.find(x=>x.id===id);return [c.used.soulFragments,c.used.slot3||0,c.rollLog.some(r=>r.label==="Cast Counterspell")];
    },warcraftSubclassAudit.actor);
    assert.deepEqual(fragmentCost,[2,0,true]);
    assert.equal(await page.locator("#actModal.open").count(),0);
    assert.match(await page.locator("#toast").textContent(),/Disrupt/);
    const starsAudit=await page.evaluate(()=>{
      const make=(ed,level,other={})=>{
        const name=ed==="2014"?"Circle of Stars":"Circle of the Stars";
        const c=pcEnsure(generateCharacter({seed:"STAR-DRUID-GRANTS",ed,cls:"Druid",level,subclass:name,race:"Human",bg:"Sage",...other}));
        c.scores.wis=14;pcInvUpgrade(c);pcRecompute(c);syncGrantedSpells(c);return c;
      };
      const pool=(c,key)=>pcResources(c).find(r=>r.key===key);
      const omenKey=subAblKey("Cosmic Omen"),mapKey="starMapGuidingBolt";
      const caps=["2014","2024"].map(ed=>{
        const c=make(ed,14);
        const grant=c.prepared.find(p=>p.n==="Guiding Bolt").sources.find(s=>s.feature==="Star Map");
        return [pool(c,mapKey).max,pool(c,omenKey).max,!!pool(c,"sub:star-map"),grant.ab,
          c.prepared.some(p=>p.n==="Guidance"&&p.sources?.some(s=>s.feature==="Star Map"))];
      });
      const source=subclassEntry("2014","Druid","Circle of Stars");
      const c=make("2014",14),early=actRun(c,"Cosmic Omen","omen"),random=Math.random;
      let omens,floor,life;
      try {
        Math.random=()=>0;
        const first=actRun(c,"Consult Star Map","consult"),forbidden=actRun(c,"Consult Star Map","consult");
        const use=actRun(c,"Cosmic Omen","omen"),spent=c.used[omenKey];
        pcRest(c,"short");const afterShort=[c.starsOmen,c.used[omenKey]];
        pcRest(c,"long");const afterLong=[c.starsOmen??null,c.used[omenKey]];
        Math.random=()=>0.2;
        const second=actRun(c,"Consult Star Map","consult"),weal=actRun(c,"Cosmic Omen","omen");
        omens={first,forbidden,use,spent,afterShort,afterLong,second,weal};
        Math.random=()=>0;
        actRun(c,"Starry Form","dragon");pcRecompute(c);
        floor=[rollD20(c,"INT",0,"check","int").keep,rollD20(c,"WIS",0,"check","wis").keep,
          rollD20(c,"concentration",0,"save","con",{conc:true}).keep,rollD20(c,"CON",0,"save","con").keep,
          rollD20(c,"WIS save",0,"save","wis").keep];
        const fx=pcFx(c),when=c.starryFormUntil,wild=c.used.wild;
        actRun(c,"Change constellation","chalice");pcRecompute(c);
        const heal=actRun(c,"Chalice healing","heal");
        const same=[c.starryFormUntil===when,c.used.wild===wild];
        actRun(c,"Change constellation","archer");pcRecompute(c);
        const arrow=c.attacks.find(a=>a.name==="Luminous Arrow");
        c.starryFormUntil=Date.now()-1;
        const expired=starryForm(c);
        pcRecompute(c);
        const cleared=!c.active["Starry Form"];
        pcRest(c,"long");actRun(c,"Starry Form","dragon");
        c.conds={stunned:true};pcRecompute(c);c.conds={};
        const stunned=!starryForm(c);
        life={fly:fx.fly,res:[...fx.res],same,heal:heal.amount,kind:heal.kind,arrow:[arrow.die,arrow.hit,c.prof+c.mods.wis],expired,cleared,stunned};
      }finally{Math.random=random;}
      c.used={starMapGuidingBolt:2,"sub:star-map":1};pcRecompute(c);pcRecompute(c);
      const migrated=[c.used.starMapGuidingBolt,!!c.used["sub:star-map"]];
      const canCast=castOpts(c,spellOf("2014","Guiding Bolt"),"2014").some(([id,,,disabled])=>id===mapKey&&!disabled);
      c.subclass="Circle of the Land";pcSubSync(c);pcRecompute(c);syncGrantedSpells(c);
      const cleared=!pool(c,mapKey)&&!pool(c,omenKey)&&!c.starsOmen;
      const ready=[starDruidLevel(make("2014",1)),starDruidLevel(make("2024",2)),starDruidLevel(make("2024",3))];
      return {caps,source:source.featureSourceReview.primaryVerified,early,omens,floor,life,migrated,canCast,cleared,ready};
    });
    assert.deepEqual(starsAudit.caps,[[5,5,false,"wis",true],[2,2,false,"wis",true]]);
    assert.equal(starsAudit.source,true);assert.match(starsAudit.early,/No eligible/);
    assert.match(starsAudit.omens.first,/Woe/);assert.equal(starsAudit.omens.forbidden,"");
    assert.match(starsAudit.omens.use,/Subtract/);assert.match(starsAudit.omens.second,/Weal/);assert.match(starsAudit.omens.weal,/Add/);
    assert.deepEqual([starsAudit.omens.spent,starsAudit.omens.afterShort,starsAudit.omens.afterLong],[1,["woe",1],[null,0]]);
    assert.deepEqual(starsAudit.floor,[10,10,10,1,1]);
    assert.deepEqual([starsAudit.life.fly,starsAudit.life.res,starsAudit.life.same,starsAudit.life.heal,starsAudit.life.kind],[20,["bludgeoning","piercing","slashing"],[true,true],4,"heal"]);
    assert.equal(starsAudit.life.arrow[0],"2d8");assert.equal(starsAudit.life.arrow[1],starsAudit.life.arrow[2]);
    assert.deepEqual([starsAudit.life.expired,starsAudit.life.cleared,starsAudit.life.stunned,starsAudit.migrated,starsAudit.canCast,starsAudit.cleared,starsAudit.ready],["",true,true,[3,false],true,true,[0,0,3]]);
    const starMapActor=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"STAR-MAP-CAST",ed:"2024",cls:"Druid",level:3,subclass:"Circle of the Stars",race:"Human",bg:"Sage"}));
      PCS.roster.push(c);RC.id=c.id;renderRoster();renderRosterMain();
      return c.id;
    });
    await page.locator('[data-act="Star Map"]').click();
    assert.equal(await page.locator("#castSlot").inputValue(),"starMapGuidingBolt");
    await page.locator("#actModal [data-castgo]").click();
    const castFromMap=await page.evaluate(id=>{
      const c=PCS.roster.find(x=>x.id===id);
      return [c.used.starMapGuidingBolt,c.used.slot1||0,c.rollLog.some(r=>r.label==="Cast Guiding Bolt")];
    },starMapActor);
    assert.deepEqual(castFromMap,[1,0,true]);
    await page.locator("#actModal [data-actclose]").last().click();
    const printingChoices=await page.evaluate(()=>{
      const id="reference-ggr-druid-circle-of-spores",name="Circle of Spores";
      const opts={seed:"SOURCE-CHOICE",ed:"2014",cls:"Druid",level:6,subclass:name,race:"Human",bg:"Sage"};
      const base=pcEnsure(generateCharacter(opts));
      const defaults=base.feats.find(f=>f.f==="Symbiotic Entity").subSource;
      const source=()=>rosterCur().feats.find(f=>f.f==="Symbiotic Entity").subSource;
      PCS.roster.push(base);RC.id=base.id;renderRoster();renderRosterMain();
      const imported={report:{matched:[],differ:[]},opts:{},homebrew:[]};
      impSubclass("2014","Druid","Circle of Spores [GGR]",null,imported);
      const exact=generateCharacter({...opts,subclassPrints:imported.opts.subclassPrints});
      const guard=generateCharacter({...opts,ed:"2024",subclassPrints:{Druid:id}});
      const multiclass=pcEnsure(generateCharacter({...opts,cls:"Fighter",subclass:"none",level:1,multi:[{cls:"Druid",lv:6,subclass:name}],subclassPrints:{Druid:id}}));
      const multiFeature=multiclass.feats.find(f=>f.f==="Symbiotic Entity");
      const invalid=generateCharacter({...opts,subclassPrints:{Druid:"reference-ggr-cleric-order-domain"}});
      return {id,defaults,current:source(),exact:exact.feats.find(f=>f.f==="Symbiotic Entity").subSource,
        selection:imported.opts.subclassPrints?.Druid,wrongEdition:guard.subclassPrints?.Druid??null,
        multi:[multiFeature.mc,multiFeature.subSource],invalid:invalid.subclassPrints?.Druid??null};
    });
    assert.deepEqual([printingChoices.defaults,printingChoices.current,printingChoices.exact,printingChoices.selection,printingChoices.wrongEdition,printingChoices.multi,printingChoices.invalid],
      ["tce","tce","ggr",printingChoices.id,null,["Druid","ggr"],null]);
    const printingPicker=page.locator('[data-subclass-print="Druid"]');
    await printingPicker.selectOption(printingChoices.id);
    const printingSaved=await page.evaluate(()=>{
      const current=rosterCur(),sym=current.feats.find(f=>f.f==="Symbiotic Entity");
      const stored=JSON.parse(localStorage.getItem(PC_KEY)).roster.find(c=>c.id===current.id);
      pcLevelTo(current,8);pcSubSync(current);
      return [sym.subSource,featDesc(sym.f,current,sym),stored.subclassPrints.Druid,current.feats.find(f=>f.f===sym.f).subSource];
    });
    assert.equal(printingSaved[0],"ggr");assert.match(printingSaved[1],/Poison damage/i);assert.equal(printingSaved[2],printingChoices.id);assert.equal(printingSaved[3],"ggr");
    await printingPicker.selectOption("");
    assert.equal(await page.evaluate(()=>rosterCur().feats.find(f=>f.f==="Symbiotic Entity").subSource),"tce");
    const sporesAudit=await page.evaluate(()=>{
      const c=rosterCur(),d=eqGear("2014","Dagger");c.inv=[{id:"spore-dagger",ref:d.id,n:d.n,qty:1,eq:true}];
      pcLevelTo(c,10);pcRecompute(c);const ordinary=actRun(c,"Halo of Spores").expr;
      /* QA (2026-11-28): the Abilities list says the damage, not just how to confirm it */
      const haloText=(pcAbilities(c).find(x=>x.name==="Halo of Spores")||{}).text||"";
      actRun(c,"Symbiotic Entity","take");const tasha=[c.hpTemp,pcAttacks(c)[0].extra[0],actRun(c,"Halo of Spores").expr];
      actRun(c,"Spreading Spores");const spread=actRun(c,"Spreading Spores damage").expr,haloBlocked=actRun(c,"Halo of Spores")==="";
      setSubclassPrinting(c,"Druid","reference-ggr-druid-circle-of-spores");const cleared=!sporesActive(c)&&!c.active["Spreading Spores"];
      actRun(c,"Symbiotic Entity","take");const ravnica=pcAttacks(c)[0].extra[0];
      actApply("pc:"+c.id,40,"damage");const ended=!sporesActive(c)&&!c.active["Symbiotic Entity"];
      return {ordinary,haloSays:/1d8 necrotic/.test(haloText)&&/DC \d+/.test(haloText),tasha,spread,haloBlocked,cleared,ravnica,ended,spent:c.used.wild};
    });
    assert.deepEqual(sporesAudit,{ordinary:"1d8",haloSays:true,tasha:[40,"1d6 necrotic (Symbiotic Entity)","2d8"],spread:"2d8",haloBlocked:true,cleared:true,ravnica:"1d6 poison (Symbiotic Entity)",ended:true,spent:2});
    const monkSubclassAudit=await page.evaluate(()=>{
      const make=(subclass)=>pcEnsure(generateCharacter({seed:"MONK-SUBCLASS",ed:"2014",cls:"Monk",level:17,subclass,race:"Human",bg:"Sage"}));
      const d=make("Way of the Ascendant Dragon"); d.used={};d.active={};
      const pools=legacyMonkPools(d).map(r=>[r.key,r.max]);
      actRun(d,"Breath of the Dragon","fire:cone:normal");const first=[d.used.dragonBreath||0,d.used.ki||0];
      d.used.dragonBreath=d.prof;actRun(d,"Breath of the Dragon","fire:cone:augmented");const paid=d.used.ki||0;
      actRun(d,"Aspect of the Wyrm","fire");const aura=!!d.active["Aspect of the Wyrm"];
      actRun(d,"Explosive Fury (Wyrm)","fire");const pending=!!d.dragonFuryPending;const again=actRun(d,"Explosive Fury (Wyrm)","fire");
      actRun(d,"Aspect of the Wyrm");actRun(d,"Aspect of the Wyrm","fear");const auraPaid=d.used.ki||0;
      actRun(d,"Draconic Presence","persuasion");actRun(d,"Draconic Presence","failure");const failed=d.used.dragonPresence||0;
      actRun(d,"Draconic Presence","persuasion");actRun(d,"Draconic Presence","success");const succeeded=d.used.dragonPresence||0;
      pcRest(d,"long");const restored=[d.used.ki||0,d.used.dragonBreath||0,d.used.dragonAura||0,d.used.dragonPresence||0];
      const sun=make("Way of the Sun Soul");sun.used={};actRun(sun,"Searing Arc Strike","2");actRun(sun,"Searing Sunburst","3");const sunPaid=sun.used.ki||0;
      return {pools,prof:d.prof,first,paid,aura,pending,again,auraPaid,failed,succeeded,restored,sunPaid};
    });
    assert.deepEqual(monkSubclassAudit.pools,[["dragonPresence",1],["dragonBreath",monkSubclassAudit.prof],["dragonWings",monkSubclassAudit.prof],["dragonAura",1]]);
    assert.deepEqual(monkSubclassAudit.first,[1,0]);assert.equal(monkSubclassAudit.paid,3);assert.equal(monkSubclassAudit.aura,true);assert.equal(monkSubclassAudit.pending,false);assert.match(monkSubclassAudit.again,/eligible|unavailable/i);
    assert.equal(monkSubclassAudit.auraPaid,6);assert.deepEqual([monkSubclassAudit.failed,monkSubclassAudit.succeeded],[0,1]);assert.deepEqual(monkSubclassAudit.restored,[0,0,0,0]);assert.equal(monkSubclassAudit.sunPaid,5);
    const subclassPassiveAudit=await page.evaluate(()=>{
      const make=(ed,cls,level,subclass)=>pcEnsure(generateCharacter({seed:"PASSIVE-SUB",ed,cls,level,subclass,race:"Human",bg:"Sage"}));
      const old=make("2014","Druid",14,"Circle of the Land");old.active={};old.used={};actRun(old,"Nature's Sanctuary");const passive=!old.active["Nature's Sanctuary"]&&!old.used.wild;
      const cleric=make("2014","Cleric",1,"Order Domain");cleric.choices={"Order Bonus Proficiency":["Persuasion"]};cleric.skills.find(s=>s.s==="Persuasion").p=false;pcRecompute(cleric);const granted=cleric.skills.find(s=>s.s==="Persuasion").orderGranted;cleric.subclass="Life Domain";pcSubSync(cleric);pcRecompute(cleric);const removed=!cleric.skills.find(s=>s.s==="Persuasion").p;
      const fighter=make("2014","Fighter",7,"Purple Dragon Knight (Banneret)");const persuasion=fighter.skills.find(s=>s.s==="Persuasion");persuasion.p=false;persuasion.x=false;pcRecompute(fighter);const newSkill=[persuasion.p,persuasion.x,persuasion.envoyGranted];pcRecompute(fighter);
      fighter.subclass="Champion";pcSubSync(fighter);pcRecompute(fighter);
      return {passive,granted,removed,newSkill,removedEnvoy:[persuasion.p,persuasion.x]};
    });
    assert.deepEqual([subclassPassiveAudit.passive,subclassPassiveAudit.granted,subclassPassiveAudit.removed],[true,true,true]);
    assert.deepEqual(subclassPassiveAudit.newSkill,[true,true,true]);assert.deepEqual(subclassPassiveAudit.removedEnvoy,[false,false]);
    const choiceGrantAudit=await page.evaluate(()=>{
      const make=(ed,cls,level,subclass)=>pcEnsure(generateCharacter({seed:"CHOICE-GRANTS",ed,cls,level,subclass,race:"Human",bg:"Sage"}));
      const peace=make("2014","Cleric",1,"Peace Domain"),p=peace.skills.find(s=>s.s==="Insight");p.p=false;p.x=false;peace.choices={"Implement of Peace":["Insight"]};pcRecompute(peace);const peaceGranted=p.p&&p.peaceGranted;peace.subclass="Life Domain";pcSubSync(peace);pcRecompute(peace);const peaceRemoved=!p.p&&!p.peaceGranted;
      const fey=[];
      for(const ed of ["2014","2024"]){const c=make(ed,"Ranger",3,"Fey Wanderer"),p=c.skills.find(s=>s.s==="Persuasion");p.p=false;p.x=false;c.scores.wis=8;c.choices={"Otherworldly Glamour":["Persuasion"]};pcRecompute(c);fey.push([p.p,!!p.glamourGranted,p.v-c.mods.cha-c.prof]);c.subclass="Hunter";pcSubSync(c);pcRecompute(c);fey.push([p.p,!!p.glamourGranted]);}
      const archer=make("2014","Fighter",3,"Arcane Archer"),skill=archer.skills.find(s=>s.s==="Nature");skill.p=false;skill.x=false;archer.choices={"Arcane Archer Lore":["Druidcraft"],"Arcane Archer Skill":["Nature"]};syncGrantedSpells(archer);pcRecompute(archer);const arch=[skill.p,!!skill.archerGranted,archer.prepared.some(p=>p.n==="Druidcraft"&&p.sources?.some(s=>s.feature==="Arcane Archer Lore"))];archer.subclass="Champion";pcSubSync(archer);syncGrantedSpells(archer);pcRecompute(archer);
      const arcana=make("2014","Cleric",17,"Arcana Domain");arcana.choices={};const keys=[6,7,8,9].map(n=>"Arcane Mastery "+n);for(const key of keys)arcana.choices[key]=[CHOICES[key].opts(arcana)[0][0]];syncGrantedSpells(arcana);const mastery=arcana.prepared.filter(p=>p.sources?.some(s=>s.feature==="Arcane Mastery")).map(p=>p.l).sort((a,b)=>a-b);arcana.level=16;syncGrantedSpells(arcana);const masteryRemoved=!arcana.prepared.some(p=>p.sources?.some(s=>s.feature==="Arcane Mastery"));
      return {peaceGranted,peaceRemoved,fey,arch,archRemoved:!skill.p&&!archer.prepared.some(p=>p.sources?.some(s=>s.feature==="Arcane Archer Lore")),mastery,masteryRemoved};
    });
    assert.deepEqual(choiceGrantAudit,{peaceGranted:true,peaceRemoved:true,fey:[[true,true,1],[false,false],[true,true,1],[false,false]],arch:[true,true,true],archRemoved:true,mastery:[6,7,8,9],masteryRemoved:true});
    const feyCastAudit=await page.evaluate(()=>{
      const make=(ed,cls,level,subclass)=>pcEnsure(generateCharacter({seed:"FEY-CAST",ed,cls,level,subclass,race:"Human",bg:"Sage"}));
      const out=[];
      for(const ed of ["2014","2024"]){
        const c=make(ed,"Ranger",15,"Fey Wanderer");c.scores.wis=8;pcRecompute(c);syncGrantedSpells(c);
        const key=subAblKey("Misty Wanderer"),summon=subAblKey("Fey Reinforcements"),sp=spellOf(ed,"Misty Step");
        const resources=pcResources(c);out.push([resources.filter(r=>r.key===key).length,resources.find(r=>r.key===key)?.max,resources.find(r=>r.key===summon)?.max,castOpts(c,sp,ed).some(o=>o[0]===key&&!o[3]),feySummonOption(c,{n:"Summon Fey"},ed)]);
        c.used={...c.used,[key]:1};out.push(castOpts(c,sp,ed).some(o=>o[0]===key&&o[3]));
        c.scores.wis=18;pcRecompute(c);out.push(pcResources(c).find(r=>r.key===key)?.max);
        c.subclass="Hunter";pcSubSync(c);syncGrantedSpells(c);out.push(!pcResources(c).some(r=>r.key===key||r.key===summon));
      }
      const a=make("2024","Warlock",6,"Archfey Patron");a.scores.cha=18;pcRecompute(a);syncGrantedSpells(a);const key=subAblKey("Steps of the Fey"),r=pcResources(a).filter(r=>r.key===key);
      const celestial=make("2024","Warlock",6,"Celestial Patron");celestial.scores.cha=16;pcRecompute(celestial);celestial.used={};const hk=subAblKey("Healing Light");const opts=actChoices(celestial,ACT["Healing Light"]).map(x=>x[0]);const result=actRun(celestial,"Healing Light","3");const blocked=actRun(celestial,"Healing Light","4");return {out,arch:[r.length,r[0]?.max,feyTeleportOptions(a,{n:"Misty Step"}).length],heal:[opts,celestial.used[hk],result?.amount>=3&&result?.amount<=18,typeof blocked==="string"]};
    });
    assert.deepEqual(feyCastAudit.out,[[1,1,1,true,true],true,4,true,[1,1,1,true,true],true,4,true]);assert.deepEqual(feyCastAudit.arch,[1,4,1]);assert.deepEqual(feyCastAudit.heal,[["1","2","3"],3,true,true]);
    const glamourAudit=await page.evaluate(()=>{
      const make=(ed,cls,level,subclass)=>pcEnsure(generateCharacter({seed:"GLAMOUR",ed,cls,level,subclass,race:"Human",bg:"Sage"}));
      const c=make("2024","Bard",8,"College of Glamour");syncGrantedSpells(c);
      const grants=c.prepared.filter(p=>p.sources?.some(s=>["Beguiling Magic","Mantle of Majesty"].includes(s.feature))).map(p=>p.n).sort();
      const beg=subAblKey("Beguiling Magic"),majesty=subAblKey("Mantle of Majesty");c.used={ [beg]:1,[majesty]:1 };
      const recover=actRun(c,"Restore Beguiling Magic"),already=actRun(c,"Restore Beguiling Magic");
      const invalid=restoreSubclassUse(c,"Restore Mantle of Majesty","slot2");const legal=subclassRecoverySlots(c,"Restore Mantle of Majesty").map(x=>x[0]);
      const restored=actRun(c,"Restore Mantle of Majesty","slot4");
      const w=make("2024","Wizard",10,"Abjurer");syncGrantedSpells(w);const abj=w.prepared.filter(p=>p.sources?.some(s=>s.feature==="Spell Breaker")).map(p=>p.n).sort();w.level=9;syncGrantedSpells(w);
      return {grants,beg:c.used[beg],bardic:c.used.bardic,already,invalid,legal,majesty:c.used[majesty],slot4:c.used.slot4,abj,removed:!w.prepared.some(p=>p.sources?.some(s=>s.feature==="Spell Breaker"))};
    });
    assert.deepEqual(glamourAudit.grants,["Charm Person","Command","Mirror Image"]);assert.deepEqual([glamourAudit.beg,glamourAudit.bardic,glamourAudit.majesty,glamourAudit.slot4],[0,1,0,1]);assert.match(glamourAudit.already,/already available/);assert.match(glamourAudit.invalid,/Not enough/);assert.deepEqual(glamourAudit.legal,["slot3","slot4"]);assert.deepEqual(glamourAudit.abj,["Counterspell","Dispel Magic"]);assert.equal(glamourAudit.removed,true);
    const wizardSubclassAudit=await page.evaluate(()=>{
      const make=(ed,cls,level,subclass)=>pcEnsure(generateCharacter({seed:"WIZSUB",ed,cls,level,subclass,race:"Human",bg:"Sage"}));
      const out=[];
      for(const ed of ["2014","2024"]){
        const c=make(ed,"Wizard",14,ed==="2014"?"School of Divination":"Diviner");
        pcRest(c,"long");const dice=portentDice(c).map(d=>d.value);const first=usePortent(c,"0");const blocked=usePortent(c,"1");
        usePortent(c,"next");usePortent(c,"1");const spent=portentDice(c).filter(d=>d.spent).length;
        pcRest(c,"short");const kept=portentDice(c).filter(d=>d.spent).length;pcRest(c,"long");out.push([dice.length,dice.every(d=>d>=1&&d<=20),spent,kept,portentDice(c).filter(d=>d.spent).length,blocked.includes("unavailable")]);
        const w=make(ed,"Wizard",10,ed==="2014"?"School of Abjuration":"Abjurer");w.scores.int=16;pcRecompute(w);
        const sp={l:1,s:"Abjuration"};arcaneWardOnCast(w,sp,"slot1",1);const max=arcaneWardHP(w);const hit=arcaneWardAbsorb(w,8);
        arcaneWardOnCast(w,sp,"slot2",2);const hp=arcaneWardHP(w);const proj=projectedWardUse(w,"2");
        const options=arcaneWardRechargeOptions(w);const free=arcaneWardOnCast(w,sp,"ritual",1);pcRest(w,"long");
        out.push([max,hit.absorbed,hit.left,hp,!!proj,options.length>0,!!free,!arcaneWardExists(w)]);
      }
      const g=make("2024","Bard",6,"College of Glamour");const key=subAblKey("Mantle of Majesty");g.used={};g.conc={spell:"Bless"};const start=majestyCast(g,"majestyStart");const repeat=majestyCast(g,"majestyRepeat");const spent=g.used[key];delete g.conc;const unavailable=majestyCast(g,"majestyStart")===null;pcRest(g,"long");
      return {out,majesty:[!!start,!!repeat,spent,unavailable,majestyCastOptions(g,{n:"Command"})[0]?.[0]]};
    });
    assert.deepEqual(wizardSubclassAudit.out,[[3,true,2,2,0,true],[23,8,0,19,true,false,true,true],[3,true,2,2,0,true],[23,8,0,19,true,true,false,true]]);
    assert.deepEqual(wizardSubclassAudit.majesty,[true,true,1,true,"majestyStart"]);
    const wizardRecoveryAudit=await page.evaluate(()=>{
      const make=(ed,cls,level,subclass)=>pcEnsure(generateCharacter({seed:"WIZREC",ed,cls,level,subclass,race:"Human",bg:"Sage"}));
      const result=[];
      for(const ed of ["2014","2024"]){
        const d=make(ed,"Wizard",13,ed==="2014"?"School of Divination":"Diviner");d.used={slot1:1,slot3:1,slot5:1,slot6:1};const sp={s:"Divination",l:3};
        const keys=expertDivinationOptions(d,sp,"slot6",6).map(x=>x[0]);const invalid=expertDivinationRecover(d,sp,"slot6",6,"slot6");const good=expertDivinationRecover(d,sp,"slot6",6,"slot5");
        result.push([keys,invalid,!!good,d.used.slot5,d.used.slot6,expertDivinationOptions(d,sp,"ritual",3).length]);
      }
      const w=make("2024","Wizard",10,"Abjurer");w.used={slot3:1};const sp={n:"Counterspell"};const record=spellBreakerRecord(w,sp,"slot3");const refund=spellBreakerResolve(w,"failed");const repeat=spellBreakerResolve(w,"failed");w.used.slot3=1;spellBreakerRecord(w,sp,"slot3");const stopped=spellBreakerResolve(w,"stopped");return {result,refund:[record,!!refund,repeat,!!stopped,w.used.slot3]};
    });
    assert.deepEqual(wizardRecoveryAudit.result,[[["slot1","slot3","slot5"],"",true,0,1,0],[["slot1","slot3","slot5"],"",true,0,1,0]]);
    assert.deepEqual(wizardRecoveryAudit.refund,[true,true,"No eligible Spell Breaker casting.",true,1]);
    const coreSpeciesAudit=await page.evaluate(()=>{
      const make=(race,sub,level=5,ed="2024")=>pcEnsure(generateCharacter({seed:"SPECIES-P3",ed,cls:"Fighter",level,race,sub,bg:"Sage"}));
      const orc=make("Orc",null),adren=pcResources(orc).find(r=>r.key==="adren");orc.used={adren:1};pcRest(orc,"short");const orcRest=orc.used.adren;
      orc.hpCur=orc.hp;const rejected=actRun(orc,"Relentless Endurance","confirm");const spentBefore=orc.used.relent||0;orc.hpCur=0;orc.death={s:0,f:0};orc.conds={unconscious:true};orc.condAuto=true;actRun(orc,"Relentless Endurance","confirm");
      const dwarf=make("Dwarf",null);dwarf.used={};actRun(dwarf,"Stonecunning");const stone=[dwarf.used.stonecunning,!!dwarf.active.Stonecunning];pcRest(dwarf,"short");stone.push(dwarf.used.stonecunning,!dwarf.active.Stonecunning);pcRest(dwarf,"long");stone.push(dwarf.used.stonecunning);
      actRun(dwarf,"Stonecunning");
      if(!speciesFormActive(dwarf,"Stonecunning")||!pcFx(dwarf).notes.some(n=>n.includes("60 ft Tremorsense")))throw Error("Stonecunning did not activate");
      dwarf.speciesFormUntil=Date.now()-1;syncSpeciesForm(dwarf);
      if(dwarf.active.Stonecunning||dwarf.used.stonecunning!==1)throw Error("Stonecunning did not expire or refunded the charge");
      const giants=Object.keys(GIANT_BOONS).map(sub=>{const c=make("Goliath",sub);c.used={};const b=giantBoon(c);const result=actRun(c,"Giant Ancestry");return [b?.name,c.used.giant,typeof result==="object"?result.kind:!!result];});
      const human=make("Human",null);pcRest(human,"long");const h1=human.heroicInspiration;actRun(human,"Heroic Inspiration");const h2=!!human.heroicInspiration;pcRest(human,"short");const h3=!!human.heroicInspiration;pcRest(human,"long");
      return {adren:[adren?.max,adren?.recharge,orcRest],relent:[!!rejected,spentBefore,orc.hpCur,orc.used.relent,!orc.conds.unconscious],stone,giants,human:[h1,h2,h3,human.heroicInspiration]};
    });
    assert.deepEqual(coreSpeciesAudit.adren,[3,"short",0]);assert.deepEqual(coreSpeciesAudit.relent,[true,0,1,1,true]);assert.deepEqual(coreSpeciesAudit.stone,[1,true,1,true,0]);assert.deepEqual(coreSpeciesAudit.giants,[["Cloud's Jaunt",1,true],["Fire's Burn",1,"damage"],["Frost's Chill",1,"damage"],["Hill's Tumble",1,true],["Stone's Endurance",1,true],["Storm's Thunder",1,"damage"]]);assert.deepEqual(coreSpeciesAudit.human,[true,false,false,true]);
    const speciesForms=await page.evaluate(()=>{
      const make=(ed,race,sub,level,multi)=>pcEnsure(generateCharacter({seed:"SPECIES-FORMS",ed,race,sub,level,multi,cls:"Fighter",bg:"Sage"}));
      const dragon=make("2024","Dragonborn","Green",2,[{cls:"Wizard",lv:3}]);
      dragon.scores.con=8;pcRecompute(dragon);
      const revised=actRun(dragon,"Breath Weapon","line"), shape=revised.desc;
      const breathSummary=dragon.extras.find(s=>s.startsWith("Breath Weapon"));
      actRun(dragon,"Draconic Flight");
      const fly=pcSpeed(dragon).other.includes("Fly 30 ft");
      dragon.conds={stunned:true};pcRecompute(dragon);delete dragon.conds.stunned;
      const ended=!pcSpeed(dragon).other.some(s=>s.startsWith("Fly"));
      const blocked=actRun(dragon,"Draconic Flight");
      pcRest(dragon,"short");const short=[dragon.used.dflight,dragon.used.breath];
      pcRest(dragon,"long");const long=[dragon.used.dflight,dragon.used.breath];
      const legacy=make("2014","Dragonborn","Green",3,[{cls:"Wizard",lv:3}]);
      const old=actRun(legacy,"Breath Weapon","ancestry");pcRest(legacy,"short");
      const giant=make("2024","Goliath","Cloud Giant",5),carry=pcLoad(giant).cap;
      const rejected=actRun(giant,"Large Form","not-enough-room"), untouched=giant.used.large||0;
      actRun(giant,"Large Form","room");
      const large=[pcSpeed(giant).speed,pcLoad(giant).cap/carry,rollState(giant,"check","str").adv.includes("Large Form"),rollState(giant,"save","str").adv.includes("Large Form")];
      giant.speciesFormUntil=Date.now()-1;
      const expired=[pcSpeed(giant).speed,pcLoad(giant).cap/carry,rollState(giant,"check","str").adv.includes("Large Form")];
      const under=make("2024","Dragonborn","Black",4),noFlight=!pcAbilities(under).some(a=>a.name==="Draconic Flight");
      const matrix=Object.entries(DRAGON_ANCESTRY).flatMap(([ancestry,spec])=>["2014","2024"].map(ed=>{
        const tiers=ed==="2024"?[1,5,11,17]:[1,6,11,16];
        return tiers.every((level,index)=>{
          const c=make(ed,"Dragonborn",ancestry,level),breath=characterDragonBreath(c);
          const dice=ed==="2024"?`${index+1}d10`:`${index+2}d6`;
          return breath.type===spec.type&&breath.dice===dice&&breath.save===(ed==="2024"?"DEX":spec.save)&&c.res.includes(spec.type);
        });
      }));
      return {revised:[revised.expr,revised.save,revised.dc,revised.dtype],shape,breathSummary,fly,ended,blocked,short,long,
        legacy:[old.expr,old.save,old.dtype,legacy.used.breath],rejected,untouched,large,expired,noFlight,matrix};
    });
    assert.deepEqual(speciesForms.revised,["2d10","dex",10,"Poison"]);assert.match(speciesForms.shape,/30 ft line, 5 ft wide/);
    assert.match(speciesForms.breathSummary,/2d10 poison damage · DEX save DC 10/);
    assert.deepEqual([speciesForms.fly,speciesForms.ended,speciesForms.noFlight],[true,true,true]);assert.match(speciesForms.blocked,/Not enough/);
    assert.deepEqual(speciesForms.short,[1,1]);assert.deepEqual(speciesForms.long,[0,0]);assert.deepEqual(speciesForms.legacy,["3d6","con","Poison",0]);
    assert.match(speciesForms.rejected,/unavailable/);assert.equal(speciesForms.untouched,0);
    assert.deepEqual(speciesForms.large,[45,2,true,false]);assert.deepEqual(speciesForms.expired,[35,1,false]);
    assert.deepEqual(speciesForms.matrix,Array(20).fill(true));
    const expansion = await page.evaluate(() => {
      const subclasses = hbBook("subclass").filter(x => ["tce", "xge"].includes(x.src));
      const armorer = generateCharacter({ seed: "ARMOR", ed: "2014", cls: "Artificer", subclass: "Armorer", level: 5 });
      const fighter = generateCharacter({ seed: "RUNES", ed: "2014", cls: "Fighter", subclass: "Rune Knight", level: 7 });
      const rogue = generateCharacter({ seed: "SCOUT", ed: "2014", cls: "Fighter", level: 5,
        multi: [{ cls: "Rogue", lv: 3, subclass: "Scout" }] });
      const hasSources = (sub, books) => subclassList("2014", "Rogue", src => !src || books.includes(src))
        .some(([name]) => name === sub);
      return {
        counts: ["tce", "xge"].map(src => subclasses.filter(x => x.src === src).length),
        allDescribed: subclasses.every(x => x.features.length && x.features.every(f => f.d && !f.d.includes("See the source book"))),
        armorerSlots: armorer.spell.slots,
        artificerCanPrepare: pcSpellPool(armorer, "2014").some(s => s.n === "Cure Wounds"),
        armorerSummary: progressionRows("2014", "subclass", "Artificer", "Armorer")[2].find(([name]) => name === "Armor Model")[1],
        runeOptions: CHOICES["Rune Carver"].opts(fighter).map(([id]) => id),
        runeLimit: CHOICES["Rune Carver"].n(fighter),
        scoutFeature: rogue.feats.some(f => f.mcsub === "Scout" && f.f === "Skirmisher"),
        reprintSources: [hasSources("Swashbuckler", ["scag"]), hasSources("Swashbuckler", ["xge"])],
        revisedArtificer: classList("2024").includes("Artificer"),
        revisedFeature: classData("2024", "Artificer").f[2][0],
        legacyFeature: classData("2014", "Artificer").f[2][0],
      };
    });
    assert.deepEqual(expansion, {
      counts: [30, 31],
      allDescribed: true,
      armorerSlots: [4, 2],
      artificerCanPrepare: true,
      armorerSummary: "Choose Guardian or Infiltrator when customizing the suit. You gain its benefits while wearing it and can use Intelligence in place of Strength or Dexterity for the model weapon’s attack and damage rolls. To change models, finish a short or long rest with Smith’s Tools in hand.",
      runeOptions: ["Cloud", "Fire", "Frost", "Stone", "Hill", "Storm"],
      runeLimit: 3,
      scoutFeature: true,
      reprintSources: [true, true],
      revisedArtificer: true,
      revisedFeature: "Replicate Magic Item",
      legacyFeature: "Infuse Item",
    });
    const runeKnight=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"INSCRIBED",ed:"2014",cls:"Fighter",subclass:"Rune Knight",level:18}));
      c.inv=["helm","sword","shield","ring","cloak"].map(id=>({id,n:id,qty:1,eq:true}));
      c.choices={"Rune Carver":["Cloud","Fire","Frost","Hill","Storm"]};
      c.used={};
      const inscribe=(name,item)=>actRun(c,"Rune Carver inscriptions",JSON.stringify([name,item]));
      inscribe("Cloud","cloak");
      const occupied=inscribe("Fire","cloak");
      inscribe("Fire","sword");inscribe("Frost","helm");inscribe("Hill","shield");inscribe("Storm","ring");
      const proficiencies=profInfo(c);
      const limit=pcResources(c).find(r=>r.key==="runeKnightFire").max;
      const cloud=rollState(c,"check","cha",{skill:"Deception"}).adv.includes("Cloud Rune");
      const fire=actRun(c,"Invoke Fire Rune","critical");
      actRun(c,"Invoke Frost Rune","invoke");actRun(c,"Invoke Hill Rune","invoke");actRun(c,"Invoke Storm Rune","invoke");
      c.conds={stunned:true};pcRecompute(c);delete c.conds.stunned;
      const stormEnded=!pcAbilities(c).some(a=>a.name==="Storm Rune foresight");
      actRun(c,"Giant's Might","huge");
      const huge=rcActiveHTML(c).includes("Huge, with 5 feet of extra reach");
      const strength=rollState(c,"save","str"),constitution=rollState(c,"check","con");
      const resistance=[...pcFx(c).res];
      const hit=actRun(c,"Giant’s Might damage","hit");
      const sameTurn=actRun(c,"Giant’s Might damage","hit");
      actRun(c,"Begin Giant’s Might turn","next");
      const crit=actRun(c,"Giant’s Might damage","critical");
      actRun(c,"Runic Shield","hit");
      const shield=c.rollLog[0].label;
      c.inv.find(i=>i.id==="cloak").eq=false;
      const unequipped=!rollState(c,"check","cha",{skill:"Deception"}).adv.includes("Cloud Rune");
      const stored=JSON.parse(JSON.stringify(c));pcRecompute(stored);
      const persisted=stored.runeKnightInscriptions.Fire==="sword"&&runeKnightEffect(stored,"might")?.size==="huge";
      pcRest(c,"short");
      const short=[c.used.runeKnightFire,c.used.runeKnightMight,c.used.runeKnightShield,!!c.runeKnightInscriptions,!runeKnightEffect(c,"might")];
      pcRest(c,"long");
      const long=[c.used.runeKnightMight,c.used.runeKnightShield,!!c.runeKnightInscriptions];
      const low=pcEnsure(generateCharacter({seed:"LOW-RUNE",ed:"2024",cls:"Wizard",level:7,multi:[{cls:"Fighter",lv:3,subclass:"Rune Knight"}]}));
      const multiclass=[runeKnightLevel(low),runeKnightDie(low),CHOICES["Rune Carver"].opts(low).length,pcResources(low).find(r=>r.key==="runeKnightMight")?.max];
      low.multi[0].subclass="Champion";pcRecompute(low);
      return {occupied,limit,cloud,fire:fire.msg,huge,strength,constitution,resistance,hit:hit.msg,sameTurn,crit:crit.msg,shield,unequipped,stormEnded,persisted,short,long,multiclass,
        training:proficiencies.langs.includes("Giant")&&proficiencies.tools.some(tool=>/smith/i.test(tool)),removed:!pcResources(low).some(r=>r.key.startsWith("runeKnight"))};
    });
    assert.match(runeKnight.occupied,/unavailable/);assert.equal(runeKnight.limit,2);assert.match(runeKnight.fire,/4d6/);
    assert.deepEqual([runeKnight.cloud,runeKnight.huge,runeKnight.unequipped,runeKnight.stormEnded,runeKnight.persisted,runeKnight.training,runeKnight.removed],Array(7).fill(true));
    assert.deepEqual(runeKnight.strength.adv,["Giant’s Might"]);assert.equal(runeKnight.strength.pen,2);assert.equal(runeKnight.constitution.pen,2);
    assert.deepEqual(runeKnight.resistance,["bludgeoning","piercing","slashing","poison"]);assert.equal(runeKnight.shield,"Runic Shield reroll");
    assert.match(runeKnight.hit,/1d10/);assert.equal(runeKnight.sameTurn,"");assert.match(runeKnight.crit,/2d10/);
    assert.deepEqual(runeKnight.short,[0,1,1,true,true]);assert.deepEqual(runeKnight.long,[0,0,false]);assert.deepEqual(runeKnight.multiclass,[3,6,4,4]);
    const evoker=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"AUGMENT",ed:"2024",cls:"Evoker",subclass:"Draconic Sorcery",level:18}));
      c.choices={"Evoker specialization":["Augmentation"],"Elemental Affinity":["fire"]};syncGrantedSpells(c);
      const grants=()=>c.prepared.filter(p=>p.sources?.some(s=>s.kind==="subclass"&&s.cls==="Evoker")).map(p=>p.n);
      const before=grants(),source=spellPreparationSources(c,"Eruption")[0];
      const features=subclassEntry("2024","Evoker","Draconic Sorcery").features.map(f=>f.n);
      const resistance=pcFx(c).res.has("fire");
      c.used={};actRun(c,"Dragon Wings");const wings=[c.used.draconicWings,pcFx(c).fly];
      actRun(c,"Restore Dragon Wings");const restored=[c.used.draconicWings,c.used.sorc];
      const dragon=spellOf("2024","Summon Dragon"),free=castOpts(c,dragon,"2024").some(x=>x[0]==="dragonCompanion"&&!x[3]);
      c.conc={spell:"Fly"};castDialog(c,"2024","Summon Dragon",{prefer:"dragonCompanion"});
      document.querySelector("#dragonNoConcentration").checked=true;castGo();actClose();
      const cast=[c.conc?.spell,c.used.dragonCompanion,c.used.slot5||0];
      c.choices["Evoker specialization"]=["Preservation"];syncGrantedSpells(c);
      return {before,source:source?.cls,features,resistance,wings,restored,free,cast,after:grants()};
    });
    assert.deepEqual(evoker.before.sort(),["Chromatic Orb","Dragon's Breath","Fly","Arcane Eye","Summon Dragon","Ebon Might","Eruption","Blistering Scales","Upheaval","Breath of Eons"].sort());
    assert.deepEqual(evoker.after.sort(),["Chromatic Orb","Dragon's Breath","Fly","Arcane Eye","Summon Dragon","Dream Breath","Living Flame","Emerald Blossom","Time Dilation","Dream Flight"].sort());
    assert.deepEqual(evoker.features.sort(),["Draconic Resilience","Evoker Spells","Elemental Affinity","Dragon Wings","Dragon Companion"].sort());
    assert.equal(evoker.source,"Evoker");assert.equal(evoker.resistance,true);assert.deepEqual(evoker.wings,[1,60]);assert.deepEqual(evoker.restored,[0,3]);
    assert.equal(evoker.free,true);assert.deepEqual(evoker.cast,["Fly",1,0]);
    const armorAndDefender = await page.evaluate(() => {
      const text = (ed, sub, level, key) => progressionRows(ed,"subclass","Artificer",sub)[level-1].find(([name])=>name===key)?.[1]||"";
      return ["2014","2024"].map(ed=>({
        armor:text(ed,"Armorer",3,"Arcane Armor"),
        field:text(ed,"Armorer",3,ed==="2014"?"Defensive Field":"Guardian"),
        improvement:text(ed,"Armorer",9,ed==="2014"?"Armor Modifications":"Improved Armorer"),
        perfected:text(ed,"Armorer",15,ed==="2014"?"Guardian":"Perfected Armor"),
        defender:text(ed,"Battle Smith",3,"Steel Defender"),
        extraAttack:text(ed,"Battle Smith",5,"Extra Attack"),
        improvedDefender:text(ed,"Battle Smith",15,"Improved Defender"),
      }));
    });
    const [legacyDefense,revisedDefense] = armorAndDefender;
    assert.match(legacyDefense.armor,/missing limbs/);
    assert.match(revisedDefense.armor,/Utilize action/);
    assert.match(legacyDefense.field,/proficiency bonus/);
    assert.match(revisedDefense.field,/while Bloodied/i);
    assert.match(legacyDefense.improvement,/active infusion limit increases by two/);
    assert.match(revisedDefense.improvement,/Replicate Magic Item plan from the Armor category/);
    assert.match(legacyDefense.perfected,/ends its turn within 30 feet.*up to 25 feet.*proficiency bonus/);
    assert.match(revisedDefense.perfected,/2d6 force.*1d10 thunder.*fly speed equal to twice your Speed/s);
    assert.match(legacyDefense.defender,/acts just after you.*Mending restores 2d6 HP/s);
    assert.match(revisedDefense.defender,/acts during your turn.*Steel Bond.*touch it as a Magic action/s);
    assert.doesNotMatch(revisedDefense.defender,/Mending restores/);
    assert.doesNotMatch(legacyDefense.extraAttack,/Rend/);
    assert.match(revisedDefense.extraAttack,/forgo one.*Force-Empowered Rend/i);
    assert.match(legacyDefense.improvedDefender,/\+2 AC/);
    assert.match(revisedDefense.improvedDefender,/No bonus AC/);

    const xanathar = await page.evaluate(async () => {
      const read = (cls, sub, lv, f) => progressionRows("2014", "subclass", cls, sub)[lv-1].find(row=>row[0]===f)?.[1]||"";
      const storm = "Path of the Storm Herald";
      const guardian = "Path of the Ancestral Guardian";
      const candidates = [
        ["Barbarian", guardian, 6, "Spirit Shield"],
        ["Barbarian", storm, 3, "Sea"], ["Barbarian", storm, 6, "Sea"], ["Barbarian", storm, 14, "Sea"],
        ["Barbarian", "Path of the Zealot", 14, "Rage beyond Death"],
        ["Bard", "College of Glamour", 3, "Mantle of Inspiration"],
        ["Bard", "College of Swords", 3, "Mobile Flourish"],
        ["Bard", "College of Whispers", 6, "Mantle of Whispers"],
      ];
      const keys = candidates.map(([cls,sub]) => subclassEntry("2014",cls,sub)?.src);
      const sheet = { ed:"2014", cls:"Barbarian", subclass:storm, level:14 };
      const sheetSea = subclassCharacterFeatures("2014","Barbarian",storm,14).filter(f=>f.f==="Sea").map(f=>featDesc("Sea",sheet,f));
      const choice = (await compendiumMatches({query:storm,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===storm&&r.source.includes("Xanathar")&&r.group==="Barbarian");
      if (choice) {
        choice.open(null);
        const dialog=document.querySelector("#characterReference");
        const rendered=dialog.textContent;
        dialog.close();
        return {keys,sheetSea,rules:candidates.map(row=>read(...row)), rendered};
      }
      return {keys,sheetSea,rules:candidates.map(row=>read(...row)),rendered:""};
    });
    assert.deepEqual(xanathar.keys,Array(8).fill("xge"));
    assert.deepEqual(xanathar.sheetSea,xanathar.rules.slice(1,4));
    for(const [i, pattern] of [
      /reaction.*2d6.*3d6.*4d6/s,/Dexterity save.*1d6 lightning.*4d6/s,/breathe underwater.*30-foot swimming/s,
      /reaction.*Strength save.*falls prone/s,/die when your rage ends.*still have 0 hit points/s,
      /5 temporary hit points.*reaction.*8 at Bard level 5, 11 at 10, and 14 at 15/s,
      /5 feet plus the roll.*reaction.*unoccupied space/s,/shadow as a reaction.*long rest.*not secrets.*[+]5/s,
    ].entries()) assert.match(xanathar.rules[i],pattern);
    assert.match(xanathar.rendered,/Xanathar.*Storm Heralds draw on.*breathe underwater.*falls prone/s);

    const xanatharDivine = await page.evaluate(async () => {
      const entries = [
        ["Cleric","Forge Domain",2,"Channel Divinity: Artisan's Blessing"],
        ["Cleric","Grave Domain",2,"Channel Divinity: Path to the Grave"],
        ["Druid","Circle of Dreams",14,"Walker in Dreams"],
        ["Druid","Circle of the Shepherd",2,"Spirit Totem"],
        ["Druid","Circle of the Shepherd",14,"Faithful Summons"],
      ];
      const rules=entries.map(([cls,sub,lv,n])=>progressionRows("2014","subclass",cls,sub)[lv-1].find(f=>f[0]===n)?.[1]||"");
      const keys=entries.map(([cls,sub])=>subclassEntry("2014",cls,sub)?.src);
      const details=[];
      for (const name of ["Forge Domain","Grave Domain"]) {
        const result=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group==="Cleric"&&r.source.includes("Xanathar"));
        if(!result){details.push("");continue;}
        result.open(null);
        const dialog=document.querySelector("#characterReference"); details.push(dialog.textContent); dialog.close();
      }
      return {keys,rules,details};
    });
    assert.deepEqual(xanatharDivine.keys,Array(5).fill("xge"));
    for(const [i,rx] of [
      /1-hour ritual.*100 gp.*metal of equal value.*unoccupied surface within 5 feet/s,
      /Channel Divinity.*within 30 feet.*until the end of your next turn.*vulnerable to all damage/s,
      /short rest.*Teleportation Circle.*current plane.*fails without using the feature/s,
      /30-foot-radius.*Bear Spirit.*Hawk Spirit.*Unicorn Spirit.*inside or outside the aura/s,
      /2014 Conjure Animals.*9th-level.*four beasts of CR 2 or lower.*without concentration/s,
    ].entries())assert.match(xanatharDivine.rules[i],rx);
    assert.match(xanatharDivine.details[0],/Xanathar.*Identify, Searing Smite.*Animate Objects, Creation/s);
    assert.match(xanatharDivine.details[1],/Xanathar.*Bane, False Life.*Antilife Shell, Raise Dead/s);

    const tashasClerics=await page.evaluate(async()=>{
      const names=["Order Domain","Peace Domain","Twilight Domain"];
      const keys=["order-domain","peace-domain","twilight-domain"];
      const details=[];
      for(const name of names.slice(1)){
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group==="Cleric"&&r.source.includes("Tasha"));
        if(!choice){details.push("");continue;}
        choice.open(null);const dialog=document.querySelector("#characterReference");details.push(dialog.textContent);dialog.close();
      }
      const rows=names.map((name,i)=>{
        const row=subclassEntry("2014","Cleric",name,true,"reference-tce-cleric-"+keys[i]);
        return {id:row?.id,src:row?.src,desc:row?.desc,features:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))};
      });
      const ravnica=subclassEntry("2014","Cleric","Order Domain",true,"reference-ggr-cleric-order-domain");
      return {rows,details,ravnica:ravnica?.src};
    });
    assert.deepEqual(tashasClerics.rows.map(x=>x.src),["tce","tce","tce"]);
    assert.deepEqual(tashasClerics.rows.map(x=>x.id),["reference-tce-cleric-order-domain","reference-tce-cleric-peace-domain","reference-tce-cleric-twilight-domain"]);
    assert.equal(tashasClerics.ravnica,"ggr");
    const [tceOrder,tcePeace,tceTwilight]=tashasClerics.rows;
    assert.match(tceOrder.desc,/Command and Heroism.*Hold Person and Zone of Truth.*Mass Healing Word and Slow.*Compulsion and Locate Creature.*Commune and Dominate Person/s);
    assert.match(tcePeace.desc,/Heroism and Sanctuary.*Aid and Warding Bond.*Beacon of Hope and Sending.*Aura of Purity and Otiluke.*Greater Restoration and Rary/s);
    assert.match(tceTwilight.desc,/Faerie Fire and Sleep.*Moonbeam and See Invisibility.*Aura of Vitality and Leomund.*Aura of Life and Greater Invisibility.*Circle of Power and Mislead/s);
    assert.match(tceOrder.features["Voice of Authority"],/spell slot of level 1.*reaction immediately.*one weapon attack.*creature you choose and can see/s);
    assert.match(tceOrder.features["Channel Divinity: Order's Demand"],/see or hear.*Wisdom saves.*takes damage.*drop what it is holding/s);
    assert.match(tceOrder.features["Order's Wrath"],/start of your next turn.*one of your allies.*2d8 psychic/s);
    assert.match(tcePeace.features["Protective Bond"],/reaction to teleport.*within 5 feet.*all that damage/);
    assert.match(tcePeace.features["Expansive Bond"],/60 feet.*5 feet.*resistance to that damage/s);
    assert.match(tceTwilight.features["Vigilant Blessing"],/next initiative roll.*when you grant it again/);
    assert.match(tceTwilight.features["Steps of Night"],/dim light or darkness.*walking speed.*1 minute.*proficiency bonus/s);
    assert.match(tashasClerics.details[0],/Tasha.*Emboldening Bond.*10 minutes.*once per turn.*Balm of Peace.*2d6/s);
    assert.match(tashasClerics.details[1],/Tasha.*Eyes of Night.*300 feet.*Twilight Sanctuary.*30-foot-radius.*incapacitated.*ends its turn.*charmed or frightened.*half cover/s);

    // Exact 2014-rule Tasha overview pairs.
    const tashaOverviewPairs = await page.evaluate(async () => {
      const cases = [
        ["Fighter", "Psi Warrior"], ["Fighter", "Rune Knight"],
        ["Monk", "Way of Mercy"], ["Monk", "Way of the Astral Self"],
        ["Paladin", "Oath of Glory"], ["Paladin", "Oath of the Watchers"],
        ["Ranger", "Fey Wanderer"], ["Ranger", "Swarmkeeper"],
        ["Rogue", "Phantom"], ["Rogue", "Soulknife"],
      ];
      const out = [];
      for (const [cls, name] of cases) {
        const choice = (await compendiumMatches({ query: name, ed: "2014", type: "Subclass" })).rows
          .find(r => r.name === name && r.group === cls && r.source.includes("Tasha"));
        choice?.open(null);
        const modal = document.querySelector("#characterReference");
        const about = modal?.querySelector('[role="tab"]');
        const panel = about && document.getElementById(about.getAttribute("aria-controls"));
        const progression = about?.nextElementSibling;
        const startsInOverview = about?.getAttribute("aria-selected");
        progression?.click();
        out.push({ name, label: panel?.querySelector("a")?.textContent, startsInOverview,
          progression: progression?.textContent, rows: modal?.querySelectorAll("tbody tr").length,
          visible: progression?.getAttribute("aria-selected") });
        modal?.close();
      }
      const tce = subclassEntry("2014", "Paladin", "Oath of Glory", true, "reference-tce-paladin-oath-of-glory");
      const theros = subclassEntry("2014", "Paladin", "Oath of Glory", true, "reference-mot-paladin-oath-of-glory");
      const negative = [tashaSubclassBookOverview("2014", "Paladin", "Oath of Glory", theros),
        tashaSubclassBookOverview("2024", "Paladin", "Oath of Glory", tce),
        tashaSubclassBookOverview("2014", "Paladin", "Oath of Glory", { ...tce, id: "custom" }),
        tashaSubclassBookOverview("2014", "Ranger", "Oath of Glory", tce)];
      return { out, negative };
    });
    assert.equal(tashaOverviewPairs.out.length, 10);
    for (const row of tashaOverviewPairs.out) {
      assert.match(row.label, /^Tasha’s Cauldron of Everything, pp\. /);
      assert.ok(row.label.endsWith(": " + row.name));
      assert.equal(row.startsInOverview, "true");
      assert.equal(row.progression, "Progression");
      assert.equal(row.visible, "true");
      assert.equal(row.rows, 20);
    }
    assert.deepEqual(tashaOverviewPairs.negative, [null, null, null, null]);
    // End exact 2014-rule Tasha overview pairs.

    const tceFighters=await page.evaluate(async()=>{
      const rows=[];
      for(const [name,id] of [["Psi Warrior","reference-tce-fighter-psi-warrior"],["Rune Knight","reference-tce-fighter-rune-knight"]]){
        const row=subclassEntry("2014","Fighter",name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group==="Fighter"&&r.source.includes("Tasha"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,text,features:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))});
      }
      return rows;
    });
    assert.deepEqual(tceFighters.map(x=>[x.id,x.src]),[["reference-tce-fighter-psi-warrior","tce"],["reference-tce-fighter-rune-knight","tce"]]);
    assert.match(tceFighters[0].features["Psionic Power"],/twice your proficiency bonus.*Fighter 17.*bonus action.*short or long rest/s);
    assert.match(tceFighters[0].features["Telekinetic Movement"],/visible loose object.*another willing visible creature within 30 feet.*vacant space.*Tiny object.*short or long rest/s);
    assert.match(tceFighters[0].features["Telekinetic Master"],/no components.*concentrate.*casting turn.*long rest/s);
    assert.match(tceFighters[0].text,/Tasha.*Protective Field.*at least 1 point.*Telekinetic Master/s);
    assert.match(tceFighters[1].features["Rune Carver"],/two runes at Fighter 3.*five at 15.*One of your runes.*Cloud:.*Fire:.*Frost:.*Stone:.*Hill.*Storm/s);
    assert.match(tceFighters[1].text,/Tasha.*Giant.s Might.*Runic Shield.*Master of Runes.*Runic Juggernaut/s);

    const tceMonks=await page.evaluate(async()=>{
      const rows=[];
      for(const [name,id] of [["Way of Mercy","reference-tce-monk-way-of-mercy"],["Way of the Astral Self","reference-tce-monk-way-of-the-astral-self"]]){
        const row=subclassEntry("2014","Monk",name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group==="Monk"&&r.source.includes("Tasha"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,text,features:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))});
      }
      return rows;
    });
    assert.deepEqual(tceMonks.map(x=>[x.id,x.src]),[["reference-tce-monk-way-of-mercy","tce"],["reference-tce-monk-way-of-the-astral-self","tce"]]);
    assert.match(tceMonks[0].features["Physician's Touch"],/one disease.*Blinded.*Stunned.*Poisoned until the end of your next turn/s);
    assert.match(tceMonks[0].features["Flurry of Healing and Harm"],/each strike.*extra ki.*once per turn.*does not remove the cost/s);
    assert.match(tceMonks[0].text,/Tasha.*Hand of Healing.*herbalism kit.*raven.*Hand of Ultimate Mercy.*24 hours.*4d10/s);
    assert.match(tceMonks[1].features["Visage of the Astral Self"],/magical and ordinary darkness within 120 feet.*within 60 feet.*within 600 feet/s);
    assert.match(tceMonks[1].features["Body of the Astral Self"],/Acid.*Thunder.*1d10 plus Wisdom.*Once on each of your turns/s);
    assert.match(tceMonks[1].text,/Tasha.*Arms of the Astral Self.*two Martial Arts dice.*5 feet of extra reach.*Awakened Astral Self.*5 ki points.*make three instead/s);

    const tcePaladins=await page.evaluate(async()=>{
      const rows=[];
      for(const [name,id] of [["Oath of Glory","reference-tce-paladin-oath-of-glory"],["Oath of the Watchers","reference-tce-paladin-oath-of-the-watchers"]]){
        const row=subclassEntry("2014","Paladin",name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group==="Paladin"&&r.source.includes("Tasha"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,text,features:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))});
      }
      return rows;
    });
    assert.deepEqual(tcePaladins.map(x=>[x.id,x.src]),[["reference-tce-paladin-oath-of-glory","tce"],["reference-tce-paladin-oath-of-the-watchers","tce"]]);
    assert.match(tcePaladins[0].features["Oath Spells"],/Guiding Bolt, Heroism.*Compulsion, Freedom of Movement.*Commune, Flame Strike/s);
    assert.match(tcePaladins[0].features["Aura of Alacrity"],/walking speed.*within 5 feet.*through the end of that turn.*radius becomes 10 feet/s);
    assert.match(tcePaladins[0].text,/Tasha.*Inspiring Smite.*2d8 plus your Paladin level.*Living Legend.*turn one missed weapon attack into a hit/s);
    assert.match(tcePaladins[1].features["Oath Spells"],/Alarm, Detect Magic.*Counterspell, Nondetection.*Hold Monster, Scrying/s);
    assert.match(tcePaladins[1].features["Abjure the Extraplanar"],/able to hear.*Wisdom saves.*1 minute or until damaged.*Dash.*Dodge/s);
    assert.match(tcePaladins[1].text,/Tasha.*Aura of the Sentinel.*proficiency bonus.*radius becomes 30 feet.*Mortal Bulwark.*120-foot truesight.*24 hours/s);

    const tceRangers=await page.evaluate(async()=>{
      const rows=[];
      for(const [name,id] of [["Fey Wanderer","reference-tce-ranger-fey-wanderer"],["Swarmkeeper","reference-tce-ranger-swarmkeeper"]]){
        const row=subclassEntry("2014","Ranger",name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group==="Ranger"&&r.source.includes("Tasha"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,text,features:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))});
      }
      return rows;
    });
    assert.deepEqual(tceRangers.map(x=>[x.id,x.src]),[["reference-tce-ranger-fey-wanderer","tce"],["reference-tce-ranger-swarmkeeper","tce"]]);
    assert.match(tceRangers[0].features["Fey Wanderer Magic"],/9, Dispel Magic.*17, Mislead.*fey gift/s);
    assert.match(tceRangers[0].features["Fey Reinforcements"],/Ranger 11.*Summon Fey.*material component.*one casting per long rest.*Concentration.*1 minute/s);
    assert.match(tceRangers[0].text,/Tasha.*Dreadful Strikes.*same creature.*once per turn.*Beguiling Twist.*120 feet.*Misty Wanderer.*willing creature/s);
    assert.match(tceRangers[1].features["Swarmkeeper Magic"],/Mage Hand.*3, Faerie Fire.*17, Insect Plague/s);
    assert.match(tceRangers[1].features["Gathered Swarm"],/until you die.*1d6 Piercing.*15 feet.*Strength save.*yourself 5 feet/s);
    assert.match(tceRangers[1].text,/Tasha.*Writhing Tide.*10 feet with hover.*Mighty Swarm.*1d8.*half cover.*Swarming Dispersal.*resistance.*30 feet/s);

    const tceRogues=await page.evaluate(async()=>{
      const rows=[];
      for(const [name,id] of [["Phantom","reference-tce-rogue-phantom"],["Soulknife","reference-tce-rogue-soulknife"]]){
        const row=subclassEntry("2014","Rogue",name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group==="Rogue"&&r.source.includes("Tasha"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,text,features:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))});
      }
      return rows;
    });
    assert.deepEqual(tceRogues.map(x=>[x.id,x.src]),[["reference-tce-rogue-phantom","tce"],["reference-tce-rogue-soulknife","tce"]]);
    assert.match(tceRogues[0].features["Wails from the Grave"],/different creature.*30 feet.*rounded up.*Necrotic damage.*long rest/s);
    assert.match(tceRogues[0].features["Tokens of the Departed"],/free hand.*proficiency bonus.*Constitution saves.*wherever it is.*need not tell the truth/s);
    assert.match(tceRogues[0].text,/Tasha.*Ghost Walk.*fly at 10 feet.*difficult terrain.*1d10 Force.*Death.s Friend/s);
    assert.match(tceRogues[1].features["Psychic Whispers"],/As an action.*1 mile.*No shared language.*at least one language/s);
    assert.match(tceRogues[1].features["Psychic Blades"],/Attack action.*normal range 60 feet; no long range.*other free hand.*1d4/s);
    assert.match(tceRogues[1].text,/Tasha.*Psionic Power.*twice your proficiency bonus.*bonus action.*Psychic Veil.*worn and carried gear.*Rend Mind.*three Psionic Energy dice/s);

    const tceSorcerers=await page.evaluate(async()=>{
      const rows=[];
      for(const [name,id] of [["Aberrant Mind","reference-tce-sorcerer-aberrant-mind"],["Clockwork Soul","reference-tce-sorcerer-clockwork-soul"]]){
        const row=subclassEntry("2014","Sorcerer",name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group==="Sorcerer"&&r.source.includes("Tasha"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,text,features:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))});
      }
      return rows;
    });
    assert.deepEqual(tceSorcerers.map(x=>[x.id,x.src]),[["reference-tce-sorcerer-aberrant-mind","tce"],["reference-tce-sorcerer-clockwork-soul","tce"]]);
    assert.match(tceSorcerers[0].features["Psionic Spells"],/1, Arms of Hadar.*Mind Sliver.*9, Rary.*Telekinesis.*same-level Divination or Enchantment.*Sorcerer, Warlock or Wizard/s);
    assert.match(tceSorcerers[0].features["Revelation in Flesh"],/10 minutes.*total cover.*hover.*twice.*1 inch without squeezing.*5 feet of movement/s);
    assert.match(tceSorcerers[0].text,/Tasha.*Psionic Sorcery.*Material components the spell would not consume.*Warping Implosion.*120 feet.*3d10 Force.*5 Sorcery Points/s);
    assert.match(tceSorcerers[1].features["Clockwork Magic"],/1, Alarm and Protection from Evil and Good.*9, Greater Restoration and Wall of Force.*same-level Abjuration or Transmutation/s);
    assert.match(tceSorcerers[1].features["Bastion of Law"],/1–5 Sorcery Points.*30 feet.*one d8 per point.*next long rest or use/s);
    assert.match(tceSorcerers[1].text,/Tasha.*Restore Balance.*60 feet.*Trance of Order.*Clockwork Cavalcade.*30-foot cube.*100 hit points.*level 6 or lower.*7 Sorcery Points/s);

    const tceWarlocks=await page.evaluate(async()=>{
      const rows=[];
      for(const [name,id] of [["The Fathomless","reference-tce-warlock-the-fathomless"],["The Genie","reference-tce-warlock-the-genie"]]){
        const row=subclassEntry("2014","Warlock",name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group==="Warlock"&&r.source.includes("Tasha"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,text,features:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))});
      }
      return rows;
    });
    assert.deepEqual(tceWarlocks.map(x=>[x.id,x.src]),[["reference-tce-warlock-the-fathomless","tce"],["reference-tce-warlock-the-genie","tce"]]);
    assert.match(tceWarlocks[0].text,/Tasha.*not spells learned automatically.*Summon Elemental \(Water only\).*Cone of Cold.*Tentacle of the Deeps/s);
    assert.match(tceWarlocks[0].features["Tentacle of the Deeps"],/60 feet.*1 minute.*melee spell attack.*1d8 Cold.*2d8 at Warlock level 10.*long rest/s);
    assert.match(tceWarlocks[0].features["Fathomless Plunge"],/five willing creatures.*30 feet.*1 mile.*pond.*short or long rest/s);
    assert.match(tceWarlocks[1].text,/Tasha.*9, Wish.*Dao, Sanctuary.*Wall of Stone.*Djinni, Thunderwave.*Seeming.*Efreeti, Burning Hands.*Flame Strike.*Marid, Fog Cloud.*Cone of Cold/s);
    assert.match(tceWarlocks[1].features["Bottled Respite"],/20 feet high and 20 feet in radius.*twice your proficiency bonus.*nearest free space.*long rest/s);
    assert.match(tceWarlocks[1].features["Limited Wish"],/casting time of 1 action.*6 or lower.*costly components.*1d4 long rests/s);

    const tceWizards=await page.evaluate(async()=>{
      const rows=[];
      for(const [name,id] of [["Bladesinging","reference-tce-wizard-bladesinging"],["Order of Scribes","reference-tce-wizard-order-of-scribes"]]){
        const row=subclassEntry("2014","Wizard",name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group==="Wizard"&&r.source.includes("Tasha"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,text,features:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))});
      }
      return rows;
    });
    assert.deepEqual(tceWizards.map(x=>[x.id,x.src]),[["reference-tce-wizard-bladesinging","tce"],["reference-tce-wizard-order-of-scribes","tce"]]);
    assert.match(tceWizards[0].features["Bladesong"],/bonus action.*1 minute.*two hands.*at least \+1.*10 feet.*proficiency bonus.*long rest/s);
    assert.match(tceWizards[0].features["Extra Attack"],/Attack action on your turn.*two attacks.*cantrips in place of one/s);
    assert.match(tceWizards[0].text,/Tasha.*Song of Defense.*5 times the slot.*Song of Victory.*melee weapon attacks/s);
    assert.match(tceWizards[1].features["Awakened Spellbook"],/different spell.*level equals the slot.*extra 10 minutes.*short rest.*old copy loses the spells/s);
    assert.match(tceWizards[1].features["Manifest Mind"],/60-foot darkvision.*proficiency bonus.*30 feet.*300 feet.*Dispel Magic.*slot of any level/s);
    assert.match(tceWizards[1].text,/Tasha.*Master Scrivener.*one level higher.*halve both the gold cost/s);
    assert.match(tceWizards[1].features["One with the Word"],/prevent all that damage.*3d6.*0 hit points.*1d6 long rests.*cannot cast them from any source/s);

    const scagRows=await page.evaluate(async()=>{
      const rows=[];
      for(const [cls,name,id] of [
        ["Barbarian","Path of the Battlerager","reference-scag-barbarian-path-of-the-battlerager"],
        ["Cleric","Arcana Domain","reference-scag-cleric-arcana-domain"],
        ["Fighter","Purple Dragon Knight (Banneret)","reference-scag-fighter-purple-dragon-knight-banneret"]
      ]){
        const row=subclassEntry("2014",cls,name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group===cls&&r.source.includes("Sword Coast"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,text,features:Object.fromEntries((row?.features||[]).map(x=>[x.l+"|"+x.n,x.d]))});
      }
      return rows;
    });
    assert.deepEqual(scagRows.map(x=>[x.id,x.src]),[["reference-scag-barbarian-path-of-the-battlerager","scag"],["reference-scag-cleric-arcana-domain","scag"],["reference-scag-fighter-purple-dragon-knight-banneret","scag"]]);
    assert.match(scagRows[0].text,/Sword Coast.*Battlerager Armor.*bonus action.*1d4 Piercing.*successful grapple.*3 Piercing.*DM can waive/s);
    assert.match(scagRows[1].text,/Sword Coast.*1, Detect Magic and Magic Missile.*9, Planar Binding and Teleportation Circle.*always prepared.*Arcane Abjuration/s);
    assert.match(scagRows[1].features["2|Channel Divinity: Arcane Abjuration"],/30 feet.*Wisdom save.*1 minute.*Dodge.*plane of origin.*CR 1\/2.*17, CR 4/s);
    assert.match(scagRows[2].text,/Sword Coast.*Cormyr.*Rallying Cry.*up to three allies.*Inspiring Surge.*At Fighter level 18.*Bulwark/s);
    assert.match(scagRows[2].features["15|Bulwark"],/Indomitable.*60 feet.*same effect.*must use the new result/s);

    const scagMonksAndCrown=await page.evaluate(async()=>{
      const rows=[];
      for(const [cls,name,id] of [
        ["Monk","Way of the Long Death","reference-scag-monk-way-of-the-long-death"],
        ["Monk","Way of the Sun Soul","reference-scag-monk-way-of-the-sun-soul"],
        ["Paladin","Oath of the Crown","reference-scag-paladin-oath-of-the-crown"]
      ]){
        const row=subclassEntry("2014",cls,name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group===cls&&r.source.includes("Sword Coast"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,text,features:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))});
      }
      return rows;
    });
    assert.deepEqual(scagMonksAndCrown.map(x=>[x.id,x.src]),[["reference-scag-monk-way-of-the-long-death","scag"],["reference-scag-monk-way-of-the-sun-soul","scag"],["reference-scag-paladin-oath-of-the-crown","scag"]]);
    assert.match(scagMonksAndCrown[0].text,/Sword Coast.*Touch of Death.*5 feet.*Hour of Reaping.*Every creature within 30 feet.*Mastery of Death.*1 ki point.*no action/s);
    assert.match(scagMonksAndCrown[1].features["Searing Sunburst"],/150 feet.*20-foot-radius.*opaque total cover.*on success it takes none.*up to 3 ki points/s);
    assert.match(scagMonksAndCrown[1].text,/Sword Coast.*Radiant Sun Bolt.*d4.*Martial Arts die.*two more as a bonus action.*Searing Arc Strike.*half your Monk level/s);
    assert.match(scagMonksAndCrown[2].text,/Sword Coast.*Champion Challenge.*ever more than 30 feet.*Oath Spells.*Command, Compelled Duel.*Circle of Power, Geas.*Divine Allegiance.*cannot be prevented or reduced/s);
    assert.match(scagMonksAndCrown[2].features["Exalted Champion"],/1 hour.*nonmagical weapons.*death saving throws.*Wisdom saves.*incapacitated or die.*long rest/s);

    const sunSoulPrints=await page.evaluate(async()=>{
      const found=(await compendiumMatches({query:"Way of the Sun Soul",ed:"2014",type:"Subclass"})).rows
        .filter(r=>r.name==="Way of the Sun Soul"&&r.group==="Monk");
      return found.map(row=>{
        row.open(null);
        const dialog=document.querySelector("#characterReference"), text=dialog.textContent;
        dialog.close();
        return {source:row.source,text};
      });
    });
    assert.equal(sunSoulPrints.filter(x=>x.source.includes("Sword Coast")).length,1);
    assert.equal(sunSoulPrints.filter(x=>x.source.includes("Xanathar")).length,1);
    assert.match(sunSoulPrints.find(x=>x.source.includes("Sword Coast")).text,/Sword Coast.*inner radiance/s);
    assert.match(sunSoulPrints.find(x=>x.source.includes("Xanathar")).text,/Xanathar.*Radiant Sun Bolt/s);
    assert.doesNotMatch(sunSoulPrints.find(x=>x.source.includes("Xanathar")).text,/inner radiance/s);

    const restrictedSunSoul=await page.evaluate(async()=>{
      const previous=activeId,id="test-original-printing-reference";
      Store.cache.set(id,{id,sourceRules:{edition:"2014",books:["scag"],homebrew:false}});
      activeId=id;
      try {
        return (await compendiumMatches({query:"Way of the Sun Soul",ed:"2024",type:"Subclass"})).rows
          .filter(row=>row.name==="Way of the Sun Soul").map(row=>[row.source,row.ed]);
      } finally {
        activeId=previous;
        Store.cache.delete(id);
      }
    });
    assert.equal(restrictedSunSoul.length,1);
    assert.match(restrictedSunSoul[0][0],/Sword Coast/);
    assert.equal(restrictedSunSoul[0][1],"2014");

    const scagFinal=await page.evaluate(async()=>{
      const rows=[];
      for(const [cls,name,id] of [
        ["Rogue","Mastermind","reference-scag-rogue-mastermind"],
        ["Rogue","Swashbuckler","reference-scag-rogue-swashbuckler"],
        ["Sorcerer","Storm Sorcery","reference-scag-sorcerer-storm-sorcery"],
        ["Warlock","The Undying","reference-scag-warlock-the-undying"],
        ["Wizard","Bladesinging","reference-scag-wizard-bladesinging"]
      ]){
        const row=subclassEntry("2014",cls,name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group===cls&&r.source.includes("Sword Coast"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,text,features:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))});
      }
      return rows;
    });
    assert.deepEqual(scagFinal.map(x=>x.src),Array(5).fill("scag"));
    assert.deepEqual(scagFinal.map(x=>x.id),["reference-scag-rogue-mastermind","reference-scag-rogue-swashbuckler","reference-scag-sorcerer-storm-sorcery","reference-scag-warlock-the-undying","reference-scag-wizard-bladesinging"]);
    assert.match(scagFinal[0].text,/Sword Coast.*criminal rings.*Master of Tactics.*bonus action.*30 feet.*Insightful Manipulator.*outside combat/s);
    assert.match(scagFinal[1].text,/Sword Coast.*Panache.*shares? one of your languages/s);
    assert.match(scagFinal[1].features.Panache,/hear you.*share one of your languages.*hostile.*60 feet apart.*nonhostile.*friendly acquaintance.*harmful/s);
    assert.match(scagFinal[2].text,/Sword Coast.*Heart of the Storm.*level 1 or higher.*within 10 feet.*Wind Soul.*60 feet.*Charisma modifier.*short or long rest/s);
    assert.match(scagFinal[3].text,/Sword Coast.*False Life and Ray of Sickness.*Contagion and Legend Lore.*Among the Dead.*area effect.*24 hours/s);
    assert.match(scagFinal[4].text,/Sword Coast.*elves and half-elves.*Bladesong.*Use it twice.*short or long rest.*Extra Attack.*does not let you replace an attack with a cantrip/s);
    assert.match(tceWizards[0].features["Extra Attack"],/cast one of your cantrips/s);




    const dmGuideVillainOptions=await page.evaluate(async()=>{
      const found=[];
      for(const [cls,name,id] of [["Cleric","Death Domain","book-dmg14-death-domain"],["Paladin","Oathbreaker","book-dmg14-oathbreaker"]]){
        const row=subclassEntry("2014",cls,name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group===cls&&r.source.includes("Dungeon Master"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        found.push({id:row?.id,levels:row?.features.map(f=>f.l),text});
      }
      return found;
    });
    assert.deepEqual(dmGuideVillainOptions.map(x=>[x.id,x.levels]),[["book-dmg14-death-domain",[1,1,1,2,6,8,17]],["book-dmg14-oathbreaker",[3,3,3,7,15,20]]]);
    assert.match(dmGuideVillainOptions[0].text,/Death Domain.*DM approval.*False Life and Ray of Sickness.*Antilife Shell and Cloudkill.*5 plus twice your cleric level.*does not bypass immunity.*2d8.*consumed materials for both/s);
    assert.match(dmGuideVillainOptions[1].text,/Oathbreaker.*evil Paladin of at least level 3.*dangerous quest or trial.*not to another atonement.*Contagion and Dominate Person.*24 hours.*more than 30 feet away.*whether friendly or hostile.*4d10 Psychic.*3d10/s);



    {
      const tomeBarbarians=await page.evaluate(async specs=>{
        const out=[];
        for(const [id,count] of specs){
          const base="book-toh_path-of-"+id;
          const search=(await compendiumMatches({query:"Path of "+id.replaceAll("-"," "),ed:"2014",type:"Subclass"})).rows
            .filter(r=>r.group==="Barbarian"&&r.source.includes("Tome of Heroes"));
          const found=search.find(r=>r.name.toLowerCase()==="path of "+id.replaceAll("-"," "));
          if(!found)throw new Error("Missing Tome path "+id);
          const legacy=subclassEntry("2014","Barbarian",found.name,true,base), revised=subclassEntry("2024","Barbarian",found.name,true,base);
          found.open(null);const dialog=document.querySelector("#characterReference"), detail=dialog.textContent;dialog.close();
          out.push({id:legacy.id,count:legacy.features.length,review:legacy.featureSourceReview,revised:revised?.id,detail});
        }
        return out;
      },[["booming-magnificence",5],["hellfire",4],["mistwood",5],["the-dragon",5],["the-herald",5],["the-inner-eye",4],["thorns",5]]);
      assert.deepEqual(tomeBarbarians.map(r=>r.count),[5,4,5,5,5,4,5]);
      for(const row of tomeBarbarians){
        assert.equal(row.id,row.revised);
        assert.equal(row.review.primaryVerified,true);
        assert.equal(row.review.runtimeVerified,false);
      }
      const [roar,fire,mist,dragon,herald,inner,thorns]=tomeBarbarians.map(r=>r.detail);
      assert.match(roar,/during this Rage.*Running Leap.*10-foot.*Lion.s Glory.*Resonant Bellow.*Victorious Roar/is);
      assert.match(fire,/Hellish Aspect.*1d6 Fire damage.*Hell.s Vengeance.*Hellfire Shield.*warm version.*Devilish Essence/is);
      assert.match(mist,/Stealth proficiency.*Reckless Attack.*Misty Step.*same Bonus Action.*Mist Dance.*two willing creatures/is);
      assert.match(dragon,/black or copper.*1d8.*second use.*Heart.*Hide.*Sight.*Wings.*60-foot cone.*12d8/is);
      assert.match(herald,/another Rage use.*History and Performance.*Identify as a ritual.*three times.*2d6 Thunder/is);
      assert.match(inner,/before your first turn.*one extra Reaction on each of your turns.*limited to this path.*move 5 feet.*Foretelling Tactics.*lower result/is);
      assert.match(thorns,/1d8 at level 14.*grapple check.*drops that weapon.*Poisoned.*4d6 Piercing/is);
    }

    {
      const bards=await page.evaluate(async keys=>{
        const out=[];
        for(const key of keys){
          const title="College of "+key.replaceAll("-"," "),id="book-toh_college-of-"+key;
          const result=(await compendiumMatches({query:title,ed:"2014",type:"Subclass"})).rows.find(r=>r.name.toLowerCase()===title.toLowerCase()&&r.group==="Bard"&&r.source.includes("Tome of Heroes"));
          if(!result)throw new Error("Missing Tome college "+key);
          const legacy=subclassEntry("2014","Bard",result.name,true,id), revised=subclassEntry("2024","Bard",result.name,true,id);
          result.open(null);const dialog=document.querySelector("#characterReference"), detail=dialog.textContent;dialog.close();
          out.push({id:legacy?.id,revised:revised?.id,levels:legacy?.features.map(f=>f.l),review:legacy?.featureSourceReview,detail});
        }
        return out;
      },["echoes","investigation","shadows","sincerity","tactics","the-cat"]);
      assert.equal(bards.length,6);
      for (const bard of bards) {
        assert.ok(bard.id);
        assert.equal(bard.id,bard.revised);
        assert.deepEqual(bard.levels,[3,3,6,14]);
        assert.equal(bard.review.primaryVerified,true);
        assert.equal(bard.review.runtimeVerified,false);
      }
      const [echoes,investigation,shadows,sincerity,tactics,cat]=bards.map(r=>r.detail);
      assert.match(echoes,/concentration check.*Blindsight.*6d6.*falls Prone/is);
      assert.match(investigation,/Intelligence is 3 or less.*twice the roll.*1 inch of lead/is);
      assert.match(shadows,/dim light or darkness.*condition immunities.*Greater Restoration/is);
      assert.match(sincerity,/Guard.*Spy or Veteran.*Charisma save.*Font of Inspiration/is);
      assert.match(tactics,/Indirect Approach.*spell or another area effect.*every friendly creature within 10 feet/is);
      assert.match(cat,/climb speed.*two-weapon fighting.*no uses left/is);
    }

    {
      const domains=await page.evaluate(async keys=>{
        const out=[];
        for(const key of keys){
          const title=key.charAt(0).toUpperCase()+key.slice(1)+" Domain", id="book-toh_"+key+"-domain";
          const result=(await compendiumMatches({query:title,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===title&&r.group==="Cleric"&&r.source.includes("Tome of Heroes"));
          if(!result)throw new Error("Missing Tome domain "+key);
          const old=subclassEntry("2014","Cleric",title,true,id), revised=subclassEntry("2024","Cleric",title,true,id);
          result.open(null);const dialog=document.querySelector("#characterReference"), detail=dialog.textContent;dialog.close();
          out.push({id:old?.id,revised:revised?.id,count:old?.features.length,review:old?.featureSourceReview,detail});
        }
        return out;
      },["mercy","portal","serpent","shadow","vermin","wind"]);
      assert.deepEqual(domains.map(row=>row.count),[7,8,7,7,6,6]);
      for(const row of domains){
        assert.ok(row.id);assert.equal(row.id,row.revised);
        assert.equal(row.review.primaryVerified,true);
        assert.equal(row.review.runtimeVerified,false);
      }
      const [mercy,portal,serpent,shadow,vermin,wind]=domains.map(r=>r.detail);
      assert.match(mercy,/wounded creature within 30 feet.*damage actually dealt.*half the damage dealt/is);
      assert.match(portal,/nearest free space.*not as always prepared.*Replace its destination/is);
      assert.match(serpent,/snakes only.*below half your maximum HP/is);
      assert.match(shadow,/Restrained on failure or Grappled on success.*until the end of your next turn/is);
      assert.match(vermin,/Disease-immune targets.*cannot transmit lycanthropy/is);
      assert.match(wind,/as a bonus action to end Grappled.*use an action to raise a 20-foot-radius tornado/is);
    }

    {
      const circles=await page.evaluate(async pairs=>{
        const out=[];
        for(const [key,title] of pairs){
          const id="book-toh_circle-of-"+key;
          const result=(await compendiumMatches({query:title,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===title&&r.group==="Druid"&&r.source.includes("Tome of Heroes"));
          if(!result)throw new Error("Missing Tome circle "+key);
          const legacy=subclassEntry("2014","Druid",title,true,id), revised=subclassEntry("2024","Druid",title,true,id);
          result.open(null);const dialog=document.querySelector("#characterReference"), detail=dialog.textContent;dialog.close();
          out.push({id:legacy?.id,revised:revised?.id,count:legacy?.features.length,review:legacy?.featureSourceReview,detail});
        }
        return out;
      },[["ash","Circle of Ash"],["bees","Circle of Bees"],["crystals","Circle of Crystals"],["sand","Circle of Sand"],["the-green","Circle of the Green"],["the-shapeless","Circle of the Shapeless"],["wind","Circle of Wind"]]);
      assert.deepEqual(circles.map(row=>row.count),[5,6,4,5,5,5,7]);
      for(const row of circles){
        assert.ok(row.id);assert.equal(row.id,row.revised);
        assert.equal(row.review.primaryVerified,true);
        assert.equal(row.review.runtimeVerified,false);
      }
      const [ash,bees,crystals,sand,green,ooze,wind]=circles.map(r=>r.detail);
      assert.match(ash,/Covered in Ash.*temporary HP.*before it takes that damage.*half maximum HP/is);
      assert.match(bees,/Bee Bond.*Bee Stinger.*Hive Mind.*Mantle of Bees/is);
      assert.match(crystals,/Clarity.*Cleansing.*Focus.*Healing.*Vitality/is);
      assert.match(sand,/Sand Dervish.*unoccupied space within 30 feet/is);
      assert.match(green,/ten fruit.*Thorn Attack.*1d8/is);
      assert.match(ooze,/total cover from outside you.*Strength.*Athletics/is);
      assert.match(wind,/Message.*air elemental only.*regain HP/is);
    }

    {
      const fighters=await page.evaluate(async pairs=>{
        const out=[];
        for(const [key,title] of pairs){
          const id="book-toh_"+key;
          const result=(await compendiumMatches({query:title,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===title&&r.group==="Fighter"&&r.source.includes("Tome of Heroes"));
          if(!result)throw new Error("Missing Tome Fighter "+key);
          const legacy=subclassEntry("2014","Fighter",title,true,id), revised=subclassEntry("2024","Fighter",title,true,id);
          result.open(null);const dialog=document.querySelector("#characterReference"), detail=dialog.textContent;dialog.close();
          out.push({id:legacy?.id,revised:revised?.id,count:legacy?.features.length,review:legacy?.featureSourceReview,detail});
        }
        return out;
      },[["chaplain","Chaplain"],["legionary","Legionary"],["pugilist","Pugilist"],["radiant-pikeman","Radiant Pikeman"],["timeblade","Timeblade"],["tunnel-watcher","Tunnel Watcher"]]);
      assert.deepEqual(fighters.map(row=>row.count),[6,7,6,6,5,7]);
      for(const row of fighters){
        assert.ok(row.id);assert.equal(row.id,row.revised);
        assert.equal(row.review.primaryVerified,true);
        assert.equal(row.review.runtimeVerified,false);
      }
      const [chaplain,legionary,pugilist,pikeman,timeblade,tunnel]=fighters.map(r=>r.detail);
      assert.match(chaplain,/Field Medic.*recover half your total Hit Dice plus one.*Hospitaler.*quarter/is);
      assert.match(legionary,/Vigilance.*drops to 0 HP.*move up to your speed toward it/is);
      assert.match(pugilist,/Opportunistic Brawler.*special Reaction.*not an Opportunity Attack.*at most once per creature/is);
      assert.match(pikeman,/Harassing Strike.*Shove.*Radiant Fighting.*Formation Tactics/is);
      assert.match(timeblade,/Continuity Rift.*8d8 Psychic.*Temporal Warrior.*1d4 \+ 1 turns/is);
      assert.match(tunnel,/Cave-In.*three-quarters cover.*Against the Tide/is);
    }

    {
      const monks=await page.evaluate(async pairs=>{
        const out=[];
        for(const [key,title] of pairs){
          const id="book-toh_way-of-"+key;
          const result=(await compendiumMatches({query:title,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===title&&r.group==="Monk"&&r.source.includes("Tome of Heroes"));
          if(!result)throw new Error("Missing Tome Monk "+key);
          const legacy=subclassEntry("2014","Monk",title,true,id), revised=subclassEntry("2024","Monk",title,true,id);
          result.open(null);const dialog=document.querySelector("#characterReference"), detail=dialog.textContent;dialog.close();
          out.push({id:legacy?.id,revised:revised?.id,count:legacy?.features.length,review:legacy?.featureSourceReview,detail});
        }
        return out;
      },[["concordant-motion","Way of Concordant Motion"],["the-dragon","Way of the Dragon"],["the-humble-elephant","Way of the Humble Elephant"],["the-still-waters","Way of the Still Waters"],["the-tipsy-monkey","Way of the Tipsy Monkey"],["the-unerring-arrow","Way of the Unerring Arrow"],["the-wildcat","Way of the Wildcat"]]);
      assert.deepEqual(monks.map(row=>row.count),[4,5,4,5,5,5,5]);
      for(const row of monks){
        assert.ok(row.id);assert.equal(row.id,row.revised);
        assert.equal(row.review.primaryVerified,true);
        assert.equal(row.review.runtimeVerified,false);
      }
      const [motion,dragon,elephant,waters,tipsy,arrow,wildcat]=monks.map(r=>r.detail);
      assert.match(motion,/Deflect Strike.*Concordant Mind.*5 ki.*same Reaction/is);
      assert.match(dragon,/Draconic Affiliation.*Lightning.*Conquering Wyrm.*4d6/is);
      assert.match(elephant,/Unyielding Step.*minimum speed of 15 feet.*Thick Hide/is);
      assert.match(waters,/expend only dice showing 1 or 2.*Duality of Water/is);
      assert.match(tipsy,/Adaptive Fighting.*rare.*Jester Style.*Stumbling Stance/is);
      assert.match(arrow,/Steel Rain Blossom.*total cover automatically passes.*Improbable Shot.*extradimensional space/is);
      assert.match(wildcat,/Hundred Step Strike.*speed 0.*after a miss it provokes normally/is);
    }

    const tohCompanions=await page.evaluate(async cases=>{
      const found=[];
      for(const [cls,name,id] of cases){
        const entry=subclassEntry("2014",cls,name,true,id);
        const item=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows
          .find(r=>r.name===name&&r.group===cls&&r.source.includes("Tome of Heroes"));
        let text="";
        if(item){item.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        found.push({id:entry?.id,review:entry?.featureSourceReview,text});
      }
      return found;
    },[["Druid","Circle of the Green","book-toh_circle-of-the-green"],["Ranger","Haunted Warden","book-toh_haunted-warden"]]);
    assert.deepEqual(tohCompanions.map(x=>[x.id,x.review.status,x.review.primaryVerified,x.review.runtimeVerified]),[
      ["book-toh_circle-of-the-green","published_source_text_reviewed",true,false],
      ["book-toh_haunted-warden","published_source_text_reviewed",true,false]]);
    assert.match(tohCompanions[0].text,/Summon Green Spirit.*spend Wild Shape.*Tiny plant.*AC 13.*HP 5 \+ five times your Druid level.*Plant Camouflage.*Thorn Attack.*30 feet.*1d8 \+ PB piercing damage/is);
    assert.match(tohCompanions[1].text,/Spirit Usher.*chill touch.*after 1 minute.*Small or Medium undead.*AC 10 \+ your PB.*HP 3 \+ three times your Ranger level.*hover.*Ethereal Sight.*1d10 force damage.*save DC 10 \+ your PB.*Mage Hand.*Border Ethereal/is);

    const partialVariants=await page.evaluate(async cases=>{
      const found=[];
      for(const [cls,name,id,source] of cases){
        const entry=subclassEntry("2024",cls,name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2024",type:"Subclass"})).rows
          .find(row=>row.name===name&&row.group===cls&&row.source.includes(source));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        found.push({id:entry?.id,text,names:entry?.features.map(f=>[f.l,f.n]),source:entry?.featureSourceReview});
      }
      return found;
    }, [["Monk","Warrior of the Mystic Arts","reference-au-warrior-of-the-mystic-arts","Arcana Unleashed"],
      ["Artificer","Reanimator","reference-rthw-reanimator","Ravenloft"]]);
    assert.deepEqual(partialVariants.map(x=>x.id),["reference-au-warrior-of-the-mystic-arts","reference-rthw-reanimator"]);
    for(const result of partialVariants){
      assert.equal(result.source.status,"published_source_text_partial");
      assert.equal(result.source.primaryVerified,false);
      assert.equal(result.source.runtimeVerified,false);
    }
    assert.deepEqual(partialVariants[0].names.map(x=>x[0]),[3,6,6,11,17]);
    assert.match(partialVariants[0].text,/Sorcerer cantrips.*Monk level 10.*five spells.*Wisdom is your spellcasting ability.*one-third.*Community reference: Mystic Arts spell progression/is);
    assert.match(partialVariants[0].text,/Slot level 1: 2 Focus Points \(Monk 6\+\).*Slot level 2: 3 Focus Points \(Monk 7\+\).*Slot level 3: 5 Focus Points \(Monk 13\+\).*Slot level 4: 6 Focus Points \(Monk 19\+\).*Focused Strike/is);
    assert.deepEqual(partialVariants[1].names.map(x=>x[0]),[3,3,3,5,9,9,15]);
    assert.match(partialVariants[1].text,/Reanimated Companion.*Magic action.*within 5 feet.*harmlessly collapses.*acts during your turn.*Dodge limit/is);
    assert.match(partialVariants[1].text,/False Life, Spare the Dying, Witch Bolt.*Antilife Shell, Raise Dead.*Jolt to Life/is);
    assert.match(partialVariants[1].text,/Arcane Conduit.*your own senses.*within 120 feet.*Ferocity.*d6.*Death Burst deals 4d4.*ignores Resistance.*Life Transfer.*current Hit Points/is);
    assert.match(partialVariants[1].text,/interfere with Opportunity Attacks, absorb Lightning damage, and harm nearby creatures in a Death Burst/is);
    assert.match(partialVariants[1].text,/Publisher example:.*Small Undead.*30-foot Speed.*Blindsight to 60 feet.*Lightning damage.*Death Burst.*within 10 feet.*Dexterity save.*Dreadful Swipe.*5-foot reach.*Opportunity Attacks/is);
    assert.match(partialVariants[1].text,/level-3 example does not verify the full published stat block or the companion’s scaling statistics/i);
    assert.match(partialVariants[0].text,/Monk 3: 3 prepared; slots 2 \/ 0 \/ 0 \/ 0.*Monk 7: 5 prepared; slots 4 \/ 2 \/ 0 \/ 0.*Monk 20: 13 prepared; slots 4 \/ 3 \/ 3 \/ 1/is);
    assert.equal((partialVariants[0].text.match(/Monk \d+: \d+ prepared; slots/g)||[]).length,18);
    assert.match(partialVariants[1].text,/Publisher example:.*Crem’s companion is a Small Undead.*Community reference: General Reanimated Companion.*Medium Undead.*5 × your Artificer level.*2d4 Necrotic damage.*4d4.*1d4 \+ your Intelligence modifier/is);

    const tohErrata=await page.evaluate(async cases=>{
      const found=[];
      for(const [cls,name,id] of cases){
        const entry=subclassEntry("2014",cls,name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows
          .find(row=>row.name===name&&row.group===cls&&row.source.includes("Tome of Heroes"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        found.push({id:entry?.id,text});
      }
      return found;
    }, [["Bard","College of Tactics","book-toh_college-of-tactics"],["Cleric","Wind Domain","book-toh_wind-domain"],
      ["Fighter","Pugilist","book-toh_pugilist"],["Paladin","Oath of the Hearth","book-toh_oath-of-the-hearth"],
      ["Ranger","Wasteland Strider","book-toh_wasteland-strider"],["Warlock","Hunter in Darkness","book-toh_hunter-in-darkness"]]);
    assert.deepEqual(tohErrata.map(x=>x.id),["book-toh_college-of-tactics","book-toh_wind-domain","book-toh_pugilist",
      "book-toh_oath-of-the-hearth","book-toh_wasteland-strider","book-toh_hunter-in-darkness"]);
    assert.match(tohErrata[0].text,/Ablative Inspiration.*another area effect.*as a reaction.*saving throw against that spell or effect.*within 10 feet/is);
    assert.match(tohErrata[1].text,/Grasp Not the Wind.*as a bonus action.*flying speed equals your walking speed.*provoke opportunity attacks.*Dire Tempest.*use an action.*within 120 feet.*8d6/is);
    assert.match(tohErrata[2].text,/Opportunistic Brawler.*advantage on initiative rolls.*special reaction.*unarmed strike.*not an Opportunity Attack.*at most once per creature/is);
    assert.doesNotMatch(tohErrata[2].text,/make one opportunity attack against the creature/i);
    assert.match(tohErrata[3].text,/Cease Hostility.*Charisma save.*Turn Boreal Creatures.*Wisdom save.*Aura of the Hearth.*takes none instead.*Icewalker/is);
    assert.match(tohErrata[3].text,/Roaring Fire.*use an action.*for 1 minute.*bright light.*2d8 fire damage.*extra 1d6/is);
    {
      const hearth=await page.evaluate(()=>["2014","2024"].map(ed=>{
        const entry=subclassEntry(ed,"Paladin","Oath of the Hearth",true,"book-toh_oath-of-the-hearth");
        return [entry.id,entry.sourceEdition,entry.openSpellTracks[0].spells.length,entry.featureSourceReview.primaryVerified,entry.featureSourceReview.runtimeVerified];
      }));
      assert.deepEqual(hearth,["2014","2024"].map(()=>["book-toh_oath-of-the-hearth","2014",10,true,false]));
    }
    assert.match(tohErrata[4].text,/Call the Otherworldly.*unoccupied space you can see within 30 feet.*1 hour.*short or long rest.*rating of 5/is);
    assert.match(tohErrata[5].text,/Step Into Shadow.*bonus action.*within 30 feet.*within 5 feet.*frightened.*next attack roll against it before your next turn starts.*short or long rest/is);

    {
      const oaths=await page.evaluate(async names=>{
        const out=[];
        for(const [title,key] of names){
          const id="book-toh_oath-of-"+key;
          const legacy=subclassEntry("2014","Paladin",title,true,id);
          const revised=subclassEntry("2024","Paladin",title,true,id);
          const choice=(await compendiumMatches({query:title,ed:"2014",type:"Subclass"})).rows.find(row=>row.name===title&&row.group==="Paladin"&&row.source.includes("Tome of Heroes"));
          if(!choice)throw new Error("Missing exact Tome oath "+id);
          choice.open(null);
          const d=document.querySelector("#characterReference"), text=d.textContent;
          d.close();
          out.push([legacy?.id,revised?.id,legacy?.openSpellTracks?.[0]?.spells.length??0,legacy?.featureSourceReview?.primaryVerified,legacy?.featureSourceReview?.runtimeVerified,text]);
        }
        return out;
      },[["Oath of Justice","justice"],["Oath of Safeguarding","safeguarding"],["Oath of the Elements","the-elements"],["Oath of the Guardian","the-guardian"],["Oath of the Plaguetouched","the-plaguetouched"]]);
      for(const [legacy,revised,slots,primary,runtime] of oaths){
        assert.ok(legacy);assert.equal(legacy,revised);assert.equal(primary,true);assert.equal(runtime,false);
        assert.equal(slots,legacy.endsWith("-justice")?0:10);
      }
      const texts=oaths.map(row=>row[5]);
      assert.match(texts[0],/Tether of Righteousness.*Printed Oath Spells.*Color Spray.*does not grant spells.*Avatar of Perfect Order/is);
      assert.match(texts[1],/Insurmountable Passage.*up to ten creatures.*Aura of Preservation.*Redoubtable Defender.*four adjoining 10-foot-square/is);
      assert.match(texts[2],/Primordial.*Elemental Companion.*CR 2 or lower.*Elemental Champion.*90-foot flight/is);
      assert.match(texts[3],/Inspired Leadership.*Intelligence 4 or less.*Hold the Line.*Band of Heroes/is);
      assert.match(texts[4],/Protective Aura.*Undead.*Non-Darakhul.*Scourge of Undeath.*sunlight/is);
    }

    {
      const rangerTexts=await page.evaluate(async names=>{
        const out=[];
        for(const [id,name] of names) {
          const row=(await compendiumMatches({ed:"2014",type:"Subclass",query:name})).rows.find(r=>r.name===name&&r.group==="Ranger"&&r.source.includes("Tome of Heroes"));
          if(!row)throw new Error("Missing Tome Ranger "+id);
          row.open(null);const dialog=document.querySelector("#characterReference"), text=dialog.textContent;dialog.close();
          const a=subclassEntry("2014","Ranger",name,true,id);
          const b=subclassEntry("2024","Ranger",name,true,id);
          out.push([a?.id,b?.id,a?.sourceEdition,a?.featureSourceReview.primaryVerified,a?.featureSourceReview.runtimeVerified,a?.openSpellTracks?.[0]?.spells.length??0,text]);
        }
        return out;
      },[["book-toh_beast-trainer","Beast Trainer"],["book-toh_grove-warden","Grove Warden"],["book-toh_haunted-warden","Haunted Warden"],["book-toh_snake-speaker","Snake Speaker"],["book-toh_spear-of-the-weald","Spear of the Weald"],["book-toh_wasteland-strider","Wasteland Strider"]]);
      assert.deepEqual(rangerTexts.map(r=>r[5]),[0,5,5,5,0,5]);
      for(const [a,b,ed,primary,runtime] of rangerTexts){assert.ok(a);assert.equal(a,b);assert.deepEqual([ed,primary,runtime],["2014",true,false]);}
      const [beast,grove,haunted,snake,spear,waste]=rangerTexts.map(r=>r[6]);
      assert.match(beast,/DC 10 Wisdom.*CR 0 counts as 1\/8.*1 hour daily.*Primal Whirlwind/is);
      assert.match(grove,/Whispers of the Forest.*Primeval Awareness.*Intruder.s Bane.*15 feet.*Living Bulwark.*1d8/is);
      assert.match(haunted,/Spirit Usher.*1 minute.*Border Ethereal.*Merge Spirit.*Exhaustion.*Guardian Geist.*half of the damage/is);
      assert.match(snake,/Scaly Transition.*two starting at Ranger 11.*Serpent Shape.*Giant Constrictor Snake.*Decoy Skin.*50%/is);
      assert.match(spear,/Alseid.*20\/60 feet.*d10.*d12.*Canopy.*Ranger 18.*Overwhelm/is);
      assert.match(waste,/Chaotic Strikes.*8 Force.*Call the Otherworldly.*within 30 feet.*Dimensional Step.*Dimension Door/is);
    }

    {
      const checked=await page.evaluate(async rows=>{
        const out=[];
        for(const [id,name] of rows){
          const row=(await compendiumMatches({ed:"2014",type:"Subclass",query:name})).rows.find(r=>r.name===name&&r.group==="Rogue"&&r.source.includes("Tome of Heroes"));
          if(!row)throw new Error("Missing Tome Rogue "+name);
          row.open(null);const dialog=document.querySelector("#characterReference"),detail=dialog.textContent;dialog.close();
          const legacy=subclassEntry("2014","Rogue",name,true,id),revised=subclassEntry("2024","Rogue",name,true,id);
          out.push([legacy.id,revised.id,legacy.sourceEdition,legacy.featureSourceReview.primaryVerified,legacy.featureSourceReview.runtimeVerified,detail]);
        }
        return out;
      },[["book-toh_cat-burglar","Cat Burglar"],["book-toh_dawn-blade","Dawn Blade"]]);
      for(const [a,b,...fields] of checked){assert.equal(a,b);assert.deepEqual(fields.slice(0,3),["2014",true,false]);}
      assert.match(checked[0][5],/Artful Dodger.*half your maximum HP.*normal travel pace.*Constructs or Undead.*1 hour.*proficiency bonus/is);
      assert.match(checked[1][5],/Dawn Strike.*existing Darkvision by 30 feet.*different visible creature.*2d6 at Rogue 10.*Dawn Flare.*10d6.*24 hours/is);
    }

    {
      const casterRogues=await page.evaluate(async titles=>{
        const out=[];
        for(const [id,title] of titles){
          const row=(await compendiumMatches({ed:"2014",type:"Subclass",query:title})).rows.find(r=>r.name===title&&r.source.includes("Tome of Heroes"));
          if(!row)throw new Error("Missing Tome caster Rogue "+title);
          row.open(null);const dialog=document.querySelector("#characterReference"),text=dialog.textContent;dialog.close();
          const a=subclassEntry("2014","Rogue",title,true,id),b=subclassEntry("2024","Rogue",title,true,id);
          out.push([a.id,b.id,a.sourceEdition,a.featureSourceReview.primaryVerified,a.featureSourceReview.runtimeVerified,a.openSpellTracks??null,text]);
        }
        return out;
      },[["book-toh_smuggler","Smuggler"],["book-toh_soulspy","Soulspy"]]);
      for(const [a,b,...fields] of casterRogues){assert.equal(a,b);assert.deepEqual(fields.slice(0,4),["2014",true,false,null]);}
      assert.match(casterRogues[0][6],/Illusion and Transmutation.*Arcanist’s Magic Aura.*level-2 casting.*Slippery as an Eel/is);
      assert.match(casterRogues[1][6],/Divine Symbol.*4d8 at 17.*Abjuration or Necromancy.*Level 4.*Life Thief/is);
    }

    {
      const underfoot=await page.evaluate(async()=>{
        const id="book-toh_underfoot",title="Underfoot";
        const row=(await compendiumMatches({ed:"2014",type:"Subclass",query:title})).rows.find(r=>r.name===title&&r.source.includes("Tome of Heroes"));
        row.open(null);const dialog=document.querySelector("#characterReference"),text=dialog.textContent;dialog.close();
        return ["2014","2024"].map(ed=>{
          const o=subclassEntry(ed,"Rogue",title,true,id);
          return {id:o.id,source:o.sourceEdition,features:o.features.map(f=>f.l),runtime:o.featureSourceReview.runtimeVerified,grants:o.openSpellTracks??null,text};
        });
      });
      assert.deepEqual(underfoot[0],underfoot[1]);
      assert.equal(underfoot[0].source,"2014");
      assert.equal(underfoot[0].runtime,false);
      assert.equal(underfoot[0].grants,null);
      assert.ok(underfoot[0].features.every(l=>l>=3));
      assert.match(underfoot[0].text,/Erina.*Shillelagh.*fourth-level slot at Rogue 19 and 20.*Versatile Shillelagh.*Death From Below/is);
    }

    {
      const sorcerers=await page.evaluate(async printings=>{
        const out=[];
        for(const [id,name] of printings){
          const r=(await compendiumMatches({ed:"2014",type:"Subclass",query:name})).rows.find(x=>x.name===name&&x.group==="Sorcerer"&&x.source.includes("Tome of Heroes"));
          r.open(null);const d=document.querySelector("#characterReference"),text=d.textContent;d.close();
          const a=subclassEntry("2014","Sorcerer",name,true,id),b=subclassEntry("2024","Sorcerer",name,true,id);
          out.push([a.id,b.id,a.sourceEdition,a.featureSourceReview.primaryVerified,a.featureSourceReview.runtimeVerified,a.openSpellTracks??null,text]);
        }
        return out;
      },[["book-toh_cold-blooded","Cold-Blooded"],["book-toh_hungering","Hungering"],["book-toh_resonant-body","Resonant Body"],["book-toh_rifthopper","Rifthopper"],["book-toh_spore-sorcery","Spore Sorcery"],["book-toh_wastelander","Wastelander"]]);
      for(const [a,b,...f] of sorcerers){assert.equal(a,b);assert.deepEqual(f.slice(0,4),["2014",true,false,null]);}
      const [cold,hunger,sound,rift,spore,waste]=sorcerers.map(r=>r[6]);
      assert.match(cold,/Ophidian Metabolism.*starvation.*Insinuating Serpent.*Spirit Venom.*6d4.*Mirrored Lamina/is);
      assert.match(hunger,/Hungry Eyes.*three-quarters cover.*Feast of Arcana.*one spent sorcery point.*Greedy Heart/is);
      assert.match(sound,/tremorsense.*Signature Sound.*Sonic Savant.*Sound and Fury.*2d12 Force/is);
      assert.match(rift,/Shift Space.*960 feet.*4d6 Force.*Tactical Swap.*Familiar Locations.*Dimensional Ambler/is);
      assert.match(spore,/Speak with Plants.*Spore Transmission.*24 hours.*36 hours.*third target.*Spore Form/is);
      assert.match(waste,/Aberrant Physiology.*Binary Mind.*Caustic Tentacle.*2d6 Acid.*Absorb Arcana.*Spontaneous Transformation/is);
    }

    {
      const warlocks=await page.evaluate(async printings=>{
        const out=[];
        for(const [id,name] of printings){
          const r=(await compendiumMatches({ed:"2014",type:"Subclass",query:name})).rows.find(x=>x.name===name&&x.group==="Warlock"&&x.source.includes("Tome of Heroes"));
          if(!r)throw new Error("Missing Tome Warlock "+name);
          r.open(null);const d=document.querySelector("#characterReference"),text=d.textContent;d.close();
          const a=subclassEntry("2014","Warlock",name,true,id),b=subclassEntry("2024","Warlock",name,true,id);
          out.push([a.id,b.id,a.sourceEdition,a.featureSourceReview.primaryVerified,a.featureSourceReview.runtimeVerified,a.openSpellTracks.find(t=>t.mode==="expanded").spells.length,text]);
        }
        return out;
      },[["book-toh_hunter-in-darkness","Hunter in Darkness"],["book-toh_old-wood","Old Wood"],["book-toh_primordial","Primordial"],["book-toh_wyrdweaver","Wyrdweaver"],["book-toh_ancient-dragons","Ancient Dragons"],["book-toh_animal-lords","Animal Lords"]]);
      for(const [i,[a,b,...f]] of warlocks.entries()){assert.equal(a,b);assert.deepEqual(f.slice(0,4),["2014",true,false,i===5?20:10]);}
      assert.match(warlocks[0][6],/Shadow.*next attack roll.*Avatar of Death.*Stunned/is);
      assert.match(warlocks[1][6],/Sap Magic.*25%.*Pact Boons.*Avatar of the Wood.*50%/is);
      assert.match(warlocks[2][6],/Convulsion of the Worldbuilder.*4d8.*Redirection.*DC 12.*10d10 Force/is);
      assert.match(warlocks[3][6],/Probability Wellspring.*d12.*Inconceivable Channeling.*Favored Soul.*loses Advantage.*Disadvantage/is);
      assert.match(warlocks[4][6],/Wyrmling Blessing.*sensor.*Ascended Blessing.*one spent spell slot.*Draconic Manifestation.*without Concentration/is);
      assert.match(warlocks[5][6],/phantom steed.*tree stride.*Patron Companion.*CR 1\/4.*24 hours.*Call the Legions.*7th-level/is);
      assert.doesNotMatch(warlocks[5][6],/phantom seed/i);
    }

    {
      const wizards=await page.evaluate(async printings=>{
        const out=[];
        for(const [id,name] of printings){
          const r=(await compendiumMatches({ed:"2014",type:"Subclass",query:name})).rows.find(x=>x.name===name&&x.group==="Wizard"&&x.source.includes("Tome of Heroes"));
          if(!r)throw new Error("Missing Tome Wizard "+name);
          r.open(null);const d=document.querySelector("#characterReference"),text=d.textContent;d.close();
          const a=subclassEntry("2014","Wizard",name,true,id),b=subclassEntry("2024","Wizard",name,true,id);
          out.push([a.id,b.id,a.sourceEdition,a.featureSourceReview.primaryVerified,a.featureSourceReview.runtimeVerified,a.openSpellTracks?.length??0,text]);
        }
        return out;
      },[["book-toh_cantrip-adept","Cantrip Adept"],["book-toh_courser-mage","Courser Mage"],["book-toh_familiar-master","Familiar Master"],["book-toh_gravebinding","Gravebinding"],["book-toh_school-of-liminality","School of Liminality"],["book-toh_spellsmith","Spellsmith"]]);
      for(const [a,b,...f] of wizards){assert.equal(a,b);assert.deepEqual(f.slice(0,4),["2014",true,false,0]);}
      const [cantrip,courser,familiar,grave,liminal,smith]=wizards.map(row=>row[6]);
      assert.match(cantrip,/Arcane Alacrity.*Wizard level 10.*Cantrip Polymath.*Empowered Cantrips/is);
      assert.match(courser,/Unseen Assailant.*60 feet.*Spell Arrow.*2d4 Force.*Multitudinous Arrows/is);
      assert.match(familiar,/Familiar Savant.*CR 1.*Greater Familiar.*Strengthened Bond.*100 feet.*Companion Concentration/is);
      assert.match(grave,/Hunter of the Dead.*Heart to Heart at Wizard level 2.*Lay to Rest at 9.*Restriction: The Dead Must Rest.*Radiant Nimbus/is);
      assert.match(liminal,/Mulligan.*lower result.*Otherworldly Sense.*Liminal Adept.*Threshold Slip.*Forced Transition/is);
      assert.match(smith,/Spell Transformation.*Spell Honing.*Spell Duality.*two spells.*one Constitution save/is);
    }

    const hofReviewed=await page.evaluate(async cases=>{
      const found=[];
      for(const [cls,name,id] of cases){
        const entry=subclassEntry("2024",cls,name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2024",type:"Subclass"})).rows.find(r=>r.name===name&&r.group===cls&&r.source.includes("Heroes of Faer"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        found.push({id:entry?.id,text,features:Object.fromEntries((entry?.features||[]).map(f=>[f.n,f.d]))});
      }
      return Object.fromEntries(found.map(row=>[row.id,row]));
    }, [["Paladin","Oath of the Noble Genies","reference-hof-oath-of-the-noble-genies"],["Ranger","Winter Walker","reference-hof-winter-walker"],["Sorcerer","Spellfire Sorcery","reference-hof-spellfire-sorcery"]]);
    const winterReviewed=hofReviewed["reference-hof-winter-walker"];
    assert.match(winterReviewed.text,/Heroes of Faer.*1d6 at Ranger level 11.*cannot take the Disengage.*Cone of Cold.*Wisdom modifier.*15-foot Emanation.*nearest unoccupied space/is);
    assert.match(winterReviewed.features["Frozen Haunt"],/level 4 or higher spell slot.*2d4 Cold damage.*1d10 Force damage/s);
    const fireReviewed=hofReviewed["reference-hof-spellfire-sorcery"];
    assert.match(fireReviewed.text,/Heroes of Faer.*Cure Wounds, Guiding Bolt, Lesser Restoration, Scorching Ray.*Aura of Vitality, Dispel Magic.*Fire Shield, Wall of Fire.*Greater Restoration, Flame Strike/is);
    assert.match(fireReviewed.features["Crown of Spellfire"],/5 Sorcery Points.*60-foot Fly Speed.*Incapacitated/s);
    const genieReviewed=hofReviewed["reference-hof-oath-of-the-noble-genies"];
    assert.match(genieReviewed.text,/Heroes of Faer.*Their quests.*Genie Spells.*Contact Other Plane.*Noble Scion/is);
    assert.match(genieReviewed.features["Elemental Smite"],/after casting Divine Smite.*one Channel Divinity use.*exactly one option/s);
    assert.match(genieReviewed.features["Efreeti's Fury"],/another creature you can see within 30 feet of you/i);

    {
      const officialFaerun=await page.evaluate(async cases=>{
        const out=[];
        for(const [cls,name,id] of cases){
          const e=subclassEntry("2024",cls,name,true,id);
          const r=(await compendiumMatches({query:name,ed:"2024",type:"Subclass"})).rows.find(x=>x.name===name&&x.group===cls&&x.source.includes("Heroes of Faer"));
          if(!r||!e)throw Error("Missing official Faerûn subclass "+name);
          r.open(null);const d=document.querySelector("#characterReference"), text=d.textContent;d.close();
          out.push({id:e.id,text,proof:e.featureSourceReview.primaryVerified,runtime:e.featureSourceReview.runtimeVerified,
            features:e.features.map(f=>f.l),tracks:e.openSpellTracks?.length??0});
        }
        return out;
      },[["Bard","College of the Moon","reference-hof-college-of-the-moon"],["Cleric","Knowledge Domain","reference-hof-knowledge-domain"],["Rogue","Scion of the Three","reference-hof-scion-of-the-three"]]);
      assert.deepEqual(officialFaerun.map(x=>x.features),[[3,3,6,14],[3,3,3,6,17],[3,3,9,13,17]]);
      assert.ok(officialFaerun.every(x=>x.proof&&!x.runtime&&x.tracks===0));
      assert.match(officialFaerun[0].text,/Inspired Eclipse.*attack roll.*Lunar Vitality.*Primal Lore.*Moonbeam.*Eventide/is);
      assert.match(officialFaerun[1].text,/Divination choices for Mind Magic.*Legend Lore and Scrying at 9.*Channel Divinity.*without a spell slot or Material components.*Divine Foreknowledge/is);
      assert.match(officialFaerun[2].text,/Bloodthirst.*30 feet.*5 feet.*each of its turns.*regain one expended Bloodthirst use.*die showing 1 or 2 as a 3/is);
    }

    const wowInheritedReferences=await page.evaluate(async cases=>{
      const found=[];
      for(const [cls,name,id] of cases){
        const choice=(await compendiumMatches({query:name,ed:"2024",type:"Subclass"})).rows.find(r=>r.name===name&&r.group===cls&&r.source.includes("World of Warcraft"));
        const adapted=subclassEntry("2024",cls,name,true,id);
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        const core=subFeatsOf("2024",adapted?.baseSubclass).map(([l,n,d])=>({l,n,d}));
        const newChoice=campaignSubclassChoices("2024",cls).some(row=>row[0]===name);
        const historical=campaignSubclassChoices("2024",cls,{includeLegacyReferences:true}).some(row=>row[0]===name);
        const saved=subclassEntry("2024",cls,name)?.features;
        found.push({id:adapted?.id,core,adapted:adapted?.features,text,reference:adapted?.featureSourceReview?.reference,newChoice,historical,saved});
      }
      return found;
    }, [["Hunter","Beast Master","book-wow-subclass-hunter-beast-master"],["Hunter","Hunter","book-wow-subclass-hunter-hunter"],["Mage","Evoker","book-wow-subclass-mage-evoker"],["Priest","Life Domain","book-wow-subclass-priest-life-domain"],["Priest","War Domain","book-wow-subclass-priest-war-domain"],["Shaman","Path of the Berserker","book-wow-subclass-shaman-path-of-the-berserker"],["Shaman","Path of the World Tree","book-wow-subclass-shaman-path-of-the-world-tree"],["Warrior","Battle Master","book-wow-subclass-warrior-battle-master"],["Warrior","Champion","book-wow-subclass-warrior-champion"]]);
    const linkedText=[/Beast Master.*Pet Specialization replaces.*within 60 feet.*Bloodied companion.*Freedom of Movement.*Stoneskin/is,
      /Marksmanship uses.*recommendations.*Short or Long Rest/is,
      /Fire Mage.*Overchannel.*Kirin Tor Renown/is,
      /Holy Priest.*Thaumaturge.*not replace Life Domain/is,
      /holy Paladin.*not a separate Priest specialization/is,
      /fury Warrior.*not as a separate Shaman specialization/is,
      /Restoration.*Totems feature replaces.*Primal Knowledge/is,
      /Arms and Protection.*Battle Shout.*Demoralizing Shout.*Heroic Leap.*Mortal Strike.*Warding Maneuver.*hit by an attack roll.*Resistance/is,
      /Fury Warrior.*scimitar.*not prerequisites/is];
    assert.equal(wowInheritedReferences.length, linkedText.length);
    wowInheritedReferences.forEach((link,i)=>{
      assert.ok(link.id?.startsWith("book-wow-subclass-") && link.core.length>0);
      assert.deepEqual(link.adapted,[...link.core].sort((a,b)=>a.l-b.l),link.id);
      assert.match(link.text,linkedText[i],link.id);
      assert.equal(link.newChoice, i!==4 && i!==5, link.id);
      assert.equal(link.historical, true, link.id);
      assert.deepEqual(link.saved,link.adapted,link.id);
      if(i===4||i===5)assert.match(link.text,/Historical reference.*Existing characters keep their features.*not an option for new characters/is);
    });
    assert.match(wowInheritedReferences[4].reference,/Paladin.*War Clerics sidebar/);
    assert.match(wowInheritedReferences[5].reference,/Warrior.*Berserker Barbarians sidebar/);

    const petReference=wowInheritedReferences[0].text;
    for(const [form,count] of [["Land",33],["Sky",9],["Sea",4],["Land or Sea",1]]){
      const heading=`${form} (${count}): `;
      const start=petReference.indexOf(heading);
      assert.ok(start>=0,`Missing Pet Families section: ${heading}`);
      const end=petReference.indexOf(".",start);
      assert.equal(petReference.slice(start+heading.length,end).split("; ").length,count,heading);
    }
    assert.match(petReference,/Basilisk: Cunning, Slow.*Direhorn \(triceratops\) \[unusual\]: Tenacity, Cleave/is);
    assert.match(petReference,/Ray: Ferocity, Vex.*Frenzy \(piranha-like fish\): Ferocity, Cleave.*Serpent: Cunning, Graze/is);
    assert.equal(petReference.match(/\[unusual\]/g)?.length,5);
    assert.match(petReference,/special taming ability.*magical tome.*the app does not apply the setting-specific pet rules/is);

    const wowEvokerOverlay=await page.evaluate(async()=>{
      const row=subclassEntry("2024","Evoker","Draconic Sorcery",true,"book-wow-subclass-evoker-draconic-sorcery");
      const normal=progressionRows("2024","subclass","Sorcerer","Draconic Sorcery").flat().map(x=>x[0]);
      const choice=(await compendiumMatches({query:"Draconic Sorcery",ed:"2024",type:"Subclass"})).rows.find(r=>r.name==="Draconic Sorcery"&&r.group==="Evoker"&&r.source.includes("World of Warcraft"));
      let text="";
      if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
      return {id:row?.id,levels:row?.features.map(x=>[x.l,x.n]),normal,text,tracks:row?.spellTracks};
    });
    assert.equal(wowEvokerOverlay.id,"book-wow-subclass-evoker-draconic-sorcery");
    assert.deepEqual(wowEvokerOverlay.levels,[[3,"Evoker Spells"],[3,"Draconic Resilience"],[6,"Elemental Affinity"],[14,"Dragon Wings"],[18,"Dragon Companion"]]);
    assert.ok(wowEvokerOverlay.normal.includes("Draconic Spells")&&!wowEvokerOverlay.normal.includes("Evoker Spells"));
    assert.deepEqual(Object.keys(wowEvokerOverlay.tracks),["All","Augmentation","Devastation","Preservation"]);
    assert.deepEqual(Object.values(wowEvokerOverlay.tracks).map(track=>track["9"][0]),["Summon Dragon","Breath of Eons","Shattering Star","Dream Flight"]);
    assert.match(wowEvokerOverlay.text,/World of Warcraft.*replacing only Draconic Spells.*one specialization column.*Chromatic Orb.*Time Dilation.*Dream Flight.*Dragon Wings.*3 Sorcery Points.*Dragon Companion.*Concentration/s);

    // The publisher digital source is also the fixture origin for Open5e Originals.
    // Keep this reference test separate from runtime or edition conversion.
    const openOriginals = await page.evaluate(async cases => {
      const entries=[];
      for (const [ed,cls,name,id,src,count] of cases) {
        const row = subclassEntry(ed,cls,name,true,id);
        const entry = (await compendiumMatches({query:name,ed,type:"Subclass"})).rows.find(
          x=>x.group===cls && x.name===name && x.source.includes("Open5e"));
        let text="";
        if(entry){entry.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        const shown = (row?.features||[]).map(f=>[
          f.n, f.l, text.includes(f.d.replace(/\r\n?/g,"\n")),
        ]);
        entries.push({id:row?.id,source:row?.src,sourceEdition:row?.sourceEdition,count,text,shown});
      }
      return entries;
    }, [
      ["2014","Fighter","Arcane Warrior","book-open5e_arcane-warrior","open5e",6],
      ["2014","Druid","Circle of the Many","book-open5e_circle-of-the-many","open5e",5],
      ["2014","Bard","College of Skalds","book-open5e_college-of-skalds","open5e",4],
      ["2014","Cleric","Demise Domain","book-open5e_demise-domain","open5e",7],
      ["2014","Rogue","Eldritch Trickster","book-open5e_eldritch-trickster","open5e",5],
      ["2014","Cleric","Mischief Domain","book-open5e_mischief-domain","open5e",6],
      ["2014","Paladin","Oathless Betrayer","book-open5e_oathless-betrayer","open5e",6],
      ["2014","Wizard","School of Abjuring and Warding","book-open5e_school-of-abjuring-and-warding","open5e",5],
      ["2014","Wizard","School of Necrotic Arts","book-open5e_school-of-necrotic-arts","open5e",5],
      ["2014","Wizard","School of Divining and Soothsaying","book-open5e_school-of-divining-and-soothsaying","open5e",5],
      ["2014","Wizard","School of Illusions and Phantasms","book-open5e_school-of-illusions-and-phantasms","open5e",5],
      ["2014","Cleric","Storm Domain","book-open5e_storm-domain","open5e",7],
      ["2014","Warlock","The Ancient Fey Court","book-open5e_the-ancient-fey-court","open5e",5],
      ["2014","Warlock","The Great Elder Thing","book-open5e_the-great-elder-thing","open5e",5],
      ["2014","Monk","Way of Shadowdancing","book-open5e_way-of-shadowdancing","open5e",4],
      ["2014","Sorcerer","Wyrd Magic","book-open5e_wyrd-magic","open5e",5],
      ["2024","Wizard","Abjurationist","book-open5e_abjurationist","open5e-2024",5]
    ]);
    assert.equal(openOriginals.length,17);
    for (const result of openOriginals) {
      assert.equal(result.shown.length,result.count,result.id);
      assert.ok(result.shown.every(x=>x[1]>=1&&x[1]<=20&&x[2]),result.id);
      assert.match(result.text,/Open5e/);
      assert.equal(result.sourceEdition,result.source==="open5e"?"2014":"2024",result.id);
    }
    assert.deepEqual(openOriginals.find(x=>x.id==="book-open5e_oathless-betrayer").shown.filter(x=>/^Oath Spells|^Tenets/.test(x[0])).map(x=>x[1]),[3,3]);
    assert.equal(openOriginals.find(x=>x.id==="book-open5e_eldritch-trickster").shown.find(x=>x[0]==="Sleight of Mage Hand")[1],3);
    assert.match(openOriginals.find(x=>x.id==="book-open5e_wyrd-magic").text,/Flood of Chaos.*99-00/s);
    const necroticText = openOriginals.find(x=>x.id==="book-open5e_school-of-necrotic-arts").text;
    assert.match(necroticText,/Expert Necromancer.*abjuration school.*Source note.*Ask your DM.*app does not apply this discount/is);
    assert.match(openOriginals.find(x=>x.id==="book-open5e_abjurationist").text,/Aegis Extension.*Vulnerabilities or Resistances.*Anti-Magician.*Dispel Magic/s);

    const fizbanSubclasses=await page.evaluate(async()=>{
      const rows=[];
      for(const [cls,name,id] of [
        ["Monk","Way of the Ascendant Dragon","reference-ftd-monk-way-of-the-ascendant-dragon"],
        ["Ranger","Drakewarden","reference-ftd-ranger-drakewarden"]
      ]){
        const row=subclassEntry("2014",cls,name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group===cls&&r.source.includes("Fizban"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,text,features:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))});
      }
      return rows;
    });
    assert.deepEqual(fizbanSubclasses.map(x=>[x.id,x.src]),[["reference-ftd-monk-way-of-the-ascendant-dragon","ftd"],["reference-ftd-ranger-drakewarden","ftd"]]);
    assert.match(fizbanSubclasses[0].features["Breath of the Dragon"],/20-foot cone.*30-foot line 5 feet wide.*two Martial Arts dice.*three dice at Monk level 11.*half.*2 ki points/s);
    assert.match(fizbanSubclasses[0].features["Ascendant Aspect"],/1 additional ki.*60-foot cone.*90-foot line.*four Martial Arts dice.*Blindsight.*total cover.*Explosive Fury.*3d10/s);
    assert.match(fizbanSubclasses[0].text,/Fizban.*Bahamut.*Draconic Presence.*Only turning a failure into a success.*Frightful Presence.*end of each of its turns.*3 ki points/s);
    assert.match(fizbanSubclasses[1].features["Drake Companion"],/free space within 30 feet.*immediately after you.*Dodges.*incapacitated.*spell slot of level 1 or higher.*Small Dragon.*AC 14 \+ your proficiency bonus.*one d10 Hit Die.*Infused Strikes.*weapon attack/s);
    assert.match(fizbanSubclasses[1].features["Perfected Bond"],/Large.*flight while you ride.*2d6 extra total.*within 30 feet.*resistance to that instance/s);
    assert.match(fizbanSubclasses[1].text,/Fizban.*Thaumaturgy.*cannot use this flying speed while you ride.*30-foot cone.*8d6.*10d6 at Ranger 15.*slot of level 3 or higher/s);

    const ravenloftSubclasses=await page.evaluate(async()=>{
      const rows=[];
      for(const [cls,name,id] of [
        ["Bard","College of Spirits","reference-vrgr-bard-college-of-spirits"],
        ["Warlock","The Undead","reference-vrgr-warlock-the-undead"]
      ]){
        const row=subclassEntry("2014",cls,name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group===cls&&r.source.includes("Van Richten"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,text,features:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))});
      }
      return rows;
    });
    assert.deepEqual(ravenloftSubclasses.map(x=>[x.id,x.src]),[["reference-vrgr-bard-college-of-spirits","vrgr"],["reference-vrgr-warlock-the-undead","vrgr"]]);
    assert.match(ravenloftSubclasses[0].features["Tales from Beyond"],/spell save DC.*1, Clever Animal.*2, Renowned Duelist.*3, Beloved Friends.*4, Runaway.*5, Avenger.*6, Traveler.*7, Beguiler.*8, Phantom.*9, Brute.*10, Dragon.*11, Angel.*12, Mind-Bender/s);
    assert.match(ravenloftSubclasses[0].features["Spirit Session"],/1-hour ritual.*short or long rest.*including you.*Divination or Necromancy.*level cannot exceed.*start of your next long rest/s);
    assert.match(ravenloftSubclasses[0].text,/Van Richten.*Guidance.*60 feet.*one of its damage or healing rolls.*Mystical Connection.*both dice match/s);
    assert.match(ravenloftSubclasses[1].features["Spirit Projection"],/1 hour.*concentration.*teleport your body.*Conjuration and Necromancy.*without a gold cost.*hover.*difficult terrain.*1d10 Force.*once on each of your turns.*half.*long rest/s);
    assert.match(ravenloftSubclasses[1].text,/Van Richten.*not automatic grants.*Bane and False Life.*Antilife Shell and Cloudkill.*Form of Dread.*Grave Touched.*Necrotic Husk.*1d4 long rests/s);

    const ravnicaAndGiant=await page.evaluate(async()=>{
      const rows=[];
      for(const [cls,name,id,src,source] of [
        ["Cleric","Order Domain","reference-ggr-cleric-order-domain","ggr","Ravnica"],
        ["Druid","Circle of Spores","reference-ggr-druid-circle-of-spores","ggr","Ravnica"],
        ["Barbarian","Path of the Giant","reference-bgg-barbarian-path-of-the-giant","bgg","Giants"]
      ]){
        const row=subclassEntry("2014",cls,name,true,id);
        const matches=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.filter(r=>r.name===name&&r.group===cls);
        const choice=matches.find(r=>r.source.includes(source));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:row?.id,src:row?.src,expected:src,text,sources:matches.map(r=>r.source)});
      }
      return rows;
    });
    assert.deepEqual(ravnicaAndGiant.map(x=>x.src),ravnicaAndGiant.map(x=>x.expected));
    assert.match(ravnicaAndGiant[0].text,/Ravnica.*Command and Heroism.*Commune and Dominate Person.*spend their reaction.*fail.*drop.*not part of the Ravnica original/s);
    assert.match(ravnicaAndGiant[1].text,/Ravnica.*Chill Touch.*1d4 Necrotic.*1d10.*4 temporary hit points.*1d6 Poison.*10 minutes.*10-foot cube.*once per turn/s);
    assert.ok(ravnicaAndGiant[1].sources.some(source=>source.includes("Tasha")));
    assert.match(ravnicaAndGiant[2].text,/Giants.*Druidcraft or Thaumaturgy.*Rage Damage bonus.*20-foot normal range.*60-foot long range.*returns to your hand.*DC is 8.*Large or Huge.*2d6/s);

    const revisedArcana=await page.evaluate(async()=>{
      const targets=[
        ["Cleric","Arcana Domain","arcana-domain"],["Fighter","Arcane Archer","arcane-archer"],
        ["Warlock","Vestige Patron","vestige-patron"],["Wizard","Conjurer","conjurer"],
        ["Wizard","Enchanter","enchanter"],["Wizard","Necromancer","necromancer"],["Wizard","Transmuter","transmuter"]
      ];
      const results=[];
      for(const [cls,name,key] of targets){
        const id="reference-au-"+key;
        const option=subclassEntry("2024",cls,name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2024",type:"Subclass"})).rows.find(row=>row.name===name&&row.group===cls&&row.source.includes("Arcana Unleashed"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        results.push({id:option?.id,expected:id,source:option?.src,text});
      }
      return results;
    });
    assert.ok(revisedArcana.every(x=>x.id===x.expected&&x.source==="au"));
    [
      /Arcana Unleashed.*Nystul.*2d8.*first save.*Dispell.*one Wizard spell of each of levels 6, 7, 8 and 9/is,
      /Arcana Unleashed.*d8 at Fighter 10, d10 at 15 and d12 at 18.*Piercing.*Seeking.*120-foot vine.*Indomitable Teleport/is,
      /Arcana Unleashed.*1-minute ceremony.*AC 13.*30 feet with hover.*Life, Light, Trickery or War.*Pact Magic slot.*capped at 9/is,
      /Arcana Unleashed.*30 feet.*60 feet.*except Force, Necrotic, Psychic and Radiant.*half its normal maximum.*level 5 or higher/is,
      /Arcana Unleashed.*Charmed.*incapacitated.*effective level by one.*same roll.*Intelligence save/is,
      /Arcana Unleashed.*Skeleton, Zombie.*60 feet.*Arcane Recovery.*Animate Dead.*Bloodied.*remaining Hit Dice/is,
      /Arcana Unleashed.*Constitution saving throw proficiency.*2d6.*Tremorsense.*Polymorph.*level 7.*Raise Dead.*3d10/is
    ].forEach((pattern,index)=>assert.match(revisedArcana[index].text,pattern,revisedArcana[index].expected));

    const revisedRavenloft=await page.evaluate(async()=>{
      const targets=[
        ["Bard","College of Spirits","college-of-spirits"],["Cleric","Grave Domain","grave-domain"],
        ["Ranger","Hollow Warden","hollow-warden"],["Rogue","Phantom","phantom"],
        ["Sorcerer","Shadow Sorcery","shadow-sorcery"],["Warlock","Undead Patron","undead-patron"]
      ];
      const results=[];
      for(const [cls,name,key] of targets){
        const id="reference-rthw-"+key;
        const option=subclassEntry("2024",cls,name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2024",type:"Subclass"})).rows.find(row=>row.name===name&&row.group===cls&&row.source.includes("Horrors Within"));
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        results.push({id:option?.id,expected:id,source:option?.src,text});
      }
      return results;
    });
    assert.ok(revisedRavenloft.every(x=>x.id===x.expected&&x.source==="rthw"));
    [
      /Horrors Within.*Guidance.*60 feet.*1 Beloved.*8 Shade.*12 Priest.*Spirit Guardians.*Half Cover/is,
      /Horrors Within.*1d4 Necrotic.*1d6.*Spare the Dying.*Disadvantage on attacks and saves.*halve.*costly or consumed/is,
      /Horrors Within.*Wrathful Smite.*Steel Wind Strike.*Favored Enemy.*\+2 at Ranger level 11.*1d10.*Sap or Slow.*twice your Ranger level/is,
      /Horrors Within.*Dexterity modifier.*Tiny soul trinkets.*four at 17.*Speak with Dead.*1d10 Force.*Initiative/is,
      /Horrors Within.*Blindsight out to 10 feet.*DC 5 \+ damage taken.*Hunger of Hadar.*Summon Beast.*1 minute.*120 feet.*Force and Radiant/is,
      /Horrors Within.*1d10 \+ Warlock level.*Summon Undead.*resistance.*2d10.*one Exhaustion level.*priced or consumed materials/is
    ].forEach((pattern,index)=>assert.match(revisedRavenloft[index].text,pattern,revisedRavenloft[index].expected));

    const warcraftText=await page.evaluate(async()=>{
      const targets=[
        ["Paladin","Oath of the Ebon Blade","oath-of-the-ebon-blade","Death Knight","deathknight"],
        ["Ranger","Demon Hunter","demon-hunter","Demon Hunter","demonhunter"],
        ["Paladin","Oath of the Holy","oath-of-the-holy"],
        ["Cleric","Discipline Domain","discipline-domain","Priest","priest"],
        ["Cleric","Shadow Domain","shadow-domain","Priest","priest"],
        ["Barbarian","Path of the Elements","path-of-the-elements","Shaman","shaman"],
        ["Monk","Warrior of Mystic Brews","warrior-of-mystic-brews"],
        ["Rogue","Swashbuckler","swashbuckler"],
        ["Barbarian","Path of the Spiritual Guardian","path-of-the-spiritual-guardian","Shaman","shaman"]
      ];
      const rows=[];
      for(const [cls,name,key,aliasClass,aliasKey] of targets){
        const id="reference-wow-"+key;
        const option=subclassEntry("2024",cls,name,true,id);
        const choice=(await compendiumMatches({query:name,ed:"2024",type:"Subclass"})).rows.find(row=>row.name===name&&row.group===cls&&row.source.includes("World of Warcraft"));
        const alias=aliasClass?subclassEntry("2024",aliasClass,name,true,"book-wow-subclass-"+aliasKey+"-"+key):null;
        let text="";
        if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");text=dialog.textContent;dialog.close();}
        rows.push({id:option?.id,expected:id,source:option?.src,text,aliasKey,aliasId:alias?.id,aliasDesc:alias?.desc,desc:option?.desc,aliasRules:alias?.features?.map(f=>f.d),rules:option?.features?.map(f=>f.d)});
      }
      return rows;
    });
    assert.ok(warcraftText.every(row=>row.id===row.expected&&row.source==="wow"));
    for(const row of warcraftText.filter(row=>row.aliasKey)){
      assert.equal(row.aliasId,"book-wow-subclass-"+row.aliasKey+"-"+row.expected.slice("reference-wow-".length));
      assert.equal(row.aliasDesc,row.desc);
      assert.deepEqual(row.aliasRules,row.rules);
    }
    [
      /World of Warcraft.*Death Grip.*Bonestorm.*Cone of Cold.*1d4 Cold.*8d6 Cold.*level 4 slot/is,
      /World of Warcraft.*Throw Glaive.*Devourer.*Sigil of Chains.*Feather Fall.*10-foot emanation.*30 feet.*Counterspell.*2d12/is,
      /World of Warcraft.*Channel Divinity.*1 minute.*Mass Cure Wounds.*extra 1d6.*Radiant damage.*Bright Light/is,
      /World of Warcraft.*blessed.*Arcane Vigor.*2d10.*1d10.*resists all damage.*extra bolt per slot level/is,
      /World of Warcraft.*1d10 Necrotic.*Shadow Word: Pain.*Void Eruption.*Hide.*1d6.*40-foot Fly Speed/is,
      /World of Warcraft.*Icefury.*Lava Burst.*Lightning Bolt.*Elementalism.*Wind Wall.*resistance to Cold, Fire and Lightning/is,
      /World of Warcraft.*Brewer’s Supplies.*5 feet of movement.*Cinnamon Dragon.*Blue Lightning.*two different Mystic Brew/is,
      /World of Warcraft.*Cunning Strike.*Awe costs 3d6.*Parrying Stance.*another attack against the same creature/is,
      /World of Warcraft.*Distract.*Hinder.*1d4.*Rage Damage bonus.*Augury or Clairvoyance.*18–20/is
    ].forEach((pattern,index)=>assert.match(warcraftText[index].text,pattern,warcraftText[index].expected));

    const tceDruids=await page.evaluate(async()=>{
      const names=["Circle of Spores","Circle of Stars","Circle of Wildfire"];
      const keys=["spores","stars","wildfire"];
      const rows=names.map((name,i)=>{
        const row=subclassEntry("2014","Druid",name,true,"reference-tce-druid-circle-of-"+keys[i]);
        return {id:row?.id,src:row?.src,rules:Object.fromEntries((row?.features||[]).map(x=>[x.n,x.d]))};
      });
      const ravnica=subclassEntry("2014","Druid",names[0],true,"reference-ggr-druid-circle-of-spores");
      const choice=(await compendiumMatches({query:names[2],ed:"2014",type:"Subclass"})).rows.find(r=>r.name===names[2]&&r.group==="Druid"&&r.source.includes("Tasha"));
      let preview="";
      if(choice){choice.open(null);const dialog=document.querySelector("#characterReference");preview=dialog.textContent;dialog.close();}
      return {rows,preview,ravnica:ravnica?.src};
    });
    assert.deepEqual(tceDruids.rows.map(x=>[x.src,x.id]),[
      ["tce","reference-tce-druid-circle-of-spores"],["tce","reference-tce-druid-circle-of-stars"],["tce","reference-tce-druid-circle-of-wildfire"],
    ]);
    assert.equal(tceDruids.ravnica,"ggr");
    const [tceSpores,tceStars,tceFire]=tceDruids.rows.map(x=>x.rules);
    assert.match(tceSpores["Circle Spells"],/Chill Touch.*Gentle Repose.*Gaseous Form.*Cloudkill and Contagion/s);
    assert.match(tceSpores["Symbiotic Entity"],/4 temporary hit points per Druid level.*extra 1d6 necrotic.*10 minutes.*Wild Shape again/s);
    assert.match(tceSpores["Fungal Infestation"],/Small or Medium.*1 hit point.*one melee attack.*1 hour.*minimum one/s);
    assert.match(tceSpores["Spreading Spores"],/10-foot cube.*once per turn.*cannot use your Halo of Spores reaction/s);
    assert.match(tceStars["Star Map"],/While holding.*Guidance.*Guiding Bolt.*proficiency bonus.*one-hour ceremony/s);
    assert.match(tceStars.Dragon,/Intelligence or Wisdom.*Constitution saving throw to keep concentration.*20-foot fly speed with hover/s);
    assert.match(tceStars["Cosmic Omen"],/even roll gives Weal.*odd roll gives Woe.*about to make.*add it with Weal or subtract it with Woe/s);
    assert.match(tceStars["Twinkling Constellations"],/2d8 instead of 1d8.*start of each of your turns/s);
    assert.match(tceFire["Summon Wildfire Spirit"],/Wild Shape use.*30 feet.*2d6 fire damage.*Dodges.*Fiery Teleportation.*15 feet.*departure space/s);
    assert.match(tceFire["Enhanced Bond"],/add 1d8 to one.*range is not Self.*either you or the spirit/s);
    assert.match(tceFire["Cauterizing Flames"],/Small or larger.*30 feet.*use your reaction.*2d10.*proficiency bonus/s);
    assert.match(tceFire["Blazing Revival"],/unconscious.*120 feet.*half your maximum hit points.*long rest/s);
    assert.match(tceDruids.preview,/Tasha.*Burning Hands and Cure Wounds.*Flame Strike and Mass Cure Wounds.*Fiery Teleportation/s);

    const tashasMartialBard = await page.evaluate(async () => {
      const entries = [
        ["Barbarian","Path of the Beast","barbarian-path-of-the-beast",["Form of the Beast","Bestial Soul","Infectious Fury","Call the Hunt"]],
        ["Barbarian","Path of Wild Magic","barbarian-path-of-wild-magic",["Magic Awareness","Wild Surge","Bolstering Magic","Unstable Backlash","Controlled Surge"]],
        ["Bard","College of Creation","bard-college-of-creation",["Mote of Potential","Performance of Creation","Animating Performance","Creative Crescendo"]],
        ["Bard","College of Eloquence","bard-college-of-eloquence",["Silver Tongue","Unsettling Words","Unfailing Inspiration","Universal Speech","Infectious Inspiration"]],
      ];
      const exact = entries.map(([cls,name,id,features]) => {
        const row=subclassEntry("2014",cls,name,true,"reference-tce-"+id);
        return {id:row?.id,source:row?.src, rules:features.map(n=>row?.features.find(f=>f.n===n)?.d||"")};
      });
      const theros=subclassEntry("2014","Bard","College of Eloquence",true,"reference-mot-bard-college-of-eloquence");
      const printed=(await compendiumMatches({query:"Path of Wild Magic",ed:"2014",type:"Subclass"})).rows.find(r=>r.source.includes("Tasha")&&r.group==="Barbarian"&&r.name==="Path of Wild Magic");
      let opened="";
      if(printed){printed.open(null);const dialog=document.querySelector("#characterReference");opened=dialog.textContent;dialog.close();}
      return {exact, theros:theros?.id, opened};
    });
    assert.deepEqual(tashasMartialBard.exact.map(x=>[x.source,x.id]),[
      ["tce","reference-tce-barbarian-path-of-the-beast"],["tce","reference-tce-barbarian-path-of-wild-magic"],
      ["tce","reference-tce-bard-college-of-creation"],["tce","reference-tce-bard-college-of-eloquence"],
    ]);
    assert.equal(tashasMartialBard.theros,"reference-mot-bard-college-of-eloquence");
    const therosComparisons=await page.evaluate(async cases=>{
      const out=[];
      for(const [cls,name,key] of cases){
        const legacy=subclassEntry("2014",cls,name,true,"reference-mot-"+key);
        const tasha=subclassEntry("2014",cls,name,true,"reference-tce-"+key);
        const found=(await compendiumMatches({query:name,ed:"2014",type:"Subclass"})).rows.find(r=>r.name===name&&r.group===cls&&r.source.includes("Theros"));
        if(!found)throw new Error("Missing Theros compendium result for "+name);
        found.open(null);const dialog=document.querySelector("#characterReference"), text=dialog.textContent;dialog.close();
        out.push({id:legacy.id,src:legacy.src,tasha:tasha.id,review:legacy.featureSourceReview,text});
      }
      return out;
    },[["Bard","College of Eloquence","bard-college-of-eloquence"],["Paladin","Oath of Glory","paladin-oath-of-glory"]]);
    for(const row of therosComparisons){
      assert.equal(row.src,"mot");assert.notEqual(row.id,row.tasha);
      assert.equal(row.review.status,"community_comparison");assert.equal(row.review.primaryVerified,false);assert.equal(row.review.runtimeVerified,false);
      assert.match(row.text,/Community comparison/i);
    }
    assert.match(therosComparisons[0].text,/Silver Tongue.*9 or less.*Unsettling Words.*within 60 feet.*Unfailing Inspiration.*keep the die.*Universal Speech.*1 hour.*Infectious Inspiration.*minimum one/is);
    assert.match(therosComparisons[1].text,/Guiding Bolt, Heroism.*Commune, Flame Strike.*Inspiring Smite.*2d8 \+ your Paladin level.*Peerless Athlete.*10 minutes.*Aura of Alacrity.*within 5 feet.*reaches 10 feet.*Glorious Defense.*Living Legend.*level 5 spell slot/is);

    const [tceBeast,tceWild,tceCreation,tceEloquence]=tashasMartialBard.exact.map(x=>x.rules);
    assert.ok([tceBeast,tceWild,tceCreation,tceEloquence].every(r=>r.every(Boolean)));
    assert.match(tceBeast[0],/below half.*empty hand.*Attack action.*10 feet.*1d8 to your AC/s);
    assert.match(tceBeast[1],/short or long rest.*underwater breathing.*ceilings.*once per turn.*Athletics/s);
    assert.match(tceBeast[2],/Constitution modifier.*Wisdom|Wisdom.*Constitution modifier.*2d12 psychic/s);
    assert.match(tceBeast[3],/5 temporary hit points.*1d6.*each of its own turns/s);
    assert.match(tceWild[1],/1:.*necrotic.*2:.*Teleport.*3:.*spirit.*4:.*20\/60.*5:.*1d6 force.*6:.*AC.*7:.*terrain.*8:.*blinded/s);
    assert.match(tceWild[2],/10-minute.*1d3.*slot.*recipient.*long rest/s);
    assert.match(tceWild[4],/Matching dice.*select any result/s);
    assert.match(tceCreation[0],/Constitution saves.*temporary hit points.*does not require a hit/s);
    assert.match(tceCreation[1],/20 gp.*Large at Bard level 6.*Huge at level 14.*slot of level 2/s);
    assert.match(tceCreation[2],/Dodges.*share the bonus action.*slot of level 3.*1d10/s);
    assert.match(tceCreation[3],/no gold limit.*two.*Small or Tiny/s);
    assert.match(tceEloquence[1],/60 feet.*first saving throw before your next turn/s);
    assert.match(tceEloquence[2],/still fails.*retain the die/s);
    assert.match(tceEloquence[4],/60 feet.*different creature.*hear you.*no normal Inspiration use/s);
    assert.match(tashasMartialBard.opened,/Tasha.*Wild Surge.*20\/60 feet.*blinded/s);

    const xanatharFighter=await page.evaluate(async()=>{
      const text=(sub,l,n)=>progressionRows("2014","subclass","Fighter",sub)[l-1].find(f=>f[0]===n)?.[1]||"";
      const choice=(await compendiumMatches({query:"Arcane Archer",ed:"2014",type:"Subclass"})).rows.find(x=>x.name==="Arcane Archer"&&x.group==="Fighter"&&x.source.includes("Xanathar"));
      let rendered="";
      if(choice){
        choice.open(null);
        const d=document.querySelector("#characterReference");rendered=d.textContent;d.close();
      }
      return {
        keys:["Arcane Archer","Cavalier","Samurai"].map(s=>subclassEntry("2014","Fighter",s)?.src),
        shot:text("Arcane Archer",3,"Arcane Shot"), options:text("Arcane Archer",3,"Arcane Shot Options"),
        learns:[7,10,15,18].map(l=>text("Arcane Archer",l,"Additional Arcane Shot Option")),
        mark:text("Cavalier",3,"Unwavering Mark"), defender:text("Cavalier",18,"Vigilant Defender"),
        spirit:text("Samurai",3,"Fighting Spirit"), last:text("Samurai",18,"Strength before Death"),rendered,
      };
    });
    assert.deepEqual(xanatharFighter.keys,["xge","xge","xge"]);
    assert.match(xanatharFighter.shot,/shortbow or longbow.*need not be magical.*short or long rest/s);
    assert.match(xanatharFighter.options,/8 [+] proficiency bonus [+] Intelligence modifier/);
    assert.equal(xanatharFighter.options.split("\n").filter(x=>/Arrow:/.test(x)).length,8);
    assert.match(xanatharFighter.options,/Grasping Arrow:.*Athletics.*Piercing Arrow:.*30-foot line.*Seeking Arrow:.*reveals its location/s);
    for(const [i,threshold] of ["third","fourth","fifth","sixth"].entries())assert.ok(xanatharFighter.learns[i].includes(threshold));
    assert.match(xanatharFighter.mark,/Within 5 feet.*bonus action on your next turn.*Strength modifier/s);
    assert.match(xanatharFighter.defender,/opportunity attack only.*same turn as your normal reaction/s);
    assert.match(xanatharFighter.spirit,/5 temporary hit points.*10 at Fighter level 10 and 15 at level 15.*three uses/s);
    assert.match(xanatharFighter.last,/0 hit points.*extra turn.*three failures.*long rest/s);
    assert.match(xanatharFighter.rendered,/Xanathar.*Banishing Arrow.*Shadow Arrow/s);

    const xanatharMonkPaladin=await page.evaluate(()=>{
      const specs=[
        ["Monk","Way of the Drunken Master",17,"Intoxicated Frenzy"],
        ["Monk","Way of the Kensei",3,"Path of the Kensei"],
        ["Monk","Way of the Sun Soul",11,"Searing Sunburst"],
        ["Paladin","Oath of Conquest",3,"Oath Spells"],
        ["Paladin","Oath of Conquest",7,"Aura of Conquest"],
        ["Paladin","Oath of Redemption",3,"Oath Spells"],
        ["Paladin","Oath of Redemption",7,"Aura of the Guardian"],
        ["Paladin","Oath of Redemption",20,"Emissary of Redemption"],
      ];
      return specs.map(([cls,sub,l,n])=>[
        subclassEntry("2014",cls,sub)?.src,
        progressionRows("2014","subclass",cls,sub)[l-1].find(r=>r[0]===n)?.[1]||"",
      ]);
    });
    assert.deepEqual(xanatharMonkPaladin.map(x=>x[0]),Array(8).fill("xge"));
    for(const [i,match] of [
      /maximum of five.*different creature/s,/longbows are allowed.*levels 6, 11, and 17.*calligrapher/s,
      /150 feet.*20 feet.*Opaque total cover.*up to 3 ki/s,/Armor of Agathys, Command.*Cloudkill, Dominate Person/s,
      /30 feet at Paladin level 18.*total cover.*speed 0.*starts its turn/s,
      /Sanctuary, Sleep.*Hold Monster, Wall of Force/s,/Other effects stay.*cannot be reduced in any way.*30 feet/s,
      /other creatures.*both benefits stop working against that creature/s,
    ].entries())assert.match(xanatharMonkPaladin[i][1],match);

    const xanatharRangerRogue=await page.evaluate(()=>{
      const specs=[
        ["Ranger","Gloom Stalker",3,"Dread Ambusher"],["Ranger","Gloom Stalker",3,"Gloom Stalker Magic"],
        ["Ranger","Horizon Walker",11,"Distant Strike"],["Ranger","Horizon Walker",3,"Horizon Walker Magic"],
        ["Ranger","Monster Slayer",15,"Slayer's Counter"],["Ranger","Monster Slayer",3,"Monster Slayer Magic"],
        ["Rogue","Inquisitive",3,"Insightful Fighting"],["Rogue","Mastermind",3,"Master of Tactics"],
        ["Rogue","Scout",17,"Sudden Strike"],["Rogue","Swashbuckler",9,"Panache"],
      ];
      const revised=progressionRows("2024","subclass","Ranger","Gloom Stalker")[2].find(r=>r[0]==="Dread Ambusher")?.[1]||"";
      return {revised, rows:specs.map(([cls,sub,l,n])=>[
        subclassEntry("2014",cls,sub)?.src,
        progressionRows("2014","subclass",cls,sub)[l-1].find(r=>r[0]===n)?.[1]||"",
      ])};
    });
    assert.deepEqual(xanatharRangerRogue.rows.map(x=>x[0]),Array(10).fill("xge"));
    for(const [i,match] of [
      /first turn in combat.*one extra weapon attack.*extra 1d8/s,/Disguise Self.*Greater Invisibility.*Seeming/s,
      /up to 10 feet before each attack.*two different creatures.*a third creature/s,/Misty Step.*Haste.*Teleportation Circle/s,
      /reaction.*before you roll the save.*succeeds automatically/s,/Zone of Truth.*Magic Circle.*Hold Monster/s,
      /Insight.*Deception.*not if your attack has disadvantage.*1 minute/s,
      /Help action as a bonus action.*30 feet.*can see or hear you/s,
      /one more attack as a bonus action.*same target more than once/s,
      /share a language.*more than 60 feet apart.*nonhostile.*charmed/s,
    ].entries())assert.match(xanatharRangerRogue.rows[i][1],match);
    assert.doesNotMatch(xanatharRangerRogue.revised,/one extra weapon attack/);

    const xanatharCasters=await page.evaluate(()=>{
      const specs=[
        ["Sorcerer","Divine Soul",1,"Divine Magic"],["Sorcerer","Shadow Magic",6,"Hound of Ill Omen"],
        ["Sorcerer","Storm Sorcery",18,"Wind Soul"],["Warlock","The Celestial",1,"Healing Light"],
        ["Warlock","The Hexblade",1,"Hex Warrior"],["Wizard","War Magic",6,"Power Surge"],
      ];
      return specs.map(([cls,sub,l,n])=>{
        const e=subclassEntry("2014",cls,sub);
        return [e?.src, progressionRows("2014","subclass",cls,sub)[l-1].find(r=>r[0]===n)?.[1]||"",e?.desc||""];
      });
    });
    assert.deepEqual(xanatharCasters.map(x=>x[0]),Array(6).fill("xge"));
    for(const [i,match] of [
      /Cleric or Sorcerer.*good, Cure Wounds.*neutrality, Protection from Evil and Good.*only with a Cleric spell/s,
      /3 sorcery points.*Medium monstrosity.*within 5 feet of the target.*after 5 minutes/s,
      /60 feet.*30 feet for 1 hour.*3 [+] your Charisma modifier.*short or long rest/s,
      /1 [+] your Warlock level.*within 60 feet.*Charisma modifier.*long rest/s,
      /lacks the two-handed property.*Charisma instead of Strength or Dexterity.*regardless of its type/s,
      /long rest resets.*short rest grants one only if you have none.*Counterspell or Dispel Magic.*extra force damage/s,
    ].entries())assert.match(xanatharCasters[i][1],match);
    assert.match(xanatharCasters[3][2],/not automatically known.*Cure Wounds.*Greater Restoration/s);
    assert.match(xanatharCasters[4][2],/not automatically known.*Wrathful Smite.*Cone of Cold/s);

    const specialistRules = await page.evaluate(() => {
      const text = (ed, sub, level, key) => progressionRows(ed,"subclass","Artificer",sub)[level-1].find(([name])=>name===key)?.[1]||"";
      return ["2014", "2024"].map(ed=>({
        elixir:text(ed,"Alchemist",3,"Experimental Elixir"),
        alchemy:text(ed,"Alchemist",5,"Alchemical Savant"),
        restorative:text(ed,"Alchemist",9,"Restorative Reagents"),
        mastery:text(ed,"Alchemist",15,"Chemical Mastery"),
        cannon:text(ed,"Artillerist",3,"Eldritch Cannon"),
        firearm:text(ed,"Artillerist",5,"Arcane Firearm"),
        detonate:text(ed,"Artillerist",9,"Explosive Cannon"),
        cover:text(ed,"Artillerist",15,"Fortified Position"),
      }));
    });
    const [legacySpecialist, revisedSpecialist] = specialistRules;
    assert.match(legacySpecialist.elixir,/incapacitated creature takes an action.*2d4.*Alter Self/s);
    assert.match(revisedSpecialist.elixir,/bonus action.*5 feet.*2d8.*choose one of the first five/s);
    assert.match(legacySpecialist.alchemy,/necrotic/);
    assert.doesNotMatch(revisedSpecialist.alchemy,/necrotic/);
    assert.match(legacySpecialist.restorative,/2d6.*temporary HP/);
    assert.doesNotMatch(revisedSpecialist.restorative,/temporary HP/);
    assert.match(legacySpecialist.mastery,/Greater Restoration and Heal/);
    assert.match(revisedSpecialist.mastery,/2d8 force.*Bubbling Cauldron/);
    assert.match(legacySpecialist.cannon,/ability scores as 10.*move it up to 15 feet by walking or climbing.*Force Ballista/s);
    assert.match(revisedSpecialist.cannon,/legs or wheels.*15 feet before or after.*Protector/s);
    assert.doesNotMatch(legacySpecialist.firearm,/martial ranged weapon/i);
    assert.match(revisedSpecialist.firearm,/martial ranged weapon/i);
    assert.match(legacySpecialist.detonate,/As an action.*3d8/);
    assert.match(revisedSpecialist.detonate,/Protector.*takes damage.*reaction.*3d10/);
    assert.match(legacySpecialist.cover,/half cover.*not with the same spell slot/);
    assert.match(revisedSpecialist.cover,/half cover.*own slot/);

    const artRules = await page.evaluate(() => {
      const referenceText = (ed,kind,level,name,sub="") => progressionRows(ed,kind,"Artificer",sub)[level-1].find(([label])=>label===name)?.[1]||"";
      return {
        legacyCast: referenceText("2014","class",1,"Spellcasting"),
        legacyInfuse: referenceText("2014","class",2,"Infuse Item"),
        revisedCast: referenceText("2024","class",1,"Spellcasting"),
        revisedReplicate: referenceText("2024","class",2,"Replicate Magic Item"),
        atlas: referenceText("2024","subclass",3,"Adventurer's Atlas","Cartographer"),
        mapping: referenceText("2024","subclass",3,"Mapping Magic","Cartographer"),
        spells: referenceText("2024","subclass",3,"Cartographer Spells","Cartographer"),
        superior: referenceText("2024","subclass",15,"Superior Atlas","Cartographer"),
      };
    });
    assert.match(artRules.legacyCast,/rounded up/);
    assert.match(artRules.legacyCast,/Purify Food and Drink/);
    assert.match(artRules.legacyInfuse,/Tasha’s infusion options/);
    assert.doesNotMatch(artRules.legacyInfuse,/1d4 days/);
    assert.match(artRules.revisedCast,/Start with two prepared/);
    assert.match(artRules.revisedReplicate,/noncursed Rare wondrous item/);
    assert.match(artRules.revisedReplicate,/1d4 days/);
    assert.match(artRules.atlas,/1d4 to initiative.*same plane.*despite lack of sight or cover/s);
    assert.match(artRules.mapping,/half your Speed.*within 30 feet.*Speed 0/s);
    assert.match(artRules.spells,/Faerie Fire.*Scrying, Teleportation Circle/s);
    assert.match(artRules.superior,/twice your Artificer level.*If you carry one of your own atlas maps, you can cast Find the Path/s);
    const revised = await page.evaluate(() => {
      const c = pcEnsure(generateCharacter({ seed: "EBERRON", ed: "2024", cls: "Artificer",
        race: "Warforged", bg: "House Lyrandar Heir", subclass: "Armorer", level: 5 }));
      const spells = pcSpellPool(c, "2024");
      const rows = progressionRows("2024", "subclass", "Artificer", "Cartographer");
      itLoad();
      bsLoad();
      return {
        slots: c.spell.slots,
        prepared: spellLimits(c).n,
        options: CHOICES["Armor Model"].opts(c).map(([name]) => name),
        cartographer: rows[4].some(([name]) => name === "Guided Precision"),
        speciesBonus: c.hbAc,
        origin: c.feats.some(f => f.f === "Feat: Mark of Storm"),
        arcaneVigor: spells.some(s => s.n === "Arcane Vigor" && s.src === "phb-2024"),
        mindFlayer: BS.data["2024"].find(m => m.n === "Mind Flayer").hp,
        energyBow: inventoryWeaponChoices(IT.data["2024"].find(i => i.n === "Energy Bow"), "2024").map(i => i.n).sort(),
        pathChoices: Object.keys(PC_RACES["2024"].Shifter.subs).length,
      };
    });
    assert.deepEqual(revised, {
      slots: [4, 2],
      prepared: 6,
      options: ["Dreadnaught", "Guardian", "Infiltrator"],
      cartographer: true,
      speciesBonus: 1,
      origin: true,
      arcaneVigor: true,
      mindFlayer: 99,
      energyBow: ["Longbow", "Shortbow"],
      pathChoices: 4,
    });
    await page.evaluate(() => {
      const c = pcEnsure(generateCharacter({ seed: "MODEL", ed: "2014", name: "Model Tester", cls: "Artificer", subclass: "Armorer", level: 3 }));
      PCS.roster.push(c);
      RC.id = c.id;
      pcPersist();
      renderRosterTab();
    });
    const model = page.getByRole("combobox", { name: "Choose Armor model" });
    await model.selectOption("Infiltrator");
    assert.deepEqual(await page.evaluate(() => choiceOf(rosterCur(), "Armor Model")), ["Infiltrator"]);
    await page.reload();
    await page.waitForFunction(() => PCS.roster.some(c => c.name === "Model Tester"));
    assert.deepEqual(await page.evaluate(() => choiceOf(PCS.roster.find(c => c.name === "Model Tester"), "Armor Model")), ["Infiltrator"]);
    const dragonAudit=await page.evaluate(()=>{
      const sp=spellOf("2024","Summon Dragon");
      const rows=[5,6,7,8,9].map(l=>summonSpiritStats(sp,"2024",l,"Dragon"));
      const html=summonSpiritHTML(sp,"2024",7,{atk:8,dc:16});
      const legacy=summonSpiritHTML(sp,"2014",7,{atk:8,dc:16});
      const foreign=summonSpiritHTML({...sp,src:"third-party"},"2024",7);
      const homebrew=summonSpiritHTML({...sp,hb:true},"2024",7);
      const invalid=[4,10,6.5].map(l=>summonSpiritStats(sp,"2024",l,"Dragon"));
      return {rows,html,legacy,foreign,homebrew,invalid,higher:summonHigherRules(sp,"2024")};
    });
    assert.deepEqual(dragonAudit.rows.map(x=>[x.ac,x.hp,x.attacks,x.rendDamage,x.breathUses,x.breathDamage]),[
      [19,50,2,"1d6+9",1,"2d6"],[20,60,3,"1d6+10",1,"2d6"],[21,70,3,"1d6+11",1,"2d6"],[22,80,4,"1d6+12",1,"2d6"],[23,90,4,"1d6+13",1,"2d6"]
    ]);
    assert.match(dragonAudit.html,/Draconic Spirit/);assert.match(dragonAudit.html,/AC 21 · HP 70/);
    assert.match(dragonAudit.html,/Spell attack \+8 · Save DC 16/);
    assert.match(dragonAudit.html,/Acid, Cold, Fire, Lightning, Poison/);
    assert.match(dragonAudit.html,/30-foot cone/);assert.match(dragonAudit.html,/SRD 5\.2\.1, p\. 166/);
    assert.deepEqual(dragonAudit.invalid,[null,null,null]);
    assert.equal(dragonAudit.legacy+dragonAudit.foreign+dragonAudit.homebrew,"");
    assert.doesNotMatch(dragonAudit.higher,/MOD SAVE/);
    const summon = await page.evaluate(() => {
      const spell = spellOf("2024", "Summon Celestial");
      return summonSpiritHTML(spell, "2024", 7, { atk: 8, dc: 16 });
    });
    assert.match(summon, /Avenger<\/b> · AC 18 · HP 60/);
    assert.match(summon, /Defender<\/b> · AC 20 · HP 60/);
    assert.match(summon, /Spell attack \+8 · Save DC 16/);
    await page.evaluate(() => {
      const caster = pcEnsure(generateCharacter({seed: "SUMMON", ed: "2024", cls: "Wizard", level: 13}));
      castDialog(caster, "2024", "Summon Construct");
    });
    await page.locator('[data-castlv="slot7"]').click();
    await page.locator('[data-castgo]').click();
    assert.match(await page.locator("#actBox").textContent(), /Construct Spirit · slot level 7/);
    assert.match(await page.locator("#actBox").textContent(), /Clay · AC 20 · HP 85/);
    assert.equal(await page.evaluate(() => ACTX.c.used.slot7), 1);
    assert.equal(await page.evaluate(() => ACTX.c.conc?.spell), "Summon Construct");
    const monsters = await page.evaluate(() => {
      bsLoad();
      return ["Primeval Owlbear", "Arch-hag", "Blob of Annihilation"].map(name => {
        const monster = BS.data["2024"].find(m => m.n === name);
        const entry = bsEntry(monster, "2024", name);
        return { hp: entry.stat[1], source: entry.src, text: entry.text };
      });
    });
    assert.deepEqual(monsters.map(m => m.hp), [126, 333, 448]);
    assert.ok(monsters.every(m => m.source === "mm-2025" && m.text.includes("Source: Monster Manual (2025)")));
    assert.match(monsters[1].text, /Condition Immunities charmed, exhaustion, frightened/);
    const catalog = await page.evaluate(() => {
      const spell = spellOf("2024", "Melf's Acid Arrow");
      const bg = bgInfo("2024", "Chondathan Freebooter");
      const armor = IT.data["2024"].find(item => item.n === "+1 Rod of the Pact Keeper");
      const variants = ["Armor of Fire Resistance", "Armor of Vulnerability (Piercing)", "Enspelled Weapon (Level 7)"]
        .map(name => IT.data["2024"].find(item => item.n === name));
      const rival = { name: "Death Knight", src: "mm-2025", ed: "2024" };
      return {
        alias: spell?.n,
        variants: variants.map(item => [item.src, item.rk, item.att]),
        enspelledWeapons: inventoryWeaponChoices(variants[2], "2024").length,
        manualCast: castPreview(generateCharacter({ seed: "REF", ed: "2024", cls: "Wizard", level: 3 }),
          spellOf("2024", "Bonestorm"), "free"),
        fromBook: armor?.src,
        backgroundSkills: bg?.sk.length,
        azerothDwarf: raceList("2024").includes("Dwarf (Azeroth)"),
        homonym: bsName({ bestiary: [rival] }, { n: "Death Knight", src: "tob" }, "2024"),
      };
    });
    assert.equal(catalog.alias, "Acid Arrow");
    assert.deepEqual(catalog.variants, [[ "dmg-2024", 2, "Required" ], [ "dmg-2024", 2, "Required" ], [ "dmg-2024", 4, "Required" ]]);
    assert.ok(catalog.enspelledWeapons > 1);
    assert.match(catalog.manualCast, /Resolve all rolls and effects manually using the complete spell rules/);
    assert.doesNotMatch(catalog.manualCast, /(?:deals|heals)\s+\d+d\d+/i);
    assert.equal(catalog.fromBook, "dmg-2024");
    assert.equal(catalog.backgroundSkills, 2);
    assert.equal(catalog.azerothDwarf, true);
    assert.match(catalog.homonym, /^Death Knight \(.*\)$/);
    await page.locator("#actModal [data-actclose]").click();
    await page.evaluate(() => lvOpen(generateCharacter({ seed: "REF", ed: "2024", cls: "Fighter", level: 2 })));
    await page.getByLabel("Search subclasses").fill("champion");
    assert.equal(await page.locator('[data-lvsub="Battle Master"]').isVisible(), false);
    await page.locator('[data-lvsub="Champion"]').click();
    assert.equal(await page.locator('[data-lvsub="Champion"]').getAttribute("aria-pressed"), "true");
    await page.locator("[data-lvno]").click();

    await page.goto(`http://127.0.0.1:${server.address().port}/#items`);
    await page.locator("#itQ").fill("enspelled weapon level 7");
    await page.locator('#itList [data-it="toggle"]').filter({ hasText: "Enspelled Weapon (Level 7)" }).click();
    assert.match(await page.locator("#characterReference[open]").textContent(), /Spell save DC 18/);
    await page.locator('#characterReference[open] [data-it="give"]').click();
    assert.equal(await page.evaluate(() => PCS.roster.some(c => c.inv?.some(i => i.n === "Enspelled Weapon (Level 7)" && i.att))), true);
    const warcraft = await page.evaluate(() => {
      const classes = hbBook("class").filter(x => x.src === "wow").map(x => {
        const sub = subclassList("2024", x.name)[0][0];
        const c = pcEnsure(generateCharacter({ seed: "AZEROTH", ed: "2024", cls: x.name, subclass: sub, level: 17 }));
        return { name: c.cls, subclass: sub, hitDie: c.hd, feats: c.feats.filter(f => f.bookSub).length,
          available: classList("2024").includes(x.name) && !classList("2014").includes(x.name) };
      });
      const dk = pcEnsure(generateCharacter({ seed: "DK", ed: "2024", cls: "Death Knight", subclass: "Oath of the Ebon Blade", level: 17 }));
      dk.choices = { Runeforging: ["Blood"] };
      syncGrantedSpells(dk);
      const blood = dk.prepared.some(x => x.n === "Bonestorm" && x.bookGrant);
      dk.choices.Runeforging = ["Frost"];
      syncGrantedSpells(dk);
      const frost = dk.prepared.some(x => x.n === "Chains of Ice") && !dk.prepared.some(x => x.n === "Bonestorm");
      const dh = pcEnsure(generateCharacter({ seed: "DH", ed: "2024", cls: "Demon Hunter", subclass: "Demon Hunter", level: 5 }));
      dh.choices = { "Demon Hunter specialization": ["Havoc"] };
      syncGrantedSpells(dh);
      const pool = pcSpellPool(dh, "2024");
      const eye = spellPlan(spellOf("2024", "Eye Beam"));
      castDialog(dk, "2024", "Rune Strike");
      castPick("freeRuneStrike");
      castGo();
      return { classes, blood, frost, frees: dk.used.freeRuneStrike, slots: dk.used.slot1 || 0,
        eye: [eye.dice, eye.save, eye.half, eye.manual],
        prepared: dh.prepared.map(x => x.n), demonHunterPool: pool.map(x => x.n),
        assigned: SP.data["2024"].filter(s => s.src === "wow").every(s => s.c.length > 0 && !s.rulesSummary) };
    });
    assert.equal(warcraft.classes.length, 8);
    assert.ok(warcraft.classes.every(row => row.available && row.hitDie >= 6 && row.feats > 0), JSON.stringify(warcraft.classes));
    assert.equal(warcraft.blood && warcraft.frost && warcraft.assigned, true);
    assert.equal(warcraft.frees, 1);
    assert.equal(warcraft.slots, 0);
    assert.deepEqual(warcraft.eye, ["", "", false, true]); // recurring cone; no unsafe automatic effect
    assert.ok(warcraft.prepared.includes("Eye Beam") && warcraft.demonHunterPool.includes("Eye Beam"));
    assert.match(await page.locator("#actModal").textContent(), /2d8 Necrotic/);
    await page.getByRole("button", { name: "Roll 2d8", exact: true }).click();
    assert.match(await page.locator("[data-spell-roll]").textContent(), /=/);
    await page.evaluate(() => actClose());
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`);
    await page.waitForSelector("#view-roster.active");
    await page.evaluate(() => {
      const c = pcEnsure(generateCharacter({ seed: "NEXT", ed: "2024", cls: "Fighter", level: 2 }));
      PCS.roster = [c];
      RC.id = c.id;
      renderRosterTab();
    });
    await page.locator("#rosterMain [data-lvup]").click();
    await page.locator('#lvModal [data-progression-option="Champion"]').click();
    await next.click();
    assert.equal(await page.evaluate(() => rosterCur().subclass), "Champion");
    assert.equal(await page.evaluate(() => rosterCur().level), 3);
    const granted = await page.evaluate(() => {
      const c = pcEnsure(generateCharacter({ seed: "GRANTS", ed: "2024", cls: "Druid", level: 1, race: "Gnome", sub: "Forest Gnome" }));
      c.prepared.push({ n: "Speak with Animals", ed: "2024", l: 1 });
      syncGrantedSpells(c);
      const speak = spellOf("2024", "Speak with Animals");
      const sources = spellPreparationSources(c, speak.n);
      const resource = freeSpellResources(c, speak, "2024", pcResources(c)).find(r => r.key.startsWith("speciesSpell:"));
      c.choices = { "Species Spellcasting": ["Charisma"] };
      const caster = spellCaster(c, speak, resource.key);
      const manualLimit = manualPreparedSpells(c).length;
      togglePrep(c, speak, "2024");
      const old = pcEnsure(generateCharacter({ seed: "GRANTS14", ed: "2014", cls: "Cleric", level: 1, subclass: "Life Domain" }));
      const sub = pcEnsure(generateCharacter({ seed: "GRANTSUB", ed: "2024", cls: "Cleric", level: 3, subclass: "Life Domain" }));
      const subclassGrant = spellPreparationSources(sub, "Bless")[0]?.name;
      pcLevelTo(sub, 2);
      pcEnsure(sub);

      PCS.roster = [c];
      RC.id = c.id;
      renderRosterTab();
      return { sources, uses: resource.max, ab: caster.ab, manualLimit, staysPrepared: isPrep(c, speak.n, "2024"),
        old: spellPreparationSources(old, "Cure Wounds")[0]?.name,
        subclassGrant, losesGrant: !isPrep(sub, "Bless", "2024") };
    });
    assert.deepEqual(granted.sources.map(s => s.kind), ["class", "species"]);
    assert.equal(granted.uses, 2);
    assert.equal(granted.ab, "cha");
    assert.equal(granted.manualLimit, 0);
    assert.equal(granted.staysPrepared, true);
    assert.equal(granted.old, "Life Domain");
    assert.equal(granted.subclassGrant, "Life Domain");
    assert.equal(granted.losesGrant, true);
    const speakChip = page.locator('#rcPrepared .prep-chip:has([data-spell="2024|Speak with Animals"])');
    assert.equal(await speakChip.count(), 1);
    assert.match(await speakChip.textContent(), /Always prepared.*Druidic.*Forest Gnome/s);
    assert.equal(await speakChip.locator("[data-unprep]").count(), 0);
    await speakChip.getByRole("button", { name: /^Speak with Animals/ }).click();
    assert.match(await page.locator("#actModal").textContent(), /Always prepared.*Forest Gnome/s);
    await page.locator('#actModal [data-castlv^="speciesSpell:"]').click();
    await page.locator("#actModal [data-castgo]").click();
    assert.equal(await page.evaluate(() => Object.entries(rosterCur().used).find(([key]) => key.startsWith("speciesSpell:"))?.[1]), 1);
    await page.evaluate(()=>{
      actClose();
      const c=pcEnsure(generateCharacter({seed:"HIGH-ELF-REST",ed:"2024",cls:"Wizard",level:5,race:"Elf",sub:"High Elf",bg:"Sage"}));
      c.prepared.push({n:"Prestidigitation",ed:"2024",l:0});syncGrantedSpells(c);
      PCS.roster=[c];RC.id=c.id;renderRosterTab();
    });
    const elfCantrip=page.locator("[data-high-elf-cantrip]");
    assert.equal(await elfCantrip.count(),0);
    await page.locator('[data-rest="long"]').click();
    assert.equal(await elfCantrip.count(),1);
    await elfCantrip.selectOption("Ray of Frost");
    assert.equal(await elfCantrip.count(),0);
    const speciesMatrix = await page.evaluate(() => {
      const failures=[];
      let builds=0;
      for(const ed of ["2014","2024"]){
        for(const race of raceList(ed)){
          const definition=PC_RACES[ed][race];
          const lineages=definition.subs?Object.keys(definition.subs):[null];
          for(const sub of lineages){
            for(const level of [1,2,3,4,5,9,17,20]){
              for(const cls of ["Fighter","Wizard"]){
                builds++;
                const c=pcEnsure(generateCharacter({ed,race,sub,level,cls,seed:"SPECIES-MATRIX",subclass:"none"}));
                const saved=pcEnsure(JSON.parse(JSON.stringify(c)));
                const problems=[];
                if(saved.ed!==ed||saved.race!==race||saved.sub!==sub||totalLv(saved)!==level)problems.push("identity");
                if(!Number.isFinite(saved.speed)||saved.speed<0||!Number.isFinite(saved.hp))problems.push("sheet numbers");
                if(saved.feats.some(f=>f.race&&+f.l>level))problems.push("early species feature");
                for(const kind of ["short","long"]){
                  pcRest(saved,kind);
                  if(saved.race!==race||saved.sub!==sub)problems.push(kind+" rest changed lineage");
                }
                if(problems.length)failures.push({ed,race,sub,level,cls,problems});
              }
            }
          }
        }
      }
      return {builds,failures};
    });
    assert.deepEqual(speciesMatrix.failures,[]);
    assert.ok(speciesMatrix.builds>=2000,`species matrix checked only ${speciesMatrix.builds} builds`);
    console.log(`PASS ${speciesMatrix.builds} species and lineage builds, saved-state round trips, and short/long rests`);
    const printings=await page.evaluate(()=>{
      const original=HB.list;
      const custom={id:"species-test-elf",name:"Elf",kind:"species",ed:"2024",speed:25,
        traits:[{n:"Test Heritage",d:"A custom trait for this test.",l:1,fx:[{t:"res",a:"cold"}]}]};
      try{
        HB.list=[...original,custom];hbApply();
        const key=campaignRaceChoices("2024").find(k=>speciesCatalogEntry("2024",k)?.id===custom.id);
        const opts={seed:"SPECIES-PRINT",ed:"2024",cls:"Fighter",level:1};
        const saved=pcEnsure(JSON.parse(JSON.stringify(generateCharacter({...opts,race:key}))));
        const phb=pcEnsure(generateCharacter({...opts,race:"Elf",sub:"High Elf"}));
        const draft=compImport({jsonType:"character",jobs:[{jobId:"fighter",level:1}],
          requiredRace:JSON.stringify({name:"Elf",source:custom.id}),
          ...Object.fromEntries(["strength","dexterity","constitution","intelligence","wisdom","charisma"].map(a=>[a,{score:10}]))},"2024");
        const unresolved={report:{matched:[],differ:[]}};
        const lorwyn=impSpeciesPrinting("2024","Elf","lfl",unresolved);
        return {key,name:raceLabel(saved),speed:saved.speed,cold:saved.res.includes("cold"),
          description:hbTraitDesc("Test Heritage",saved),borrowed:saved.traits.includes("Trance"),
          phb:phb.traits.includes("Trance"),imported:draft.opts.race,lorwyn,review:unresolved.report.differ.length,
          wrongEdition:campaignRaceChoices("2014").includes(key)};
      }finally{
        HB.list=original;hbApply();
      }
    });
    assert.deepEqual(printings,{key:"species-print:species-test-elf",name:"Elf (Homebrew)",speed:25,cold:true,
      description:"A custom trait for this test. [On the sheet: cold resistance.]",borrowed:false,phb:true,
      imported:"species-print:species-test-elf",lorwyn:null,review:1,wrongEdition:false});
    const legacyAasimar=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({ed:"2014",race:"Aasimar",cls:"Fighter",level:2,multi:[{cls:"Wizard",lv:3}],seed:"LEGACY-AASIMAR"}));
      const restored=actRun(c,"Healing Hands (2014)");
      pcRest(c,"short");
      const afterShort=actRun(c,"Healing Hands (2014)");
      pcRest(c,"long");
      return {restored,afterShort,afterLong:actRun(c,"Healing Hands (2014)"),res:c.res};
    });
    assert.match(legacyAasimar.restored,/Restore 5 hit points/);
    assert.match(legacyAasimar.afterShort,/Not enough/);
    assert.equal(legacyAasimar.afterLong,legacyAasimar.restored);
    assert.ok(legacyAasimar.res.includes("radiant")&&legacyAasimar.res.includes("necrotic"));
    const legacyForms=await page.evaluate(()=>{
      const result=[];
      for(const [name,{lineage,mode}] of Object.entries(LEGACY_AASIMAR_FORMS)){
        const opts={ed:"2014",race:"Aasimar",sub:lineage,cls:"Fighter",seed:lineage};
        const low=pcEnsure(generateCharacter({...opts,level:2}));
        const c=pcEnsure(generateCharacter({...opts,level:2,multi:[{cls:"Wizard",lv:3}]}));
        const started=actRun(c,name);
        const flying=pcFx(c).fly||0;
        const rider=actRun(c,"Revelation damage","damage");
        const duplicate=actRun(c,"Revelation damage","damage");
        const aura=actRun(c,"Radiant Consumption damage","end");
        actRun(c,"Begin Revelation turn","turn");
        if(actRun(c,"Revelation damage","damage")!==rider)throw Error("A new turn must restore the damage choice");
        c.speciesFormUntil=Date.now()-1;syncSpeciesForm(c);
        const expired=!c.active[name]&&!c.revelationTurn;
        pcRest(c,"short");
        const short=actRun(c,name);
        pcRest(c,"long");
        const long=actRun(c,name);
        const end=pcAbilities(c).find(a=>a.name===name)?.when;
        result.push({mode,early:pcAbilities(low).some(a=>a.name===name),started,flying,rider,duplicate,aura,expired,short,long,end});
      }
      return result;
    });
    for(const form of legacyForms){
      assert.equal(form.early,false);
      assert.match(form.started,/1 minute/);
      assert.equal(form.flying,form.mode==="wings"?30:0);
      assert.match(form.rider,form.mode==="shroud"?/5 necrotic/:/5 radiant/);
      assert.equal(form.duplicate,"");
      if(form.mode==="radiance")assert.match(form.aura,/You and every creature within 10 feet take 3 radiant/);
      else assert.equal(form.aura,"");
      if(form.mode==="shroud")assert.match(form.started,/creature within 10 feet that can see you.*Charisma save/);
      assert.equal(form.expired,true);
      assert.match(form.short,/Not enough/);
      assert.equal(form.long,form.started);
      assert.equal(form.end,"End as a bonus action");
    }
    const revelation = await page.evaluate(() => {
      const c=pcEnsure(generateCharacter({seed:"REVELATION",ed:"2024",cls:"Fighter",level:3,race:"Aasimar"}));
      const first=actRun(c,"Celestial Revelation","wings");
      const flying=pcFx(c).fly;
      const damage=actRun(c,"Revelation damage","damage");
      const duplicate=actRun(c,"Revelation damage","damage");
      actRun(c,"Begin Revelation turn","turn");
      const next=actRun(c,"Revelation damage","damage");
      pcRest(c,"short");
      const short=actRun(c,"Celestial Revelation","radiance");
      pcRest(c,"long");
      actRun(c,"Celestial Revelation","radiance");
      const aura=actRun(c,"Inner Radiance","end");
      c.speciesFormUntil=Date.now()-1;
      syncSpeciesForm(c);
      const expired=!c.active["Celestial Revelation"];
      pcRest(c,"long");
      const fear=actRun(c,"Celestial Revelation","shroud");
      const necrotic=actRun(c,"Revelation damage","damage");
      const shared=pcEnsure(generateCharacter({seed:"SHARED",ed:"2024",cls:"Druid",level:3,race:"Gnome",sub:"Forest Gnome"}));
      shared.choices={...shared.choices,"Species Spellcasting":["Charisma"]};
      shared.prepared.push({n:"Speak with Animals",ed:"2024",l:1});
      syncGrantedSpells(shared);
      const spell=spellOf("2024","Speak with Animals");
      const choices=spellCastSources(shared,spell,"slot1","2024");
      return {first,flying,damage,duplicate,next,short,aura,expired,fear,necrotic,
        abilities:choices.map(o=>spellCaster(shared,spell,"slot1","2024",o.key).ab).sort()};
    });
    assert.match(revelation.first,/1 minute/);
    assert.ok(revelation.flying);
    assert.match(revelation.damage,/2 radiant/);
    assert.equal(revelation.duplicate,"");
    assert.equal(revelation.damage,revelation.next);
    assert.match(revelation.short,/Not enough/);
    assert.match(revelation.aura,/including allies/);
    assert.ok(revelation.expired);
    assert.match(revelation.fear,/Charisma save/);
    assert.match(revelation.necrotic,/2 necrotic/);
    assert.deepEqual(revelation.abilities,["cha","wis"]);
    await page.evaluate(() => {
      const shared=pcEnsure(generateCharacter({seed:"SHARED-CAST-DIALOG",ed:"2024",cls:"Wizard",level:3,race:"Tiefling",sub:"Infernal"}));
      shared.choices={...shared.choices,"Species Spellcasting":["Charisma"]};
      shared.prepared.push({n:"Fire Bolt",ed:"2024",l:0});
      syncGrantedSpells(shared);
      castDialog(shared,"2024","Fire Bolt");
    });
    const castingSource=page.locator("#castSource");
    const sourceOptions=await castingSource.locator("option").evaluateAll(options=>options.map(o=>[o.value,o.textContent]));
    const innateFireBolt=sourceOptions.find(([,label])=>label.includes("Species"));
    assert.ok(innateFireBolt?.[1].includes("CHA"));
    assert.ok(sourceOptions.some(([,label])=>label.includes("Wizard")&&label.includes("INT")));
    const attackPreview=await page.locator("#castFx").textContent();
    await castingSource.selectOption(innateFireBolt[0]);
    assert.notEqual(await page.locator("#castFx").textContent(),attackPreview);
    await page.locator("#actModal [data-castgo]").click();
    assert.match(await page.locator("#actModal").textContent(),/Cast as Tiefling using CHA/);
    await page.evaluate(()=>actClose());
    const swapped=await page.evaluate(()=>{
      const c=rosterCur(),names=()=>c.prepared.filter(p=>p.sources?.some(s=>s.kind==="species")).map(p=>p.n);
      pcRest(c,"short");const blocked=!highElfCantripChange(c,"Mage Hand"),legitimate=names();
      const stored=pcEnsure(JSON.parse(JSON.stringify(c)));
      c.sub="Wood Elf";syncGrantedSpells(c);
      return {legitimate,blocked,retained:c.prepared.some(p=>p.n==="Prestidigitation"&&!p.bookGrant),
        stored:highElfCantrip(stored),wood:names(),canSwap:!!c.highElfCantripSwap};
    });
    assert.deepEqual(swapped,{legitimate:["Ray of Frost","Detect Magic","Misty Step"],blocked:true,retained:true,stored:"Ray of Frost",
      wood:["Druidcraft","Longstrider","Pass without Trace"],canSwap:false});
    const example = await page.evaluate(() => {
      actClose();
      const legacy = pcEnsure(generateCharacter({ seed: "LEGACY", ed: "2014", cls: "Cleric", level: 3, subclass: "Light Domain", race: "Tiefling" }));
      const rebuke = spellOf("2014", "Hellish Rebuke");
      const use = castOpts(legacy, rebuke);
      const c = pcEnsure(generateCharacter({ seed: "LIGHT", ed: "2024", cls: "Cleric", level: 5, subclass: "Light Domain", race: "Tiefling", sub: "Infernal" }));
      PCS.roster = [c]; RC.id = c.id;
      renderRosterTab();
      c.inv.push({ id: "untrained-plate", n: "Plate Armor", qty: 1, eq: true });
      renderRosterTab();
      return {
        light: spellPreparationSources(legacy, "Burning Hands")[0]?.name,
        innate: spellPreparationSources(legacy, rebuke.n)[0]?.innate,
        innateOnly: use.length === 1 && use[0][0].startsWith("speciesSpell:2014:"),
        castLevel: castSlotLevel(legacy, rebuke, use[0][0]),
      };
    });
    assert.deepEqual(example, { light: "Light Domain", innate: true, innateOnly: true, castLevel: 2 });
    const spellChip = name => page.locator(`#rcPrepared .prep-chip:has([data-spell="2024|${name}"])`);
    for (const name of ["Burning Hands", "Faerie Fire", "Scorching Ray", "See Invisibility", "Daylight", "Fireball"]) {
      assert.match(await spellChip(name).textContent(), /Always prepared.*Subclass · Light Domain/s);
    }
    for (const name of ["Hellish Rebuke", "Darkness"]) {
      assert.match(await spellChip(name).textContent(), /Always prepared.*Species · Tiefling \(Infernal\)/s);
    }
    assert.match(await spellChip("Fire Bolt").textContent(), /Granted cantrip.*Tiefling/);
    const armorWarning = page.locator("#rcArmorCastingWarning");
    const rollMarks = page.locator('#rosterMain [data-roll] .dis[title*="armor you aren"]');
    assert.equal(await armorWarning.isVisible(), true);
    assert.ok(await rollMarks.count() > 0);
    await spellChip("Hellish Rebuke").locator("[data-spell]").click(); /* the bubble also has move arrows (2026-11-29) */
    assert.match(await page.locator("#actModal.open").textContent(), /can't cast spells while wearing armor/);
    assert.equal(await page.locator("#actModal [data-castgo]").count(), 0);
    await page.locator("#actModal.open [data-actclose]").click();

    const quantity = page.locator('[data-iid="untrained-plate"][data-rinv="qty"]');
    const equip = page.locator('[data-iid="untrained-plate"][data-rinv="eq"]');
    await quantity.fill("0");
    assert.equal(await armorWarning.isVisible(), false);
    assert.equal(await rollMarks.count(), 0);
    await quantity.fill("1");
    assert.equal(await armorWarning.isVisible(), true);
    await equip.uncheck();
    assert.equal(await armorWarning.isVisible(), false);
    assert.equal(await rollMarks.count(), 0);
    await equip.check();
    await page.locator('[data-rdel="untrained-plate"]').click();
    assert.equal(await armorWarning.isVisible(), false);
    assert.equal(await rollMarks.count(), 0);

    await spellChip("Hellish Rebuke").locator("[data-spell]").click(); /* the bubble also has move arrows (2026-11-29) */
    assert.match(await page.locator('#actModal [data-castlv^="speciesSpell:"]').textContent(), /Infernal.*1 left per long rest/s);
    assert.equal(await page.locator("#actModal [data-castgo]").isEnabled(), true);
    const expandedGrants = await page.evaluate(() => {
      actClose();
      const make = (ed, cls, subclass, level, race = "Human", sub = "", choices = {}) => {
        const c = pcEnsure(generateCharacter({ seed: "SPELL-AUDIT", ed, cls, subclass, level, race, sub }));
        c.choices = choices;
        syncGrantedSpells(c);
        return c;
      };
      const spellsFrom = (c, kind) => c.prepared.filter(p => p.sources?.some(s => s.kind === kind)).map(p => p.n);
      const land = make("2014", "Druid", "Circle of the Land", 5, "Elf", "Drow", { "Circle Spells": ["Forest"] });
      const drow = spellOf("2014", "Faerie Fire");
      const drowResource = freeSpellResources(land, drow, "2014", pcResources(land))[0];
      const grantBeforeSwap = spellsFrom(land, "subclass");
      land.choices["Circle Spells"] = ["Arctic"];
      syncGrantedSpells(land);
      const gnome = make("2014", "Fighter", "Champion", 1, "Gnome", "Forest Gnome");
      const highElf = make("2014", "Fighter", "", 1, "Elf", "High Elf", { "High Elf Cantrip": ["Mage Hand"] });
      const rimekin = make("2024", "Fighter", "", 5, "Rimekin");
      const draenei = make("2024", "Fighter", "", 5, "Draenei", "Lightforged");
      const reanimator = make("2024", "Artificer", "Reanimator", 5);
      const death = make("2014", "Cleric", "Death Domain", 5);
      const oathbreaker = make("2014", "Paladin", "Oathbreaker", 3);
      const ranger = make("2014", "Ranger", "Gloom Stalker", 5);
      const wizard = make("2024", "Wizard", "", 20, "Human", "", {
        "Spell Mastery (1st level)": ["Magic Missile"], "Spell Mastery (2nd level)": ["Misty Step"],
        "Signature Spells": ["Fireball", "Fly"],
      });
      const mastery = freeSpellResources(wizard, spellOf("2024", "Magic Missile"), "2024", pcResources(wizard))[0];
      const signature = freeSpellResources(wizard, spellOf("2024", "Fireball"), "2024", pcResources(wizard))[0];
      wizard.used = { [signature.key]: 1 };
      pcRest(wizard, "short");
      const legacy = spellOf("2014", "Grasping Vine");
      PCS.roster = [wizard]; RC.id = wizard.id;
      renderRosterTab();
      return {
        grantBeforeSwap, grantAfterSwap: spellsFrom(land, "subclass"), drowUses: drowResource.max,
        drowAbility: spellCaster(land, drow, drowResource.key).ab,
        gnome: spellsFrom(gnome, "species"), highElf: spellsFrom(highElf, "species"),
        rimekin: spellsFrom(rimekin, "species"), draenei: spellsFrom(draenei, "species"),
        reanimator: spellsFrom(reanimator, "subclass"), artificer: spellsFrom(reanimator, "class"),
        death: spellsFrom(death, "subclass"), oathbreaker: spellsFrom(oathbreaker, "subclass"),
        ranger: spellPreparationSources(ranger, "Rope Trick")[0]?.known,
        mastery: mastery.max === Infinity, signature: resLeft(wizard, signature),
        invalidMastery: isPrep(wizard, "Misty Step", "2024"), legacy: [legacy.src, legacy.sv]
      };
    });
    assert.deepEqual(expandedGrants.grantBeforeSwap, ["Barkskin", "Spider Climb", "Call Lightning", "Plant Growth"]);
    assert.deepEqual(expandedGrants.grantAfterSwap, ["Hold Person", "Spike Growth", "Sleet Storm", "Slow"]);
    assert.equal(expandedGrants.drowUses, 1);
    assert.equal(expandedGrants.drowAbility, "cha");
    assert.deepEqual(expandedGrants.gnome, ["Minor Illusion"]);
    assert.deepEqual(expandedGrants.highElf, ["Mage Hand"]);
    assert.deepEqual(expandedGrants.rimekin, ["Ray of Frost", "Ice Knife", "Flame Blade"]);
    assert.deepEqual(expandedGrants.draenei, ["Sacred Flame", "Guiding Bolt", "Aid"]);
    assert.ok(expandedGrants.reanimator.includes("Enhance Ability"));
    assert.deepEqual(expandedGrants.artificer, ["Mending"]);
    assert.ok(expandedGrants.death.includes("Vampiric Touch"));
    assert.deepEqual(expandedGrants.oathbreaker, ["Hellish Rebuke", "Inflict Wounds"]);
    assert.equal(expandedGrants.ranger, true);
    assert.equal(expandedGrants.mastery, true);
    assert.equal(expandedGrants.signature, 1);
    assert.equal(expandedGrants.invalidMastery, false);
    assert.deepEqual(expandedGrants.legacy, ["phb-2014", "DEX"]);
    await page.locator('[data-choice="Spell Mastery (2nd level)"]').selectOption("Scorching Ray");
    assert.match(await spellChip("Scorching Ray").textContent(), /Always prepared.*Spell Mastery/s);
    {
    const replicaPlanRemovalIds=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({ed:"2024",cls:"Artificer",race:"Human",bg:"Sage",subclass:"none",level:11,seed:"REPLICA-PLAN-REMOVAL"}));
      c.inv=[];c.kitMoved=true;c.used={};
      const options=artificerPlanOptions(c), active=options.find(([,n])=>n.startsWith("Wand of Magic Missiles (")), other=options.find(([,n])=>n.startsWith("Bag of Holding (")), spare=options.find(([id])=>id!==active[0]&&id!==other[0]);
      c.choices={"Replicate Magic Item":[active[0],other[0],spare[0]]};
      artificerCreateReplica(c,active[0]);artificerCreateReplica(c,other[0]);
      const replica=artificerReplicas(c)[0], keep=artificerReplicas(c)[1];
      c.inv.push({id:"permanent",n:replica.n,ref:replica.ref,qty:1});c.artificerStored={ed:"2024",name:"Cure Wounds",iid:replica.id,max:8};c.used.artificerStored=1;
      currentPC=null;PCS.roster=[c];RC.id=c.id;pcPersist();renderRosterTab();
      return {id:c.id,active:active[0],spare:spare[0],replica:replica.id,keep:keep.id};
    });
    const state=()=>page.evaluate(({id,replica,keep})=>{
      const c=JSON.parse(localStorage.getItem(PC_KEY)).roster.find(c=>c.id===id);
      return {plans:c.choices["Replicate Magic Item"],active:c.inv.some(i=>i.id===replica),other:c.inv.some(i=>i.id===keep),ordinary:c.inv.some(i=>i.id==="permanent"),stored:!!c.artificerStored,used:c.used.artificerStored};
    },replicaPlanRemovalIds);
    const remove=id=>page.locator('#rosterMain [data-choicerm="Replicate Magic Item|'+id+'"]');
    const modal=page.locator('#modal.open');
    const before=await state();
    await remove(replicaPlanRemovalIds.active).click();
    assert.equal(await modal.count(),1,"An active plan must not disappear on the first click");
    assert.match(await modal.textContent(),/Wand of Magic Missiles.*vanish/s);
    assert.deepEqual(await state(),before);
    await modal.locator("#modalNo").click();
    assert.deepEqual(await state(),before);
    await remove(replicaPlanRemovalIds.active).click();
    await modal.locator("#modalYes").click();
    const confirmed=await state();
    assert.deepEqual(confirmed,{plans:before.plans.filter(id=>id!==replicaPlanRemovalIds.active),active:false,other:true,ordinary:true,stored:false,used:undefined});
    await remove(replicaPlanRemovalIds.spare).click();
    assert.equal(await modal.count(),0);
    assert.deepEqual((await state()).plans,confirmed.plans.filter(id=>id!==replicaPlanRemovalIds.spare));
    await page.reload({waitUntil:"domcontentloaded",timeout:30000});
    await page.waitForFunction(()=>typeof rosterCur==="function"&&typeof PC_KEY==="string");
    assert.deepEqual(await state(),{...confirmed,plans:confirmed.plans.filter(id=>id!==replicaPlanRemovalIds.spare)});
    console.log("PASS active-plan confirmation and cancel, exact replica cleanup, unused edit, reload");
    }

    {
      await page.setViewportSize({width:1440,height:1000});
      await page.goto(`http://127.0.0.1:${server.address().port}/#roster`,{waitUntil:"domcontentloaded"});
      await page.waitForSelector("#view-roster.active");
      const forge=page.locator("#forgeBox[open] > summary");if(await forge.count())await forge.click();
      const seedSwap=async mode=>page.evaluate(mode=>{
        const multiclass=mode==="multi", legacy=mode==="legacy", quick=mode==="quick";
        const c=pcEnsure(generateCharacter({ed:legacy?"2014":"2024",cls:multiclass?"Fighter":"Artificer",race:"Human",bg:"Sage",subclass:multiclass?"Champion":quick?"none":"Alchemist",level:multiclass?3:quick?2:10,seed:"ARTIFICER-ADVANCEMENT-"+mode}));
        if(multiclass){c.multi=[{cls:"Artificer",lv:2,subclass:null},{cls:"Wizard",lv:2,subclass:null}];pcLevelTo(c,c.level);}
        const options=artificerPlanOptions(c);
        const [active,other,replace,second]=options.map(r=>r[0]);
        c.inv=[];c.kitMoved=true;c.used={};
        c.choices={"Replicate Magic Item":legacy?[]:[active,other]};
        artificerCreateReplica(c,active);artificerCreateReplica(c,other);
        const actual=artificerReplicas(c)[0], keep=artificerReplicas(c)[1];
        if(actual){
          c.inv.push({id:"earned-permanent",n:actual.n,ref:actual.ref,qty:1});
          c.artificerStored={ed:"2024",name:"Cure Wounds",iid:actual.id,max:8};c.used.artificerStored=1;
        }
        currentPC=null;PCS.roster=[c];RC.id=c.id;pcPersist();renderRosterTab();
        return {id:c.id,active,other,replace,second,replica:actual?.id,keep:keep?.id};
      },mode);
      const saved=input=>page.evaluate(args=>{
        const c=JSON.parse(localStorage.getItem(PC_KEY)).roster.find(c=>c.id===args.id);
        return {level:c.level,artificer:+clsLv(c,"Artificer"),plans:c.choices["Replicate Magic Item"],active:c.inv.some(i=>i.id===args.replica),other:c.inv.some(i=>i.id===args.keep),ordinary:c.inv.some(i=>i.id==="earned-permanent"),stored:!!c.artificerStored};
      },input);
      const lv=page.locator("#lvModal.open"), mc=page.locator("#actModal.open");
      const choice=async (box,oldPlan,newPlan)=>{
        await box.locator("[data-advplan-from]").selectOption(oldPlan);
        await box.locator("[data-advplan-to]").selectOption(newPlan);
      };
      const levelUp=id=>page.locator('#rosterMain [data-lvup="'+id+'"]').first().click();
      const start=await seedSwap("primary"), before=await saved(start);
      await levelUp(start.id);
      await choice(lv,start.active,start.replace);
      assert.equal(await lv.locator("[data-lvyes]").isEnabled(),false);
      await lv.locator("[data-advplan-ack]").check();
      assert.deepEqual(await saved(start),before);
      await lv.locator("[data-lvno]").click();
      assert.deepEqual(await saved(start),before);
      await levelUp(start.id);
      await choice(lv,start.active,start.replace);
      await lv.locator("[data-advplan-ack]").check();
      await lv.locator("[data-lvyes]").click();
      assert.deepEqual(await saved(start),{level:11,artificer:11,plans:[start.replace,start.other],active:false,other:true,ordinary:true,stored:false});

      const chained=await seedSwap("chain"), chainBefore=await saved(chained);
      await page.evaluate(()=>lvChain(rosterCur(),12));
      await choice(lv,chained.active,chained.replace);
      await lv.locator("[data-advplan-ack]").check();
      await lv.locator("[data-lvyes]").click();
      assert.equal(await lv.locator("[data-advplan-from]").isVisible(),true);
      assert.deepEqual(await saved(chained),chainBefore);
      await lv.locator("[data-lvno]").click();
      assert.deepEqual(await saved(chained),chainBefore);
      await page.reload({waitUntil:"domcontentloaded",timeout:30000});
      await page.waitForFunction(()=>typeof rosterCur==="function"&&typeof PC_KEY==="string");
      assert.deepEqual(await saved(chained),chainBefore);

      const multi=await seedSwap("multi"), multiBefore=await saved(multi);
      await page.locator('#rosterMain [data-mcup="'+multi.id+'"]').first().click();
      await mc.locator('[name="mcPick"][value="Artificer"]').check();
      await choice(mc,multi.active,multi.replace);
      await mc.locator('[name="mcPick"][value="Wizard"]').check();
      assert.equal(await mc.locator("[data-advplan-from]").count(),0);
      await mc.locator('[name="mcPick"][value="Artificer"]').check();
      assert.equal(await mc.locator("[data-advplan-from]").inputValue(),"");
      await choice(mc,multi.active,multi.replace);
      await mc.locator("#mcOverride").check();
      await mc.locator("#mcSubSel").selectOption("Alchemist");
      assert.equal(await mc.locator("[data-mcgo]").isEnabled(),false);
      await mc.locator("[data-advplan-ack]").check();
      assert.deepEqual(await saved(multi),multiBefore);
      await mc.locator("[data-mcgo]").click();
      assert.deepEqual(await saved(multi),{level:3,artificer:3,plans:[multi.replace,multi.other],active:false,other:true,ordinary:true,stored:false});
      const quick=await seedSwap("quick"), quickBefore=await saved(quick);
      await levelUp(quick.id);
      await lv.locator('[data-progression-option="Alchemist"]').click();
      await page.locator("#characterReference").getByRole("button",{name:/^Next/}).click();
      assert.equal(await lv.locator("[data-advplan-from]").isVisible(),true);
      assert.deepEqual(await saved(quick),quickBefore);
      await lv.locator("[data-lvyes]").click();
      assert.deepEqual(await saved(quick),{...quickBefore,level:3,artificer:3});
      const legacy=await seedSwap("legacy");
      await levelUp(legacy.id);
      assert.equal(await lv.locator("[data-advplan-from]").count(),0);
      await lv.locator("[data-lvno]").click();
      console.log("PASS earned Artificer plan replacement, replica acknowledgement, chain rollback, multiclass and legacy boundaries");
    }

    assert.deepEqual(errors, []);
    console.log("PASS edition-aware progression, expansion subclass choices, item stats and attunement");
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

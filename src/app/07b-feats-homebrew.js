/* 07b-feats-homebrew.js: Feats (FEATS, featList), homebrew (HB, hbApply, sheet effects HB_FX / hbEffects) and pending homebrew from players' imports. */

/* ---- feats by rules edition: [name, abilities it can raise by 1 ("any" or "str dex"), prerequisite, summary, group] ----
   prerequisite: "str13|dex13" (any one), "cast" (can cast spells), "lv19", or "@text" (shown, not checked). */
const FEATS = {
  "2014": [
    ["Actor", "cha", "", "Advantage on Deception and Performance while disguised; mimic voices and sounds."],
    ["Alert", "", "", "+5 initiative, can't be surprised while conscious, and hidden attackers gain no advantage on you."],
    ["Athlete", "str dex", "", "Stand up using only 5 ft, climb at full speed, and make running jumps after 5 ft."],
    ["Charger", "", "", "After you Dash, make a bonus-action melee attack for +5 damage or shove the target 10 ft."],
    ["Crossbow Expert", "", "", "Ignore loading, no disadvantage firing in melee, and a bonus-action hand crossbow shot."],
    ["Defensive Duelist", "", "dex13", "Reaction: add your proficiency bonus to AC against a melee hit while holding a finesse weapon."],
    ["Dual Wielder", "", "", "+1 AC while wielding two weapons, fight two-handed with non-light weapons, draw two at once."],
    ["Dungeon Delver", "", "", "Advantage to find secret doors and resist traps; resistance to trap damage; search at normal pace."],
    ["Durable", "con", "", "Each Hit Die you spend heals at least twice your CON modifier."],
    ["Elemental Adept", "", "cast", "Your spells ignore resistance to one damage type, and treat 1s on its damage dice as 2s."],
    ["Grappler", "", "str13", "Advantage on attacks against creatures you grapple, and you can pin them."],
    ["Great Weapon Master", "", "", "Bonus-action attack after a crit or kill; take -5 to hit for +10 damage with heavy weapons."],
    ["Healer", "", "", "A healer's kit can stabilize to 1 HP or heal 1d6 + 4 + the target's Hit Dice once per rest."],
    ["Heavily Armored", "str", "@Medium armor training", "Proficiency with heavy armor."],
    ["Heavy Armor Master", "str", "@Heavy armor training", "In heavy armor, nonmagical bludgeoning, piercing and slashing damage is cut by 3."],
    ["Inspiring Leader", "", "cha13", "A 10-minute speech gives up to six allies temp HP equal to your level + CHA."],
    ["Keen Mind", "int", "", "Always know north and the time, and recall anything seen or heard in the past month."],
    ["Lightly Armored", "str dex", "", "Proficiency with light armor."],
    ["Linguist", "int", "", "Learn three languages and create written ciphers."],
    ["Lucky", "", "", "Three luck points per long rest: roll an extra d20 for an attack, check or save, or against an attack on you."],
    ["Mage Slayer", "", "", "Reaction attack on adjacent casters; they struggle to concentrate, and you resist their spells."],
    ["Magic Initiate", "", "", "Two cantrips and one 1st-level spell from a class of your choice."],
    ["Martial Adept", "", "", "Learn two Battle Master maneuvers and gain one superiority die (d6)."],
    ["Medium Armor Master", "", "@Medium armor training", "No Stealth disadvantage in medium armor, and add up to +3 DEX to its AC."],
    ["Mobile", "", "", "+10 ft speed; Dash ignores difficult terrain; creatures you attack can't make opportunity attacks on you."],
    ["Moderately Armored", "str dex", "@Light armor training", "Proficiency with medium armor and shields."],
    ["Mounted Combatant", "", "", "Advantage on melee attacks against smaller unmounted foes while mounted, and protect your mount."],
    ["Observant", "int wis", "", "+5 to passive Perception and Investigation, and read lips."],
    ["Polearm Master", "", "", "Bonus-action butt-end attack, and opportunity attacks when foes enter your reach."],
    ["Resilient", "any", "", "Proficiency in saving throws for the ability you raise."],
    ["Ritual Caster", "", "int13|wis13", "A ritual book of spells you can cast as rituals, and you can copy more into it."],
    ["Savage Attacker", "", "", "Once per turn, reroll a melee weapon's damage dice and use either total."],
    ["Sentinel", "", "", "Opportunity attacks stop movement, ignore Disengage, and punish foes who attack your allies."],
    ["Sharpshooter", "", "", "No disadvantage at long range, ignore partial cover, and take -5 to hit for +10 damage."],
    ["Shield Master", "", "", "Bonus-action shove, shield bonus to DEX saves, and take no damage on a successful DEX save."],
    ["Skilled", "", "", "Proficiency in any combination of three skills or tools."],
    ["Skulker", "", "dex13", "Hide when lightly obscured; a missed ranged attack doesn't reveal you; dim light doesn't hinder sight."],
    ["Spell Sniper", "", "cast", "Double the range of attack spells, ignore partial cover, and learn one attack cantrip."],
    ["Tavern Brawler", "str con", "", "Proficient with improvised weapons, d4 unarmed strikes, and a bonus-action grapple after a hit."],
    ["Tough", "", "", "+2 hit points per level (added to your HP)."],
    ["War Caster", "", "cast", "Advantage on concentration saves, cast with hands full, and cast a spell as an opportunity attack."],
    ["Weapon Master", "str dex", "", "Proficiency with four weapons of your choice."]
  ],
  "2024": [
    ["Alert", "", "", "Add your proficiency bonus when rolling initiative. Immediately afterward, you may exchange your initiative with one willing ally in the same combat, provided neither of you is incapacitated.", "o"],
    ["Crafter", "", "", "Gain proficiency in three different tool sets from the Fast Crafting list: carpenter, leatherworker, mason, potter, smith, tinker, weaver, or woodcarver. Pay 20% less when purchasing nonmagical items. At the end of a long rest, you may make one listed item if you possess its associated tools and are proficient with them; the item falls apart at your next long rest.", "o"],
    ["Healer", "", "", "As a Utilize action, use a charge of a healer's kit on a creature within 5 feet. It may expend one Hit Die; restore HP equal to that die roll plus your proficiency bonus. When you roll healing dice for this benefit or for a spell, you may reroll dice showing 1, keeping each replacement.", "o"],
    ["Lucky", "", "", "After a long rest, regain all expended Luck Points; your maximum equals your proficiency bonus. Spend a point when you roll a d20 for an ability check, attack, or saving throw to gain advantage. Alternatively, spend one when a creature rolls a d20 for an attack against you to impose disadvantage on that roll.", "o"],
    ["Magic Initiate", "", "", "Choose the Cleric, Druid, or Wizard spell list, two cantrips from that list, and Intelligence, Wisdom, or Charisma as your casting ability. Choose one level 1 spell from the same list; it is always prepared. Cast it once without a slot per long rest or with an appropriate spell slot. On gaining a level, you may replace one chosen spell with a different spell of the same level from that list. Repeatable only by choosing a different list each time.", "o"],
    ["Musician", "", "", "Select three musical instruments and gain proficiency with them. When you finish a short or long rest, play a proficient instrument to grant Heroic Inspiration to allies who hear you, up to your proficiency bonus in recipients.", "o"],
    ["Savage Attacker", "", "", "Once on each turn when you hit with a weapon, you may roll that weapon’s damage dice twice and choose which of the two rolls to use against the target.", "o"],
    ["Skilled", "", "", "Choose any combination of three skill or tool proficiencies. You gain those proficiencies. This feat is repeatable.", "o"],
    ["Tavern Brawler", "", "", "You can deal 1d4 plus Strength modifier bludgeoning damage with an Unarmed Strike and reroll damage dice showing 1 once, retaining the new roll. Gain proficiency with improvised weapons. Once on each of your turns, a damaging Unarmed Strike hit made as part of the Attack action can also push the target 5 feet away.", "o"],
    ["Tough", "", "", "+2 hit points per level (added to your HP).", "o"],
    ["Actor", "cha", "cha13", "When impersonating a real or fictional person using a disguise, gain advantage on Charisma (Deception or Performance) checks to convince others of that identity. Mimic creature sounds and speech; listeners can detect the imitation with a Wisdom (Insight) check against DC 8 + Charisma modifier + proficiency bonus.", "g"],
    ["Athlete", "str dex", "str13|dex13", "Gain a Climb Speed equal to your Speed. Standing from Prone costs only 5 feet of movement. A running Long Jump or High Jump needs just 5 feet of prior movement.", "g"],
    ["Charger", "str dex", "str13|dex13", "Gain 10 feet of Speed for each Dash action. Once on your own turn, after moving at least 10 feet straight toward a target immediately before a melee Attack-action hit, add 1d8 to damage or push it away up to 10 feet if it is at most one size larger than you.", "g"],
    ["Chef", "con wis", "", "Gain cook's utensils proficiency. During a short rest, with ingredients and utensils, feed up to 4 plus your proficiency bonus creatures; those who eat and spend at least one Hit Die to heal regain an extra d8 HP at the end. With an hour of work or at a long rest's end, prepare proficiency bonus treats using ingredients and utensils. Each expires after 8 hours; a creature eats one as a Bonus Action to gain temporary HP equal to your proficiency bonus.", "g"],
    ["Crossbow Expert", "dex", "dex13", "Ignore Loading for hand, light, and heavy crossbows; load ammunition even without a free hand. Nearby enemies do not impose disadvantage on your crossbow attacks. When the Light property's extra attack uses a Light crossbow, include the ability modifier unless it is already included.", "g"],
    ["Crusher", "str con", "", "Once per turn, a bludgeoning-damage attack hit can move a creature 5 feet into an empty space if it is at most one size larger than you. A bludgeoning critical hit gives all attack rolls against that creature advantage until your next turn starts.", "g"],
    ["Defensive Duelist", "dex", "dex13", "While holding a Finesse weapon, react to a melee hit by adding your proficiency bonus to AC against that attack and subsequent melee attacks until your next turn starts. Recheck whether the hit still succeeds.", "g"],
    ["Dual Wielder", "str dex", "str13|dex13", "After a Light weapon attack as part of the Attack action on your turn, you may make a later Bonus Action attack with a different melee weapon that lacks Two-Handed. Omit a positive ability modifier from its damage unless another feature permits it. You may draw or stow two non-Two-Handed weapons in place of one.", "g"],
    ["Durable", "con", "", "Gain advantage on Death Saving Throws. As a Bonus Action, expend one Hit Point Die and regain HP equal to the die roll, without adding Constitution.", "g"],
    ["Elemental Adept", "int wis cha", "cast", "Choose acid, cold, fire, lightning or thunder. Your spells bypass resistance to that damage type (not immunity); when rolling that spell damage, you may count a die result of 1 as 2. Repeatable only with a different damage type each time.", "g"],
    ["Fey Touched", "int wis cha", "", "Always have Misty Step and one chosen level 1 Divination or Enchantment spell prepared. Each has its own once-per-Long-Rest slot-free cast; both can also use appropriate spell slots. Use the ability increased by this feat.", "g"],
    ["Grappler", "str dex", "str13|dex13", "Once on your turn, an Attack-action Unarmed Strike hit may deal damage and also use the Grapple option. Gain advantage on attacks against creatures you have grappled; moving a grappled creature of your size or smaller costs no extra movement.", "g"],
    ["Great Weapon Master", "str", "str13", "On a hit with a Heavy weapon during the Attack action on your turn, optionally add your proficiency bonus to its damage. Immediately after a melee weapon critical hit or reducing a creature to 0 HP with that weapon, you may make another attack with it as a Bonus Action.", "g"],
    ["Heavily Armored", "str con", "@Medium armor training", "Heavy armor training.", "g"],
    ["Heavy Armor Master", "str con", "@Heavy armor training", "While wearing Heavy armor, reduce bludgeoning, piercing, or slashing damage from an attack that hits you by your proficiency bonus. This includes magical attacks; damage from other effects is unaffected.", "g"],
    ["Inspiring Leader", "wis cha", "wis13|cha13", "At the end of a short or long rest, perform for up to six allies, including yourself, within 30 feet who witness it. Each gains temporary HP equal to your total character level plus the modifier of the Wisdom or Charisma score increased by this feat.", "g"],
    ["Keen Mind", "int", "int13", "Choose Arcana, History, Investigation, Nature, or Religion. Gain proficiency if untrained, or Expertise if already proficient. You may take the Study action as a Bonus Action.", "g"],
    ["Lightly Armored", "str dex", "", "Light armor and shield training.", "g"],
    ["Mage Slayer", "str dex", "", "When you damage a concentrating creature, impose disadvantage on its save to maintain concentration. Once per short or long rest, turn a failed Intelligence, Wisdom or Charisma saving throw into a success.", "g"],
    ["Martial Weapon Training", "str dex", "", "Proficiency with martial weapons.", "g"],
    ["Medium Armor Master", "str dex", "@Medium armor training", "Add up to +3 DEX to medium armor's AC.", "g"],
    ["Moderately Armored", "str dex", "@Light armor training", "Medium armor training.", "g"],
    ["Mounted Combatant", "str dex wis", "", "While riding, gain advantage on attacks against unmounted creatures within 5 feet of your mount that are at least one size smaller than it. Your mount takes no damage on a successful Dexterity save for half damage, and half on failure, if neither rider nor mount is incapacitated. While riding and not incapacitated, redirect an attack that hits your mount to yourself.", "g"],
    ["Observant", "int wis", "int13|wis13", "Choose Insight, Investigation, or Perception. Gain proficiency if untrained, or Expertise if already proficient. You may take the Search action as a Bonus Action.", "g"],
    ["Piercer", "str dex", "", "Once per turn after hitting with a piercing-damage attack, you may reroll one of its damage dice and must keep the replacement. A piercing critical hit can deal one extra piercing damage die beyond the usual critical dice.", "g"],
    ["Poisoner", "dex int", "", "Your damage rolls bypass resistance to poison damage, but not immunity. Gain Poisoner's Kit proficiency. Spend 50 gp of materials and one hour using the kit to make doses equal to your proficiency bonus. Apply one dose to a weapon or ammunition as a Bonus Action; it lasts one minute or until that item deals damage. On damage, the creature must make a Constitution save (DC 8 + proficiency bonus + the Dexterity or Intelligence modifier increased by this feat), or take 2d8 poison damage and be Poisoned until your next turn ends.", "g"],
    ["Polearm Master", "str dex", "str13|dex13", "After attacking as part of the Attack action with a spear, quarterstaff, or a weapon possessing both Heavy and Reach, you may make a Bonus Action melee strike with its opposite end (d4 bludgeoning weapon die). While holding a qualifying weapon, you can make a melee attack as a Reaction when a creature enters its reach.", "g"],
    ["Resilient", "any", "", "Choose an ability in which you lack saving throw proficiency. Increase that score by 1 (maximum 20) and gain proficiency in its saving throws.", "g"],
    ["Ritual Caster", "int wis cha", "int13|wis13|cha13", "Choose level 1 Ritual spells equal to your proficiency bonus; keep them prepared and add another when proficiency increases. Cast with appropriate slots using the increased ability. Once per Long Rest cast a prepared Ritual spell without a slot at its regular casting time.", "g"],
    ["Sentinel", "str dex", "str13|dex13", "When a creature within 5 feet Disengages or hits someone other than you, you may immediately make an Opportunity Attack against it. A creature you hit with an Opportunity Attack has Speed 0 for the remainder of that turn.", "g"],
    ["Shadow Touched", "int wis cha", "", "Always have Invisibility and one chosen level 1 Illusion or Necromancy spell prepared. Each has its own slot-free cast per Long Rest, or can use appropriate spell slots. Use the ability increased by this feat.", "g"],
    ["Sharpshooter", "dex", "dex13", "Your ranged weapon attacks ignore Half and Three-Quarters Cover. Attack rolls using Ranged weapons do not suffer disadvantage merely for long range or an enemy within 5 feet.", "g"],
    ["Shield Master", "str", "@Shield training", "Once on your turn, immediately after an Attack-action melee weapon hit against a creature within 5 feet, bash with your equipped shield: the target makes a Strength save (DC 8 + Strength modifier + proficiency bonus); on failure, choose Prone or a 5-foot push away from you. While holding a shield, use a Reaction to take no damage instead of half after succeeding on a qualifying Dexterity save.", "g"],
    ["Skill Expert", "any", "", "Gain proficiency in one skill of your choice. Choose a skill in which you are proficient but lack Expertise (including your newly gained skill); gain Expertise in it.", "g"],
    ["Skulker", "dex", "dex13", "Gain Blindsight to 10 feet and advantage on Dexterity (Stealth) checks made for the Hide action during combat. A missed attack roll while hidden does not reveal your location.", "g"],
    ["Slasher", "str dex", "", "Once per turn on a slashing-damage attack hit, reduce the creature's Speed by 10 feet until your next turn starts. A slashing critical hit imposes disadvantage on its attack rolls for that same duration.", "g"],
    ["Speedy", "dex con", "dex13|con13", "Increase your Speed by 10 feet. After taking the Dash action on your turn, Difficult Terrain costs no extra movement for the rest of that turn. Opportunity Attacks against you have disadvantage.", "g"],
    ["Spell Sniper", "int wis cha", "cast", "Spell attack rolls ignore Half and Three-Quarters Cover and do not suffer disadvantage solely because an enemy is within 5 feet. A spell requiring an attack roll with a range of at least 10 feet can reach an additional 60 feet.", "g"],
    ["Telekinetic", "int wis cha", "", "Learn Mage Hand using the increased ability. Cast without verbal or somatic components; the hand may be invisible, with 30 feet added to range and operating distance. As a Bonus Action, a visible creature within 30 feet makes a Strength save (DC 8 + proficiency + increased ability modifier) or moves 5 feet toward or away from you.", "g"],
    ["Telepathic", "int wis cha", "", "Speak telepathically to a visible creature within 60 feet in a language both understand; it gains no telepathic reply ability. Always have Detect Thoughts prepared, with one component-free and slot-free cast per Long Rest, or use appropriate slots and normal components. Use the increased ability.", "g"],
    ["War Caster", "int wis cha", "cast", "Gain advantage on Constitution saves to maintain Concentration and perform somatic components with weapons or a shield in your hands. When a creature leaving your reach provokes an Opportunity Attack, you may instead cast a one-action spell targeting only that creature as your Reaction; normal spell costs and other components still apply.", "g"],
    ["Weapon Master", "str dex", "", "Choose one type of Simple or Martial weapon with which you are proficient and use its Mastery property. After a Long Rest you may replace that weapon choice with another eligible type.", "g"],
    ["Boon of Combat Prowess", "any", "lv19", "After missing with an attack roll, you may make it hit instead. Regain this benefit at the start of your next turn.", "b"],
    ["Boon of Dimensional Travel", "any", "lv19", "Immediately after taking the Attack or Magic action, you may teleport up to 30 feet to a visible unoccupied space.", "b"],
    ["Boon of Energy Resistance", "any", "lv19", "Choose resistance to two types from acid, cold, fire, lightning, necrotic, poison, psychic, radiant and thunder; change choices after a long rest. When taking damage of a chosen type, use a Reaction to direct energy at a visible creature within 60 feet not behind total cover. Dexterity save (DC 8 + Constitution modifier + proficiency bonus) or take 2d12 plus Constitution modifier damage of that type.", "b"],
    ["Boon of Fate", "any", "lv19", "After you or another creature within 60 feet succeeds or fails on a D20 Test, optionally add or subtract 2d4 from that roll. Regain this benefit when you roll initiative or finish a short or long rest.", "b"],
    ["Boon of Fortitude", "any", "lv19", "Increase maximum HP by 40. When you regain HP, you may regain additional HP equal to your Constitution modifier; once used, this benefit is unavailable until your next turn starts.", "b"],
    ["Boon of Irresistible Offense", "str dex", "lv19", "Bludgeoning, piercing and slashing damage you deal bypasses resistance, not immunity. On a natural 20 attack roll, optionally deal additional damage of the attack type equal to the ability score increased by this feat.", "b"],
    ["Boon of Recovery", "any", "lv19", "When you would fall to 0 HP, optionally drop to 1 instead and regain half your maximum HP (round down); once per long rest. As a Bonus Action, expend any number of dice from a pool of ten d10s to heal by the total rolled. All dice return on a long rest.", "b"],
    ["Boon of Skill", "any", "lv19", "Gain proficiency in every skill. Choose a skill in which you lack Expertise and gain Expertise in it.", "b"],
    ["Boon of Speed", "any", "lv19", "Increase your Speed by 30 feet. As a Bonus Action, take the Disengage action and end the Grappled condition on yourself.", "b"],
    ["Boon of Spell Recall", "int wis cha", "cast", "Requires the Spellcasting feature. Whenever casting with a level 1 through 4 spell slot, roll a d4. If it matches the level of the slot used, retain that slot.", "b"],
    ["Boon of the Night Spirit", "any", "lv19", "In dim light or darkness, become Invisible as a Bonus Action; the condition ends immediately after taking an action, Bonus Action or Reaction. While in dim light or darkness, resist all damage types except psychic and radiant.", "b"],
    ["Boon of Truesight", "any", "lv19", "Truesight out to 60 ft.", "b"]
  ]
};
const REVISED_DRAGONMARKS={
 "Mark of Making":{"feature":"Artisan's Intuition","skills":["Arcana"],"tools":[],"artisanTools":true,"track":{"1":["Mending","Magic Weapon"]},"list":{"1":["Identify","Tenser's Floating Disk"],"2":["Continual Flame","Spiritual Weapon"],"3":["Conjure Barrage","Elemental Weapon"],"4":["Fabricate","Stone Shape"],"5":["Creation"]},"text":"Requires an Eberron campaign and no other Dragonmark feat. Optionally add a d4 to Intelligence (Arcana) or checks using artisan's tools. Learn Mending and always prepare Magic Weapon, usable once per long rest without a slot or with appropriate slots. Choose Intelligence, Wisdom or Charisma for casting. Expanded spells join the Spellcasting or Pact Magic class list."},
 "Mark of Passage":{"feature":"Intuitive Motion","skills":["Athletics","Acrobatics"],"tools":[],"speed":5,"track":{"1":["Misty Step"]},"list":{"1":["Expeditious Retreat","Jump"],"2":["Find Steed","Pass without Trace"],"3":["Blink","Phantom Steed"],"4":["Dimension Door","Freedom of Movement"],"5":["Teleportation Circle"]},"text":"Requires an Eberron campaign and no other Dragonmark feat. Increase Speed by 5 feet. Optionally add a d4 to Strength (Athletics) or Dexterity (Acrobatics) checks. Always prepare Misty Step, with one slot-free cast per long rest or normal slot casting. Choose Intelligence, Wisdom or Charisma for casting. Expanded spells join the Spellcasting or Pact Magic class list."},
 "Mark of Scribing":{"feature":"Gifted Scribe","skills":["History"],"tools":["Calligrapher's supplies"],"track":{"1":["Message","Comprehend Languages"],"3":["Magic Mouth"]},"list":{"1":["Command","Illusory Script"],"2":["Animal Messenger","Silence"],"3":["Sending","Tongues"],"4":["Arcane Eye","Confusion"],"5":["Dream"]},"text":"Requires an Eberron campaign and no other Dragonmark feat. Optionally add a d4 to Intelligence (History) or calligrapher's supplies checks. Learn Message, and always prepare Comprehend Languages and, from character level 3, Magic Mouth. Each leveled spell has its own free cast per long rest or can use suitable slots. Choose Intelligence, Wisdom or Charisma for casting. Expanded spells join the Spellcasting or Pact Magic class list."},
 "Mark of Sentinel":{"feature":"Sentinel's Intuition","skills":["Insight","Perception"],"tools":[],"guardian":true,"track":{"1":["Shield"]},"list":{"1":["Compelled Duel","Shield of Faith"],"2":["Warding Bond","Zone of Truth"],"3":["Counterspell","Protection from Energy"],"4":["Death Ward","Guardian of Faith"],"5":["Bigby's Hand"]},"text":"Requires an Eberron campaign and no other Dragonmark feat. Optionally add a d4 to Wisdom (Insight or Perception) checks. Always prepare Shield, with one free cast per long rest or suitable slots, using your chosen Intelligence, Wisdom or Charisma. When an attack hits a visible creature within 5 feet, you may spend your Reaction to exchange positions and receive the hit instead. This protection has proficiency bonus uses per long rest. Expanded spells join the Spellcasting or Pact Magic class list."},
 "Mark of Shadow":{"feature":"Cunning Intuition","skills":["Stealth","Performance"],"tools":[],"track":{"1":["Minor Illusion","Invisibility"]},"list":{"1":["Disguise Self","Silent Image"],"2":["Darkness","Pass without Trace"],"3":["Clairvoyance","Major Image"],"4":["Greater Invisibility","Hallucinatory Terrain"],"5":["Mislead"]},"text":"Requires an Eberron campaign and no other Dragonmark feat. Optionally add a d4 to Dexterity (Stealth) or Charisma (Performance) checks. Learn Minor Illusion and always prepare Invisibility. Cast Invisibility once per long rest without a slot, or with suitable slots. Choose Intelligence, Wisdom or Charisma for casting. Expanded spells join the Spellcasting or Pact Magic class list."},
 "Mark of Warding":{"feature":"Warder's Intuition","skills":["Investigation"],"tools":["Thieves' tools"],"track":{"1":["Alarm","Mage Armor"],"3":["Arcane Lock"]},"list":{"1":["Armor of Agathys","Sanctuary"],"2":["Knock","Nystul's Magic Aura"],"3":["Glyph of Warding","Magic Circle"],"4":["Leomund's Secret Chest","Mordenkainen's Faithful Hound"],"5":["Antilife Shell"]},"text":"Requires an Eberron campaign and no other Dragonmark feat. Optionally add a d4 to Intelligence (Investigation) or thieves' tools checks. Always prepare Alarm and Mage Armor, plus Arcane Lock from character level 3. Each has a separate slot-free cast per long rest, or can use suitable slots. Choose Intelligence, Wisdom or Charisma for casting. Expanded spells join the Spellcasting or Pact Magic class list."},
 "Mark of Finding":{"feature":"Hunter's Intuition","skills":["Perception","Survival"],"tools":[],"track":{"1":["Hunter's Mark"],"3":["Locate Object"]},"list":{"1":["Faerie Fire","Longstrider"],"2":["Locate Animals or Plants","Mind Spike"],"3":["Clairvoyance","Speak with Plants"],"4":["Divination","Locate Creature"],"5":["Commune with Nature"]},"text":"Eberron campaign; no other Dragonmark feat. On a Wisdom (Perception or Survival) check, you may add a d4. Hunter's Mark is always prepared, and Locate Object joins it at character level 3. Choose Intelligence, Wisdom or Charisma as their casting ability; each spell has a separate slot-free use restored on a long rest, and can also use suitable spell slots. Spellcasting or Pact Magic adds the expanded spells to the corresponding class list."},
 "Mark of Handling":{"feature":"Wild Intuition","skills":["Nature","Animal Handling"],"tools":[],"track":{"1":["Animal Friendship","Speak with Animals"]},"list":{"1":["Command","Find Familiar"],"2":["Beast Sense","Calm Emotions"],"3":["Beacon of Hope","Conjure Animals"],"4":["Aura of Life","Dominate Beast"],"5":["Awaken"]},"text":"Eberron campaign; no other Dragonmark feat. Optionally add a d4 to Intelligence (Nature) or Wisdom (Animal Handling) checks. Animal Friendship and Speak with Animals are always prepared with Intelligence, Wisdom or Charisma chosen for casting. Each has one slot-free use per long rest and can use suitable slots. At character level 3, those spells can also target Monstrosities with Intelligence 3 or lower. The expanded list is added to your Spellcasting or Pact Magic class list."},
 "Mark of Healing":{"feature":"Medical Intuition","skills":["Medicine"],"tools":["Herbalism Kit"],"track":{"1":["Cure Wounds"],"3":["Lesser Restoration"]},"list":{"1":["False Life","Healing Word"],"2":["Arcane Vigor","Prayer of Healing"],"3":["Aura of Vitality","Mass Healing Word"],"4":["Aura of Life","Aura of Purity"],"5":["Greater Restoration"]},"text":"Eberron campaign; no other Dragonmark feat. Optionally add a d4 to Wisdom (Medicine) or Herbalism Kit checks. Always prepare Cure Wounds and, starting at character level 3, Lesser Restoration. Select Intelligence, Wisdom or Charisma to cast them. Each has an independent free cast restored on a long rest; suitable spell slots work too. Expanded spells join your Spellcasting or Pact Magic class list."},
 "Mark of Hospitality":{"feature":"Ever Hospitable","skills":["Persuasion"],"tools":["Brewer's supplies","Cook's utensils"],"track":{"1":["Purify Food and Drink","Unseen Servant"],"3":["Calm Emotions"]},"list":{"1":["Goodberry","Sleep"],"2":["Aid","Enhance Ability"],"3":["Create Food and Water","Leomund's Tiny Hut"],"4":["Aura of Purity","Mordenkainen's Private Sanctum"],"5":["Hallow"]},"text":"Eberron campaign; no other Dragonmark feat. You may add a d4 to Charisma (Persuasion) checks and ability checks using brewer's supplies or cook's utensils. Always prepare Purify Food and Drink and Unseen Servant, adding Calm Emotions at character level 3. Choose Intelligence, Wisdom or Charisma for casting. Each spell has its own slot-free cast per long rest and can also use suitable spell slots. Expanded spells are added to the Spellcasting or Pact Magic list."},
 "Mark of Storm":{feature:"Windwright's Intuition",skills:["Acrobatics"],tools:["Navigator's tools"],resistance:"lightning",track:{1:["Thunderclap"],3:["Gust of Wind"]},list:{1:["Feather Fall","Fog Cloud"],2:["Levitate","Shatter"],3:["Sleet Storm","Wind Wall"],4:["Conjure Minor Elementals","Control Water"],5:["Conjure Elemental"]},text:"Eberron campaign; no other Dragonmark feat. Add an optional d4 to Dexterity (Acrobatics) or Navigator's Tools checks. Resist lightning damage. Learn Thunderclap; at character level 3 always prepare Gust of Wind, with one free cast per long rest or appropriate slots. Choose Intelligence, Wisdom or Charisma for these spells. With Spellcasting or Pact Magic, add the listed Mark of Storm spells to the class spell list, not automatically prepared."},
 "Mark of Detection":{feature:"Deductive Intuition",skills:["Investigation","Insight"],tools:[],track:{1:["Detect Magic","Detect Poison and Disease"],3:["See Invisibility"]},list:{1:["Detect Evil and Good","Identify"],2:["Detect Thoughts","Find Traps"],3:["Clairvoyance","Nondetection"],4:["Arcane Eye","Divination"],5:["Legend Lore"]},text:"Eberron campaign; no other Dragonmark feat. Add an optional d4 to Intelligence (Investigation) or Wisdom (Insight) checks. Always prepare Detect Magic and Detect Poison and Disease, plus See Invisibility at character level 3; each can be cast once without a slot per long rest or using appropriate slots. Choose Intelligence, Wisdom or Charisma for these spells. With Spellcasting or Pact Magic, add the listed Mark of Detection spells to the class spell list, not automatically prepared."}
};
const ABERRANT_MARK_TEXT={
 "Aberrant Dragonmark":"Requires an Eberron campaign and no other Dragonmark feat. After failing a Constitution save, spend your Reaction to add a d4 to the result; one use per long rest. Choose a Sorcerer cantrip and level 1 Sorcerer spell. The latter is always prepared, with a free cast recovering on a short or long rest; normal slots also work. Constitution governs the mark's magic. When casting the chosen leveled spell, optionally spend and roll one Hit Die. Even results grant that many temporary HP; odd results deal that much Force damage to another creature within 30 feet, or to you if none is present.",
 "Greater Aberrant Mark":"Requires level 4 and Aberrant Dragonmark. Increase Constitution by 1 (maximum 20). Fortitude can use a d6 instead of a d4 and now recharges after either rest. When casting a cantrip, optionally spend and roll one or two Hit Dice. Gain temporary HP equal to the total plus your Constitution modifier; another chosen creature within 30 feet takes Force damage equal to the total. Proficiency bonus uses per long rest."
};
/* These mark helpers run once per spell when spell lists are built, so the cheap feat check comes before the feat lookup */
function revisedAberrantMark(c){
 if(edOf(c)!=="2024"||!featTaken(c,"Aberrant Dragonmark"))return false;
 const F=featInfo(edOf(c),"Aberrant Dragonmark");
 return F?.[6]==="efota"&&!F[5];
}
function greaterAberrantMark(c){
 if(!featTaken(c,"Greater Aberrant Mark")||!revisedAberrantMark(c)||totalLv(c)<4)return false;
 const F=featInfo(edOf(c),"Greater Aberrant Mark");
 return F?.[6]==="efota"&&!F[5];
}
function revisedDragonmarkDefinition(c,name){
 if(edOf(c)!=="2024"||!Object.hasOwn(REVISED_DRAGONMARKS,name)||!featTaken(c,name))return null;
 const F=featInfo(edOf(c),name);
 return F?.[6]==="efota"&&!F[5]?REVISED_DRAGONMARKS[name]:null;
}
const GREATER_MARK_TEXT={
 "Greater Mark of Handling":"Requires level 4 and Mark of Handling. Increase one ability score by 1 (maximum 20). Wild Intuition can use a d6 instead of a d4. After your melee attack hits a target within 5 feet of your mount, while mounted, the mount may immediately spend its Reaction to move up to its Speed or make one attack using the Attack action. As a Magic action, choose a visible Beast or Monstrosity within 30 feet. It makes a Wisdom save (DC 8 + your Wisdom modifier + proficiency bonus); failure causes Frightened until your next turn begins. This action has proficiency bonus uses per long rest.",
 "Greater Mark of Passage":"Requires level 4 and Mark of Passage. Increase one ability score by 1 (maximum 20). Intuitive Motion can use a d6 instead of a d4. When you cast Misty Step using the mark's slot-free casting, choose up to two willing visible creatures within 30 feet before teleporting. Each may spend its Reaction to teleport up to 30 feet to a visible vacant space.",
 "Greater Mark of Detection":"At level 4 or higher with Mark of Detection, increase one ability score by 1 (maximum 20). Deductive Intuition may use a d6 in place of a d4. When using the mark's slot-free See Invisibility, optionally share its effect for the spell's duration with one visible creature within 30 feet.",
 "Greater Mark of Finding":"At level 4 or higher with Mark of Finding, increase one ability score by 1 (maximum 20). Hunter's Intuition may use a d6 rather than a d4. The mark's slot-free Hunter's Mark has twice its normal range and may deny the marked creature benefits of Invisible for the spell's duration.",
 "Greater Mark of Hospitality":"Requires level 4 and Mark of Hospitality. Increase one ability score by 1 (maximum 20). Ever Hospitable can use a d6 instead of a d4. Once per Long Rest, when you cast Purify Food and Drink, you can instead refresh each creature of your choice within 30 feet: its Exhaustion level drops by 1 and it gains Temporary Hit Points equal to your Proficiency Bonus plus your Intelligence, Wisdom or Charisma modifier (chosen with this feat).",
 "Greater Mark of Making":"Requires level 4 and Mark of Making. Increase one ability score by 1 (maximum 20). Artisan's Intuition can use a d6 instead of a d4. The mark's slot-free Magic Weapon is cast as its level 3 version.",
 "Greater Mark of Scribing":"Requires level 4 and Mark of Scribing. Increase one ability score by 1 (maximum 20). Gifted Scribe can use a d6 instead of a d4. Once per Long Rest, when you cast Comprehend Languages, up to three willing creatures you can see within 30 feet also gain its benefits, and you and they can speak telepathically within 1 mile of each other for its duration.",
 "Greater Mark of Sentinel":"Requires level 4 and Mark of Sentinel. Increase one ability score by 1 (maximum 20). Sentinel's Intuition can use a d6 instead of a d4. When you use Vigilant Guardian, you can also make one attack with a weapon or an Unarmed Strike as part of that Reaction.",
 "Greater Mark of Shadow":"Requires level 4 and Mark of Shadow. Increase one ability score by 1 (maximum 20). Cunning Intuition can use a d6 instead of a d4. The mark's slot-free Invisibility is cast as its level 3 version.",
 "Greater Mark of Storm":"Requires level 4 and Mark of Storm. Increase one ability score by 1 (maximum 20). Windwright's Intuition can use a d6 instead of a d4. While the mark's slot-free Gust of Wind lasts, you have a Fly Speed of 60 feet.",
 "Greater Mark of Warding":"Requires level 4 and Mark of Warding. Increase one ability score by 1 (maximum 20). Warder's Intuition can use a d6 instead of a d4. When a creature makes an attack roll against you or a creature you can see within 30 feet, you can take a Reaction to impose Disadvantage on the roll, a number of times equal to your Proficiency Bonus per Long Rest.",
 "Greater Mark of Healing":"At level 4 or higher with Mark of Healing, increase one ability score by 1 (maximum 20). Medical Intuition may use a d6 instead of a d4. The mark's free Cure Wounds uses equal your proficiency bonus per long rest. Whenever you cast Cure Wounds, you may count healing dice showing 1 or 2 as 3."
};
function revisedGreaterMark(c,base){
 const name="Greater "+base;
 if(!Object.hasOwn(GREATER_MARK_TEXT,name)||!revisedDragonmarkDefinition(c,base)||totalLv(c)<4)return false;
 const F=featInfo(edOf(c),name);
 return !!(F?.[6]==="efota"&&!F[5]&&featTaken(c,name));
}
function revisedMarkIntuitionDie(c,mark){
 return Object.keys(REVISED_DRAGONMARKS).some(n=>REVISED_DRAGONMARKS[n]===mark&&revisedGreaterMark(c,n))?6:4;
}
/* Improved Making and Improved Shadow: the mark's slot-free Magic Weapon or Invisibility is its level 3 version */
function revisedMarkCastLevel(c,name,spell){
 return (name==="Mark of Making"&&spell==="Magic Weapon"||name==="Mark of Shadow"&&spell==="Invisibility")&&revisedGreaterMark(c,name)?3:0;
}
/* Improved Hospitality's Temporary Hit Points use the ability chosen with the feat (else the mark's spellcasting ability) */
function greaterHospitalityAbility(c){
 const a=choiceOf(c,"Greater Mark of Hospitality ability")[0];
 return ["int","wis","cha"].includes(a)?a:revisedDragonmarkAbility(c,"Mark of Hospitality")||"";
}
/* Potent Dragonmark (Eberron: Forge of the Artificer): level 4 and a Dragonmark feat, one of the marks or Aberrant Dragonmark.
   Its slot is half the character's level, rounded up, at most level 5. */
function potentDragonmarkMark(c){
 return Object.keys(REVISED_DRAGONMARKS).find(n=>revisedDragonmarkDefinition(c,n))||(revisedAberrantMark(c)?"Aberrant Dragonmark":"");
}
function potentDragonmark(c){
 if(edOf(c)!=="2024"||totalLv(c)<4||!featTaken(c,"Potent Dragonmark"))return false;
 const F=featInfo(edOf(c),"Potent Dragonmark");
 return F?.[6]==="efota"&&!F[5]&&!!potentDragonmarkMark(c);
}
const potentSlotLevel=c=>Math.min(5,Math.ceil(totalLv(c)/2));
/* Boon of Siberys (an epic boon, so its ability score goes up to 30): a Sorcerer spell of level 1 to 8, or one of the
   Siberys Dragonmark Spells table's, always prepared and cast free once per Short Rest. */
const SIBERYS_SPELLS=["Animal Shapes","Control Weather","Demiplane","Heroes' Feast","Maze","Mind Blank","Plane Shift","Project Image","Regenerate","Symbol","Teleport","True Seeing"];
function boonSiberys(c){
 if(edOf(c)!=="2024"||totalLv(c)<19||!featTaken(c,"Boon of Siberys"))return false;
 const F=featInfo(edOf(c),"Boon of Siberys");
 return F?.[6]==="efota"&&!F[5];
}
function revisedMarkFreeUses(c,name,spell){
 return name==="Mark of Healing"&&spell==="Cure Wounds"&&revisedGreaterMark(c,name)?"proficiency":1;
}
function revisedDragonmarkAbility(c,name){
 if(!revisedDragonmarkDefinition(c,name))return "";
 const a=choiceOf(c,"Feat casting ability: "+name)[0];return ["int","wis","cha"].includes(a)?a:"";
}
function revisedDragonmarkListEligible(c,s,ed){
 return ed==="2024"&&edOf(c)===ed&&!s.ref&&!s.referenceOnly&&!s.pend&&!s.rulesSummary&&!s.shadow&&Object.keys(REVISED_DRAGONMARKS).some(n=>revisedDragonmarkDefinition(c,n)?.list?.[s.l]?.includes(s.n));
}
const FEAT_GROUPS = { o: "Origin", g: "General", b: "Epic boon", f: "Fighting style", d:"Dragonmark" };
const FEAT_REPEAT = new Set(["Elemental Adept", "Magic Initiate", "Skilled", "Ability Score Improvement"]);
/* the feats a character may take more than once: only Elemental Adept under the 2014 rules; under the 2024 rules also
   Magic Initiate, Skilled and Ability Score Improvement (their "Repeatable" lines) */
const featRepeatable = (name, ed) => ed === "2014" ? name === "Elemental Adept" : FEAT_REPEAT.has(name);
/* one feat under two spellings ("Fey Touched" and the book's "Fey-Touched") */
const featNameKey = name => String(name).toLowerCase().replace(/-/g, " ");
/* a feat row: [name, abilities, prerequisite, text, 2024 group, homebrew?, book code, source prerequisites, source category] */
const featList = ed => { const L = [...(FEATS[ed] || FEATS["2014"]), ...hbOf("feat").filter(x => hbEdOk(x, ed)).map(x => [x.name, x.ab || "", x.req || "", (x.desc || "") + fxNote(x.fx), ed === "2024" ? (x.group || "g") : undefined, true])];
  /* a Set of the names already listed: comparing every book feat with every row made this slow enough to freeze the sheet (2026-12-08) */
  const listed = new Set(L.map(F => featNameKey(F[0])));
  hbBook("feat").filter(x => hbEdOk(x, ed) && !listed.has(featNameKey(x.name))).forEach(x => L.push([x.name, x.ab || "", x.req || "", (ed==="2024"&&x.src==="efota"&&REVISED_DRAGONMARKS[x.name]?REVISED_DRAGONMARKS[x.name].text+" Expanded list: "+Object.entries(REVISED_DRAGONMARKS[x.name].list).map(([l,sp])=>"Level "+l+": "+sp.join(", ")).join("; ")+".":ed==="2024"&&x.src==="efota"&&ABERRANT_MARK_TEXT[x.name]?ABERRANT_MARK_TEXT[x.name]:ed==="2024"&&x.src==="efota"&&GREATER_MARK_TEXT[x.name]?GREATER_MARK_TEXT[x.name]:x.desc||"") + fxNote(x.fx), ed === "2024" ? (x.src==="efota"&&x.rulesCategory==="D"?"d":x.group || "g") : undefined, false, x.src, x.prerequisites, x.rulesCategory]));
  return L; };
const featInfo = (ed, name) => featList(ed).find(f => f[0] === name) || null;
const featAbs = F => !F || !F[1] ? [] : F[1] === "any" ? [...AB] : F[1].split(" ").filter(a => AB.includes(a)); /* homebrew text: abilities only */
// Exact matching avoids treating a generic tool choice, or a carried tool, as proficiency.
function featTrainingName(value){return String(value||"").toLowerCase().replace(/[’‘]/g,"'").trim();}
function featTrainingTool(c,name){
  const want=featTrainingName(name);
  return profInfo(c).tools.some(v=>String(v).split(",").some(part=>featTrainingName(part.replace(/\s*\([^)]*\)\s*$/,"").replace(/^tool:/i,""))===want));
}
function featTrainingMartial(c){
  const full=/(?:^|\b)martial weapons(?:\s*\(multiclass\))?$/i;
  return profInfo(c).weapons.some(v=>full.test(String(v).trim()))||activeCharacterFeats(c).includes("Martial Weapon Training");
}
function featTrainingOption(c,p){
  if(p.armor&&!armorTraining(c).has(String(p.armor).toLowerCase()))return false;
  if(p.tool?.length&&!p.tool.every(n=>featTrainingTool(c,n)))return false;
  if(p.weaponGroup&&!(p.weaponGroup==="martial"&&featTrainingMartial(c)))return false;
  if(p.weapon?.length)return false; // individual-weapon metadata needs its own verified matcher
  return !!(p.armor||p.tool?.length||p.weaponGroup);
}
// Why a character can't take a feat right now ("" if they can). scores are their scores before this level's points.
// The external catalog uses alternate book codes for the same printing.
const FEAT_PREREQ_SOURCE_ALIASES={efa:"efota",frhof:"hof",xphb:"phb-2024",phb:"phb-2014"};
function featPrereqSource(code){const k=String(code||"").trim().toLowerCase();return FEAT_PREREQ_SOURCE_ALIASES[k]||k;}
function ownedFeatPrinting(c,name){
  const ed=edOf(c),key=featTrainingName(name);
  return featList(ed).find(F=>featTrainingName(F[0])===key)||null;
}
function featOwnedRequirement(c,owned,requirement){
  const [name,source]=String(requirement||"").split("|"),key=featTrainingName(name);
  if(!owned.has(key))return false;
  if(!source)return true;
  const F=ownedFeatPrinting(c,name);
  if(!F||F[5])return false;
  return featPrereqSource(F[6]||"phb-"+edOf(c))===featPrereqSource(source);
}
function featOwnedCategory(c,owned,categories){
  return [...owned].some(name=>{const F=ownedFeatPrinting(c,name);return !!F&&!F[5]&&categories.includes(F[8]);});
}
function featFeatureRequirement(c,name){
  const key=featTrainingName(name);
  // Class spellcasting / Pact Magic is not the same as an innate or feat-granted spell.
  if(key==="spellcasting"||key==="pact magic"){
    return !!c.spell&&(c.feats||[]).some(f=>featTrainingName(f.f)===key&&!f.bgFeat&&!f.bgFeature);
  }
  return (c.feats||[]).some(f=>featTrainingName(f.f)===key&&!f.bgFeat&&!f.bgFeature);
}
/* "Can cast spells": spell slots; under 2014 rules ("the ability to cast at least one spell", PHB) also a spell from a feat
   or species (owner, 2026-12-08). The 2024 feats need the Spellcasting or Pact Magic feature. */
const canCastSpell = c => !!c.spell || edOf(c) === "2014" && (c.prepared || []).some(s => (s.sources || []).some(x => x && (x.kind === "feat" || x.kind === "species")));
/* Tome of Heroes feats whose prerequisite is printed as plain words: the clear ones are checked (QA, 2026-12-20);
   the vaguer ones (cold climate, ranged weapon, misty step) stay as the book's text only. */
function featBookTextBlock(text,c,scores){
  const ab={Wisdom:"wis",Charisma:"cha"},m=/^(Wisdom|Charisma) 13 or higher and the (Ki|Sorcery Points) class feature$/.exec(text);
  if(m){
    if((+scores[ab[m[1]]]||0)<13)return "Requires "+text;
    const has=m[2]==="Ki"?clsLv(c,"Monk")>=2:clsLv(c,"Sorcerer")>=2;
    return has?"":"Requires "+text;
  }
  if(/^The Shadow Traveler shadow fey trait or the ability to cast the misty step spell$/.test(text)){
    const misty=(c.prepared||[]).some(n=>String(n?.n||n).toLowerCase()==="misty step");
    return (c.traits||[]).some(t=>/Shadow Traveler/i.test(String(t?.n||t)))||misty?"":"Requires "+text;
  }
  /* Rimecaster: the spellcasting half is checked; whether a race or background is "from a cold climate" is the DM's call */
  if(/^A race or background from a cold climate and the ability to cast at least one spell$/.test(text))return canCastSpell(c)?"":"Requires "+text;
  const prof=n=>(c.skills||[]).some(s=>s.s===n&&s.p);
  if(/^Proficiency in one of the following skills: Arcana, History, or Nature$/.test(text))return ["Arcana","History","Nature"].some(prof)?"":"Requires "+text;
  if(text==="Proficiency in the Animal Handling skill")return prof("Animal Handling")?"":"Requires "+text;
  if(text==="A Small or smaller race")return ["Tiny","Small"].includes(characterSpeciesSize(c))?"":"Requires "+text;
  return "";
}
function featBlock(F, c, scores, lv) {
  if (F[4] === "f") return "Choose this through a Fighting Style class feature";
  if(F[4]==="d"&&F[6]==="efota"&&pcFeatNames(c).some(n=>n!==F[0]&&featInfo("2024",n)?.[4]==="d"&&featInfo("2024",n)?.[6]==="efota"))return "Cannot have another Dragonmark feat";
  if(F[4]==="d"&&F[6]==="efota"&&lv<4)return "At level 1, choose an Eberron heir background that grants this Dragonmark; otherwise take it at an unrestricted feat choice";

  if(F[6]==="rthw"&&F[8]==="DG")return "Choose through an eligible background or a DM-authorized Dark Gift";
  if (edOf(c)==="2024"&&!F[5]&&F[4]==="g"&&lv<4) return "Requires level 4";
  if (edOf(c)==="2024"&&!F[5]&&F[4]==="b"&&lv<19) return "Requires level 19";
  if (F[7]?.length) {
    const owned = new Set(pcFeatNames(c).map(featTrainingName));
    const passes = row => {
      if (row.level && lv < row.level) return false;
      if (row.spellcasting2020 && !c.spell) return false;
      if (row.ability?.length && !row.ability.some(set => Object.entries(set).every(([ab, min]) => (+scores[ab] || 0) >= min))) return false;
      if (row.feat?.length && !row.feat.some(name => featOwnedRequirement(c,owned,name))) return false;
      if (row.feature?.length && !row.feature.some(name=>featFeatureRequirement(c,name))) return false;
      if(row.proficiency?.length&&!row.proficiency.some(p=>featTrainingOption(c,p)))return false;
      if (row.race?.length && !row.race.some(r => r.name?.toLowerCase() === String(c.race).toLowerCase())) return false;
      if (row.featCategory?.length && !featOwnedCategory(c,owned,row.featCategory)) return false;
      if (row.exclusiveFeatCategory?.length && featOwnedCategory(c,owned,row.exclusiveFeatCategory)) return false;
      return true;
    };
    return F[7].some(passes) ? "" : "Requires " + featReqText(F);
  }
  const req = F[2]; if (!req) return "";
  if(req[0]==="@"&&F[6]==="toh"){const bad=featBookTextBlock(req.slice(1),c,scores);if(bad)return bad;}
  if(req[0]==="@"){const kind=({"@Light armor training":"light","@Medium armor training":"medium","@Heavy armor training":"heavy","@Shield training":"shield"})[req];return kind&&!armorTraining(c).has(kind)?"Requires "+req.slice(1):"";}
  const ok = req.split("|").some(t => t === "cast" ? canCastSpell(c) : t === "lv19" ? lv >= 19 : (scores[t.slice(0, 3)] || 0) >= +t.slice(3));
  if (ok) return "";
  return req === "cast" ? "Requires spellcasting" : req === "lv19" ? "Requires level 19" : "Requires " + req.split("|").map(t => `${AB_NAME[t.slice(0, 3)]} ${t.slice(3)}`).join(" or ");
}
/* a required feat's name as the feat lists spell it ("mark of passage" → "Mark of Passage") */
function featProperName(name) {
  const key = featNameKey(name), F = [...featList("2024"), ...featList("2014")].find(F => featNameKey(F[0]) === key);
  return F ? F[0] : String(name).replace(/\b([a-z])/g, (m, a, i) => i && /^(of|the|and|or|a|an)\b/.test(String(name).slice(i)) ? m : a.toUpperCase());
}
function featReqText(F) {
  if (F[7]?.length) return F[7].map(row => {
    const abilities = (row.ability || []).map(set => Object.entries(set).map(([ab, score]) => `${AB_NAME[ab]} ${score}+`).join(" and "));
    return [
      row.level && `Level ${row.level}`, row.spellcasting2020 && "Spellcasting or Pact Magic",
      abilities.join(" or "), (row.feat || []).map(name => featProperName(name.split("|")[0])).join(" or "),
      (row.campaign || []).join(" or "), (row.feature || []).join(" or "),
      (row.proficiency || []).map(p => p.armor ? `${p.armor} armor training` : (p.tool || []).join(", ") || (p.weaponGroup ? `${p.weaponGroup} weapon proficiency` : "")).filter(Boolean).join(" or "),
      (row.race || []).map(r => cap1(r.name || "")).join(" or "),
      row.featCategory?.includes("D") && "a Dragonmark feat",
      row.exclusiveFeatCategory?.includes("D") && "no other Dragonmark feat",
      row.otherSummary?.entry,
    ].filter(Boolean).join(" · ");
  }).filter(Boolean).join(" or ");
  /* 2024 General feats all need level 4 (featBlock enforces it); say so with the rest of the prerequisite (C5, 2026-12-08) */
  const boon = !F[5] && F[4] === "b" && F[2] !== "lv19" ? "Level 19" : "";
  const general = !F[5] && F[4] === "g" ? "Level 4" : boon;
  if (!F[2]) return general;
  const rest = F[2][0] === "@" ? F[2].slice(1) : F[2] === "cast" ? (general ? "Spellcasting or Pact Magic" : "Spellcasting") : F[2] === "lv19" ? "Level 19"
    : F[2].split("|").map(t => `${AB_NAME[t.slice(0, 3)]} ${t.slice(3)}+`).join(" or ");
  return [general, rest].filter(Boolean).join(" · ");
}
/* ---- homebrew: subclasses, backgrounds, feats and species added by the DM ----
   Signed in to a campaign they come from the campaign database (Portal); otherwise from this browser.
   Backgrounds and species are merged into BACKGROUNDS / PC_RACES so every picker and the generator see them. */
const HB_KEY = "dmforge.homebrew.v1";
const HB_KINDS = { class: "Classes", subclass: "Subclasses", background: "Backgrounds", feat: "Feats", species: "Species & races", spell: "Spells" };
const SP_SCHOOLS = ["Abjuration", "Conjuration", "Divination", "Enchantment", "Evocation", "Illusion", "Necromancy", "Transmutation"];
const HB = { list: [], pend: [], pendSig: "", applied: { bg: [], races: [], raceDesc: [], classes: [] } };
const HB_DESC = {};      // homebrew feature / trait name -> description
const HB_BG = {};        // homebrew background name -> its entry
const hbEdOk = (x, ed) => !x.ed || x.ed === "both" || x.ed === ed;
/* Sheet effects a homebrew feature, trait, feat or background can carry: { t: type, v: amount, a: ability or skill, max } */
const HB_FX = { ac: "Armor class", hp: "Max HP", hpLv: "Max HP per level", speed: "Speed (ft)", init: "Initiative", atk: "Weapon attack rolls", spell: "Spell save DC & spell attack", ab: "Ability score", save: "Saving throw proficiency", skill: "Skill proficiency", exp: "Skill expertise", res: "Damage resistance", imm: "Damage immunity", vul: "Damage vulnerability", cimm: "Condition immunity", sadv: "Advantage on saves against" };
const FX_COND = ["blinded", "charmed", "deafened", "exhaustion", "frightened", "grappled", "incapacitated", "invisible", "paralyzed", "petrified", "poisoned", "prone", "restrained", "stunned", "unconscious"];
const fxCond = t => t === "cimm";
const SADV_OPTS = [...FX_COND.filter(k => !["incapacitated", "invisible", "unconscious"].includes(k)), "magic", "spells", "traps", ...AB.map(a => `${AB_NAME[a]} saves`)];
const fxSadv = t => t === "sadv";
const FX_DMG = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"];
const fxDmg = t => t === "res" || t === "imm" || t === "vul";
const fxNum = t => !["save", "skill", "exp", "res", "imm", "vul", "cimm", "sadv"].includes(t);
const fxAb = t => t === "ab" || t === "save", fxSkill = t => t === "skill" || t === "exp";
function fxClean(l) {
  return (Array.isArray(l) ? l : []).filter(e => e && HB_FX[e.t]).slice(0, 12).map(e => {
    const o = { t: e.t };
    if (fxNum(e.t)) o.v = clamp(parseInt(e.v) || 0, -100, 100);
    if (fxAb(e.t)) o.a = AB.includes(e.a) ? e.a : "str";
    if (fxSkill(e.t)) o.a = SKILLS[e.a] ? e.a : ALL_SKILLS[0];
    if (fxDmg(e.t)) o.a = FX_DMG.includes(e.a) ? e.a : "fire";
    if (fxCond(e.t)) o.a = FX_COND.includes(e.a) ? e.a : "charmed";
    if (fxSadv(e.t)) o.a = SADV_OPTS.includes(e.a) ? e.a : "charmed";
    if (e.t === "ab") o.max = clamp(parseInt(e.max) || 20, 1, 30);
    return o;
  }).filter(e => !fxNum(e.t) || e.v);
}
function fxText(e) {
  const n = v => (v >= 0 ? "+" : "−") + Math.abs(v);
  return { ac: () => `${n(e.v)} AC`, hp: () => `${n(e.v)} max HP`, hpLv: () => `${n(e.v)} max HP per level`, speed: () => `${n(e.v)} ft speed`, init: () => `${n(e.v)} initiative`,
    atk: () => `${n(e.v)} to weapon attacks`, spell: () => `${n(e.v)} spell save DC and spell attacks`, ab: () => `${n(e.v)} ${AB_NAME[e.a]} (max ${e.max || 20})`,
    save: () => `${AB_NAME[e.a]} saving throw proficiency`, skill: () => `${e.a} proficiency`, exp: () => `${e.a} expertise`,
    res: () => `${e.a} resistance`, imm: () => `${e.a} immunity`, vul: () => `${e.a} vulnerability`, cimm: () => e.a === "exhaustion" ? "immune to exhaustion" : `can't be ${e.a}`,
    sadv: () => / saves$/.test(e.a) ? `advantage on ${e.a}` : `advantage on saves against ${FX_COND.includes(e.a) && e.a !== "exhaustion" ? "being " : ""}${e.a}` }[e.t]();
}
const fxNote = l => { const c = fxClean(l); return c.length ? ` [On the sheet: ${c.map(fxText).join(", ")}.]` : ""; };
// Every homebrew effect a character has: species traits and subrace, background, subclass features reached, feats taken.
function hbEffects(ed, race, sub, bg, cls, subclass, lv, featNames, printing) {
  const out = [], add = (src, l) => fxClean(l).forEach(e => out.push({ ...e, src }));
  const sp = speciesCatalogEntry(ed,race);
  if (sp) { (sp.traits || []).filter(t => (+t.l || 1) <= lv).forEach(t => add(t.n, t.fx)); const su = (sp.subs || []).find(t => t.n === sub); if (su) add(su.n, su.fx); }
  if (HB_BG[bg]) add(`${bg} background`, HB_BG[bg].fx);
  const sc = subclass && subclassEntry(ed,cls,subclass,true,printing);
  if (sc) (sc.features || []).filter(f => f.n && +f.l <= lv).forEach(f => add(f.n, f.fx));
  const hc = classData(ed, cls)?.hbx;
  if (hc) (hc.features || []).filter(f => f.n && +f.l <= lv).forEach(f => add(f.n, f.fx));
  featNames.forEach(nm => { const f = hbAny("feat").find(x => x.name === nm && hbEdOk(x, ed)); if (f) add(nm, f.fx); });
  return out;
}
const hbOf = kind => HB.list.filter(x => x.kind === kind);
/* ---- pending homebrew: brought in with a player's imported character, waiting for the DM ----
   It lives on the character (c.hbPending). HB.pend gathers it from the roster so those characters build properly,
   but pickers only read hbOf (HB.list), so nobody else can choose it until the DM approves. */
const pendKey = x => `${x.kind}|${x.kind === "subclass" ? String(x.cls || "").toLowerCase() : ""}|${String(x.name || "").toLowerCase()}`;
/* The extra books' species, subclasses, feats and backgrounds (data/extra-options.json, docs/features/extra-books.md):
   homebrew-shaped entries with book: true and src. They come after the campaign's own homebrew, so a homebrew entry
   of the same name wins. They aren't in HB.list, so the Homebrew tab doesn't list them and they're never synced. */
let HB_BOOK = null;
function hbBook(kind) {
  if (!HB_BOOK) { try { HB_BOOK = JSON.parse((window.DMDATA && window.DMDATA.optionExtra) || "[]"); } catch { HB_BOOK = []; } if (window.DMDATA) delete window.DMDATA.optionExtra; }
  return HB_BOOK.filter(x => x.kind === kind);
}
const hbAny = kind => [...hbOf(kind), ...HB.pend.filter(x => x.kind === kind), ...hbBook(kind)];
function hbPendSync() {
  const have = new Set(HB.list.map(pendKey)), by = new Map();
  for (const c of standardRoster()) for (const e of (c.hbPending || [])) {
    if (!e || !HB_KINDS[e.kind] || !e.name) continue;
    if (e.rejected && !["species", "background"].includes(e.kind)) continue; // rejected subclasses, feats and spells were taken off the character
    const k = pendKey(e); if (have.has(k)) continue;
    if (!by.has(k)) { const { from, rejected, ...clean } = e; by.set(k, { ...clean, pend: true, rejected: !!e.rejected, from: [] }); }
    const x = by.get(k); x.from.push({ id: c.id, name: c.name || "Unnamed" }); if (!e.rejected) x.rejected = false;
  }
  const L = [...by.values()], sig = JSON.stringify(L);
  if (sig === HB.pendSig) return;
  HB.pend = L; HB.pendSig = sig; hbApply();
  if (location.hash === "#homebrew" && typeof renderHomebrew === "function") renderHomebrew();
}
const hbClean = x => { const { from, pend, rejected, ...y } = x; return y; };
async function hbApprove(key) {
  const x = HB.pend.find(e => pendKey(e) === key); if (!x) return;
  if (!(await hbPut(hbClean(x)))) return;
  standardRoster().forEach(c => { if ((c.hbPending || []).some(e => pendKey(e) === key)) { c.hbPending = c.hbPending.filter(e => pendKey(e) !== key); if (!c.hbPending.length) delete c.hbPending; } });
  pcPersist(); hbPendSync(); renderHomebrew(); toast(`${x.name} added to your homebrew`);
}
async function hbReject(key) {
  const x = HB.pend.find(e => pendKey(e) === key); if (!x) return;
  const keeps = ["species", "background", "class"].includes(x.kind);
  if (!(await confirmBox(`Don't approve ${x.name}?`, keeps ? `${x.from.map(f => f.name).join(", ")} keep${x.from.length > 1 ? "" : "s"} it so the sheet still works, with a note to choose another ${x.kind} with you.` : `It is taken off ${x.from.map(f => f.name).join(", ")}${x.kind === "subclass" ? ", who will be asked to choose another subclass" : ""}.`, "Don't approve"))) return;
  standardRoster().forEach(c => {
    const e = (c.hbPending || []).find(y => pendKey(y) === key); if (!e) return;
    e.rejected = true;
    if (x.kind === "subclass") { let ch = false; if (c.subclass === x.name && c.cls === x.cls) { c.subclass = null; ch = true; } (c.multi || []).forEach(m => { if (m.subclass === x.name && m.cls === x.cls) { m.subclass = null; ch = true; } }); if (ch) pcRebuild(c); }
    if (x.kind === "feat" && (c.bonusFeats || []).some(b => b.n === x.name)) { c.bonusFeats = c.bonusFeats.filter(b => b.n !== x.name); pcRebuild(c); }
    if (x.kind === "spell") c.prepared = (c.prepared || []).filter(s2 => s2.n !== x.name);
  });
  pcPersist(); hbPendSync(); renderHomebrew(); toast(`${x.name} not approved`);
}
// the note on a sheet whose species or background the DM didn't approve
const hbRejectedHTML = c => (c.hbPending || []).filter(e => e.rejected && ["species", "background"].includes(e.kind)).map(e => `<div class="lv-bar"><span class="lv-need">⚠ Your DM didn't approve ${esc(e.name)}. Talk to them about another ${e.kind}.</span></div>`).join("");
function hbPendHTML() {
  const L = HB.pend.filter(x => !x.rejected); if (!L.length) return "";
  const kindName = { class: "class", subclass: "subclass", background: "background", feat: "feat", species: "species", spell: "spell" };
  const body = x => [x.desc, ...(x.features || []).map(f => `Level ${f.l} · ${f.n}: ${f.d}`), ...(x.traits || []).map(f => `${f.n}: ${f.d}`)].filter(Boolean).join("\n\n");
  return `<div id="hbPendBox" class="hb-pend-box"><h4>Waiting for approval</h4><p class="hint" style="margin:0 0 6px">Brought in with players' imported characters. Only those characters use them until you approve.</p>
    ${L.map(x => { const k = esc(pendKey(x)); return `<div class="hb-pend" data-pendrow="${k}"><details><summary><b>${esc(x.name)}</b> <small class="muted">${kindName[x.kind]}${x.kind === "subclass" ? ` (${esc(x.cls)})` : ""} · from ${esc(x.from.map(f => f.name).join(", "))}</small></summary><div class="hb-pend-text">${esc(body(x) || "No description.")}</div></details>
      <div class="row" style="gap:6px;margin-top:4px"><button class="btn sm primary" type="button" data-pendact="ok" data-pendkey="${k}">✓ Approve</button><button class="btn sm" type="button" data-pendact="no" data-pendkey="${k}">✕ Don't approve</button></div></div>`; }).join("")}</div>`;
}
/* a feature's text by name; a book entry never replaces text a campaign's own homebrew already set */
const hbDescSet = (x, n, d) => { if (!x.book || !(n in HB_DESC)) HB_DESC[n] = d; };
/* a species trait's text from the character's own homebrew or book species: several book species share trait names
   ("Darkvision", "Sunlight Sensitivity") with different text */
function hbTraitDesc(f, c) {
  const sp = c && speciesCatalogEntry(edOf(c),c.race); if (!sp) return "";
  const t = [...(sp.traits || []), ...(sp.subs || [])].find(y => y.n === f);
  return t ? (t.d || "") + fxNote(t.fx) : "";
}
function speciesCatalogEntry(ed,name) {
  return PC_RACES[ed]?.[name]?.catalogEntry;
}
function speciesGrantData(entry) {
  return Object.fromEntries(["alwaysPrepared", "innateSpells", "spellAbility", "spellSlots"]
    .filter(key => Object.hasOwn(entry, key)).map(key => [key, entry[key]]));
}
function hbApply() {
  const A = HB.applied;
  A.bg.forEach(n => { delete BACKGROUNDS[n]; delete HB_BG[n]; });
  A.races.forEach(([ed, n]) => { delete PC_RACES[ed][n]; });
  A.raceDesc.forEach(n => { delete RACE_DESC[n]; });
  (A.classes || []).forEach(n => { if (CLASS_DATA[n] && CLASS_DATA[n].hb) delete CLASS_DATA[n]; });
  Object.keys(HB_DESC).forEach(k => delete HB_DESC[k]);
  const N = HB.applied = { bg: [], races: [], raceDesc: [], classes: [] };
  Object.keys(BOOK_CLASS_VARIANTS).forEach(ed => delete BOOK_CLASS_VARIANTS[ed]);
  /* a class an import made goes after the books, so it never hides a book class of the same name */
  const classes = hbAny("class");
  [...classes.filter(x => !hbFromImport(x)), ...classes.filter(hbFromImport)].forEach(x => {
    const current = CLASS_DATA[x.name];
    if (current) {
      if (current.hbx?.book && x.book && ["2014", "2024"].includes(x.ed) && !hbEdOk(current.hbx, x.ed)) {
        (BOOK_CLASS_VARIANTS[x.ed] ||= {})[x.name] = hbClassData(x);
      }
      return;
    }
    CLASS_DATA[x.name] = hbClassData(x); N.classes.push(x.name);
    (x.features || []).forEach(f => { if (f.n) hbDescSet(x, f.n, (f.d || "") + fxNote(f.fx)); });
  });
  hbAny("background").forEach(x => {
    if (BACKGROUNDS[x.name]) return; // never replace a built-in
    BACKGROUNDS[x.name] = (x.skills || []).filter(k => SKILLS[k]).slice(0, 2); HB_BG[x.name] = x; N.bg.push(x.name);
    hbDescSet(x, `${x.name} background`, [x.desc, x.feat ? `Origin feat: ${x.feat}.` : "", x.gear ? `Gear: ${x.gear}.` : ""].filter(Boolean).join(" ") + fxNote(x.fx));
  });
  const speciesEntries=hbAny("species");
  [...speciesEntries.filter(x=>!hbFromImport(x)),...speciesEntries.filter(hbFromImport)].forEach(x => {
    const traits = (x.traits || []).filter(t => t.n), subs = (x.subs || []).filter(t => t.n);
    traits.concat(subs).forEach(t => hbDescSet(x, t.n, (t.d || "") + fxNote(t.fx)));
    ["2014", "2024"].filter(ed => hbEdOk(x, ed)).forEach(ed => {
      const collision=Object.hasOwn(PC_RACES[ed],x.name);
      if(collision&&(x.pend||!x.id||x.book&&!traits.length&&!subs.length))return;
      const key=collision?`species-print:${x.id}`:x.name;
      if(Object.hasOwn(PC_RACES[ed],key))return;
      PC_RACES[ed][key] = { hb: true, catalogEntry:x, ...(collision?{printingLabel:`${x.name} (${x.book?dmBook(x.src).name:"Homebrew"})`}:{}), ...(x.pend ? { pend: true } : {}), asi: ed === "2014" ? Object.fromEntries(AB.filter(a => +(x.asi || {})[a]).map(a => [a, +x.asi[a]])) : {}, speed: +x.speed || 30,
        traits: traits.map(t => t.n), skills: (x.skills || []).filter(k => SKILLS[k]), term: x.term || (ed === "2024" ? "Lineage" : "Subrace"),
        ...(subs.length ? { subs: Object.fromEntries(subs.map(t => [t.n, { label: `${t.n}`, traits: [t.n], d: t.d || "", ...speciesGrantData(t), ...(ed === "2014" && t.asi ? { asi: Object.fromEntries(AB.filter(a => +t.asi[a]).map(a => [a, +t.asi[a]])) } : {}) }])) } : {}),
        ...speciesGrantData(x), ...(x.src ? { src: x.src } : {}) };
      N.races.push([ed, key]);
      // Keep a saved source-qualified selection resolvable if its original collision is removed.
      if(!collision&&x.id&&!x.pend){
        const alias=`species-print:${x.id}`;
        if(!Object.hasOwn(PC_RACES[ed],alias)){
          Object.defineProperty(PC_RACES[ed],alias,{value:PC_RACES[ed][key],configurable:true});
          N.races.push([ed,alias]);
        }
      }
    });
    if (!RACE_DESC[x.name]) { RACE_DESC[x.name] = x.desc || ""; N.raceDesc.push(x.name); }
  });
  hbAny("subclass").forEach(x => (x.features || []).forEach(f => { if (f.n) hbDescSet(x, f.n, (f.d || "") + fxNote(f.fx)); }));
  hbSpellsApply();
}
/* homebrew spells join the spell data (after the built-ins, so built-in ids stay the same) */
function hbSpellsApply() {
  if (!SP.data) return;
  for (const ed of ["2014", "2024"]) {
    const L = SP.data[ed] = SP.data[ed].filter(s => !s.hb);
    /* a homebrew spell with a book reference spell's name replaces it (shadow); it comes back if the homebrew goes */
    const own = new Set(hbAny("spell").filter(x => hbEdOk(x, ed)).map(x => String(x.name).toLowerCase()));
    L.forEach(s => { if (s.ref) s.shadow = own.has(s.n.toLowerCase()); });
    hbAny("spell").filter(x => hbEdOk(x, ed)).forEach(x => { const s = { n: x.name, l: +x.l || 0, s: x.s || "", c: x.c || [], t: x.t || "", r: x.r || "", cp: x.cp || "", m: x.m || "", du: x.du || "", co: x.co ? 1 : 0, ri: x.ri ? 1 : 0, d: x.desc || "", h: x.h || "", dt: "", at: "", sv: "", hb: true, ...(x.pend ? { pend: true } : {}) }; spPrep(s, ed, L.length); L.push(s); });
  }
}
function hbRefreshUI() {
  if (window.pcSelectsRefresh) pcSelectsRefresh();
  if (CB.on && location.hash === "#roster") renderCB();
  if (location.hash === "#homebrew") renderHomebrew();
  if (location.hash === "#compendium") compendiumSearch();
}
function hbSet(list) { HB.list = Array.isArray(list) ? list.filter(x => x && HB_KINDS[x.kind] && x.name) : []; HB.pendSig = ""; hbPendSync(); hbApply(); hbRefreshUI(); }
function hbLoadLocal() { let l = []; try { l = JSON.parse(localStorage.getItem(HB_KEY) || "[]"); } catch { } hbSet(l); }
const hbCloud = () => !!(window.Portal && Portal.cloud);
async function hbPut(item) {
  if (hbCloud() && !Portal.isDM()) return Portal.hbReqPut(item); /* a player's homebrew waits for the DM (the server enforces it too) */
  if (hbCloud()) return Portal.hbPut(item);
  const l = HB.list.filter(x => x.id !== item.id).concat(item);
  try { localStorage.setItem(HB_KEY, JSON.stringify(l)); } catch { toast("Couldn't save in this browser"); return false; }
  hbSet(l); return true;
}
async function hbDel(id) {
  if (hbCloud()) return Portal.hbDel(id);
  const l = HB.list.filter(x => x.id !== id);
  try { localStorage.setItem(HB_KEY, JSON.stringify(l)); } catch { }
  hbSet(l); return true;
}

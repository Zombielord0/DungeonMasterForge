/* 13o-paladin-subclasses.js: Paladin oath features beyond the four core oaths (2026-12-17):
   Oathbreaker and Oathless Betrayer, Conquest, Redemption, the Crown, the Watchers, the Tome of Heroes oaths, and the 2024
   Noble Genies, Ebon Blade and the Holy. Entries join SUB_ABL (07a) and ACT (13b), keyed by the feature's row name, so a
   feature shows in the Abilities box with its uses, DCs and effects. Passive effects come from paladinPassiveFx (called by
   pcFx) and paladinInitBonus (initiative). Check: test:paladin-oaths. */
const pLv = c => classFeatureLevel(c, "Paladin");
const pCha = c => Math.max(1, c.mods?.cha || 0);
const pDC = c => 8 + c.prof + (c.mods?.cha || 0);
const pSubLv = (c, name) => characterSubclassLevel(c, "Paladin", name);
const pAwake = c => !c.death?.dead && !(c.hpCur <= 0) && !COND_INCAP.some(k => condOn(c, k));
const pAuraFt = c => pLv(c) >= 18 ? 30 : 10;
const P_ELEMENTS = ["acid", "cold", "fire", "lightning", "thunder"];
const P_ELEMENT_CHOICES = P_ELEMENTS.map(t => [t, t[0].toUpperCase() + t.slice(1)]);
const P_NONMAGICAL = "bludgeoning, piercing and slashing from nonmagical attacks";
const pRes = (n, max, rc = "long") => [n, typeof max === "function" ? max : () => max, rc];
const pRoll = (label, expr, tail) => rollMsg(label, expr, tail);

Object.assign(SUB_ABL, {
  /* ---- Oathbreaker and Oathless Betrayer ---- */
  "Aura of Hate": { book: true, when: "Aura", text: c => `You add +${pCha(c)} (Charisma, minimum +1) to melee weapon damage (shown on your attacks). Fiends and undead within ${pAuraFt(c)} ft, friend or foe, gain the same bonus. No creature gains it from more than one Paladin.` },
  "Aura of Loathing": { book: true, when: "Aura", text: c => `You add +${pCha(c)} (Charisma, minimum +1) to melee weapon damage (shown on your attacks). Fiends and undead within ${pAuraFt(c)} ft gain the same bonus, which does not stack with another Paladin's.` },
  "Supernatural Resistance": { book: true, when: "Always", text: () => `You resist ${P_NONMAGICAL}.` },
  "Unearthly Barrier": { book: true, when: "Always", text: () => `You resist ${P_NONMAGICAL}.` },
  "Dread Lord": { book: true, when: "Action", res: pRes("Dread Lord", 1), text: c => `For 1 minute, bright light within 30 ft becomes dim light. An enemy Frightened of you that starts its turn there takes 4d10 psychic damage. Sight-dependent creatures have disadvantage on attacks against you and creatures you choose in the aura. While it lasts, a bonus action lashes one creature: melee spell attack ${sgn(c.prof + (c.mods.cha || 0))} for 3d10${sgn(c.mods.cha || 0)} necrotic damage.` },
  "Master of Doom": { book: true, when: "Action", res: pRes("Master of Doom", 1), text: c => `For 1 minute, you and allies you choose within 30 ft are cloaked in darkness: bright light becomes dim and sight-reliant creatures have disadvantage on attacks against you. An enemy Frightened of you that starts its turn there takes 4d10 psychic damage. A bonus action lashes one creature: melee spell attack ${sgn(c.prof + (c.mods.cha || 0))} for 3d10${sgn(c.mods.cha || 0)} necrotic damage.` },
  "Purity of Spirit": { book: true, when: "Always", text: () => "Protection from Evil and Good is always active on you." },
  "Channel Divinity (Oathless Betrayer)": { book: true, when: "Action", uses: "channel" },
  "Aura of Alacrity": { book: true, when: "Aura" },
  "Aura of Deathly Endurance": { book: true, when: "Aura", text: c => `You and allies inside your Aura of Protection (${pAuraFt(c)} ft) resist cold, necrotic and psychic damage.` },
  /* ---- Conquest ---- */
  "Conquering Presence": { book: true, when: "Action", uses: "channel", text: c => `Creatures you choose within 30 ft make a WIS save (DC ${pDC(c)}) or are frightened of you for 1 minute. They repeat the save at the end of each of their turns.` },
  "Aura of Conquest": { book: true, when: "Aura", text: c => `Within ${pAuraFt(c)} ft, a creature frightened of you has Speed 0 and takes ${Math.max(1, Math.floor(pLv(c) / 2))} psychic damage at the start of its turn there. The aura does not pass through total cover.` },
  "Scornful Rebuke": { book: true, when: "When hit", text: c => `A creature that hits you takes ${pCha(c)} psychic damage (Charisma, minimum 1) while you are not incapacitated.` },
  "Invincible Conqueror": { book: true, when: "Action", res: pRes("Invincible Conqueror", 1), text: () => "For 1 minute you resist all damage, make one extra attack with the Attack action on your turn, and crit with melee weapon attacks on a 19 or 20." },
  /* ---- Redemption ---- */
  "Emissary of Peace": { book: true, when: "Bonus action", uses: "channel", text: () => "Gain +5 on Charisma (Persuasion) checks for 10 minutes." },
  "Rebuke the Violent": { book: true, when: "Reaction", uses: "channel", text: c => `When an attacker within 30 ft damages someone other than you: it makes a WIS save (DC ${pDC(c)}) or takes radiant damage equal to the damage it dealt, half on a success.` },
  "Aura of the Guardian": { book: true, when: "Reaction", text: c => `When a creature within ${pAuraFt(c) === 30 ? 30 : 10} ft takes damage, you take it instead. Other effects stay with the target, and the damage cannot be reduced in any way.` },
  "Protective Spirit": { book: true, when: "End of turn", text: c => `If you end your turn in combat below half your hit points (${Math.floor((+c.hp || 0) / 2)}) and are not incapacitated, regain ${"1d6+" + Math.floor(pLv(c) / 2)} hit points.` },
  "Emissary of Redemption": { book: true, when: "Always", text: () => "You resist damage dealt by other creatures. A creature that hits you takes radiant damage equal to half the damage you take. If you attack, cast a spell on or otherwise damage it, both benefits stop for that creature until a long rest." },
  /* ---- Crown ---- */
  "Champion Challenge": { book: true, when: "Bonus action", uses: "channel", text: c => `Creatures you see within 30 ft make a WIS save (DC ${pDC(c)}) or cannot willingly move more than 30 ft from you. It ends if you die or are incapacitated.` },
  "Turn the Tide": { book: true, when: "Bonus action", uses: "channel", text: c => `Creatures of your choice within 30 ft with at most half their maximum HP regain 1d6${sgn(c.mods.cha || 0)} hit points (minimum 1 each).` },
  "Divine Allegiance": { book: true, when: "Reaction", text: () => "When a creature within 5 ft takes damage, you take it instead. The damage cannot be prevented or reduced." },
  "Unyielding Spirit": { book: true, when: "Always", text: () => "You have advantage on saves against being paralyzed and stunned." },
  "Exalted Champion": { book: true, when: "Action", res: pRes("Exalted Champion", 1), text: () => `For 1 hour: resistance to ${P_NONMAGICAL}; allies within 30 ft have advantage on death saves, and you and they have advantage on WIS saves.` },
  /* ---- Watchers ---- */
  "Abjure the Extraplanar": { book: true, when: "Action", uses: "channel", text: c => `Aberrations, celestials, elementals, fey and fiends within 30 ft that hear you make a WIS save (DC ${pDC(c)}) or are turned for 1 minute or until damaged.` },
  "Watcher's Will": { book: true, when: "Action", uses: "channel", text: c => `Up to ${pCha(c)} creatures you choose within 30 ft (you included) have advantage on INT, WIS and CHA saves for 1 minute.` },
  "Aura of the Sentinel": { book: true, when: "Aura", text: c => `You and creatures you choose within ${pAuraFt(c) === 30 ? 30 : 10} ft add +${c.prof} to initiative rolls (yours is in your Initiative).` },
  "Vigilant Rebuke": { book: true, when: "Reaction", text: c => `When you or a creature you see within 30 ft succeeds on an INT, WIS or CHA save: 2d8${sgn(c.mods.cha || 0)} force damage to the creature that forced it.` },
  "Mortal Bulwark": { book: true, when: "Bonus action", res: pRes("Mortal Bulwark", 1), text: c => `For 1 minute: truesight 120 ft and advantage on attacks against aberrations, celestials, elementals, fey and fiends. A hit can force a CHA save (DC ${pDC(c)}) to send it to its native plane.` },
  /* ---- Oath of Justice, Safeguarding, the Elements, the Guardian, the Hearth, the Plaguetouched (Tome of Heroes) ---- */
  "Channel Divinity (Oath of Justice)": { book: true, when: "Action", uses: "channel" },
  "Disciplined Pursuant": { book: true, when: "On Radiant damage", text: c => `Once per turn when you deal radiant damage, one target makes a CON save (DC ${pDC(c)}) or has its Speed halved. A spell or Divine Smite that drops a creature to 0 HP can leave it unconscious and stable.` },
  "Shackles of Light": { book: true, when: "On Radiant damage", text: c => `Once per turn, one creature you deal radiant damage to makes a CON save (DC ${pDC(c)}) or is Restrained through its next turn.` },
  "Avatar of Perfect Order": { book: true, when: "Action", res: pRes("Avatar of Perfect Order", 1) },
  "Channel Divinity (Oath of Safeguarding)": { book: true, when: "Action", uses: "channel" },
  "Aura of Preservation": { book: true, when: "Aura" },
  "Battlefield Controller": { book: true, when: "Reaction", text: () => "You cannot be shoved. When a hostile within 10 ft moves more than 10 ft from you, move up to 10 ft and attack it as a reaction." },
  "Redoubtable Defender": { book: true, when: "Action" },
  "Channel Divinity (Oath of the Elements)": { book: true, when: "Action", uses: "channel" },
  "Elemental Language": { book: true, when: "Always", text: () => "You speak, read and write Primordial." },
  "Elemental Strike.": { book: true, when: "Bonus action", uses: "channel" },
  "Aura of Resistance": { book: true, when: "After a rest", text: c => `After a short or long rest, choose acid, cold, fire, lightning or thunder. You and friends within ${pAuraFt(c)} ft resist it.` },
  "Elemental Companion": { book: true, when: "Action", res: pRes("Elemental Companion", 1) },
  "Elemental Champion": { book: true, when: "Bonus action", res: pRes("Elemental Champion", 1) },
  "Channel Divinity (Oath of the Guardian)": { book: true, when: "Action", uses: "channel" },
  "Aura of Awareness": { book: true, when: "Aura", text: c => `You and friends within ${pAuraFt(c)} ft have advantage on initiative and cannot be surprised unless incapacitated.` },
  "Hold the Line": { book: true, when: "Reaction", res: pRes("Hold the Line", c => pCha(c)), text: c => `When a friend within 20 ft must save, add +${pCha(c)} to its roll; if it succeeds it can react to attack the attacker. ${pCha(c)} uses per long rest.` },
  "Band of Heroes": { book: true, when: "Action", res: pRes("Band of Heroes", 1), text: c => `Choose up to ${c.prof} creatures you see: cure disease and poison, and for 1 minute they are immune to Frightened and Poisoned, have advantage on WIS and CON saves and gain ${pLv(c)} temporary hit points.` },
  "Channel Divinity (Oath of the Hearth)": { book: true, when: "Action", uses: "channel" },
  "Fiery Smite": { book: true, when: "With Divine Smite" },
  "Aura of the Hearth": { book: true, when: "Aura" },
  "Icewalker": { book: true, when: "Always", text: () => "You resist cold damage. Cold and ice cannot restrain or petrify you." },
  "Roaring Fire": { book: true, when: "Action", res: pRes("Roaring Fire", 1) },
  "Channel Divinity (Oath of the Plaguetouched)": { book: true, when: "Action", uses: "channel" },
  "Aura of Radiant Energy": { book: true, when: "Aura", text: c => `You and friends within ${pAuraFt(c)} ft resist necrotic damage. A melee hit by you or a friend on an undead creature in the aura may deal radiant damage instead of its usual type.` },
  "Bulwark Against Death and Disease": { book: true, when: "Always", text: () => "Curing a disease with Lay on Hands costs only 1 hit point. Your hit point maximum cannot be reduced, and you have advantage on saves against ability score reductions from undead." },
  "Scourge of Undeath": { book: true, when: "Bonus action", res: pRes("Scourge of Undeath", 1), text: c => `For 1 minute you attack undead with advantage, and melee hits by you or a friend on undead in your aura deal an extra ${2 * pCha(c)} radiant damage. Protective Aura's light becomes sunlight.` },
  /* ---- 2024: Noble Genies, Ebon Blade, the Holy ---- */
  "Elemental Smite": { book: true, when: "After Divine Smite", uses: "channel" },
  "Dao's Crush": { book: true, when: "Elemental Smite option" },
  "Djinni's Escape": { book: true, when: "Elemental Smite option" },
  "Efreeti's Fury": { book: true, when: "Elemental Smite option" },
  "Marid's Surge": { book: true, when: "Elemental Smite option" },
  "Genie's Splendor": { book: true, when: "Always", text: c => `Unarmored AC ${10 + (c.mods.dex || 0) + (c.mods.cha || 0)} (10 + DEX + CHA), and you may use a shield. Choose Acrobatics, Intimidation, Performance or Persuasion proficiency.` },
  "Aura of Elemental Shielding": { book: true, when: "Start of turn", text: c => `Choose acid, cold, fire, lightning or thunder: you and allies in your Aura of Protection (${pAuraFt(c)} ft) resist it. Change it at the start of your turns.` },
  "Elemental Rebuke": { book: true, when: "Reaction", res: pRes("Elemental Rebuke", c => pCha(c)), text: c => `When an attack hits you, halve its damage; the attacker makes a DEX save (DC ${pDC(c)}) or takes 2d10${sgn(c.mods.cha || 0)} damage of the type your Aura of Elemental Shielding resists (half on a success). ${pCha(c)} uses per long rest.` },
  "Noble Scion": { book: true, when: "Bonus action", res: pRes("Noble Scion", 1), text: c => `For 10 minutes: fly 60 ft with hover. When you or an ally in your aura fails a D20 Test, use your reaction to turn it into a success. Recover on a long rest or by spending a level 5 slot.` },
  "Runeforging": { book: true, when: "After a long rest" },
  "Runic Power": { book: true, when: "After Rune Strike", uses: "channel" },
  "Runic Mastery": { book: true, when: "Varies", res: pRes("Runic Mastery", 1) },
  "Aspect of the Horsemen": { book: true, when: "Bonus action", res: pRes("Aspect of the Horsemen", 1) },
  "Beacon of Light": { book: true, when: "Magic action", uses: "channel", text: () => "Bless an ally within 60 ft for 1 minute: when a spell or Lay On Hands heals someone else, that ally receives half as much healing." },
  "Lightbringer's Aura": { book: true, when: "On healing", text: () => "A spell or Lay On Hands that restores hit points to a Bloodied creature in your Aura of Protection heals an extra 1d6." },
  "Infusion of Light": { book: true, when: "On a Radiant spell", text: c => `A spell of yours that deals radiant damage restores that rolled amount to your Lay on Hands pool (up to ${5 * pLv(c)}).` },
  "Holy Deliverance": { book: true, when: "Bonus action", res: pRes("Holy Deliverance", 1), text: c => `For 10 minutes your aura sheds sunlight, and a Bloodied ally starting its turn inside regains ${(c.mods.cha || 0) + c.prof} hit points.` },
});

/* a Channel Divinity option written as a message with the Paladin's DC (the card spends the Channel Divinity use) */
const pChan = (text, noCost) => ({ kind: "instant", use: c => typeof text === "function" ? text(c) : text });
const pTome = options => ({ kind: "instant", choices: options.map(([id, label]) => [id, label]), use: (c, ch) => (options.find(([id]) => id === ch) || options[0])[2](c) });
const pPersist = (choices, fx) => ({ kind: "persist", choices, fx });
const pToggleC = (choices, fx) => ({ kind: "toggle", choices, fx });
const pToggle = fx => ({ kind: "toggle", fx });

Object.assign(ACT, {
  "Channel Divinity: Control Undead": pChan(c => `Control Undead: one undead you see within 30 ft makes a WIS save (DC ${pDC(c)}) or obeys you for 24 hours (until you use this on another). Undead with a CR of ${pLv(c)} or higher are immune.`),
  "Channel Divinity: Dreadful Aspect": pChan(c => `Dreadful Aspect: creatures within 30 ft that can see you make a WIS save (DC ${pDC(c)}) or are frightened of you for 1 minute. One that ends its turn more than 30 ft away can repeat the save.`),
  "Conquering Presence": pChan(c => `Conquering Presence: creatures you choose within 30 ft make a WIS save (DC ${pDC(c)}) or are frightened of you for 1 minute, repeating the save at the end of each turn.`),
  "Rebuke the Violent": pChan(c => `Rebuke the Violent: the attacker makes a WIS save (DC ${pDC(c)}) or takes radiant damage equal to the damage it dealt (half on a success).`),
  "Champion Challenge": pChan(c => `Champion Challenge: creatures within 30 ft make a WIS save (DC ${pDC(c)}) or cannot willingly move more than 30 ft from you.`),
  "Turn the Tide": { kind: "instant", use: c => pRoll("Turn the Tide", `1d6${sgn(c.mods.cha || 0)}`, "hit points for each chosen creature within 30 ft with half its maximum HP or fewer (minimum 1 each)") },
  "Abjure the Extraplanar": pChan(c => `Abjure the Extraplanar: aberrations, celestials, elementals, fey and fiends within 30 ft make a WIS save (DC ${pDC(c)}) or are turned for 1 minute or until damaged.`),
  "Watcher's Will": pChan(c => `Watcher's Will: up to ${pCha(c)} creatures within 30 ft (you too) have advantage on INT, WIS and CHA saves for 1 minute.`),
  "Emissary of Peace": pChan(() => "Emissary of Peace: +5 on Charisma (Persuasion) checks for 10 minutes."),
  "Beacon of Light": pChan(() => "Beacon of Light: an ally within 60 ft is blessed for 1 minute; when a spell or Lay On Hands heals someone else, they get half as much healing."),
  "Channel Divinity (Oathless Betrayer)": pTome([
    ["command", "Command the Undead", c => `Command the Undead: one undead you see within 30 ft makes a WIS save (DC ${pDC(c)}) or obeys you for 24 hours. Undead with a CR of ${pLv(c)} or higher are immune.`],
    ["bearing", "Frightful Bearing", c => `Frightful Bearing: creatures within 30 ft that see you make a WIS save (DC ${pDC(c)}) or are frightened for 1 minute; one more than 30 ft away at the end of its turn can repeat the save.`]]),
  "Channel Divinity (Oath of Justice)": pTome([
    ["tether", "Tether of Righteousness", c => `Tether of Righteousness: a creature within 30 ft makes a DEX save (DC ${pDC(c)}) or cannot move more than 30 ft from you for 1 minute and takes ${pCha(c)} lightning damage at the end of each of its turns. You can pull it 15 ft with Athletics against its Athletics or Acrobatics; it breaks free with a STR check against your DC.`],
    ["celerity", "Justicar's Celerity", () => "Justicar's Celerity: react when a creature you see is attacked and move up to your Speed toward it without provoking opportunity attacks."]]),
  "Channel Divinity (Oath of Safeguarding)": pTome([
    ["passage", "Insurmountable Passage", () => "Insurmountable Passage: the ground within 60 ft is difficult terrain for 1 minute; up to ten creatures you choose ignore it."],
    ["protect", "Protect from Harm", c => `Protect from Harm: for 1 minute friends within 30 ft who see or hear you have advantage on saves against damaging spells and abilities. Hostile creatures within 30 ft make a WIS save (DC ${pDC(c)}) or have disadvantage on attacks until their next turn ends.`]]),
  "Channel Divinity (Oath of the Elements)": pTome([
    ["abjure", "Abjure the Otherworldly", c => `Abjure the Otherworldly: elementals and fiends within 30 ft make a WIS save (DC ${pDC(c)}) or are turned for 1 minute or until damaged.`],
    ["strike", "Elemental Strike (see the toggle)", () => "Elemental Strike: use the Elemental Strike control to pick the element."]]),
  "Channel Divinity (Oath of the Guardian)": pTome([
    ["lead", "Inspired Leadership", c => `Inspired Leadership: up to ${pCha(c)} creatures within 30 ft have advantage on STR, CON and CHA saves for 1 minute.`],
    ["wild", "Turn the Wild", c => `Turn the Wild: creatures within 30 ft with Intelligence 4 or less make a WIS save (DC ${pDC(c)}) or are turned for 1 minute or until damaged.`]]),
  "Channel Divinity (Oath of the Hearth)": pTome([
    ["cease", "Cease Hostility", c => `Cease Hostility: for 1 minute creatures within 60 ft that see or hear you need a CHA save (DC ${pDC(c)}) to attack another creature; hostile creatures save with disadvantage.`],
    ["boreal", "Turn Boreal Creatures", c => `Turn Boreal Creatures: cold creatures within 30 ft make a WIS save (DC ${pDC(c)}) or are turned for 1 minute or until damaged.`]]),
  "Channel Divinity (Oath of the Plaguetouched)": pTome([
    ["aura", "Protective Aura", () => "Protective Aura: bright light 10 ft and dim 10 ft more for 1 minute. Hostile creatures within 5 ft have disadvantage on their first attack each turn against someone else (all such attacks if undead)."],
    ["undead", "Turn Undead", c => `Turn Undead: undead within 30 ft make a WIS save (DC ${pDC(c)}) or are turned for 1 minute or until damaged.`]]),
  "Elemental Smite": pTome([
    ["dao", "Dao's Crush", c => `Dao's Crush: the smitten creature is Grappled (escape DC ${pDC(c)}) and Restrained while the grapple lasts.`],
    ["djinni", "Djinni's Escape", () => "Djinni's Escape: teleport up to 30 ft to a space you see. Until the end of your next turn you resist bludgeoning, piercing and slashing and are immune to Grappled, Prone and Restrained."],
    ["efreeti", "Efreeti's Fury", () => pRoll("Efreeti's Fury", "2d4", "fire damage to the smitten creature, and the same to another creature you see within 30 ft")],
    ["marid", "Marid's Surge", c => `Marid's Surge: the smitten creature and creatures you choose within 10 ft make a STR save (DC ${pDC(c)}) or are pushed 15 ft and knocked Prone.`]]),
  "Runic Power": pTome([
    ["blood", "Blood", () => "Runic Power (Blood): regain hit points equal to the necrotic damage dealt by Rune Strike."],
    ["frost", "Frost", () => pRoll("Runic Power (Frost)", "2d6", "cold damage to the target and each enemy in its 10 ft emanation")],
    ["unholy", "Unholy", () => "Runic Power (Unholy): the target is cursed until the end of your next turn and subtracts 1d6 from its next save, which ends the curse."]]),
  "Runic Mastery": pTome([
    ["blood", "Blood", c => `Runic Mastery (Blood): when an attack hits a creature you see within 10 ft, reduce that creature's damage by ${pLv(c)} and lose that many hit points yourself.`],
    ["frost", "Frost", c => pRoll("Runic Mastery (Frost)", "8d6", `cold damage in a 30 ft cone replacing one attack; DEX save DC ${pDC(c)} for half`)],
    ["unholy", "Unholy", () => "Runic Mastery (Unholy): cast Summon Undead without concentration for 1 minute."]]),
  "Hold the Line": { kind: "instant", use: c => `Hold the Line: +${pCha(c)} to the friend's save; if it succeeds, it can react to attack the attacker.` },
  "Elemental Rebuke": { kind: "instant", use: c => `Elemental Rebuke: halve the damage; the attacker makes a DEX save (DC ${pDC(c)}) or takes ${rollDice("2d10").total + (c.mods.cha || 0)} damage of your shielded type (half on a success).` },
  "Band of Heroes": { kind: "instant", use: c => `Band of Heroes: up to ${c.prof} creatures are cured of disease and poison, are immune to Frightened and Poisoned for 1 minute, have advantage on WIS and CON saves and gain ${pLv(c)} temporary hit points.` },
  "Elemental Companion": { kind: "instant", use: () => "Elemental Companion: summon a friendly Elemental of CR 2 or lower within 30 ft. It obeys your spoken commands and rolls its own initiative. Add it to a fight from the Monster Manual." },
  /* effects while active */
  "Dread Lord": pToggle(c => ({ notes: ["Dread Lord: bright light within 30 ft is dim; frightened enemies starting their turn there take 4d10 psychic"], attacks: [{ name: "Shadow lash (Dread Lord)", hit: c.prof + (c.mods.cha || 0), die: "3d10", mod: c.mods.cha || 0, type: "necrotic", spell: true, ab: "cha", altNote: "Bonus action, melee spell attack" }] })),
  "Master of Doom": pToggle(c => ({ notes: ["Master of Doom: darkness aura 30 ft; sight-reliant attackers have disadvantage against you and your allies; frightened enemies starting their turn there take 4d10 psychic"], attacks: [{ name: "Shadow lash (Master of Doom)", hit: c.prof + (c.mods.cha || 0), die: "3d10", mod: c.mods.cha || 0, type: "necrotic", spell: true, ab: "cha", altNote: "Bonus action, melee spell attack" }] })),
  "Invincible Conqueror": pToggle(() => ({ res: DMG_LIST, notes: ["Invincible Conqueror: resistance to all damage; one extra attack on the Attack action; melee weapon attacks crit on 19 or 20"] })),
  "Exalted Champion": pToggle(() => ({ res: ["bludgeoning", "piercing", "slashing"], notes: ["Exalted Champion: nonmagical weapon resistance; allies within 30 ft have advantage on death saves; you and they have advantage on WIS saves"] })),
  "Mortal Bulwark": pToggle(() => ({ notes: ["Mortal Bulwark: truesight 120 ft; advantage on attacks against aberrations, celestials, elementals, fey and fiends; a hit can banish to its native plane (CHA save)"] })),
  "Avatar of Perfect Order": pToggle(() => ({ res: ["bludgeoning", "piercing", "slashing"], notes: ["Avatar of Perfect Order: immune to bludgeoning, piercing and slashing; Justicar's Celerity costs no Channel Divinity; react to force a WIS save on a creature taking Attack or Cast a Spell"] })),
  "Elemental Champion": pToggleC([["air", "Fly 90 ft (air)"], ["earth", "Burrow 30 ft (earth)"], ["water", "Swim 90 ft (water)"]], (c, ch) => ({ res: P_ELEMENTS, ...(ch === "air" ? { fly: 90 } : ch === "water" ? { swim: 90 } : {}), notes: [`Elemental Champion: resist acid, cold, fire, lightning and thunder; held weapons deal an extra 3d6 of your Elemental Strike type${ch === "earth" ? "; burrow 30 ft (Earth Glide)" : ""}`] })),
  "Roaring Fire": pToggle(() => ({ atk: [{ f: "meleeWeapon", extra: "1d6 fire (Roaring Fire)" }], notes: ["Roaring Fire: bright light 20 ft; cold creatures starting their turn within 20 ft take 2d8 fire (ignores resistance and immunity); action-time fire Paladin spells as a bonus action"] })),
  "Scourge of Undeath": pToggle(c => ({ notes: [`Scourge of Undeath: advantage on attacks against undead; melee hits by you or a friend on undead in your aura add ${2 * pCha(c)} radiant`] })),
  "Noble Scion": pToggle(() => ({ fly: 60, notes: ["Noble Scion: fly 60 ft with hover; react to turn an ally's or your failed D20 Test into a success"] })),
  "Holy Deliverance": pToggle(c => ({ notes: [`Holy Deliverance: your aura sheds sunlight; a Bloodied ally starting its turn inside regains ${(c.mods.cha || 0) + c.prof} hit points`] })),
  "Aspect of the Horsemen": pToggle(() => ({ notes: ["Aspect of the Horsemen: choose any rune effect for Runic Power and Runic Mastery; spend a level 4 slot to restore Runic Mastery"] })),
  "Elemental Strike.": pToggleC([["air-l", "Air (lightning)"], ["air-t", "Air (thunder)"], ["earth", "Earth (acid)"], ["fire", "Fire"], ["water", "Water (cold)"]], (c, ch) => {
    const type = { "air-l": "lightning", "air-t": "thunder", earth: "acid", fire: "fire", water: "cold" }[ch] || "lightning";
    return { atk: [{ f: "meleeWeapon", extra: `${pCha(c)} ${type} (Elemental Strike)` }], notes: [`Elemental Strike: your Divine Smite may deal ${type} damage instead of radiant`] };
  }),
  "Aura of Resistance": pPersist(P_ELEMENT_CHOICES, (c, ch) => ({ res: ch ? [ch] : [], notes: ch ? [`Aura of Resistance: you and friends within ${pAuraFt(c)} ft resist ${ch}`] : [] })),
  "Aura of Elemental Shielding": pPersist(P_ELEMENT_CHOICES, (c, ch) => ({ res: ch ? [ch] : [], notes: ch ? [`Aura of Elemental Shielding: you and allies in your aura resist ${ch}`] : [] })),
  "Runeforging": pPersist([["blood", "Blood rune"], ["frost", "Frost rune"], ["unholy", "Unholy rune"]], (c, ch) => ({ notes: ch ? [`Runeforging: ${ch} rune on your weapon (${ch === "blood" ? "temporary hit points of " + (pCha(c) + pLv(c)) + " on inscription and when you drop an enemy" : ch === "frost" ? "your weapon attacks, spells and features ignore cold resistance" : "the Unholy rune is inscribed"})`] : [] })),
});

/* passive Paladin effects, merged into pcFx */
function paladinPassiveFx(c, F) {
  if (pLv(c) < 3 || c.death?.dead) return;
  const hate = Math.max(pSubLv(c, "Oathbreaker"), pSubLv(c, "Oathless Betrayer"));
  if (hate >= 7) F.atk.push({ f: "meleeWeapon", dmg: pCha(c), label: `Aura of Hate +${pCha(c)}` });
  if (hate >= 15) F.notes.push(`Supernatural Resistance: you resist ${P_NONMAGICAL}`);
  if (pSubLv(c, "Oath of the Crown") >= 15) F.notes.push("Unyielding Spirit: advantage on saves against paralysis and stunning");
  if (pSubLv(c, "Oath of the Hearth") >= 15) F.res.add("cold");
  if (pSubLv(c, "Oath of the Plaguetouched") >= 7 && pAwake(c)) F.res.add("necrotic");
  if (pSubLv(c, "Oath of the Noble Genies") >= 3) F.acUnarm.push([10 + (c.mods.dex || 0) + (c.mods.cha || 0), "Genie's Splendor (10 + DEX + CHA)"]);
  if (pSubLv(c, "Oath of the Ancients") >= 7 && edOf(c) === "2024" && pAwake(c)) ["necrotic", "psychic", "radiant"].forEach(t => F.res.add(t));
  if (pSubLv(c, "Oath of Devotion") >= 15 && edOf(c) === "2014") F.notes.push("Purity of Spirit: Protection from Evil and Good is always active");
}
/* Aura of the Sentinel (Oath of the Watchers, level 7): proficiency bonus on initiative while not incapacitated */
function paladinInitBonus(c) { return pSubLv(c, "Oath of the Watchers") >= 7 && !COND_INCAP.some(k => condOn(c, k)) && !c.death?.dead ? c.prof : 0; }

/* 2024 (and 2014 Living Legend) features that can be recovered with a level 5 spell slot, beside Holy Nimbus */
{
  const P_RESTORES = [
    { name: "Restore Elder Champion", owner: "Oath of the Ancients", ed: "2024", lv: 20, feature: "Elder Champion", pay: "slot5", cost: 1 },
    { name: "Restore Avenging Angel", owner: "Oath of Vengeance", ed: "2024", lv: 20, feature: "Avenging Angel", pay: "slot5", cost: 1 },
    { name: "Restore Living Legend", owner: "Oath of Glory", ed: "any", lv: 20, feature: "Living Legend", pay: "slot5", cost: 1 },
    { name: "Restore Noble Scion", owner: "Oath of the Noble Genies", ed: "2024", lv: 20, feature: "Noble Scion", pay: "slot5", cost: 1 },
    { name: "Restore Holy Deliverance", owner: "Oath of the Holy", ed: "2024", lv: 20, feature: "Holy Deliverance", pay: "slot5", cost: 1 },
    { name: "Restore Aspect of the Horsemen", owner: "Oath of the Ebon Blade", ed: "2024", lv: 20, feature: "Aspect of the Horsemen", pay: "slot5", cost: 1 },
    { name: "Restore Mortal Bulwark", owner: "Oath of the Watchers", ed: "any", lv: 20, feature: "Mortal Bulwark", pay: "slot5", cost: 1 },
  ].map(s => ({ ...s, cls: "Paladin", text: `Spend one level 5 spell slot to recover ${s.feature}.` }));
  const baseSpecs = subclassRecoverySpecs;
  subclassRecoverySpecs = function (c) {
    const extra = P_RESTORES.filter(s => (s.ed === "any" || edOf(c) === s.ed) && pSubLv(c, s.owner) >= s.lv).map(s => ({ ...s, target: subAblKey(s.feature) }));
    return [...baseSpecs(c), ...extra];
  };
  for (const s of P_RESTORES) ACT[s.name] = { kind: "instant", use: c => restoreSubclassUse(c, s.name) };
}

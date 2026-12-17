/* 2024 class feature names adapted from the SRD 5.2.1 class tables. */
const PROGRESSION_2024 = {
  Barbarian: {
    1: "Rage, Unarmored Defense, Weapon Mastery", 2: "Danger Sense, Reckless Attack", 3: "Barbarian Subclass, Primal Knowledge",
    5: "Extra Attack, Fast Movement", 7: "Feral Instinct, Instinctive Pounce", 9: "Brutal Strike",
    11: "Relentless Rage", 13: "Improved Brutal Strike", 15: "Persistent Rage",
    17: "Improved Brutal Strike", 18: "Indomitable Might", 20: "Primal Champion",
  },
  Bard: {
    1: "Bardic Inspiration, Spellcasting", 2: "Expertise, Jack of All Trades", 3: "Bard Subclass",
    5: "Font of Inspiration", 7: "Countercharm", 9: "Expertise",
    10: "Magical Secrets", 18: "Superior Inspiration", 20: "Words of Creation",
  },
  Cleric: {
    1: "Spellcasting, Divine Order", 2: "Channel Divinity", 3: "Cleric Subclass",
    5: "Sear Undead", 7: "Blessed Strikes", 10: "Divine Intervention",
    14: "Improved Blessed Strikes", 20: "Greater Divine Intervention",
  },
  Druid: {
    1: "Spellcasting, Druidic, Primal Order", 2: "Wild Shape, Wild Companion", 3: "Druid Subclass",
    5: "Wild Resurgence", 7: "Elemental Fury", 15: "Improved Elemental Fury",
    18: "Beast Spells", 20: "Archdruid",
  },
  Fighter: {
    1: "Fighting Style, Second Wind, Weapon Mastery", 2: "Action Surge (one use), Tactical Mind", 3: "Fighter Subclass",
    5: "Extra Attack, Tactical Shift", 9: "Indomitable (one use), Tactical Master", 11: "Two Extra Attacks",
    13: "Indomitable (two uses), Studied Attacks", 17: "Action Surge (two uses), Indomitable (three uses)", 20: "Three Extra Attacks",
  },
  Monk: {
    1: "Martial Arts, Unarmored Defense", 2: "Monk’s Focus, Unarmored Movement, Uncanny Metabolism", 3: "Deflect Attacks, Monk Subclass",
    4: "Slow Fall", 5: "Extra Attack, Stunning Strike", 6: "Empowered Strikes",
    7: "Evasion", 9: "Acrobatic Movement", 10: "Heightened Focus, Self-Restoration",
    13: "Deflect Energy", 14: "Disciplined Survivor", 15: "Perfect Focus",
    18: "Superior Defense", 20: "Body and Mind",
  },
  Paladin: {
    1: "Lay On Hands, Spellcasting, Weapon Mastery", 2: "Fighting Style, Paladin’s Smite", 3: "Channel Divinity, Paladin Subclass",
    5: "Extra Attack, Faithful Steed", 6: "Aura of Protection", 9: "Abjure Foes",
    10: "Aura of Courage", 11: "Radiant Strikes", 14: "Restoring Touch",
    18: "Aura Expansion",
  },
  Ranger: {
    1: "Spellcasting, Favored Enemy, Weapon Mastery", 2: "Deft Explorer, Fighting Style", 3: "Ranger Subclass",
    5: "Extra Attack", 6: "Roving", 9: "Expertise",
    10: "Tireless", 13: "Relentless Hunter", 14: "Nature’s Veil",
    17: "Precise Hunter", 18: "Feral Senses", 20: "Foe Slayer",
  },
  Rogue: {
    1: "Expertise, Sneak Attack, Thieves’ Cant, Weapon Mastery", 2: "Cunning Action", 3: "Rogue Subclass, Steady Aim",
    5: "Cunning Strike, Uncanny Dodge", 6: "Expertise", 7: "Evasion, Reliable Talent",
    11: "Improved Cunning Strike", 14: "Devious Strikes", 15: "Slippery Mind",
    18: "Elusive", 20: "Stroke of Luck",
  },
  Sorcerer: {
    1: "Spellcasting, Innate Sorcery", 2: "Font of Magic, Metamagic", 3: "Sorcerer Subclass",
    5: "Sorcerous Restoration", 7: "Sorcery Incarnate", 10: "Metamagic",
    17: "Metamagic", 20: "Arcane Apotheosis",
  },
  Warlock: {
    1: "Eldritch Invocations, Pact Magic", 2: "Magical Cunning", 3: "Warlock Subclass",
    9: "Contact Patron", 11: "Mystic Arcanum (level 6 spell)", 13: "Mystic Arcanum (level 7 spell)",
    15: "Mystic Arcanum (level 8 spell)", 17: "Mystic Arcanum (level 9 spell)", 20: "Eldritch Master",
  },
  Wizard: {
    1: "Spellcasting, Ritual Adept, Arcane Recovery", 2: "Scholar", 3: "Wizard Subclass",
    5: "Memorize Spell", 18: "Spell Mastery", 20: "Signature Spells",
  },
};

const SUBCLASS_MILESTONES = {
  Barbarian: [6, 10, 14], Bard: [6, 14], Cleric: [6, 8, 17], Druid: [6, 10, 14],
  Fighter: [7, 10, 15, 18], Monk: [6, 11, 17], Paladin: [7, 15, 20], Ranger: [7, 11, 15],
  Rogue: [9, 13, 17], Sorcerer: [6, 14, 18], Warlock: [6, 10, 14], Wizard: [6, 10, 14],
};

const PROGRESSION_2014_ADDITIONS = {
  Bard: { 5: "Bardic Inspiration (d8)", 9: "Song of Rest (d8)", 10: "Bardic Inspiration (d10)", 13: "Song of Rest (d10)", 14: "Magical Secrets", 15: "Bardic Inspiration (d12)", 17: "Song of Rest (d12)", 18: "Magical Secrets" },
  Barbarian: { 13: "Brutal Critical (2 dice)", 17: "Brutal Critical (3 dice)" },
  Cleric: { 8: "Destroy Undead (CR 1)", 11: "Destroy Undead (CR 2)", 14: "Destroy Undead (CR 3)", 17: "Destroy Undead (CR 4)", 18: "Channel Divinity (three uses)", 20: "Divine Intervention improvement" },
  Druid: { 4: "Wild Shape improvement (swimming)", 8: "Wild Shape improvement (flying)" },
  Fighter: { 13: "Indomitable (two uses)", 17: "Action Surge (two uses), Indomitable (three uses)" },
  Monk: { 6: "Ki-Empowered Strikes", 9: "Unarmored Movement improvement", 13: "Tongue of the Sun and Moon", 15: "Timeless Body" },
  Paladin: { 3: "Channel Divinity", 18: "Aura improvements" },
  Sorcerer: { 10: "Metamagic option", 17: "Metamagic option" },
  Warlock: { 13: "Mystic Arcanum (level 7 spell)", 15: "Mystic Arcanum (level 8 spell)", 17: "Mystic Arcanum (level 9 spell)" },
};

const PROGRESSION_SUMMARIES = {
  "Ability Score Improvement": "Choose an ability score increase or an eligible feat.",
  "Epic Boon": "Choose an Epic Boon feat or another feat for which you qualify.",
  "Rage": "Enter a battle fury that bolsters Strength and protects you from certain damage.",
  "Second Wind": "Use a Bonus Action to recover Hit Points.",
  "Indomitable (one use)": "Reroll a failed saving throw and add your Fighter level to the new roll.",
  "Metamagic": "Spend Sorcery Points to alter how your spells work.",
  "Countercharm": "Help a creature reroll a failed save against being Charmed or Frightened.",
  "Favored Enemy": "Always prepare Hunter’s Mark and cast it a limited number of times without a spell slot.",
  "Foe Slayer": "Hunter’s Mark uses a d10 damage die.",
  "Stroke of Luck": "Once per Short or Long Rest, turn a failed D20 Test into a roll of 20.",
  "Archdruid": "Recover one Wild Shape use when you roll Initiative with none left, trade uses for a spell slot once per Long Rest, and age more slowly.",
  "Unarmored Defense": "Calculate Armor Class using Dexterity and your class’s other defensive ability when you meet the feature’s requirements.",
  "Extra Attack": "Attack twice when you take the Attack action.",
  "Spellcasting": "Prepare and cast spells using your class’s spell list.",
  "Weapon Mastery": "Choose weapons whose mastery properties you can use.",
  "Tactical Mind": "Spend a use of Second Wind to improve a failed ability check.",
  "Tactical Shift": "Move up to half your speed without provoking opportunity attacks when you use Second Wind.",
  "Tactical Master": "Replace a weapon's mastery property with Push, Sap, or Slow for an attack.",
  "Studied Attacks": "After missing a creature, gain advantage on your next attack against it before the end of your next turn.",
  "Two Extra Attacks": "Make three attacks when you take the Attack action.",
  "Three Extra Attacks": "Make four attacks when you take the Attack action.",
  "Innate Sorcery": "Temporarily raise your Sorcerer spell save DC and gain advantage on Sorcerer spell attacks.",
  "Sorcery Incarnate": "Use two Metamagic options on a spell during Innate Sorcery and spend Sorcery Points to regain use of it.",
  "Cunning Strike": "Trade Sneak Attack dice for effects such as poison, tripping, or withdrawing.",
  "Improved Cunning Strike": "Apply up to two Cunning Strike effects to the same Sneak Attack.",
  "Deft Explorer": "Gain expertise in a skill and learn two languages.",
  "Roving": "Gain climbing and swimming speeds and move faster outside heavy armor.",
  "Wild Companion": "Use Wild Shape or a spell slot to summon a familiar.",
  "Primal Order": "Choose martial training or enhanced druidic spellcraft.",
  "Divine Order": "Choose martial training or enhanced cleric spellcraft.",
  "Scholar": "Gain expertise in one scholarly skill you already know.",
  "Memorize Spell": "After a short rest, replace one prepared Wizard spell with another from your spellbook.",
  "Ritual Adept": "Cast qualifying rituals from your spellbook without preparing them.",
};

/* Lines for progression rows that had no description (issue #34, 2026-12-02), in our own words. PROGRESSION_FILL_2024 holds
   the revised rules' versions; PROGRESSION_FILL the 2014 "improvement" rows. Each is the last fallback, so a fuller
   description from the class data still wins. */
const PROGRESSION_FILL_2024 = {
  "Danger Sense": "Advantage on Dexterity saving throws unless you are Incapacitated.",
  "Reckless Attack": "Attack with advantage on Strength-based attacks this turn; attacks against you have advantage until your next turn.",
  "Fast Movement": "Your speed rises by 10 feet while you aren't wearing heavy armor.",
  "Feral Instinct": "Advantage on Initiative rolls.",
  "Relentless Rage": "Dropping to 0 hit points while raging: succeed on a Constitution save (DC 10, rising by 5 each time) to stay up with hit points equal to twice your Barbarian level.",
  "Indomitable Might": "If a Strength check or Strength save totals less than your Strength score, use the score instead.",
  "Bardic Inspiration": "Bonus action: give a creature within 60 feet a Bardic Inspiration die to add to a failed D20 Test within the next hour. Uses equal your Charisma modifier per long rest.",
  "Expertise": "Choose two skill proficiencies; your proficiency bonus is doubled for them.",
  "Jack of All Trades": "Add half your proficiency bonus to ability checks with skills you aren't proficient in.",
  "Font of Inspiration": "Bardic Inspiration comes back on a short or long rest, and you can spend a spell slot to regain a use.",
  "Magical Secrets": "Your bard spells can also come from the Cleric, Druid and Wizard spell lists.",
  "Superior Inspiration": "When you roll Initiative, regain Bardic Inspiration uses until you have at least two.",
  "Channel Divinity": "Channel divine power for your class's Channel Divinity options; some uses return on a short rest, all on a long rest.",
  "Druidic": "You know Druidic, the druids' secret language, and always have Speak with Animals prepared.",
  "Wild Shape": "Bonus action: take the shape of a beast form you know, gaining temporary hit points equal to your Druid level. Uses return partly on a short rest, fully on a long rest.",
  "Beast Spells": "You can cast spells while in Wild Shape, except ones with a costly material component that is used up.",
  "Fighting Style": "Gain a Fighting Style feat of your choice.",
  "Action Surge (one use)": "On your turn, take one extra action (not the Magic action). Once per short or long rest.",
  "Action Surge (two uses)": "Action Surge twice per short or long rest, but only once on the same turn.",
  "Indomitable (two uses)": "Reroll a failed saving throw, adding your Fighter level. Twice per long rest.",
  "Indomitable (three uses)": "Indomitable three times per long rest.",
  "Martial Arts": "Unarmed strikes and Monk weapons can use Dexterity and your Martial Arts die, and you can make an unarmed strike as a bonus action.",
  "Monk’s Focus": "Focus Points equal to your Monk level fuel Flurry of Blows, Patient Defense and Step of the Wind. They return on a short or long rest.",
  "Unarmored Movement": "Your speed rises while you wear no armor and carry no shield; the bonus grows with level.",
  "Slow Fall": "Reaction: reduce falling damage by five times your Monk level.",
  "Evasion": "On a Dexterity save for half damage, take none on a success and half on a failure.",
  "Lay On Hands": "A pool of healing equal to five times your Paladin level. Bonus action: touch a creature to restore hit points from it, or spend 5 to end the Poisoned condition. Refills on a long rest.",
  "Paladin’s Smite": "You always have Divine Smite prepared and can cast it once per long rest without a spell slot.",
  "Aura of Protection": "While you're conscious, you and allies within 10 feet add your Charisma modifier to saving throws.",
  "Aura of Courage": "You and allies in your aura can't be Frightened.",
  "Nature’s Veil": "Bonus action: become Invisible until the end of your next turn. Uses equal your Wisdom modifier per long rest.",
  "Sneak Attack": "Once per turn, deal extra damage when you hit with a finesse or ranged weapon and have advantage, or an ally is next to the target.",
  "Thieves’ Cant": "You know Thieves' Cant, a secret mix of jargon and signs, and one other language.",
  "Cunning Action": "Bonus action: Dash, Disengage or Hide.",
  "Steady Aim": "Bonus action: if you haven't moved this turn, gain advantage on your next attack this turn; your speed becomes 0 until the turn ends.",
  "Uncanny Dodge": "Reaction: halve the damage from an attack by an attacker you can see.",
  "Devious Strikes": "New Cunning Strike options: Daze, Knock Out and Obscure.",
  "Slippery Mind": "Proficiency in Wisdom and Charisma saving throws.",
  "Elusive": "No attack roll has advantage against you unless you're Incapacitated.",
  "Font of Magic": "Sorcery Points equal to your Sorcerer level, which you can trade for spell slots and back.",
  "Eldritch Invocations": "Choose invocations that grant new powers; you gain more as you level.",
  "Pact Magic": "Cast warlock spells with a few spell slots that all return on a short or long rest.",
  "Arcane Recovery": "Once a day after a short rest, regain spell slots totalling up to half your Wizard level (rounded up), none of 6th level or higher.",
  "Spell Mastery": "Pick a 1st and a 2nd level spell from your spellbook; cast them at their lowest level without a spell slot.",
  "Signature Spells": "Two 3rd level spells are always prepared; cast each once at 3rd level without a slot, regained on a short or long rest.",
};
const PROGRESSION_FILL = {
  "Choose a subclass": "Pick a subclass in the list above to see its features.",
  "Brutal Critical (2 dice)": "Roll two extra weapon damage dice on a melee critical hit.",
  "Brutal Critical (3 dice)": "Roll three extra weapon damage dice on a melee critical hit.",
  "Destroy Undead (CR 1)": "Turn Undead destroys undead of challenge rating 1 or lower that fail the save.",
  "Destroy Undead (CR 2)": "Turn Undead destroys undead of challenge rating 2 or lower that fail the save.",
  "Destroy Undead (CR 3)": "Turn Undead destroys undead of challenge rating 3 or lower that fail the save.",
  "Destroy Undead (CR 4)": "Turn Undead destroys undead of challenge rating 4 or lower that fail the save.",
  "Channel Divinity (three uses)": "Channel Divinity three times between rests.",
  "Divine Intervention improvement": "Your call for Divine Intervention succeeds automatically.",
  "Wild Shape improvement (swimming)": "Beast forms can now have a swimming speed (challenge rating up to 1/2).",
  "Wild Shape improvement (flying)": "Beast forms can now have a flying speed (challenge rating up to 1).",
  "Action Surge (two uses)": "Action Surge twice per short or long rest, but only once on the same turn.",
  "Indomitable (two uses)": "Reroll a failed saving throw twice per long rest.",
  "Indomitable (three uses)": "Reroll a failed saving throw three times per long rest.",
  "Ki-Empowered Strikes": "Your unarmed strikes count as magical for overcoming resistance and immunity.",
  "Unarmored Movement improvement": "On your turn you can move along vertical surfaces and across liquids without falling.",
  "Tongue of the Sun and Moon": "You understand all spoken languages, and any creature that knows a language understands you.",
  "Aura improvements": "Your paladin auras reach 30 feet.",
  "Metamagic option": "Learn one more Metamagic option.",
  "Mystic Arcanum (level 6 spell)": "Choose a 6th level warlock spell; cast it once per long rest without a spell slot.",
  "Mystic Arcanum (level 7 spell)": "Choose a 7th level warlock spell; cast it once per long rest without a spell slot.",
  "Mystic Arcanum (level 8 spell)": "Choose an 8th level warlock spell; cast it once per long rest without a spell slot.",
  "Mystic Arcanum (level 9 spell)": "Choose a 9th level warlock spell; cast it once per long rest without a spell slot.",
};
function progressionRows(ed, kind, name, option = "", printing) {
  const rows = Array.from({ length: 20 }, () => []);
  const add = (level, title, desc = "") => {
    if (rows[level - 1] && title) rows[level - 1].push([title, desc]);
  };
  const C = kind === "class" && Object.hasOwn(CLASS_DATA, name) ? classData(ed, name) : null;
  if (C) {
    const revised = ed === "2024" && !C.hb;
    const ctx = { ed, cls: name };
    const choice = subclassLevel(ed, name);
    for (let level = 1; level <= 20; level++) {
      const revisedNames = PROGRESSION_2024[name]?.[level] || "";
      const additions = PROGRESSION_2014_ADDITIONS[name]?.[level] || "";
      const features = revised ? revisedNames.split(", ").filter(Boolean)
        : [...new Set([...(C.f[level] || []), ...(!C.hb && additions ? additions.split(", ") : [])])];
      features.filter(f => f !== C.sub[0] && f !== name + " Subclass" && !/^(Primal Path|Bard College|Divine Domain|Druid Circle|Martial Archetype|Monastic Tradition|Sacred Oath|Ranger Archetype|Roguish Archetype|Sorcerous Origin|Otherworldly Patron|Arcane Tradition)$/.test(f))
        .forEach(f => add(level, f, (!C.hb && classProgressionRules(ed, name, f)) || (revised ? PROGRESSION_SUMMARIES[f] || FEAT_DESC_2024[f] || PROGRESSION_FILL_2024[f] || PROGRESSION_FILL[f] || "" : featDesc(f, ctx) || PROGRESSION_SUMMARIES[f] || FEAT_DESC_2024[f] || PROGRESSION_FILL[f] || "")));
      if (level === choice && subclassList(ed, name).length) add(level, "Choose a subclass", PROGRESSION_FILL["Choose a subclass"]);
      const milestones = name === "Cleric" && revised ? [6, 17] : SUBCLASS_MILESTONES[name];
      if (!C.hb && milestones?.includes(level)) add(level, "Subclass feature", "Select a subclass above to see the feature.");
      if ((C.asi || [4, 8, 12, 16, 19]).includes(level)) {
        const feature = (revised || C.hbx?.bookBase || C.hbx?.id === "reference-efota-artificer") && level === 19 ? "Epic Boon" : "Ability Score Improvement";
        add(level, feature, PROGRESSION_SUMMARIES[feature]);
      }
      if (name === "Rogue" && level % 2 === 1) add(level, "Sneak Attack damage", Math.ceil(level / 2) + "d6");
      if (name === "Monk" && [1, 5, 11, 17].includes(level)) {
        const die = (level >= 17 ? 10 : level >= 11 ? 8 : level >= 5 ? 6 : 4) + (revised ? 2 : 0);
        add(level, "Martial Arts die", "1d" + die);
      }
      const casting = C.cast?.[0];
      if (casting === "pact") {
        const slots = pactSlots(level);
        add(level, "Pact Magic slots", slots.n + " × level " + slots.lvl);
      } else if (casting === "full" || casting === "artificer" || (casting === "half" && level >= (ed === "2024" ? 1 : 2))) {
        const slots = casting === "artificer" ? ARTIFICER_SLOTS[level] : FULL_SLOTS[casting === "full" ? level : Math.ceil(level / 2)];
        add(level, "Spell slots by spell level", slots.join(" / "));
      }
    }
  } else if (kind === "subclass") {
    const features = subclassFeatureRows(ed,name,option,false,printing).map(f=>[f.l,f.n,(f.d||"")+fxNote(f.fx)]);
    for (const [level, feature, desc] of features) add(level, feature, desc);
    if (subCaster(name,option,ed)) {
      for (let level = subclassLevel(ed, name); level <= 20; level++) {
        const slots = thirdSlots(level);
        if (slots?.length) add(level, "Spell slots by spell level", slots.join(" / "));
      }
    }
  } else if (kind === "species" && Object.hasOwn(PC_RACES[ed], name)) {
    const R = raceInfo(ed, name, option);
    const { feats, hidden } = raceLevelFeats(ed, name, R.traits, 20);
    const ctx = { ed, race: name, ancestry: option };
    const lineage = PC_RACES[ed][name].subs?.[option];
    if (lineage?.d) add(1, subLabel(ed, name, option), lineage.d);
    add(1, "Walking speed", R.speed + " ft");
    const chassis=tomeGearChassis(ed,name,option);
    if(chassis){
      add(1,"Size",chassis.size);
      if(chassis.darkvision)add(1,"Darkvision",chassis.darkvision+" ft");
      if(ed==="2014")add(1,"Languages","Common, Machine Speech, "+(chassis.language||"one language of your choice"));
    }
    if (name === ELEMENTAL_EVIL_GENASI) {
      add(1, "Size", "Medium");
      add(1, "Languages", "Speak, read, and write Common and Primordial.");
    }
    if (ed === "2014") {
      const bonuses = Object.entries(R.asi).map(([ability, score]) => "+" + score + " " + AB_FULL[ability]);
      if (R.plus1) bonuses.push("+1 to " + R.plus1 + " other ability score(s)");
      if (bonuses.length) add(1, "Ability score increases", bonuses.join(", "));
    }
    for (const trait of new Set(R.traits)) {
      if (!hidden.has(trait)) add(1, trait, featDesc(trait, ctx));
    }
    for (const feature of feats) add(feature.l, feature.f, featDesc(feature.f, ctx));
    /* Species spells by level, as the sheet grants them (07g). The 2014 lineages' tables came in with the rules comparison
       (2026-12-08); lineages with their own RACE_LV rows (Tiefling, Drow) are left to those. */
    const legacyGrant = ed === "2014" ? LEGACY_SPECIES_SPELL_GRANTS[name + "|" + option] || LEGACY_SPECIES_SPELL_GRANTS[name] : null;
    const spellTrack = name === ELEMENTAL_EVIL_GENASI ? ELEMENTAL_EVIL_SPELL_GRANTS[option]?.track
      : ed === "2014" && name === "Genasi" ? GENASI_SPELL_GRANTS[option]?.track
      : legacyGrant && !Object.hasOwn(RACE_LV["2014"], legacyGrant[0]) ? legacyGrant[2] : null;
    const grantedBy = option && option !== "none" ? option : speciesName(ed, name);
    for (const [level, spells] of Object.entries(spellTrack || {})) {
      if (+level > 1) for (const spell of spells) add(+level, spell, `Granted by ${grantedBy}.`); /* level 1: the trait's text names them */
    }
    if (ed === "2014") for (const [level, feature, text] of LEGACY_LINEAGE_LEVEL_ROWS[name + "|" + option] || []) add(level, feature, text);
    if (ed === "2014" && name === "Dragonborn") {
      add(6, "Breath Weapon damage", "3d6");
      add(11, "Breath Weapon damage", "4d6");
      add(16, "Breath Weapon damage", "5d6");
    }
    if (ed === "2024" && name === "Dragonborn") {
      add(5, "Breath Weapon damage", "2d10");
      add(11, "Breath Weapon damage", "3d10");
      add(17, "Breath Weapon damage", "4d10");
    }
  }
  return rows;
}

/* Level 3 powers of 2014 lineages, for the Level 1–20 preview (the sheet gives them through its own rules) */
const LEGACY_LINEAGE_LEVEL_ROWS = {
  "Elf|Eladrin": [[3, "Fey Step: season effects", "Autumn: up to two creatures you can see within 10 ft of where you arrive make a Wisdom save or are charmed by you for 1 minute. Winter: one creature within 5 ft of where you left makes a Wisdom save or is frightened of you until the end of your next turn. Spring: touch a willing creature within 5 ft and teleport it instead of yourself. Summer: creatures of your choice within 5 ft of where you arrive take fire damage equal to your Charisma modifier (minimum 1)."]],
  "Elf|Shadar-kai": [[3, "Blessing of the Raven Queen: resistance", "When you teleport with Blessing of the Raven Queen, you have resistance to all damage until the start of your next turn."]],
  "Aasimar|Protector Aasimar": [[3, "Radiant Soul", "Once per long rest, as an action, gain a 30 ft flying speed for 1 minute and add radiant damage equal to your level once on each of your turns."]],
  "Aasimar|Scourge Aasimar": [[3, "Radiant Consumption", "Once per long rest, as an action, shed searing light for 1 minute: you and creatures within 10 ft take radiant damage equal to half your level (rounded up) at the end of each of your turns, and once on each turn you add radiant damage equal to your level."]],
  "Aasimar|Fallen Aasimar": [[3, "Necrotic Shroud", "Once per long rest, as an action, transform for 1 minute: creatures within 10 ft that can see you make a Charisma save or are frightened of you until the end of your next turn, and once on each turn you add necrotic damage equal to your level."]]
};

let characterReferenceTrigger;
function mountCharacterReference(dialog, host) {
  const parent = host || document.body;
  if (dialog.parentNode === parent && dialog.open) return;
  if (dialog.open) dialog.close();
  if (dialog.parentNode !== parent) parent.append(dialog);
  if (host) dialog.show(); else dialog.showModal();
}
function characterReference(title, html, trigger, onNext, { host, compendiumReader = false } = {}) {
  let dialog = $("#characterReference");
  if (!dialog) {
    document.body.insertAdjacentHTML("beforeend", '<dialog id="characterReference" class="character-reference" aria-labelledby="characterReferenceTitle"><div class="character-reference-heading"><h2 id="characterReferenceTitle"></h2><div class="reference-actions"><button type="button" class="btn sm" autofocus>Close</button><button type="button" class="btn sm primary" data-reference-next hidden>Next →</button></div></div><div class="character-reference-body"></div></dialog>');
    dialog = $("#characterReference");
    $("button", dialog).addEventListener("click", () => dialog.close());
    dialog.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.stopPropagation();
        // A nonmodal reader has no native Escape-to-close behavior.
        if (dialog.dataset.compendiumReader === "inline") dialog.close();
      }
    });
    dialog.addEventListener("close", () => {
      if (!dialog.open && characterReferenceTrigger?.isConnected) characterReferenceTrigger.focus({ preventScroll: true });
    });
  }
  if (compendiumReader) dialog.dataset.compendiumReader = host ? "inline" : "modal";
  else delete dialog.dataset.compendiumReader;
  $("#characterReferenceTitle").textContent = title;
  const body = $(".character-reference-body", dialog);
  body.onclick = null;
  body.innerHTML = html;
  delete $(".character-reference-body", dialog).dataset.background; /* set again by a background dialog (07h) */
  characterReferenceTrigger = trigger;
  const next = $("[data-reference-next]", dialog);
  next.hidden = !onNext;
  next.disabled = false;
  next.onclick = onNext ? () => {
    characterReferenceTrigger = null;
    dialog.close();
    onNext();
  } : null;
  mountCharacterReference(dialog, host);
  if (host && compendiumReader) $(":scope > .character-reference-heading button", dialog).focus({ preventScroll: true });
  dialog.scrollTop = 0;
  if (host) $(":scope > .character-reference-heading button", dialog).focus({ preventScroll: true });
  return dialog;
}

/* Only the named 2014 core subclass (or its explicitly matched 2014 PHB printing). */
const LEGACY_CORE_SUBCLASS_OVERVIEWS = {
  "Cleric|Life Domain": {
    intro: "A Life Domain cleric brings divine magic to people who are sick, wounded, or close to death. The domain suits healers devoted to many different gods, including protectors of hearth and community.",
    detailTitle: "What distinguishes it",
    detail: "The legacy domain begins at Cleric level 1 with heavy armor training and stronger healing spells. Its Channel Divinity lets the cleric distribute healing among allies in need rather than spend a spell slot.",
    source: "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#LifeDomain", sourceLabel: "2014 Cleric: Life Domain"
  },
  "Fighter|Champion": {
    intro: "A Champion focuses on athletic discipline and mastery of weapons. They lean on reliable improvements to ordinary attacks instead of building their turns around a menu of maneuvers.",
    detailTitle: "What distinguishes it",
    detail: "The 2014 Champion scores weapon critical hits more often, gains a longer running long jump and gets help with certain physical checks that do not already use proficiency. Later they learn another Fighting Style.",
    source: "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Champion", sourceLabel: "2014 Fighter: Champion"
  },
  "Rogue|Thief": {
    intro: "A Thief is a Rogue who gets past locks and obstacles quickly. Those talents fit a burglar, but they are just as useful on an expedition into ruins or when scouting a route for the party.",
    detailTitle: "What distinguishes it",
    detail: "Legacy Fast Hands gives the Rogue ways to use their bonus action for tasks like opening a lock or handling an ordinary object. The same archetype climbs readily and can become especially stealthy by moving at a slower pace.",
    source: "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Thief", sourceLabel: "2014 Rogue: Thief"
  },
  "Wizard|School of Evocation": {
    intro: "An Evocation wizard studies how to direct elemental and other destructive energies. A crowded battlefield is where that precision matters: allies and enemies are often standing inside the same area.",
    detailTitle: "What distinguishes it",
    detail: "This school begins at Wizard level 2 with Sculpt Spells, which lets the wizard protect chosen creatures from certain spell effects. Later features make saving-throw cantrips harder to escape unscathed and let the wizard intensify some damage spells.",
    source: "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#SchoolofEvocation", sourceLabel: "2014 Wizard: School of Evocation"
  },
  "Barbarian|Path of the Berserker": {
    intro: "A Berserker embraces the cost of turning a Rage into a relentless melee assault. The legacy path trades endurance after battle for more chances to strike while the Rage lasts.",
    detailTitle: "What distinguishes it",
    detail: "Frenzy adds an attack on later turns and leaves the Barbarian exhausted when the Rage ends. With experience, Rage can shut out fear and charm, and a nearby creature that hurts the Berserker can draw a retaliatory strike.",
    source: "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#PathoftheBerserker", sourceLabel: "2014 Barbarian: Path of the Berserker"
  },
  "Bard|College of Lore": {
    intro: "A Lore Bard collects knowledge wherever they find it, from scholarly records to stories people pass down by word of mouth. Their curiosity matters as much as their skill as a performer.",
    detailTitle: "What distinguishes it",
    detail: "Cutting Words can use a Bardic Inspiration die to reduce certain enemy rolls. At Bard level 6 the legacy college learns two spells from other class lists sooner than most Bards.",
    source: "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#CollegeofLore", sourceLabel: "2014 Bard: College of Lore"
  },
  "Druid|Circle of the Land": {
    intro: "A Druid of the Land learns by living close to a landscape. The legacy circle connects a Druid’s magic to a chosen terrain such as forest, coast, or Underdark.",
    detailTitle: "What distinguishes it",
    detail: "Natural Recovery restores some spent spell slots during a short rest, and the chosen land expands the spells always prepared as the Druid advances. Later features make natural obstacles and some hazards less dangerous.",
    source: "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#CircleoftheLand", sourceLabel: "2014 Druid: Circle of the Land"
  },
  "Monk|Way of the Open Hand": {
    intro: "An Open Hand Monk uses precise movement and strikes to decide where an opponent stands and how readily they can respond. Their discipline also offers ways to recover and protect themselves.",
    detailTitle: "What distinguishes it",
    detail: "In the legacy rules, a Flurry of Blows strike can knock the target down, drive them away, or prevent their reactions. The reaction-denial choice is broader than simply preventing an opportunity attack.",
    source: "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#WayoftheOpenHand", sourceLabel: "2014 Monk: Way of the Open Hand"
  },
  "Paladin|Oath of Devotion": {
    intro: "A Devotion Paladin puts an oath to honesty, courage, and compassion at the center of their service. The oath asks them to defend the vulnerable and act honorably even under pressure.",
    detailTitle: "What distinguishes it",
    detail: "Legacy Channel Divinity can sanctify a weapon to land attacks more reliably or turn fiends and undead. As the Paladin grows, their aura helps nearby companions resist being charmed.",
    source: "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#OathofDevotion", sourceLabel: "2014 Paladin: Oath of Devotion"
  },
  "Ranger|Hunter": {
    intro: "A Hunter studies the opponents that threaten people at the edge of settled lands. The legacy archetype offers different techniques for fighting one dangerous foe, surviving retaliation, or handling groups.",
    detailTitle: "What distinguishes it",
    detail: "Hunter’s Prey asks the Ranger to choose a technique instead of granting them all. Colossus Slayer rewards hitting an already injured target; other options answer attacks by large foes or handle nearby groups.",
    source: "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Hunter", sourceLabel: "2014 Ranger: Hunter"
  },
  "Sorcerer|Draconic Bloodline": {
    intro: "A Sorcerer of the Draconic Bloodline carries inherited or awakened dragon magic. That power can trace back to ancestry or to an earlier pact, and can gradually show in the Sorcerer’s body.",
    detailTitle: "What distinguishes it",
    detail: "The legacy Sorcerer chooses a dragon ancestor at level 1, linking later magic to a damage type. Fine scales can protect them without armor, and the bloodline adds health as they gain Sorcerer levels.",
    source: "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#DraconicBloodline", sourceLabel: "2014 Sorcerer: Draconic Bloodline"
  },
  "Warlock|The Fiend": {
    intro: "A Fiend Warlock draws power from a dangerous lower-planar patron. The pact gives the Warlock fire and other destructive magic, even if the Warlock’s own goals run against the patron’s.",
    detailTitle: "What distinguishes it",
    detail: "Legacy Dark One’s Blessing gives temporary hit points when this Warlock brings a hostile creature to 0 HP. Later the patron can improve a decisive check or save and let the Warlock choose a damage resistance.",
    source: "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#TheFiend", sourceLabel: "2014 Warlock: The Fiend"
  },
  "Bard|College of Valor": {
    intro: "A Valor Bard keeps the deeds of heroes alive through music and story, and goes into battle to make stories of their own. A shield and martial training let them perform from the front line.",
    detailTitle: "What distinguishes it",
    detail: "Combat Inspiration lets an ally turn the Bard’s die into extra weapon damage or protect themselves by raising Armor Class against one attack. Later the legacy Bard can follow a Bard spell cast with their action with a bonus-action weapon attack.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, p. 55: College of Valor"
  },
  "Druid|Circle of the Moon": {
    intro: "A Moon Druid treats Wild Shape as a way to stand and fight, not only a means of travel or disguise. Their forms can grow from powerful beasts to elementals.",
    detailTitle: "What distinguishes it",
    detail: "The legacy circle can transform as a bonus action and spend spell slots to heal while transformed. Its form options and timing do not use the revised circle’s armor or spellcasting rules.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, p. 69: Circle of the Moon"
  },
  "Fighter|Battle Master": {
    intro: "A Battle Master studies how an opponent moves, and uses that knowledge to make a single strike do more than deal damage. Their techniques can help an ally, control positioning or punish a mistake.",
    detailTitle: "What distinguishes it",
    detail: "Superiority dice power a limited selection of maneuvers. The 2014 Fighter grows that repertoire and restores the dice when resting, so a disarm or riposte is a choice about when to spend one.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 73–74: Battle Master"
  },
  "Fighter|Eldritch Knight": {
    intro: "An Eldritch Knight combines a Fighter’s practice with arms and a more focused study of Wizard magic. Weapon Bond lets them call a bonded weapon back to their hand when needed.",
    detailTitle: "What distinguishes it",
    detail: "The legacy archetype focuses most leveled spell choices on abjuration and evocation, with specific exceptions. Its level-7 War Magic follows an action cantrip with a bonus-action weapon attack.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 74–75: Eldritch Knight"
  },
  "Paladin|Oath of the Ancients": {
    intro: "An Ancients Paladin protects what makes life worth defending: growth, hope and delight as much as people or places. Their oath magic often takes the form of grasping plants or other expressions of nature.",
    detailTitle: "What distinguishes it",
    detail: "Aura of Warding in the 2014 printing protects nearby allies against damage from spells, not against a fixed list of damage types. The distinction matters when the party faces a creature with nonspell magic.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 86–87: Oath of the Ancients"
  },
  "Paladin|Oath of Vengeance": {
    intro: "A Vengeance Paladin swears to pursue a grave wrong and stop the foe responsible. The oath can put the demands of justice at odds with mercy or personal safety.",
    detailTitle: "What distinguishes it",
    detail: "Legacy Vow of Enmity helps the Paladin press attacks against one chosen foe. Later, a successful opportunity attack offers movement to keep up with a target trying to escape.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 87–88: Oath of Vengeance"
  },
  "Ranger|Beast Master": {
    intro: "A Beast Master fights and scouts alongside a trained animal from the world around them. The original archetype forms a bond with a qualifying beast rather than summoning one of the revised primal companion profiles.",
    detailTitle: "What distinguishes it",
    detail: "The legacy Ranger can direct the animal’s movement without spending an action, but commanding an attack initially takes the Ranger’s action. Later features give the pair more ways to combine actions.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, p. 93: Beast Master"
  },
  "Rogue|Arcane Trickster": {
    intro: "An Arcane Trickster applies magic to the work a Rogue already does well: getting past a lock, distracting a guard, or turning an ambush into an opportunity. Their magical hand is invisible and can handle some tasks from a distance.",
    detailTitle: "What distinguishes it",
    detail: "Most leveled spell choices in the legacy archetype come from enchantment or illusion. The spell restrictions and the way the Rogue’s hand aids a distraction belong to this printing, not the revised version.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 97–98: Arcane Trickster"
  },
  "Barbarian|Path of the Totem Warrior": {
    intro: "A Totem Warrior seeks guidance from an animal spirit. A token made to honor that spirit can be as much a part of their identity as the way they fight.",
    detailTitle: "What distinguishes it",
    detail: "The original path offers choices such as weathering damage like a bear or helping companions fight together like wolves. Choices at later levels do not have to follow the first animal.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, p. 50: Path of the Totem Warrior"
  },
  "Cleric|Knowledge Domain": {
    intro: "A Knowledge cleric serves powers associated with learning, memory, and discovery. Their gifts suit a scholar, interpreter, or investigator who needs more than a library.",
    detailTitle: "What distinguishes it",
    detail: "The domain starts with extra languages and deep training in chosen skills. Channel Divinity can provide temporary proficiency, and later the cleric can learn what another creature is thinking.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 59–63: Knowledge Domain"
  },
  "Cleric|Light Domain": {
    intro: "A Light cleric treats illumination as both revelation and defense. Their magic can expose danger, help others find their way, or bring the heat of a fire to a fight.",
    detailTitle: "What distinguishes it",
    detail: "The original domain grants the Light cantrip if needed and keeps several fire spells always prepared. A sudden flare can hinder an attack, first to protect the cleric and eventually to shield an ally.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 59–63: Light Domain"
  },
  "Cleric|Nature Domain": {
    intro: "A Nature cleric serves the living world through devotion rather than the practice of a Druid circle. Their faith can suit a keeper of groves, an ally of animals, or the protector of a dangerous wilderness.",
    detailTitle: "What distinguishes it",
    detail: "The 2014 domain grants a Druid cantrip, heavy armor training and a choice of nature-related skill. Its Channel Divinity turns to the influence of animals and plants rather than to direct damage.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 59–63: Nature Domain"
  },
  "Cleric|Tempest Domain": {
    intro: "A Tempest cleric draws divine authority from storms and rough seas. They can stand in armor alongside the party and answer a threat with thunder or lightning.",
    detailTitle: "What distinguishes it",
    detail: "Their original Channel Divinity can maximize a roll of lightning or thunder damage. The cleric can also use a reaction against nearby attackers who hit, rather than waiting for their next turn.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 59–63: Tempest Domain"
  },
  "Cleric|Trickery Domain": {
    intro: "A Trickery cleric uses misdirection in the service of a god of pranks, disguises or rebellion. They can help a companion move quietly or make enemies look in the wrong direction.",
    detailTitle: "What distinguishes it",
    detail: "The legacy duplicate is an illusion that can act as the apparent origin of the cleric’s spells under its rules. It requires Concentration and does not give the cleric a second turn.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 59–63: Trickery Domain"
  },
  "Cleric|War Domain": {
    intro: "A War cleric brings faith into battle. They might serve as a chaplain, a frontline commander, or a defender who sees armed force as a last obligation.",
    detailTitle: "What distinguishes it",
    detail: "The original domain includes martial weapons and heavy armor. Its Channel Divinity can turn a close attack roll into a hit, later helping an ally’s attack as well.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 59–63: War Domain"
  },
  "Monk|Way of Shadow": {
    intro: "A Shadow Monk uses darkness to get into places a straightforward fighter could not reach. The tradition lends itself to a scout, spy, or covert guardian.",
    detailTitle: "What distinguishes it",
    detail: "The legacy tradition uses ki for particular shadow spells. Shadow Step moves the Monk between places of dim light or darkness and helps set up a melee attack on that turn.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 80–81: Way of Shadow"
  },
  "Monk|Way of the Four Elements": {
    intro: "A Four Elements Monk learns distinct disciplines tied to the natural elements. The choices can make one disciple a controller of water and another a practitioner of fire or stone.",
    detailTitle: "What distinguishes it",
    detail: "The 2014 tradition spends ki on selected techniques, some of which cast spells under limits tied to Monk level. It is not the revised elemental stance or a shared spell list.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 80–81: Way of the Four Elements"
  },
  "Rogue|Assassin": {
    intro: "An Assassin studies how to get close without revealing their intent. Disguises, false identities, and patience all support the decisive opening strike.",
    detailTitle: "What distinguishes it",
    detail: "Legacy Assassinate distinguishes two situations: an opponent that has not yet taken a turn gives an opening for advantage, while a hit against a surprised opponent is critical. Going first and catching someone by surprise are not the same thing.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 97–98: Assassin"
  },
  "Sorcerer|Wild Magic": {
    intro: "A Wild Magic Sorcerer has a well of magic that does not always behave as intended. A spell can resolve as planned and still leave an unexpected event for the party to deal with.",
    detailTitle: "What distinguishes it",
    detail: "The original surge check is subject to the DM’s call after a qualifying casting. Tides of Chaos can improve a single roll and the DM can use a later surge to restore its use.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 103–104: Wild Magic"
  },
  "Warlock|The Archfey": {
    intro: "An Archfey Warlock deals with a powerful figure of the Feywild. Charm, fear, and escape are tools a patron might lend to someone bound by a favor or bargain.",
    detailTitle: "What distinguishes it",
    detail: "The original patron gives additional spell choices rather than automatic spells known. When hurt, the Warlock can eventually respond by disappearing and teleporting.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 108–110: The Archfey"
  },
  "Warlock|The Great Old One": {
    intro: "A Great Old One Warlock draws power from an entity whose concerns may have little to do with ordinary life. The relationship can be unsettling even if the patron does not know about the Warlock.",
    detailTitle: "What distinguishes it",
    detail: "The original Awakened Mind lets the Warlock send thoughts to another creature without granting that creature a matching reply. Later features protect the Warlock’s own mind.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 108–110: The Great Old One"
  },
  "Wizard|School of Abjuration": {
    intro: "An Abjuration Wizard studies magic that keeps danger out or brings other magic to an end. An abjurer may spend as much effort shielding allies as casting their own spells.",
    detailTitle: "What distinguishes it",
    detail: "The 2014 Arcane Ward takes damage before the wizard rather than raising their Armor Class. Casting an abjuration spell of level 1 or higher restores part of that separate buffer.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 115–119: School of Abjuration"
  },
  "Wizard|School of Conjuration": {
    intro: "A Conjuration Wizard studies magic that makes objects appear, brings creatures to them, or moves people between places. It can solve a practical problem just as readily as it can change a fight.",
    detailTitle: "What distinguishes it",
    detail: "Minor Conjuration makes a temporary copy of a nonmagical, inanimate object the wizard has seen. Benign Transposition adds a short teleport or a swap with a willing creature.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 115–119: School of Conjuration"
  },
  "Wizard|School of Divination": {
    intro: "A Divination Wizard looks for information beyond the reach of ordinary sight. For a seer, a glimpse of a future roll can be as useful as learning what lies on the far side of a wall.",
    detailTitle: "What distinguishes it",
    detail: "Legacy Portent records rolls in advance and lets the wizard substitute one before the ordinary roll occurs. The stored result might help an ally or make an opponent’s attempt fail.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 115–119: School of Divination"
  },
  "Wizard|School of Enchantment": {
    intro: "An Enchantment Wizard studies spells that influence what other people notice, believe, or choose. The school rewards timing and being close enough to hold a target’s attention.",
    detailTitle: "What distinguishes it",
    detail: "The original Hypnotic Gaze can keep a nearby creature captivated while the wizard spends actions to sustain it. Split Enchantment later lets eligible single-target spells reach a second creature.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 115–119: School of Enchantment"
  },
  "Wizard|School of Illusion": {
    intro: "An Illusion Wizard reshapes what people think is present. Their most useful spell may be a sound around a corner, an image covering a route, or a distraction that buys an ally a moment.",
    detailTitle: "What distinguishes it",
    detail: "The legacy school can alter a lasting illusion and eventually make one inanimate part of an eligible illusion real for a short time. The image does not become a source of direct harm.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 115–119: School of Illusion"
  },
  "Wizard|School of Necromancy": {
    intro: "A Necromancy Wizard studies the line between life and death. They can draw strength from the life lost to their spells and become practiced at raising undead servants.",
    detailTitle: "What distinguishes it",
    detail: "The original school improves the undead created by its signature animation spell. Later the wizard may try to bring an existing undead creature under control under a separate set of restrictions.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 115–119: School of Necromancy"
  },
  "Wizard|School of Transmutation": {
    intro: "A Transmutation Wizard alters what a thing is or how it works. The school suits someone who sees a barrier, a damaged object, or even a body as something magic can reshape.",
    detailTitle: "What distinguishes it",
    detail: "The original Transmuter’s Stone carries a selected benefit while it is held. Later the wizard can take on qualifying beast forms and can eventually consume the stone for a more dramatic effect.",
    phbOnly: true, source: "https://www.dndbeyond.com/sources/dnd/phb-2014", sourceLabel: "2014 Player’s Handbook, pp. 115–119: School of Transmutation"
  },
};
function legacyCoreSubclassOverview(ed, cls, option, subclass, printing, exactSubclass) {
  const key = cls + "|" + option;
  if (ed !== "2014" || !subclass || !Object.hasOwn(LEGACY_CORE_SUBCLASS_OVERVIEWS, key)) return null;
  const core = printing
    ? exactSubclass?.src === "phb-2014" && (exactSubclass.sourceEdition || exactSubclass.ed) === "2014"
    : !subclass[2] && !subclass[3];
  return core ? LEGACY_CORE_SUBCLASS_OVERVIEWS[key] : null;
}

const REVISED_PHB_SUBCLASS_OVERVIEWS = {
  "Barbarian|Path of the Wild Heart": { intro: "Wild Heart Barbarians draw on the animals they know and the places those animals live. Their rituals make it easier to understand creatures before choosing whether to fight.", detail: "They choose an animal’s benefit when entering Rage and can make a different choice the next time. Later gifts cover travel and more ways to protect or position themselves." },
  "Barbarian|Path of the World Tree": { intro: "A World Tree Barbarian pictures the roots and branches of a tree that reaches across the planes. Their Rage can shelter a companion or tear an opponent out of position.", detail: "The tree’s vitality produces temporary Hit Points for the Barbarian and later can help a nearby ally. Its branches can pull a creature to a new space and eventually carry companions across the battlefield." },
  "Barbarian|Path of the Zealot": { intro: "A Zealot’s Rage expresses a gift or obligation from a divine power. Their faith shows up most clearly when an ordinary warrior would have to give ground.", detail: "Divine Fury adds damage to a hit while raging. Later the Barbarian can inspire allies, take on a flying divine form, and use a reaction to help someone who falls in battle." },
  "Bard|College of Dance": { intro: "A Dance Bard works spells and inspiration into deliberate movement. They use their pace and positioning to set the rhythm for themselves and their companions.", detail: "They can fight without armor, strike in connection with Bardic Inspiration, and react to move when danger closes in. Later, a nearby companion can benefit from the Bard’s knack for evading a shared hazard." },
  "Bard|College of Glamour": { intro: "A Glamour Bard uses Feywild magic to make a performance alluring or unsettling. An audience’s attention can open opportunities that a weapon never could.", detail: "Their magic helps allies reposition and can Charm or Frighten after particular spells. Unbreakable Majesty can make the first successful attack against the Bard on a turn miss if the attacker fails its save." },
  "Bard|College of Valor": { intro: "A Valor Bard keeps heroes’ deeds alive through songs and stories, and learns to fight beside the people who inspire them. Their martial training supports that role rather than replacing their spellcasting.", detail: "Combat Inspiration can add damage or protect an ally against an attack. Later the Bard can trade one attack in the Attack action for a qualifying cantrip, instead of treating spell and steel as separate turns." },
  "Cleric|Light Domain": { intro: "Light clerics serve powers of illumination, renewal, and revelation. They can use a flash to protect an ally as readily as a burst of radiance to expose a threat.", detail: "Warding Flare can hinder a nearby attacker even when someone else is the target. With experience, it can also grant temporary Hit Points to the creature the attacker was aiming at." },
  "Cleric|Trickery Domain": { intro: "A Trickery cleric uses distractions and misdirection in the service of a god who prizes guile. Their work might free a prisoner, expose a hypocrite, or turn an enemy’s attention away from a friend.", detail: "Invoke Duplicity places an illusory double that can serve as the origin of spells. It can move and later has additional benefits, but it is not another creature taking its own turns." },
  "Cleric|War Domain": { intro: "A War cleric carries their faith onto a battlefield. They can guide someone else’s weapon or stand beside the soldiers who depend on them.", detail: "War Priest offers an additional weapon attack or Unarmed Strike under its limits. Guided Strike can help another creature through a reaction, and later Channel Divinity can take the place of a slot for specific spells." },
  "Druid|Circle of the Moon": { intro: "A Moon Druid relies on Wild Shape to meet a threat directly. They choose bodies that can stand between danger and their companions, rather than using transformation only for scouting.", detail: "Their form receives special defensive benefits and can carry selected circle spells. Moonlight Step provides teleportation, and a later feature allows the Druid to bring a willing companion along." },
  "Druid|Circle of the Sea": { intro: "A Sea Druid draws on coasts, currents, and storms. In a fight they can bring the cold and force of breaking surf close enough to reach an opponent.", detail: "Their emanation can deal cold damage and push a creature within limits. Later gifts improve mobility and allow the Druid to place the aura around a willing ally using the Druid’s save DC." },
  "Druid|Circle of the Stars": { intro: "A Stars Druid charts the sky as a source of guidance and spellcasting. The patterns in a star map suggest different forms for offense, healing, or keeping a spell steady.", detail: "A constellation determines what Starry Form does, while the map itself matters for particular spells. Later the Druid can change the constellation during the form instead of being locked into the opening choice." },
  "Fighter|Battle Master": { intro: "A Battle Master studies an opponent’s positioning, reactions, and defenses. They can make an attack do useful work even when another swing for damage is not the best choice.", detail: "Superiority dice fuel selected maneuvers rather than granting all of them at once. The revised maneuver list gives options for controlling the field, helping an ally, and making a critical roll more reliable." },
  "Fighter|Eldritch Knight": { intro: "An Eldritch Knight trains in Wizard magic without giving up the habits of a martial Fighter. Their bond keeps favored weapons close and lets them prepare spells for the problems they expect.", detail: "Revised War Magic replaces an attack with a qualifying cantrip within the Attack action. At higher levels, Improved War Magic permits a different substitution for certain leveled spells." },
  "Fighter|Psi Warrior": { intro: "A Psi Warrior can reinforce a hit, shield an ally, or move something by force of will. Their training suits a Fighter who watches how everyone on the battlefield is positioned.", detail: "Psionic Energy Dice pay for selected features, which have distinct ranges and triggers. Further training extends this control into movement and defenses rather than simply increasing weapon damage." },
  "Monk|Warrior of Mercy": { intro: "A Mercy Monk studies how the body fails and recovers. They may travel as a healer, but the same careful touch can stop someone who threatens their patients.", detail: "Hand of Healing and Hand of Harm use the Monk’s training for opposite results. Later the Monk can fold such effects into Flurry of Blows, and eventually restore life under specific conditions." },
  "Monk|Warrior of Shadow": { intro: "A Shadow Monk can pass through a room without giving away where they stand or which way they are going. A fight in poor light often favors someone trained to move there.", detail: "They can move the Darkness they create and see within it under the feature’s rules. Shadow Step lets them teleport between qualifying spaces, with later options that broaden the technique." },
  "Monk|Warrior of the Elements": { intro: "An Elements Monk draws the substance of storms, earth, fire, and other elements into martial practice. Their reach and the space around a target can matter more than a change in damage alone.", detail: "Elemental Attunement can start at the beginning of the Monk’s turn. The attuned Monk can extend strikes and try to move creatures, and later gains an elemental burst for a group." },
  "Paladin|Oath of Glory": { intro: "A Glory Paladin pursues deeds that give others courage. Their idea of heroism can be tested by whether they protect the people sharing the challenge.", detail: "They can heighten their physical abilities and share temporary Hit Points through Inspiring Smite. Their movement aura has a precise range and timing, so allies benefit by moving with them." },
  "Paladin|Oath of the Ancients": { intro: "An Ancients Paladin protects hope, beauty, and places where life can flourish. Their oath can lead them to shelter people as readily as to confront whoever is harming them.", detail: "The revised aura resists Necrotic, Psychic, and Radiant damage. It does not use the older blanket protection from damage caused by spells." },
  "Paladin|Oath of Vengeance": { intro: "A Vengeance Paladin pursues a serious wrong and chooses where to put the weight of their oath. They can be relentless without treating every foe as the same threat.", detail: "Vow of Enmity makes the Paladin more accurate against one chosen foe. In the revised printing the vow can transfer when that foe falls, keeping it useful as a battle changes." },
  "Ranger|Beast Master": { intro: "A Beast Master works with a primal companion rather than training an ordinary animal using the original archetype. The creature can suit travel on land, in water, or through the air.", detail: "Its attacks rely on the Ranger’s magic, and the rules give the pair ways to coordinate a command within the Ranger’s turn. The companion’s profile and command rules are distinct from a legacy beast stat block." },
  "Ranger|Fey Wanderer": { intro: "A Fey Wanderer carries some of the Feywild’s strange grace into dealings with other people. Their magic can make a conversation easier or turn a creature’s fear back on its own side.", detail: "Their weapon hits can add psychic damage under per-target limits. Beguiling Twist redirects an opportunity when a creature resists being Charmed or Frightened, and later the Ranger can call a fey ally." },
  "Ranger|Gloom Stalker": { intro: "A Gloom Stalker does their best work where it is difficult to tell who moved first. Turning darkness to their advantage can be more important than simply carrying a better light.", detail: "The revised Ranger has a limited Dreadful Strike and an extra burst of speed when combat begins. Shadowy Dodge eventually pairs disruption of an attack with a short repositioning." },
  "Rogue|Arcane Trickster": { intro: "An Arcane Trickster treats spells as tools for getting past a person or obstacle. An invisible magical hand lets them take risks with locks or distractions from a useful distance.", detail: "Their revised spell choices and prepared progression are not the legacy school restrictions. Later tricks can disrupt a target and potentially take a spell from another caster." },
  "Rogue|Assassin": { intro: "An Assassin prepares disguises, first moves, and ways to get out afterward. They are most dangerous when the target does not have time to organize a defense.", detail: "Legacy surprise does not automatically make a hit critical in the revised archetype. The revised opening strike instead combines accuracy against foes that haven’t acted with additional damage when its conditions are met." },
  "Rogue|Soulknife": { intro: "A Soulknife shapes psionic power into blades and other small advantages. They can go unarmed without giving up the option to draw a weapon and can communicate discreetly with companions.", detail: "A pool of Psionic Energy Dice fuels abilities such as helping a failed trained check or linking minds. Their Psychic Blades have their own weapon mastery and later support movement and control." },
  "Sorcerer|Aberrant Sorcery": { intro: "An Aberrant Sorcerer’s power traces back to a strange influence that can reach both mind and body. They can surprise an ally with silent communication or reshape their own form to escape an obstacle.", detail: "A dedicated set of psionic spells expands their choices. Later some can be cast directly through Sorcery Points under the feature’s rules, rather than always spending slots." },
  "Sorcerer|Clockwork Sorcery": { intro: "A Clockwork Sorcerer draws on forces that resist disorder. Their power can make a swing of fortune less decisive or give an ally a measured amount of protection.", detail: "Restore Balance can remove Advantage or Disadvantage from a roll. Their ward spends Sorcery Points to create a pool of dice that can absorb damage over time." },
  "Sorcerer|Wild Magic Sorcery": { intro: "A Wild Magic Sorcerer carries power that sometimes adds an unexpected consequence to a spell. They can ride that uncertainty and eventually gain more influence over what the surge does.", detail: "Revised Tides of Chaos leads to a surge and recovers under its rule when the Sorcerer casts a qualifying spell. It does not wait for a DM to decide whether that particular recharge happens." },
  "Warlock|Archfey Patron": { intro: "An Archfey Warlock trades with a figure of the Feywild. Their pact can make a short teleport work like an invitation, an escape trick, or an unexpected threat.", detail: "Steps of the Fey gives their Misty Step extra uses and effects. They can choose between protecting a creature and drawing a foe’s attention, with more choices as they advance." },
  "Warlock|Celestial Patron": { intro: "A Celestial Warlock takes power from a radiant being and may have obligations to serve or protect others. The pact combines bright magic with the ability to help someone who cannot reach cover.", detail: "Healing Light uses its own pool rather than an ordinary spell slot. Later gifts can protect companions after a rest or bring a fallen creature back into the fight under specific conditions." },
  "Warlock|Great Old One Patron": { intro: "A Great Old One Warlock draws knowledge and power from a mind that may barely notice them. Their abilities can reach another creature’s thoughts or bring an unnatural ally into the fight.", detail: "Awakened Mind has its own range and understanding limits. Later features reshape how certain psychic spells are cast and give a summoned aberration extra ways to fight beside the Warlock." },
  "Wizard|Abjurer": { intro: "An Abjurer studies magic that protects people and stops other magic from taking hold. Keeping an ally safe can be as deliberate a choice as ending an enemy’s spell.", detail: "Arcane Ward is a separate buffer against damage. The revised ward has specific ways to recover hit points and applies in a different order with Resistances than the older printing." },
  "Wizard|Diviner": { intro: "A Diviner trades guesswork for glimpses of a result before anyone takes the risk. Information about a place or a person can matter as much as foresight in a fight.", detail: "Portent lets the Wizard reserve rolled results and use them before another roll happens. The revised Third Eye gives choices for seeing things otherwise hidden, not the older complete option list." },
  "Wizard|Illusionist": { intro: "An Illusionist changes what others believe they see or hear. A sound in the wrong place or a convincing obstruction can change an encounter without dealing damage.", detail: "Their training makes some illusions easier to place and lets them summon illusory allies. Their most advanced magic can briefly make an inanimate part of an illusion real under defined limits." },
};
function revisedPHBSubclassOverview(ed, cls, option, subclass, printing, exactSubclass) {
  const key = cls + "|" + option;
  if (ed !== "2024" || !subclass || !Object.hasOwn(REVISED_PHB_SUBCLASS_OVERVIEWS, key)) return null;
  const native = printing
    ? exactSubclass?.src === "phb-2024" && (exactSubclass.sourceEdition || exactSubclass.ed) === "2024"
    : !subclass[2] && (!subclass[3] || subclass[3] === "phb-2024");
  if (!native) return null;
  return { ...REVISED_PHB_SUBCLASS_OVERVIEWS[key], detailTitle: "What distinguishes it",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "2024 Player’s Handbook: " + option };
}

/* Source check before this lookup: these overviews belong only to the revised core printing. */
const REVISED_CORE_BOOK_OVERVIEWS = {
  "Subclass|Cleric|Life Domain": {
    intro: "A Life Domain cleric serves the power that sustains living beings. The 2024 book treats that power as something clerics of many different faiths can serve, rather than limiting the domain to a single deity or type of worship.",
    detailTitle: "What distinguishes it",
    detail: "Its divine magic restores and protects life. Helping injured allies and preserving a group in danger are central to this subclass, not details of the cleric's clothing or appearance.",
    source: "https://www.dndbeyond.com/subclasses/2190892-life-domain", sourceLabel: "2024 Cleric: Life Domain"
  },
  "Subclass|Barbarian|Path of the Berserker": {
    intro: "A Berserker puts all of their Rage into the fight in front of them. They favor forceful attacks and keep pressing even when an opponent tries to unsettle them.",
    detailTitle: "What distinguishes it",
    detail: "The revised path rewards a successful Strength attack after fighting recklessly. Later it lets a Berserker strike back at a nearby attacker or frighten enemies around them.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-classes#PathoftheBerserker", sourceLabel: "2024 Barbarian: Path of the Berserker"
  },
  "Subclass|Bard|College of Lore": {
    intro: "Bards of this college collect stories, learning and magic wherever they travel. A royal archive or a village tradition can be equally valuable to someone who wants forgotten knowledge to be heard again.",
    detailTitle: "What distinguishes it",
    detail: "A Lore Bard can use a sharp remark to undercut a threat and learn spells from other traditions. The path suits a Bard who wants learning to matter as much as performance.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-classes#CollegeofLore", sourceLabel: "2024 Bard: College of Lore"
  },
  "Subclass|Druid|Circle of the Land": {
    intro: "Druids of the Land treat a landscape as a teacher and a source of magic. The revised circle lets a Druid choose the environment they draw on, rather than binding every member to one permanent home.",
    detailTitle: "What distinguishes it",
    detail: "Arid, polar, temperate and tropical lands offer different spells. The circle grows into a stronger connection to that land, helping the Druid recover magic and shelter companions.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-classes#CircleoftheLand", sourceLabel: "2024 Druid: Circle of the Land"
  },
  "Subclass|Fighter|Champion": {
    intro: "A Champion hones the physical side of martial skill. They bring the same practice and drive to an athletic contest that they bring to battle, and the subclass doesn’t prescribe a particular school or weapon.",
    detailTitle: "What distinguishes it",
    detail: "They score critical hits more often, gain help with athletic tasks and can reposition after a critical. Later they can draw on their resolve to stay in a hard fight.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-classes#Champion", sourceLabel: "2024 Fighter: Champion"
  },
  "Subclass|Monk|Warrior of the Open Hand": {
    intro: "These Monks study the control a well-placed open-handed strike gives them over a fight. The goal is to choose where opponents stand and when they can safely react, not simply to hit harder.",
    detailTitle: "What distinguishes it",
    detail: "A successful Flurry of Blows can push or topple a target, or stop it from making opportunity attacks. The same discipline develops into self-healing and swift movement.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-classes#WarrioroftheOpenHand", sourceLabel: "2024 Monk: Warrior of the Open Hand"
  },
  "Subclass|Paladin|Oath of Devotion": {
    intro: "Devotion Paladins aim to live as visible examples of honesty, courage and responsibility. The revised account connects their vow to ideals of justice and protection, which prophets, orders and champions can express in different ways.",
    detailTitle: "What distinguishes it",
    detail: "Their oath brings sacred power to a weapon and protective magic to the people fighting beside them. The detailed progression describes when those protections come into play.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-classes#OathofDevotion", sourceLabel: "2024 Paladin: Oath of Devotion"
  },
  "Subclass|Ranger|Hunter": {
    intro: "Hunters study how creatures move, strike and survive. A Hunter can adapt to the threats they expect instead of committing every expedition to one preferred kind of prey.",
    detailTitle: "What distinguishes it",
    detail: "The revised Hunter adds ways to capitalize on Hunter’s Mark and choices for different fighting conditions. Its focus is reading and responding to an opponent.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-classes#Hunter", sourceLabel: "2024 Ranger: Hunter"
  },
  "Subclass|Rogue|Thief": {
    intro: "The Thief is a Rogue who gets into places that are hard to reach and leaves with what they came for. That know-how can serve a professional burglar, a treasure hunter or an explorer picking a route through old ruins.",
    detailTitle: "What distinguishes it",
    detail: "Fast hands and practiced climbing support active exploration. Later the Thief becomes more adept at using magical items and acting quickly at the start of a fight.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-classes#Thief", sourceLabel: "2024 Rogue: Thief"
  },
  "Subclass|Sorcerer|Draconic Sorcery": {
    intro: "Draconic magic can come from more than an ancestor. The revised book also suggests contact with a dragon or with something steeped in draconic power, leaving room for different origin stories.",
    detailTitle: "What distinguishes it",
    detail: "That influence toughens the Sorcerer, ties their magic to a chosen damage type and can eventually become visible as a pair of manifested wings.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-classes#DraconicSorcery", sourceLabel: "2024 Sorcerer: Draconic Sorcery"
  },
  "Subclass|Warlock|Fiend Patron": {
    intro: "This Warlock draws power from a being of the Lower Planes. The pact might involve a devil, demon or another fiend; what the Warlock wants from the relationship is a question for the character’s story.",
    detailTitle: "What distinguishes it",
    detail: "The revised patron grants destructive magic, offers protection as nearby enemies fall, and later gives the Warlock a way to send an enemy briefly through the Lower Planes.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-classes#FiendPatron", sourceLabel: "2024 Warlock: Fiend Patron"
  },
  "Subclass|Wizard|Evoker": {
    intro: "An Evoker studies how to shape bursts of destructive energy. That training matters when opponents and allies are crowded together and the Wizard cannot afford to cast carelessly.",
    detailTitle: "What distinguishes it",
    detail: "The revised subclass develops damaging cantrips and can carve protected space out of certain spells for companions. Its strongest techniques trade safety for a more powerful spell.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-classes#Evoker", sourceLabel: "2024 Wizard: Evoker"
  },
  "Background|Acolyte": {
    intro: "An acolyte spent part of their life serving in a temple. That temple could stand in a town or in a secluded sacred grove. The revised entry describes service that brings the acolyte into contact with the people who worship there and with the traditions kept by its religious leaders.",
    detailTitle: "Typical equipment",
    detail: "The background’s equipment option includes a holy symbol, a prayer book, writing supplies, and a robe. The option describes what an acolyte might carry, not a uniform required by every faith.",
    source: "https://www.dndbeyond.com/backgrounds/406475-acolyte", sourceLabel: "2024 Background: Acolyte"
  },
  "Background|Criminal": {
    intro: "In the revised book, a Criminal grew up making a living outside the law. They might have counted on a small crew for protection or worked alone in a city where larger gangs controlled the streets. What they did, who they trusted, and why they left are choices for the character.",
    detailTitle: "Typical equipment",
    detail: "The listed kit includes daggers, thieves’ tools, a crowbar, pouches and traveler’s clothing. The revised background pairs that experience with stealth, quick hands and the Alert feat.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-origins#Criminal", sourceLabel: "2024 Basic Rules: Criminal"
  },
  "Background|Sage": {
    intro: "A Sage traded work for time in manor libraries and monasteries. Nights spent reading books and scrolls led to an understanding of history, old lore and the first principles of wizard magic. They set out still looking for questions that the books could not answer.",
    detailTitle: "Typical equipment",
    detail: "The equipment package includes a quarterstaff, a book of history, a robe and supplies for writing. The background connects that education to Arcana, History and the Wizard-list version of Magic Initiate.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-origins#Sage", sourceLabel: "2024 Basic Rules: Sage"
  },
  "Background|Soldier": {
    intro: "A Soldier entered military training young enough that its routines still feel instinctive. The revised book follows that training from early practice to service on a battlefield. A player can decide which realm the character served and what drew them away from it.",
    detailTitle: "Typical equipment",
    detail: "A spear, shortbow and arrows reflect their weapons training; the listed kit also includes a healer’s kit, a gaming set and travel clothes. The revised background grants Savage Attacker and does not require a particular uniform.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/character-origins#Soldier", sourceLabel: "2024 Basic Rules: Soldier"
  },
  "Feat|Alert": {
    intro: "Alert is a revised Origin feat for characters quick to react when combat starts. It represents readiness to act as the encounter begins, without specifying who trained the character or how they look.",
    detailTitle: "How it shows up",
    detail: "The revised feat improves Initiative with proficiency and may let the character exchange their Initiative with a willing ally. The rules tab gives the timing and the restrictions on that exchange.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/feats#Alert", sourceLabel: "2024 Basic Rules: Alert"
  },
  "Feat|Magic Initiate": {
    intro: "Magic Initiate represents training in a small set of spells drawn from the Cleric, Druid or Wizard list. It can describe temple instruction, study in a library or another path into magic without making the character a member of that class.",
    detailTitle: "How it shows up",
    detail: "Choose a tradition, then pick two cantrips and a first-level spell from it. The same feat can deepen a character’s range later through a different list. The Rules tab explains casting, recovery and replacing a spell.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/feats#MagicInitiate", sourceLabel: "2024 Basic Rules: Magic Initiate"
  },
  "Feat|Savage Attacker": {
    intro: "Savage Attacker represents learning to make a weapon strike count once it has connected. A character might have practiced it in military drills or learned from difficult fights; the feat does not require a particular weapon or fighting school.",
    detailTitle: "How it shows up",
    detail: "After a hit, the revised feat offers a second roll of the weapon’s damage dice and a choice of result once per turn. It changes that hit’s damage roll, not whether the attack hits.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/feats#SavageAttacker", sourceLabel: "2024 Basic Rules: Savage Attacker"
  },
  "Feat|Skilled": {
    intro: "Skilled describes a character who has learned several practical disciplines. Those might be crafts, activities such as tracking or negotiation, or a mixture; the book leaves the training’s history to the character.",
    detailTitle: "How it shows up",
    detail: "The revised feat grants three chosen proficiencies, divided between skills and tools however the player prefers. A character can choose the feat again for further training.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/feats#Skilled", sourceLabel: "2024 Basic Rules: Skilled"
  },
  "Spell|Magic Missile": {
    intro: "Magic Missile is an evocation that sends darts of magical force at creatures the caster can see. The caster can send the darts at one target or divide them among several, and the darts hit together.",
    detailTitle: "Appearance",
    detail: "The revised description says the darts glow. It does not give that glow a particular color.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#MagicMissile", sourceLabel: "2024 Basic Rules: Magic Missile"
  },
  "Spell|Cure Wounds": {
    intro: "Cure Wounds restores vitality to a creature the caster can touch. The touch distinguishes it from healing magic that can reach someone at a distance.",
    detailTitle: "In play",
    detail: "If someone is across the room, the caster must first get close enough to touch them. The revised rules give the amount restored and how using a higher slot improves it; they do not specify a visible effect.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#CureWounds", sourceLabel: "2024 Basic Rules: Cure Wounds"
  },
  "Spell|Eldritch Blast": {
    intro: "Eldritch Blast throws magical force at a creature or object with a ranged spell attack. At higher levels it sends multiple beams that can converge on one target or be aimed separately.",
    detailTitle: "Appearance",
    detail: "The energy crackles as it travels. The spell does not assign the beam a color.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#EldritchBlast", sourceLabel: "2024 Basic Rules: Eldritch Blast"
  },
  "Spell|Fire Bolt": {
    intro: "Fire Bolt is a ranged cantrip that can damage a creature or a single object. It is an attack rather than an area burst, so the caster aims at an individual target.",
    detailTitle: "Appearance and effect",
    detail: "A small piece of flame flies from the caster. Flammable objects that aren’t being worn or carried can ignite when struck.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#FireBolt", sourceLabel: "2024 Basic Rules: Fire Bolt"
  },
  "Spell|Fireball": {
    intro: "Fireball fills a sphere with fire at a point chosen by the caster. Creatures in the area must respond to the blast, and nearby flammable objects that aren’t being worn or carried can ignite.",
    detailTitle: "Appearance",
    detail: "A streak of light races toward the chosen spot and ends in a roaring explosion. The spell is visible and audible, but the book does not specify the light’s exact color.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#Fireball", sourceLabel: "2024 Basic Rules: Fireball"
  },
  "Spell|Healing Word": {
    intro: "Healing Word restores vitality to a creature the caster can see within range. The caster uses a bonus action and does not have to reach or touch the target, so it can help someone at a distance.",
    detailTitle: "Sound",
    detail: "The spell uses a spoken component. The rules do not prescribe the words or describe a flash or glow.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#HealingWord", sourceLabel: "2024 Basic Rules: Healing Word"
  },
  "Spell|Mage Hand": {
    intro: "Mage Hand lets a caster work with small objects from a distance, such as opening an unlocked container or retrieving something from it. It cannot attack, operate a magic item, or carry a heavy load.",
    detailTitle: "Appearance",
    detail: "A floating, ghostlike hand appears where the caster directs it. The basic spell does not say that this hand is invisible.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#MageHand", sourceLabel: "2024 Basic Rules: Mage Hand"
  },
  "Spell|Minor Illusion": {
    intro: "Minor Illusion creates either a small image of an object or a sound, not both. Someone who stops to study the effect can try to recognize it for what it is, and touching the image exposes it when matter passes through.",
    detailTitle: "What people perceive",
    detail: "The noise could be as quiet as a whisper or as loud as a scream. An image might look like footprints or a chest, but it produces no sound, light or smell of its own.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#MinorIllusion", sourceLabel: "2024 Basic Rules: Minor Illusion"
  },
  "Spell|Shield": {
    intro: "Shield is a momentary barrier of force that a caster can raise in reaction to a hit or to Magic Missile. It can prevent the triggering attack from landing and protects until the caster’s next turn begins.",
    detailTitle: "Appearance",
    detail: "The barrier itself is imperceptible. It is not described as a visible shield carried on the arm.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#Shield", sourceLabel: "2024 Basic Rules: Shield"
  },
  "Spell|Aid": {
    intro: "Aid bolsters a small group for much of an adventuring day. It raises both the targets’ current Hit Points and the most Hit Points they can have, rather than placing a temporary buffer over their ordinary health.",
    detailTitle: "At the table",
    detail: "Cast it ahead of a difficult stretch or when several allies need help at once. Because it does not occupy Concentration, the caster can still maintain a different spell.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#Aid", sourceLabel: "2024 Basic Rules: Aid"
  },
  "Spell|Bane": {
    intro: "Bane makes it harder for selected foes to land attacks or resist other effects. A foe only suffers the penalty if it fails the initial Charisma save.",
    detailTitle: "At the table",
    detail: "Coordinate with allies who force important saves. Bane taxes attack rolls and saves, not ability checks, and Concentration keeps it in effect.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#Bane", sourceLabel: "2024 Basic Rules: Bane"
  },
  "Spell|Bless": {
    intro: "Bless helps several creatures make crucial attacks and saving throws. The spell calls for a holy symbol and can support the group throughout a short fight while the caster maintains Concentration.",
    detailTitle: "At the table",
    detail: "The benefit applies to each eligible roll during the spell, not just the first. It does not improve ability checks. A higher slot lets the caster reach more creatures.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#Bless", sourceLabel: "2024 Basic Rules: Bless"
  },
  "Spell|Command": {
    intro: "Command is a brief spoken order: on a failed Wisdom save, the target does what the chosen order requires on its next turn. The revised spell gives a fixed set of options, not an open-ended conversation.",
    detailTitle: "At the table",
    detail: "Use an order to change positioning, make a foe drop what it holds, or interrupt its turn. The caster does not need to hold Concentration after speaking.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#Command", sourceLabel: "2024 Basic Rules: Command"
  },
  "Spell|Guidance": {
    intro: "Guidance helps a willing creature with one skill selected when the caster touches it. The choice matters: the revised spell does not give a bonus to any ability check the target happens to make.",
    detailTitle: "At the table",
    detail: "Choose the skill the target expects to use. If that creature makes several checks with the chosen skill before Concentration ends, each can benefit.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#Guidance", sourceLabel: "2024 Basic Rules: Guidance"
  },
  "Spell|Guiding Bolt": {
    intro: "Guiding Bolt sends a flash of light at a creature. A successful ranged spell attack deals Radiant damage and gives the group a brief chance to follow up with a better-aimed attack.",
    detailTitle: "Appearance and timing",
    detail: "The bolt does not simply light a space. The benefit applies to the next attack against the creature before the caster’s next turn ends; it does not benefit every strike during that round.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#GuidingBolt", sourceLabel: "2024 Basic Rules: Guiding Bolt"
  },
  "Spell|Hold Person": {
    intro: "Hold Person can paralyze a visible Humanoid that fails its Wisdom save. It is not a general way to immobilize monsters; the creature’s type matters.",
    detailTitle: "At the table",
    detail: "Allies can take advantage of the opening, but the target gets another chance to break free at the end of each of its turns. The caster also has to keep Concentration.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#HoldPerson", sourceLabel: "2024 Basic Rules: Hold Person"
  },
  "Spell|Lesser Restoration": {
    intro: "Lesser Restoration removes one of four specific conditions from a creature the caster touches: blindness, deafness, paralysis, or poisoning. It is not a general cure for damage or every lingering effect.",
    detailTitle: "At the table",
    detail: "In the revised rules it uses a bonus action, so it can free an ally during a fight without taking the caster’s action. The caster still needs to reach the ally.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#LesserRestoration", sourceLabel: "2024 Basic Rules: Lesser Restoration"
  },
  "Spell|Counterspell": {
    intro: "Counterspell interrupts visible spellcasting before the other spell takes effect. In the revised rules, the other caster has a chance to resist with a Constitution save.",
    detailTitle: "At the table",
    detail: "A successful interruption costs the other caster the action used to cast, but it does not consume that caster’s spell slot. The casting must have a perceptible component and be close enough for the reaction.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#Counterspell", sourceLabel: "2024 Basic Rules: Counterspell"
  },
  "Spell|Detect Magic": {
    intro: "Detect Magic lets the caster sense nearby magical effects while maintaining Concentration. It can be cast as a ritual when time is available.",
    detailTitle: "At the table",
    detail: "Sensing magic does not immediately identify its source. A Magic action can reveal a visible aura and the school if a spell made the effect. Thick barriers and even a thin lead sheet can block the sense.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#DetectMagic", sourceLabel: "2024 Basic Rules: Detect Magic"
  },
  "Spell|Dispel Magic": {
    intro: "Dispel Magic aims at a creature, object, or effect to end spells that are already running on it. It serves a different purpose from interrupting a spell in the middle of being cast.",
    detailTitle: "At the table",
    detail: "Low-level spells end without a check. Against a spell above the level covered by the caster’s slot, make a check with the caster’s spellcasting ability for that spell.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#DispelMagic", sourceLabel: "2024 Basic Rules: Dispel Magic"
  },
  "Spell|Feather Fall": {
    intro: "Feather Fall is a reaction that can slow up to five falling creatures. It does not lift them or change where they are headed.",
    detailTitle: "At the table",
    detail: "It prevents damage from the fall only if the affected creature lands before the spell expires. The protection ends separately for each creature as it lands.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#FeatherFall", sourceLabel: "2024 Basic Rules: Feather Fall"
  },
  "Spell|Fly": {
    intro: "Fly lets a willing creature take off and hover, making it useful for crossing obstacles as well as moving in a fight. The caster has to maintain Concentration.",
    detailTitle: "At the table",
    detail: "Plan for where each creature will land if Concentration breaks or the spell expires. Higher-level slots let the caster give flight to additional creatures.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#Fly", sourceLabel: "2024 Basic Rules: Fly"
  },
  "Spell|Invisibility": {
    intro: "Invisibility gives a touched creature the Invisible condition while Concentration holds. It is useful for avoiding notice before a fight, but it neither silences the target nor guarantees a successful Hide attempt.",
    detailTitle: "At the table",
    detail: "It ends early for a target that attacks with an attack roll, deals damage, or casts a spell. That damage trigger is one reason not to assume it will last through a fight.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#Invisibility", sourceLabel: "2024 Basic Rules: Invisibility"
  },
  "Spell|Mirror Image": {
    intro: "Mirror Image surrounds the caster with three illusory doubles that imitate their movements. The spell can divert hits without requiring Concentration.",
    detailTitle: "At the table",
    detail: "On an eligible hit, roll one d6 per surviving double. A result of 3 or better can divert the hit and destroy one image. Blinded attackers or ones with Blindsight or Truesight are unaffected.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#MirrorImage", sourceLabel: "2024 Basic Rules: Mirror Image"
  },
  "Spell|Misty Step": {
    intro: "Misty Step is a short teleport that takes a bonus action. It can put the caster on the other side of a visible gap or move them away from a nearby creature without walking past it.",
    detailTitle: "At the table",
    detail: "Pick an unoccupied destination the caster can see within 30 feet. It carries only the caster and cannot take them to a location hidden behind an opaque barrier.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions#MistyStep", sourceLabel: "2024 Basic Rules: Misty Step"
  },
  "Item|Backpack": {
    intro: "A backpack keeps an adventurer’s smaller supplies together and is part of several starting equipment packs. The revised chapter also allows it to serve as a saddlebag.",
    detailTitle: "What it holds",
    detail: "The book puts separate limits on volume and weight. A bulky object can be too large even if it weighs little, and a compact load can still be too heavy.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/equipment#Backpack", sourceLabel: "2024 Basic Rules Equipment: Backpack"
  },
  "Item|Bedroll": {
    intro: "A bedroll is a portable sleeping place for one Small or Medium traveler. Entertainer’s and Explorer’s packs both include one.",
    detailTitle: "At camp",
    detail: "The revised equipment entry gives the bedroll a specific use against extreme cold while the traveler is in it. It does not prescribe the fabric or color.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/equipment#Bedroll", sourceLabel: "2024 Basic Rules Equipment: Bedroll"
  },
  "Item|Grappling Hook": {
    intro: "A grappling hook is used to catch a suitable railing, ledge or other feature at a distance. With a rope attached, it can give the party another route to a place they could not otherwise reach.",
    detailTitle: "In play",
    detail: "Throwing it and getting it to hold are part of the revised rules. A hook needs a place to catch; simply owning one does not make any wall climbable.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/equipment#GrapplingHook", sourceLabel: "2024 Basic Rules Equipment: Grappling Hook"
  },
  "Item|Healer's Kit": {
    intro: "A healer’s kit carries supplies for urgent care when a companion has fallen. It can be used to stabilize an unconscious creature at zero Hit Points without a Medicine check.",
    detailTitle: "What it does",
    detail: "The kit has a finite supply, and the revised rule spends one use for a stabilization. It does not itself restore Hit Points.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/equipment#HealersKit", sourceLabel: "2024 Basic Rules Equipment: Healer's Kit"
  },
  "Item|Rope": {
    intro: "Rope is ordinary expedition gear that can help with climbing when paired with a grappling hook, and it is packed in several starting kits. The revised equipment chapter gives it explicit rules rather than leaving every use to improvisation.",
    detailTitle: "In play",
    detail: "The book separates tying a knot, breaking the rope and getting free from it. It does not assign the rope one fixed material or color.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/equipment#Rope", sourceLabel: "2024 Basic Rules Equipment: Rope"
  },
  "Item|Thieves' Tools": {
    intro: "This compact set gives a trained character tools for delicate work on locks and traps. It is included in the Criminal background’s equipment option, but its use is not restricted to criminals.",
    detailTitle: "In play",
    detail: "The revised entry associates the work with Dexterity and lists opening a lock and disarming a trap as distinct uses.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/equipment#ThievesTools", sourceLabel: "2024 Basic Rules Equipment: Thieves' Tools"
  },
  "Item|Potion of Healing": {
    intro: "A Potion of Healing is a magical restorative. The common vial described in the revised equipment entry can be drunk by the person carrying it or administered to another creature.",
    detailTitle: "Appearance",
    detail: "The equipment entry describes the liquid inside the vial as red. The rules tab keeps the use and healing amount separate from this description.",
    source: "https://www.dndbeyond.com/magic-items/8960641-potion-of-healing", sourceLabel: "2024 Equipment: Potion of Healing"
  },
  "Other rules|Disadvantage": {
    intro: "Disadvantage represents circumstances that make a D20 Test harder. Instead of subtracting a flat number, roll two dice for the same test and keep the lower result.",
    detailTitle: "At the table",
    detail: "If two effects impose Disadvantage, the player still rolls only two dice. Advantage on that same test cancels it.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary#Disadvantage", sourceLabel: "2024 Basic Rules glossary: Disadvantage"
  },
  "Other rules|Concentration": {
    intro: "Concentration keeps certain spells and effects going after they begin. The spell or effect tells you whether it requires Concentration and how long it can last.",
    detailTitle: "At the table",
    detail: "A caster cannot maintain two Concentration effects at once. Taking damage can also force a saving throw to keep the current one active.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary#Concentration", sourceLabel: "2024 Basic Rules glossary: Concentration"
  },
  "Other rules|Cover": {
    intro: "Cover is physical protection between an attack or effect and its target. A low wall can shield part of a target, while a solid barrier can shelter it entirely from direct targeting.",
    detailTitle: "At the table",
    detail: "Partial cover can improve Armor Class and Dexterity saving throws. If several barriers provide cover, use just the most protective one.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary#Cover", sourceLabel: "2024 Basic Rules glossary: Cover"
  },
  "Other rules|Difficult Terrain": {
    intro: "Difficult Terrain makes it cost more movement to cross a space. It does not rewrite the creature’s Speed on the character sheet.",
    detailTitle: "At the table",
    detail: "On a grid, an ordinary 5-foot space costs 10 feet of movement when it is Difficult Terrain. Two reasons for a space to be difficult do not make this particular cost stack.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary#DifficultTerrain", sourceLabel: "2024 Basic Rules glossary: Difficult Terrain"
  },
  "Other rules|Temporary Hit Points": {
    intro: "Temporary Hit Points form a buffer that is used up before damage reaches regular Hit Points. Receiving this buffer is not the same thing as being healed.",
    detailTitle: "At the table",
    detail: "If you gain a new amount while the old buffer remains, choose which amount to keep instead of adding them. They do not restore consciousness at zero Hit Points.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary#TemporaryHitPoints", sourceLabel: "2024 Basic Rules glossary: Temporary Hit Points"
  },
  "Other rules|Prone [Condition]": {
    intro: "Prone describes a creature down on the ground. Its basic movement choices are to crawl or spend part of its movement to get back up.",
    detailTitle: "At the table",
    detail: "Falling down changes attacks differently for someone standing within 5 feet and someone farther away. See the Rules tab before assuming every attack against the creature gets easier.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary#ProneCondition", sourceLabel: "2024 Basic Rules glossary: Prone"
  },
  "Other rules|Grappled [Condition]": {
    intro: "A Grappled creature is held so it cannot move by its own Speed. The creature doing the holding can sometimes move it, and the hold affects attacks directed elsewhere.",
    detailTitle: "At the table",
    detail: "Grappled does not mean helpless. The conditions for holding, moving and getting free are distinct from the effects of being restrained.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary#GrappledCondition", sourceLabel: "2024 Basic Rules glossary: Grappled"
  },
  "Other rules|Help [Action]": {
    intro: "The Help action sets up an ally for a task or makes it easier for an ally to attack a nearby enemy. The rules treat those as two distinct uses.",
    detailTitle: "At the table",
    detail: "For an ability check, help with a skill or tool you are proficient in when you can assist in person. In combat the benefit applies to the ally’s next qualifying attack.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary#HelpAction", sourceLabel: "2024 Basic Rules glossary: Help"
  },
  "Other rules|Dodge [Action]": {
    intro: "When you Dodge, you devote your attention to avoiding incoming danger rather than making another attack. It is useful when your first priority is getting through the next exchange.",
    detailTitle: "At the table",
    detail: "Visible attackers have a harder time landing attacks, and Dexterity saving throws can improve. The revised rules explain when the protection expires or is lost early.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary#DodgeAction", sourceLabel: "2024 Basic Rules glossary: Dodge"
  },
  "Other rules|Advantage": {
    intro: "Advantage represents circumstances that improve a D20 Test. Instead of making an additional test or adding a fixed bonus, the player rolls two dice for the same test and uses the higher result.",
    detailTitle: "When different effects apply",
    detail: "Several sources of Advantage do not add extra dice. If both Advantage and Disadvantage apply to the same roll, neither applies.",
    source: "https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary#Advantage", sourceLabel: "2024 Basic Rules glossary: Advantage"
  }
};
function revisedCoreBookOverview(ed, kind, name, verifiedCore) {
  const key = kind + "|" + name;
  return ed === "2024" && verifiedCore && Object.hasOwn(REVISED_CORE_BOOK_OVERVIEWS, key) ? REVISED_CORE_BOOK_OVERVIEWS[key] : null;
}

function revisedGlossaryBookOverview(ed, entry) {
  const ids = {
    "Advantage": "srd52:rule:b33dd0953555a39a8437",
    "Disadvantage": "srd52:rule:14b6c9b3ad2bf6b425fb",
    "Concentration": "srd52:rule:f725d1fe5ae8ca424f85",
    "Cover": "srd52:rule:2a0ea8477f45b4a49be1",
    "Difficult Terrain": "srd52:rule:ee3dc18d06e413dfbf58",
    "Temporary Hit Points": "srd52:rule:1d38b9601cd8c55e8f5d",
    "Prone [Condition]": "srd52:rule:3c8bc3a19f0aa73f791c",
    "Grappled [Condition]": "srd52:rule:383ae0bd11b6e6882cfb",
    "Help [Action]": "srd52:rule:b62acca3e81d7a2bba2d",
    "Dodge [Action]": "srd52:rule:6067f6085699519fc2ef",
  };
  return revisedCoreBookOverview(ed, entry.kind, entry.name, Object.hasOwn(ids, entry.name) &&
    entry.srdGlossary?.id === ids[entry.name]);
}

function revisedEquipmentBookOverview(ed, item) {
  const gear = {
    "Backpack": "Adventuring Gear", "Bedroll": "Adventuring Gear",
    "Grappling Hook": "Adventuring Gear", "Healer's Kit": "Adventuring Gear",
    "Potion of Healing": "Adventuring Gear", "Rope": "Adventuring Gear",
    "Thieves' Tools": "Tools"
  };
  return revisedCoreBookOverview(ed, "Item", item.n, !item.src && item.kind === "gear" &&
    !itemRulesIncomplete(item) && Object.hasOwn(gear, item.n) && gear[item.n] === item.g);
}

/* Optional book-based lore is separate from the existing rules panel. Records without it keep their current layout. */
function bookOverviewBody(overview) {
  return `      <p>${esc(overview.intro)}</p>
      <h3>${esc(overview.detailTitle)}</h3><p>${esc(overview.detail)}</p>
      ${overview.context ? `<p>${esc(overview.context)}</p>` : ""}
      ${overview.source ? `<p class="hint">${overview.quoted ? "From" : "Summary of"} <a href="${esc(overview.source)}" target="_blank" rel="noopener">${esc(overview.sourceLabel)}</a>.</p>`
        : `<p class="hint">${esc(overview.sourceLabel)}.</p>` /* homebrew: no book to link to */}`;
}
/* rulesFirst (owner, 2026-12-07, spells): the Rules tab comes first and opens by default; Overview is the second tab */
function bookOverviewTabs(overview, rulesHTML, { first = false, rulesLabel = "Rules", rulesFirst = false } = {}) {
  if (!overview) return rulesHTML;
  if (rulesFirst) first = false;
  const key = uid("book-overview"), overviewID = key + "-about", rulesID = key + "-rules";
  const tab = (id, label, selected) => `<button class="btn sm" type="button" id="${id}-tab" role="tab" aria-controls="${id}" aria-selected="${selected}" tabindex="${selected ? 0 : -1}">${esc(label)}</button>`;
  const tabs = [tab(overviewID, "Overview", first), tab(rulesID, rulesLabel, !first)];
  return `<div data-book-overview>
    <div class="actions" role="tablist" aria-label="Reference sections">${(rulesFirst ? tabs.reverse() : tabs).join("")}</div>
    <section role="tabpanel" id="${overviewID}" aria-labelledby="${overviewID}-tab" tabindex="0"${first ? "" : " hidden"}>
      ${bookOverviewBody(overview)}
    </section>
    <section role="tabpanel" id="${rulesID}" aria-labelledby="${rulesID}-tab"${first ? " hidden" : ""}>${rulesHTML}</section>
  </div>`;
}
function selectBookOverviewTab(button) {
  const tabs = $$('[role="tab"]', button.parentElement);
  tabs.forEach(tab => {
    const selected = tab === button;
    tab.setAttribute("aria-selected", String(selected)); tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
  });
}
document.addEventListener("click", e => {
  const tab = e.target.closest('[data-book-overview] [role="tab"]');
  if (tab) selectBookOverviewTab(tab);
});
document.addEventListener("keydown", e => {
  const tab = e.target.closest('[data-book-overview] [role="tab"]');
  if (!tab || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
  e.preventDefault();
  const tabs = $$('[role="tab"]:not([hidden])', tab.parentElement), i = tabs.indexOf(tab);
  const next = tabs[e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
  selectBookOverviewTab(next); next.focus();
});

function progressionButton(ed, kind, name, option = "", label = "Level 1–20 preview") {
  return `<button type="button" class="btn sm" data-progression="${kind}" data-progression-ed="${esc(ed)}" data-progression-name="${esc(name)}" data-progression-option="${esc(option)}" aria-label="${esc(label + (name ? " for " + (kind === "subclass" ? option : name) : ""))}">${esc(label)}</button>`;
}

function openProgression(ed, kind, name, option, trigger, { setLineage, requireLineage, campaign = false, onNext, printing, overviewFirst = false, referenceOptions } = {}) {
  if (kind === "class" && !classList(ed).includes(name) || kind === "species" && !Object.hasOwn(PC_RACES[ed], name)) {
    toast("Choose a class or species first");
    return;
  }
  const choices = kind === "class" ? (campaign ? campaignSubclassChoices(ed, name) : subclassList(ed, name))
    : kind === "species" ? (campaign || setLineage ? campaignLineageChoices(ed, name) : Object.keys(PC_RACES[ed][name].subs || {})).map(key => [key, subLabel(ed, name, key)]) : [];
  const classEntry = kind === "class" ? classData(ed, name) : null;
  const builtIn = classEntry && !classEntry.hb;
  const overview = classOverview(ed, name, classEntry);
  const source = ed === "2024" ? "5.2.1" : "5.1";
  const species = kind === "species" ? PC_RACES[ed][name] : null;
  const subclass = kind === "subclass" ? (campaign ? campaignSubclassChoices(ed, name) : subclassList(ed, name)).find(([key]) => key === option) : null;
  const exactSubclass = kind === "subclass" && printing
    ? namedSubclassPrints(ed, name, option).find(entry => entry.id === printing) : null;
  const sourceName = species?.src || exactSubclass?.src || subclass?.[3] || classEntry?.hbx?.src || "";
  const attribution = sourceName ? dmBook(sourceName).name : species?.hb || subclass?.[2] ? "Homebrew" : "";
  const lineageLabel = species?.term || (ed === "2024" ? "Lineage" : "Subrace");
  const options = choices.map(([key, label, custom, book]) => {
    const labelText = kind === "class" ? key + (book ? " · " + dmBook(book).name : custom ? " · Homebrew" : "") : label;
    return `<option value="${esc(key)}"${key === option ? " selected" : ""}>${esc(labelText)}</option>`;
  }).join("");
  const title = (kind === "subclass" ? option : species ? speciesName(ed,name) : name) + " progression";
  const speciesDescription=species?.catalogEntry?.desc||RACE_DESC[name];
  const playableOverview = selected => playableSpeciesBookOverview(ed, name, selected, species);
  const speciesOverview = selected => withSpeciesPage(ed, name, selected, species,
    playableOverview(selected) ?? coreSpeciesBookOverview(ed, name, selected, species) ?? playableSpeciesLook(ed, name, selected));
  const bookOverview = kind === "class" ? withClassPage(builtIn ? coreClassBookOverview(ed, name) : (artificerBookOverview(ed, name, classEntry) ?? azerothClassBookOverview(ed, name, classEntry)), classSourcePage(ed, name, classEntry))
    : kind === "species" ? speciesOverview(option)
    : kind === "subclass" ? withClassPage(artificerSpecialistBookOverview(ed, name, option, exactSubclass)
      ?? tashaSubclassBookOverview(ed, name, option, exactSubclass)
      ?? legacyCoreSubclassOverview(ed, name, option, subclass, printing, exactSubclass)
      ?? revisedPHBSubclassOverview(ed, name, option, subclass, printing, exactSubclass)
      ?? revisedCoreBookOverview(ed, "Subclass", name + "|" + option,
      Object.hasOwn(SRD_REVISED_SUBCLASS_SOURCES, option) && !!subclass && !subclass[2]
      && ["", "phb-2024"].includes(exactSubclass?.src || subclass[3] || "")
      && (!printing || !!exactSubclass))
      ?? (!printing || exactSubclass ? subclassBookOverview(ed, name, option, subclass, exactSubclass) : null), subclassSourcePage(ed, name, option, subclass, exactSubclass)) : null;
  const adaptedRules = lorwynAdaptedRules(ed, species);
  const rulesHTML = `
    <p class="hint">${esc(ed)} rules · Levels 1–20${kind === "species" ? " by character level" : " by class level"}</p>
    ${overview ? `<p>${esc(overview)}</p>` : ""}
    ${species && speciesDescription ? `<p>${esc(speciesDescription)}</p>` : ""}
    ${species ? `<p class="hint book-line" data-species-source></p>`
      : kind === "class" ? `<p class="hint book-line" data-class-source>${classSourceLineHTML(classSourcePage(ed, name, classEntry), "class", name, builtIn)}</p><p class="hint book-line" data-subclass-source hidden></p>`
      : kind === "subclass" ? `<p class="hint book-line" data-subclass-source>${classSourceLineHTML(subclassSourcePage(ed, name, option, subclass, exactSubclass), "subclass", name)}</p>`
      : attribution ? `<p class="hint">${esc(attribution)}</p>` : ""}
    ${isLegacyWarcraftSubclassReference(exactSubclass) ? '<p class="hint">Historical reference. Existing characters keep their features, but this is not an option for new characters of this class.</p>' : ""}
    ${(exactSubclass?.desc || subclass?.[1]) ? `<p>${esc(exactSubclass?.desc || subclass[1])}</p>` : ""}
    ${options ? `<label class="field">${kind === "class" ? "Compare a subclass" : esc(lineageLabel)}<select data-progression-compare>${requireLineage ? "" : `<option value="">${kind === "class" ? "Class only" : setLineage ? "Random" : "Base species"}</option>`}${options}</select></label>` : ""}
    <p class="hint" data-progression-description hidden></p>
    ${adaptedRules ? `<details data-adapted-source-rules>
      <summary>Adapted source rules</summary>
      <p><a href="https://www.dndbeyond.com/sources/dnd/lfl">Lorwyn: First Light</a> uses ${esc(adaptedRules.base)} for this species. Some options below must still be handled manually; reading them does not apply them to the character.</p>
      <dl class="reference-details">${adaptedRules.rules.map(([label, rule]) => `<dt>${esc(label)}</dt><dd>${esc(rule)}</dd>`).join("")}</dl>
    </details>` : ""}
    <div data-progression-rows></div>
    ${kind === "subclass" || kind === "class" ? `<div data-${kind}-book hidden></div>` : ""}
    ${builtIn ? `<p class="hint">Class progression adapted from the System Reference Document ${source} by Wizards of the Coast LLC, available at <a href="https://www.dndbeyond.com/srd">dndbeyond.com/srd</a>, licensed under <a href="https://creativecommons.org/licenses/by/4.0/legalcode">CC BY 4.0</a>. The table is a planning reference.</p>` : ""}`;
  const dialog = characterReference(title, bookOverviewTabs(bookOverview, rulesHTML, { first: overviewFirst, rulesLabel: "Progression" }), trigger, onNext, referenceOptions);
  const render = selected => {
    if (bookOverview && species) {
      const about = $('[data-book-overview] [role="tab"]', dialog);
      const selectedOverview = speciesOverview(selected);
      about.hidden = !selectedOverview;
      if (selectedOverview) {
        document.getElementById(about.getAttribute("aria-controls")).innerHTML = bookOverviewBody(selectedOverview);
      }
      if (about.hidden && about.getAttribute("aria-selected") === "true") selectBookOverviewTab(about.nextElementSibling);
    }
    const rows = progressionRows(ed, kind, name, kind === "class" ? "" : selected, exactSubclass?.id);
    if (kind === "class" && selected) {
      progressionRows(ed, "subclass", name, selected).forEach((features, i) => {
        if (features.length) rows[i] = [...rows[i].filter(([f]) => f !== "Subclass feature"), ...features];
      });
    }
    const description = $("[data-progression-description]", dialog);
    /* species: the book and page are on the source line, for the species or the chosen lineage */
    if (species) $("[data-species-source]", dialog).innerHTML = speciesSourceLineHTML(ed, name, selected, species);
    /* a class with a subclass to compare: that subclass's book and page too */
    const subSource = kind === "class" && $("[data-subclass-source]", dialog);
    if (subSource) {
      const tuple = selected ? choices.find(([key]) => key === selected) : null;
      subSource.innerHTML = tuple ? esc(selected) + ": " + classSourceLineHTML(subclassSourcePage(ed, name, selected, tuple), "subclass", name).replace(/^Source: /, "") : "";
      subSource.hidden = !tuple;
    }
    description.textContent = kind === "class" ? choices.find(([key]) => key === selected)?.[1] || "" : "";
    description.hidden = !description.textContent;
    $("[data-progression-rows]", dialog).innerHTML = `<table class="progression-table"><thead><tr><th scope="col">Level</th><th scope="col">Features and abilities</th></tr></thead><tbody>${rows.map((features, i) => `<tr><th scope="row">${i + 1}</th><td>${features.length ? features.map(([f, d]) => `<div><strong>${esc(f)}</strong>${d ? ` <span class="muted">${esc(d)}</span>` : ""}</div>`).join("") : '<span class="muted">—</span>'}</td></tr>`).join("")}</tbody></table>${conditionLinksHTML(ed, rows.flat().map(([, d]) => d || "").join(" "))}`; /* rule links (C5) */
  };
  const select = $("[data-progression-compare]", dialog);
  const next = $("[data-reference-next]", dialog);
  if (onNext && requireLineage && species?.subs) next.disabled = !select?.value;
  if (select) select.addEventListener("change", () => {
    if (setLineage) setLineage(select.value);
    if (onNext && requireLineage) next.disabled = !select.value;
    render(select.value);
  });
  render(select ? select.value : option);
  /* the book's full text of a class or subclass from a printed book: added under the table when it has loaded */
  const bookAt = kind === "class" ? classSourcePage(ed, name, classEntry)
    : kind === "subclass" && (!printing || exactSubclass) ? subclassSourcePage(ed, name, option, subclass, exactSubclass) : null;
  const bookSlot = $(`[data-${kind}-book]`, dialog);
  if (bookAt && bookSlot) bookFullText(kind, bookAt[0], name, option).catch(() => null).then(ref => {
    if (!ref || !dialog.open || !bookSlot.isConnected) return;
    bookSlot.innerHTML = subclassBookTextHTML(ref, kind);
    bookSlot.hidden = false;
  });
}

function backgroundDescription(ed, name) {
  return (HB_BG[name]?.desc ?? (ed === "2024" ? BG_DESC_2024[name] : BG_DESC[name])) || "";
}

/* Since 2026-12-07 the dialog also shows the background's book reference: its Overview, page and the book's full rules.
   Those live in the reference catalogue, which loads on first use, so the dialog opens at once with the app's own text and
   fills in the book's when the catalogue arrives (from then on it opens complete). Without the catalogue (offline) it stays
   as it opened. Returns the dialog, or a promise of it while the book's text is on its way. */
function openBackgroundReference(ed, name, trigger, settings = {}) {
  if (!bgInfo(ed, name) || !bgList(ed).includes(name)) {
    toast("Choose a background first");
    return;
  }
  const known = backgroundBookRefCached(ed, name);
  const dialog = renderBackgroundReference(ed, name, trigger, settings, known ?? null);
  if (known !== undefined || !backgroundBookSrc(ed, name)) return dialog;
  const key = ed + "|" + name;
  const source = dialog.querySelector("[data-background-source]");
  return backgroundBookRef(ed, name).catch(() => null).then(ref => {
    const body = dialog.querySelector(".character-reference-body");
    if (!ref || !dialog.open || !source?.isConnected || body?.dataset.background !== key) return dialog;
    const gold = dialog.querySelector('input[name="cbGold"][value="gold"]');
    /* keep the tab the reader picked while the book's text was loading, and where they had scrolled to */
    const tabs = () => [...dialog.querySelectorAll('[data-book-overview] [role="tab"]')];
    const picked = tabs().findIndex(tab => tab.getAttribute("aria-selected") === "true"), focused = dialog.contains(document.activeElement) && document.activeElement.matches('[role="tab"]');
    const scroll = body.scrollTop;
    const referenceOptions = settings.referenceOptions?.compendiumReader
      ? { compendiumReader: true, host: dialog.dataset.compendiumReader === "inline" ? dialog.parentElement : undefined }
      : settings.referenceOptions;
    const shown = renderBackgroundReference(ed, name, trigger, { ...settings, referenceOptions, ...(gold ? { gold: gold.checked } : {}) }, ref);
    const again = tabs()[picked];
    if (again) { selectBookOverviewTab(again); if (focused) again.focus({ preventScroll: true }); }
    shown.querySelector(".character-reference-body").scrollTop = scroll;
    return shown;
  });
}

function renderBackgroundReference(ed, name, trigger, { gold, setGold, onNext, referenceOptions } = {}, ref) {
  const background = bgInfo(ed, name);
  const description = backgroundDescription(ed, name);
  const thin = /See the sourcebook/i.test(description);
  const homebrew = HB_BG[name];
  const source = homebrew ? homebrew.src ? dmBook(homebrew.src).name : "Homebrew" : "";
  const sourceLine = backgroundSourceLineHTML(ed, name, ref);
  const showEquipment = setGold && ed === "2024" && !homebrew;
  /* the book's own full text where the app's lines are a summary (2014); a 2024 book's text only repeats the lines above */
  const bookRows = ref?.full && ed === "2014" ? ref.details : null;
  const rulesHTML = `
    <p class="hint" data-background-source>${esc(ed)} rules · ${sourceLine || esc(source)}</p>
    ${description && !thin ? `<p>${esc(description)}</p>` : ""}
    <dl class="reference-details">${bgLines(ed, name).map(([label, value]) => `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`).join("")}</dl>
    ${showEquipment ? `<div class="seg" role="radiogroup" aria-label="Starting equipment">
      <label class="opt"><input type="radio" name="cbGold" value="kit" ${gold ? "" : "checked"}><span>Take the equipment and ${background.gp || 0} gp</span></label>
      <label class="opt"><input type="radio" name="cbGold" value="gold" ${gold ? "checked" : ""}><span>Take 50 gp instead</span></label>
    </div>` : ""}
    ${bookRows ? `<h3>The book's full text</h3><div data-background-book>${bookRows.map(([label, value]) =>
      `<p class="ref-row"><b>${esc(label)}</b> · ${esc(value)}</p>`).join("")}</div>` : ""}`;
  const curated = revisedCoreBookOverview(ed, "Background", name, !homebrew);
  const overview = curated ? withBackgroundPage(curated, ref) : backgroundOverview(ed, name, ref, bgLines(ed, name));
  const dialog = characterReference(name + " background", bookOverviewTabs(overview, rulesHTML, { first: !onNext }), trigger, onNext, referenceOptions);
  dialog.querySelector(".character-reference-body").dataset.background = ed + "|" + name;
  if (showEquipment) dialog.querySelectorAll('input[name="cbGold"]').forEach(input => {
    input.addEventListener("change", () => setGold(input.value === "gold"));
  });
  return dialog;
}

document.addEventListener("click", e => {
  const b = e.target.closest("[data-progression]");
  if (!b) return;
  const { progression: kind, progressionEd, progressionName, progressionOption } = b.dataset;
  const ed = progressionEd || $('input[name="pcEd"]:checked')?.value || "2024";
  if (kind === "background") {
    openBackgroundReference(ed, $("#pcBg").value, b, { onNext: () => focusForgeField("background") });
    return;
  }
  const name = progressionName || $(kind === "class" ? "#pcClass" : "#pcRace").value;
  const option = progressionOption || (!progressionEd && kind === "species" ? $("#pcAnc").value : "");
  const settings = !progressionEd ? {
    campaign: true,
    setLineage: kind === "species" ? setForgeLineage : undefined,
    onNext: () => focusForgeField(kind),
  } : kind === "subclass" && b.closest("#lvModal") ? {
    campaign: true,
    onNext: () => lvAdvanceSubclass(option),
  } : undefined;
  openProgression(ed, kind, name, option, b, settings);
});

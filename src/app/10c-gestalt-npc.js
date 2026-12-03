/* 10c-gestalt-npc.js: Gestalt NPCs and villains (Phase 14, PDF §15).
   §15: "Use monster stat blocks with selected class features rather than full PC sheets, and assess CR from final
   combat capabilities." The monster builder gets an optional Gestalt card (MB.f.gestalt = { a, b, lv, pool, picks }):
   two class inspirations and a class level; the DM ticks class abilities and adds them to the stat block. Added
   entries carry gx (the ability's id), gxn/gxt (the text the Forge wrote, so an edited entry is left alone) and gxd
   (extra damage a round, for the recommended CR). The monster's own traits and actions are never touched.
   The texts are the Forge's own short versions of the SRD 5.2 class features, worked out from the creature's scores
   and proficiency bonus (8 + PB + modifier for DCs). */
const GN_CLASSES = ["Barbarian", "Bard", "Cleric", "Druid", "Fighter", "Monk", "Paladin", "Ranger", "Rogue", "Sorcerer", "Warlock", "Wizard"];
const GN_EXAMPLES = [["Death Revenant", "Fighter", "Wizard"], ["Silent Hand", "Rogue", "Monk"], ["Abyssal Warlord", "Barbarian", "Warlock"]]; /* §15's villains */
const GN_LIST_NAME = { traits: "Trait", actions: "Action", bonus: "Bonus action", reacts: "Reaction", legend: "Legendary action", lair: "Lair action" };
const gnAvg = (n, d, b = 0) => Math.max(1, Math.floor(n * (d + 1) / 2) + b);
const gnDice = (n, d, b = 0) => `${gnAvg(n, d, b)} (${n}d${d}${b ? (b > 0 ? " + " : " − ") + Math.abs(b) : ""})`;
const gnTier = lv => lv >= 17 ? 4 : lv >= 11 ? 3 : lv >= 5 ? 2 : 1; /* cantrip dice */
const gnOrd = n => n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th");
const GN_AB = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
/* the numbers a text needs: level, PB, modifiers, DC and attack bonus for an ability */
function gnCtx(f, lv) {
  const pb = bsPB(Math.max(0, +f.cr || 0)), m = {};
  ["str", "dex", "con", "int", "wis", "cha"].forEach((k, i) => { m[k] = mod(clamp(+f.scores[i] || 10, 1, 30)); });
  return { lv, pb, m, dc: ab => 8 + pb + m[ab], hit: ab => pb + m[ab], atks: 1 };
}
/* spellcasting: the class's ability, kind of caster and a few SRD spells by level (suggestions) */
const GN_CAST = {
  Bard: ["cha", "full", [[0, "Vicious Mockery"], [1, "Dissonant Whispers"], [2, "Hold Person"], [3, "Hypnotic Pattern"], [4, "Dimension Door"], [5, "Hold Monster"], [6, "Mass Suggestion"], [8, "Power Word Stun"], [9, "Power Word Kill"]]],
  Cleric: ["wis", "full", [[0, "Sacred Flame"], [1, "Bless"], [2, "Spiritual Weapon"], [3, "Spirit Guardians"], [4, "Banishment"], [5, "Flame Strike"], [6, "Harm"], [7, "Fire Storm"], [9, "Mass Heal"]]],
  Druid: ["wis", "full", [[0, "Produce Flame"], [1, "Entangle"], [2, "Moonbeam"], [3, "Call Lightning"], [4, "Ice Storm"], [5, "Insect Plague"], [6, "Sunbeam"], [8, "Sunburst"], [9, "Storm of Vengeance"]]],
  Sorcerer: ["cha", "full", [[0, "Fire Bolt"], [1, "Chromatic Orb"], [2, "Scorching Ray"], [3, "Lightning Bolt"], [4, "Polymorph"], [5, "Cloudkill"], [6, "Disintegrate"], [8, "Sunburst"], [9, "Meteor Swarm"]]],
  Wizard: ["int", "full", [[0, "Fire Bolt"], [1, "Magic Missile"], [2, "Misty Step"], [3, "Fireball"], [4, "Dimension Door"], [5, "Cone of Cold"], [6, "Chain Lightning"], [7, "Finger of Death"], [9, "Meteor Swarm"]]],
  Paladin: ["cha", "half", [[1, "Bless"], [2, "Aid"], [3, "Dispel Magic"], [4, "Banishment"], [5, "Dispel Evil and Good"]]],
  Ranger: ["wis", "half", [[1, "Ensnaring Strike"], [2, "Pass without Trace"], [3, "Conjure Animals"], [4, "Freedom of Movement"], [5, "Tree Stride"]]],
  Warlock: ["cha", "pact", [[0, "Eldritch Blast"], [1, "Hellish Rebuke"], [2, "Misty Step"], [3, "Counterspell"], [4, "Banishment"], [5, "Hold Monster"]]],
};
const gnMaxSpell = (kind, lv) => kind === "full" ? Math.min(9, Math.ceil(lv / 2)) : kind === "pact" ? Math.min(5, Math.ceil(lv / 2)) : lv < 5 ? 1 : lv < 9 ? 2 : lv < 13 ? 3 : lv < 17 ? 4 : 5;
function gnSpellcasting(cls) {
  const [ab, kind, spells] = GN_CAST[cls];
  return { id: cls + ":cast", cls, lv: 1, list: "traits", name: `Spellcasting (${cls})`, text: X => {
    const top = gnMaxSpell(kind, X.lv), pick = spells.filter(([l]) => l <= top).slice(-4).map(([l, n]) => `${n} (${l ? gnOrd(l) : "cantrip"})`);
    const slots = kind === "pact" ? ` Its ${X.lv < 2 ? 1 : X.lv < 11 ? 2 : X.lv < 17 ? 3 : 4} Pact Magic slots are ${gnOrd(top)} level and return on a Short or Long Rest; they're separate from any other spell slots (§8).` : "";
    return `It casts ${cls} spells using ${GN_AB[ab]} (spell save DC ${X.dc(ab)}, ${sgn(X.hit(ab))} to hit with spell attacks), of up to ${gnOrd(top)} level. Choose a few for this creature, for example ${pick.join(", ")}.${slots}`; } };
}
/* the class abilities: { id, cls, lv (class level it needs), list, name, text(X), uses?(X), extra?(X) damage a round } */
const GN_ABILITIES = [
  { id: "Barbarian:rage", cls: "Barbarian", lv: 1, list: "bonus", name: "Rage", uses: X => X.lv < 3 ? 2 : X.lv < 6 ? 3 : X.lv < 12 ? 4 : X.lv < 17 ? 5 : 6,
    text: X => `It rages for 1 minute: advantage on Strength checks and saving throws, an extra ${X.lv < 9 ? 2 : X.lv < 16 ? 3 : 4} damage on Strength-based weapon hits, and resistance to bludgeoning, piercing and slashing damage. It can't cast spells or keep Concentration while raging.`,
    extra: X => (X.lv < 9 ? 2 : X.lv < 16 ? 3 : 4) * X.atks },
  { id: "Barbarian:reckless", cls: "Barbarian", lv: 2, list: "traits", name: "Reckless Attack", text: () => "On its first attack of its turn it can attack recklessly: advantage on its Strength-based attack rolls this turn, and attack rolls against it have advantage until its next turn." },
  { id: "Barbarian:danger", cls: "Barbarian", lv: 2, list: "traits", name: "Danger Sense", text: () => "It has advantage on Dexterity saving throws unless it is incapacitated." },
  { id: "Barbarian:relentless", cls: "Barbarian", lv: 11, list: "traits", name: "Relentless Rage", text: X => `If it drops to 0 hit points while raging, it can make a DC 10 Constitution saving throw (DC +5 for each later use before a rest). On a success it drops to ${2 * X.lv} hit points instead.` },
  { id: "Barbarian:rampage", cls: "Barbarian", lv: 1, list: "legend", name: "Rampage (Costs 2 Actions)", text: () => "It moves up to half its speed and makes one weapon attack." },
  { id: "Barbarian:warcry", cls: "Barbarian", lv: 1, list: "lair", name: "War Cry", text: X => `Each creature of its choice within 60 feet that can hear it makes a DC ${X.dc("con")} Wisdom saving throw. Failure: the creature is frightened of it until the next lair action.` },

  { id: "Bard:mockery", cls: "Bard", lv: 1, list: "actions", name: "Vicious Mockery", text: X => `Wisdom Saving Throw: DC ${X.dc("cha")}, one creature it can see within 60 feet that can hear it. Failure: ${gnDice(gnTier(X.lv), 6)} psychic damage, and the target has disadvantage on its next attack roll before the end of its next turn.` },
  { id: "Bard:inspiration", cls: "Bard", lv: 1, list: "bonus", name: "Bardic Inspiration", uses: X => Math.max(1, X.m.cha), text: X => `An ally within 60 feet that can hear it gains a d${X.lv < 5 ? 6 : X.lv < 10 ? 8 : X.lv < 15 ? 10 : 12} it can add to one d20 test in the next hour.` },
  { id: "Bard:countercharm", cls: "Bard", lv: 7, list: "reacts", name: "Countercharm", text: () => "When it or a creature within 30 feet fails a saving throw against being charmed or frightened, that creature can reroll the save with advantage." },
  { id: "Bard:remark", cls: "Bard", lv: 1, list: "legend", name: "Cutting Remark", text: () => "It uses Vicious Mockery." },
  { id: "Bard:melody", cls: "Bard", lv: 1, list: "lair", name: "Haunting Melody", text: X => `Each creature of its choice within 30 feet makes a DC ${X.dc("cha")} Wisdom saving throw. Failure: disadvantage on attack rolls until the next lair action.` },

  { id: "Cleric:flame", cls: "Cleric", lv: 1, list: "actions", name: "Sacred Flame", text: X => `Dexterity Saving Throw: DC ${X.dc("wis")}, one creature it can see within 60 feet. Failure: ${gnDice(gnTier(X.lv), 8)} radiant damage.` },
  { id: "Cleric:spark", cls: "Cleric", lv: 2, list: "actions", name: "Divine Spark", uses: X => X.lv < 6 ? 2 : X.lv < 18 ? 3 : 4, text: X => { const n = X.lv < 7 ? 1 : X.lv < 13 ? 2 : X.lv < 18 ? 3 : 4;
    return `It points its holy symbol at a creature within 30 feet: the creature regains ${gnDice(n, 8, X.m.wis)} hit points, or it makes a DC ${X.dc("wis")} Constitution saving throw, taking ${gnDice(n, 8, X.m.wis)} radiant or necrotic damage on a failure or half as much on a success.`; } },
  { id: "Cleric:bolt", cls: "Cleric", lv: 1, list: "legend", name: "Holy Flare", text: () => "It uses Sacred Flame." },
  { id: "Cleric:ground", cls: "Cleric", lv: 1, list: "lair", name: "Hallowed Ground", text: X => `Holy light fills a 20-foot radius around it until the next lair action. Its allies there regain ${X.pb} hit points at the start of their turns.` },

  { id: "Druid:flame", cls: "Druid", lv: 1, list: "actions", name: "Produce Flame", text: X => `Ranged Attack Roll: ${sgn(X.hit("wis"))}, range 60 ft. Hit: ${gnDice(gnTier(X.lv), 8)} fire damage.` },
  { id: "Druid:wildshape", cls: "Druid", lv: 2, list: "bonus", name: "Wild Shape", uses: X => X.lv < 6 ? 2 : X.lv < 17 ? 3 : 4, text: X => `It turns into a Beast of CR ${X.lv < 4 ? "1/4" : X.lv < 8 ? "1/2" : "1"} or lower for up to ${Math.max(1, Math.floor(X.lv / 2))} hours and gains ${X.lv} temporary hit points. It keeps its Intelligence, Wisdom and Charisma.` },
  { id: "Druid:thorns", cls: "Druid", lv: 1, list: "legend", name: "Lashing Thorns", text: () => "It uses Produce Flame, or moves up to half its speed through plants without provoking opportunity attacks." },
  { id: "Druid:roots", cls: "Druid", lv: 1, list: "lair", name: "Grasping Roots", text: X => `Roots burst up in a 20-foot square it can see. Each creature there makes a DC ${X.dc("wis")} Strength saving throw. Failure: restrained until the next lair action.` },

  { id: "Fighter:wind", cls: "Fighter", lv: 1, list: "bonus", name: "Second Wind", uses: X => X.lv < 4 ? 2 : X.lv < 10 ? 3 : 4, text: X => `It regains ${gnDice(1, 10, X.lv)} hit points.` },
  { id: "Fighter:surge", cls: "Fighter", lv: 2, list: "traits", name: "Action Surge", uses: X => X.lv < 17 ? 1 : 2, text: () => "On its turn it can take one additional action, but not the Magic action." },
  { id: "Fighter:indomitable", cls: "Fighter", lv: 9, list: "traits", name: "Indomitable", uses: X => X.lv < 13 ? 1 : X.lv < 17 ? 2 : 3, text: X => `When it fails a saving throw, it can reroll it with a +${X.lv} bonus and must use the new roll.` },
  { id: "Fighter:strike", cls: "Fighter", lv: 1, list: "legend", name: "Weapon Strike", text: () => "It makes one weapon attack." },
  { id: "Fighter:rally", cls: "Fighter", lv: 1, list: "lair", name: "Rally", text: X => `Each ally within 30 feet that can see or hear it gains ${X.pb + Math.floor(X.lv / 2)} temporary hit points.` },

  { id: "Monk:flurry", cls: "Monk", lv: 2, list: "bonus", name: "Flurry of Blows", uses: X => X.lv, text: X => `It makes ${X.lv >= 10 ? "three" : "two"} unarmed strikes. Melee Attack Roll: ${sgn(X.hit("dex"))}, reach 5 ft. Hit: ${gnDice(1, X.lv < 5 ? 6 : X.lv < 11 ? 8 : X.lv < 17 ? 10 : 12, X.m.dex)} bludgeoning damage.`,
    extra: X => (X.lv >= 10 ? 3 : 2) * gnAvg(1, X.lv < 5 ? 6 : X.lv < 11 ? 8 : X.lv < 17 ? 10 : 12, X.m.dex) },
  { id: "Monk:deflect", cls: "Monk", lv: 3, list: "reacts", name: "Deflect Attacks", text: X => `When an attack hits it and deals bludgeoning, piercing or slashing damage, it reduces the damage by ${gnDice(1, 10, X.m.dex + X.lv)}.` },
  { id: "Monk:stun", cls: "Monk", lv: 5, list: "traits", name: "Stunning Strike", uses: X => X.lv, text: X => `Once per turn when it hits with an unarmed strike or monk weapon, the target makes a DC ${X.dc("wis")} Constitution saving throw. Failure: stunned until the start of its next turn.` },
  { id: "Monk:wind", cls: "Monk", lv: 1, list: "legend", name: "Step of the Wind", text: () => "It moves up to its speed without provoking opportunity attacks." },
  { id: "Monk:ripple", cls: "Monk", lv: 1, list: "lair", name: "Rippling Stance", text: X => `Each creature of its choice within 10 feet makes a DC ${X.dc("wis")} Strength saving throw. Failure: pushed 10 feet and knocked prone.` },

  { id: "Paladin:hands", cls: "Paladin", lv: 1, list: "actions", name: "Lay on Hands", text: X => `It touches a creature and restores hit points from a pool of ${5 * X.lv} a day, or spends 5 from the pool to end the poisoned condition on it.` },
  /* SRD 5.2: a spell cast as a Bonus Action right after a hit, with a spell slot (2d8, +1d8 a slot level above 1st);
     a villain's uses stand for its slots (the Forge's simplification, as for Quickened Spell's Sorcery Points and Shield) */
  { id: "Paladin:smite", cls: "Paladin", lv: 2, list: "bonus", name: "Divine Smite", uses: X => X.lv < 3 ? 2 : X.lv < 5 ? 3 : X.lv < 9 ? 4 : 5, text: X => `Right after it hits a creature with a melee weapon, it deals an extra ${gnDice(X.lv < 9 ? 2 : 3, 8)} radiant damage to it (one more d8 against Fiends and Undead). This uses its spell slots.`, extra: X => gnAvg(X.lv < 9 ? 2 : 3, 8) },
  { id: "Paladin:aura", cls: "Paladin", lv: 6, list: "traits", name: "Aura of Protection", text: X => `While it isn't incapacitated, it and its allies within ${X.lv >= 18 ? 30 : 10} feet add ${Math.max(1, X.m.cha)} to their saving throws.` },
  { id: "Paladin:advance", cls: "Paladin", lv: 2, list: "legend", name: "Smiting Advance (Costs 2 Actions)", text: () => "It moves up to half its speed and makes one melee weapon attack; it can use Divine Smite if it hits." },
  { id: "Paladin:consecrate", cls: "Paladin", lv: 1, list: "lair", name: "Consecrated Ground", text: () => "Until the next lair action, its allies within 20 feet of it have advantage on saving throws against being charmed or frightened." },

  { id: "Ranger:mark", cls: "Ranger", lv: 1, list: "bonus", name: "Hunter's Mark", uses: X => X.lv < 5 ? 2 : X.lv < 9 ? 3 : X.lv < 13 ? 4 : X.lv < 17 ? 5 : 6, text: X => `It marks a creature it can see within 90 feet for 1 hour (Concentration). Its weapon hits deal an extra ${gnDice(1, X.lv >= 20 ? 10 : 6)} force damage to that creature, and it has advantage on checks to find it.`,
    extra: X => gnAvg(1, X.lv >= 20 ? 10 : 6) * X.atks },
  { id: "Ranger:roving", cls: "Ranger", lv: 6, list: "traits", name: "Roving", text: () => "Its speed is 10 feet faster, and it has a climb speed and a swim speed equal to its speed." },
  { id: "Ranger:volley", cls: "Ranger", lv: 1, list: "legend", name: "Volley", text: () => "It makes one ranged weapon attack." },
  { id: "Ranger:snare", cls: "Ranger", lv: 1, list: "lair", name: "Snare", text: X => `A creature of its choice within 60 feet makes a DC ${X.dc("wis")} Dexterity saving throw. Failure: restrained until the end of its next turn.` },

  { id: "Rogue:sneak", cls: "Rogue", lv: 1, list: "traits", name: "Sneak Attack", text: X => `Once per turn it deals an extra ${gnDice(Math.ceil(X.lv / 2), 6)} damage when it hits with a finesse or ranged weapon and has advantage, or when an ally of it is within 5 feet of the target and it doesn't have disadvantage.`,
    extra: X => gnAvg(Math.ceil(X.lv / 2), 6) },
  { id: "Rogue:cunning", cls: "Rogue", lv: 2, list: "bonus", name: "Cunning Action", text: () => "It takes the Dash, Disengage or Hide action." },
  { id: "Rogue:dodge", cls: "Rogue", lv: 5, list: "reacts", name: "Uncanny Dodge", text: () => "When an attacker it can see hits it with an attack, it halves the attack's damage against it." },
  { id: "Rogue:slip", cls: "Rogue", lv: 1, list: "legend", name: "Slip Away", text: () => "It moves up to its speed without provoking opportunity attacks." },
  { id: "Rogue:smoke", cls: "Rogue", lv: 1, list: "lair", name: "Smoke and Mirrors", text: () => "A 20-foot cube it can see fills with smoke and is heavily obscured until the next lair action." },

  { id: "Sorcerer:bolt", cls: "Sorcerer", lv: 1, list: "actions", name: "Fire Bolt", text: X => `Ranged Attack Roll: ${sgn(X.hit("cha"))}, range 120 ft. Hit: ${gnDice(gnTier(X.lv), 10)} fire damage.` },
  { id: "Sorcerer:innate", cls: "Sorcerer", lv: 1, list: "bonus", name: "Innate Sorcery", uses: () => 2, text: () => "For 1 minute its spell save DC is 1 higher and it has advantage on spell attack rolls." },
  { id: "Sorcerer:quicken", cls: "Sorcerer", lv: 2, list: "bonus", name: "Quickened Spell", uses: X => Math.max(1, Math.floor(X.lv / 2)), text: () => "It casts a spell that takes an action as a bonus action instead. It still casts only one spell with a spell slot a turn." },
  { id: "Sorcerer:surge", cls: "Sorcerer", lv: 1, list: "legend", name: "Spell Surge (Costs 2 Actions)", text: () => "It uses Fire Bolt." },
  { id: "Sorcerer:wild", cls: "Sorcerer", lv: 1, list: "lair", name: "Wild Surge", text: X => `Raw magic flares in a 10-foot-radius sphere it can see. Dexterity Saving Throw: DC ${X.dc("cha")}, each creature there. Failure: ${gnDice(Math.max(2, Math.ceil(X.lv / 3)), 6)} force damage. Success: half damage.` },

  { id: "Warlock:blast", cls: "Warlock", lv: 1, list: "actions", name: "Eldritch Blast", text: X => { const n = gnTier(X.lv);
    return `It fires ${n === 1 ? "one beam" : `${["", "", "two", "three", "four"][n]} beams at one or more targets`}. Each is a Ranged Attack Roll: ${sgn(X.hit("cha"))}, range 120 ft. Hit: ${gnDice(1, 10, X.lv >= 2 ? X.m.cha : 0)} force damage.`; },
    extra: X => (gnTier(X.lv) - 1) * gnAvg(1, 10, X.lv >= 2 ? X.m.cha : 0) }, /* the first beam is counted from the text */
  { id: "Warlock:bolt", cls: "Warlock", lv: 1, list: "legend", name: "Eldritch Bolt", text: () => "It fires one beam of Eldritch Blast." },
  { id: "Warlock:gaze", cls: "Warlock", lv: 1, list: "lair", name: "Patron's Gaze", text: X => `One creature it can see makes a DC ${X.dc("cha")} Wisdom saving throw. Failure: frightened of it until the next lair action.` },

  { id: "Wizard:bolt", cls: "Wizard", lv: 1, list: "actions", name: "Fire Bolt", text: X => `Ranged Attack Roll: ${sgn(X.hit("int"))}, range 120 ft. Hit: ${gnDice(gnTier(X.lv), 10)} fire damage.` },
  { id: "Wizard:shield", cls: "Wizard", lv: 1, list: "reacts", name: "Shield", uses: () => 3, text: () => "When it is hit by an attack or targeted by Magic Missile, it gains +5 AC until the start of its next turn." },
  { id: "Wizard:misty", cls: "Wizard", lv: 3, list: "bonus", name: "Misty Step", uses: () => 2, text: () => "It teleports up to 30 feet to an unoccupied space it can see." },
  { id: "Wizard:cantrip", cls: "Wizard", lv: 1, list: "legend", name: "Arcane Bolt", text: () => "It uses Fire Bolt." },
  { id: "Wizard:pulse", cls: "Wizard", lv: 1, list: "lair", name: "Arcane Pulse", text: X => `Wards flare in a 20-foot cube it can see. Dexterity Saving Throw: DC ${X.dc("int")}, each creature there. Failure: ${gnDice(Math.max(2, Math.ceil(X.lv / 3)), 6)} force damage. Success: half damage.` },
  ...Object.keys(GN_CAST).map(gnSpellcasting),
];
/* Extra Attack (§4.2): the strongest of the two classes, never added together */
const GN_EXTRA = { Barbarian: [5], Fighter: [5, 11, 20], Monk: [5], Paladin: [5], Ranger: [5] };
const gnAttacks = (classes, lv) => 1 + Math.max(0, ...classes.map(k => (GN_EXTRA[k] || []).filter(l => lv >= l).length));
const gnEvasion = (classes, lv) => classes.some(k => (k === "Rogue" || k === "Monk") && lv >= 7);
/* abilities both classes share or that suit any villain: one copy each (§4.1, §4.2), and none when the monster
   already has its own (code review) */
function gnShared(G, f) {
  const cl = [G.a, G.b], out = [], n = gnAttacks(cl, G.lv);
  const own = (k, re) => ((f && f[k]) || []).some(x => !x.gx && re.test(String(x.n || "")));
  if (n > 1 && !own("actions", /^\s*multiattack\b/i)) out.push({ id: "any:multiattack", cls: "", lv: 1, list: "actions", name: "Multiattack", text: () => `It makes ${["", "", "two", "three", "four"][n]} weapon attacks.` });
  if (gnEvasion(cl, G.lv) && !own("traits", /^\s*evasion\b/i)) out.push({ id: "any:evasion", cls: "", lv: 1, list: "traits", name: "Evasion", text: () => "When an effect lets it make a Dexterity saving throw to take only half damage, it takes no damage on a success and half on a failure." });
  out.push({ id: "any:resist", cls: "", lv: 1, list: "traits", name: "Legendary Resistance", fixed: "3/Day", text: () => "If it fails a saving throw, it can choose to succeed instead." });
  return out;
}
/* the abilities on offer for these two classes at this level */
function gnAbilities(G, f) {
  if (!G || !GN_CLASSES.includes(G.a) || !GN_CLASSES.includes(G.b)) return [];
  return [...GN_ABILITIES.filter(a => (a.cls === G.a || a.cls === G.b) && G.lv >= a.lv), ...gnShared(G, f)];
}
/* the shared pool (§4.6 by analogy): the larger of the two classes' daily uses */
function gnPoolSize(G, X, picked) {
  const sum = cls => picked.filter(a => a.cls === cls && a.uses).reduce((s, a) => s + a.uses(X), 0);
  return Math.max(sum(G.a), sum(G.b));
}
/* one entry as it would be written now */
function gnEntry(G, X, a) {
  const shared = G.pool === "shared" && a.uses;
  const tag = a.fixed ? ` (${a.fixed})` : a.uses ? (shared ? " (Gestalt Reserve)" : ` (${a.uses(X)}/Day)`) : "";
  return { n: a.name + tag, t: a.text(X), gx: a.id, ...(a.extra ? { gxd: Math.round(a.extra(X)) } : {}) };
}
/* Add to the stat block: sync the ticked abilities. An entry the DM edited keeps its words; an unticked one goes;
   everything not made here is left exactly as it was (14.4). */
function gnApply(f) {
  const G = f.gestalt; if (!G || !G.a || !G.b) return "Choose two classes first.";
  const X = gnCtx(f, G.lv); X.atks = gnAttacks([G.a, G.b], G.lv);
  const offer = gnAbilities(G, f), picked = offer.filter(a => G.picks.includes(a.id));
  for (const k of Object.keys(GN_LIST_NAME)) {
    /* keep the DM's own entries and the ticked ones; the pool trait is written again below */
    f[k] = (f[k] || []).filter(x => !x.gx || (x.gx !== "pool" && picked.some(a => a.id === x.gx && a.list === k)));
    for (const a of picked.filter(a => a.list === k)) {
      const e = gnEntry(G, X, a), had = f[k].find(x => x.gx === a.id);
      const now = { ...e, gxn: e.n, gxt: e.t };
      if (!had) f[k].push(now);
      else if (had.n === had.gxn && had.t === had.gxt) Object.assign(had, now); /* untouched: refresh its numbers */
      else if (e.gxd != null) had.gxd = e.gxd;
    }
  }
  const pool = G.pool === "shared" ? gnPoolSize(G, X, picked) : 0;
  if (pool) f.traits.push({ n: `Gestalt Reserve (${pool}/Day)`, t: `Its class abilities marked Gestalt Reserve share ${pool} uses, the larger of its two classes' totals; it regains them after a Long Rest.`, gx: "pool" });
  return "";
}
/* Remove class abilities: every entry the Gestalt card added */
function gnClear(f) { for (const k of Object.keys(GN_LIST_NAME)) f[k] = (f[k] || []).filter(x => !x.gx); if (f.gestalt) f.gestalt.picks = []; f.phases = (f.phases || []).filter(p => p.gx !== "phase2"); }
/* 14.8: a second phase at half hit points, when the other class takes over */
function gnPhase(f) {
  const G = f.gestalt, hp = mbCompile(f).hp, at = Math.max(1, Math.floor(hp / 2));
  f.phases = (f.phases || []).filter(p => p.gx !== "phase2");
  f.phases.push({ n: `${G.b} unleashed`, hp: at, t: `At ${at} hit points or fewer, it turns to its ${G.b} side: it regains one spent use of each of its class abilities, and on later turns it favors its ${G.b} options and legendary actions until the fight ends.`, gx: "phase2" });
}
/* damage a round the Gestalt abilities add, for the recommended CR (§15: CR from final combat capabilities) */
const gnExtraDamage = f => Object.keys(GN_LIST_NAME).flatMap(k => f[k] || []).reduce((s, x) => s + (x.gx && +x.gxd > 0 ? +x.gxd : 0), 0);

function gnCardHTML(f) {
  const G = f.gestalt;
  const head = `<div class="sec-h"><h3>Gestalt villain</h3></div>
    <label class="check"><input type="checkbox" data-gn="on" ${G ? "checked" : ""}><span>Give it two classes' abilities (Gestalt rules §15)</span></label>`;
  if (!G) return head + `<p class="hint" style="margin:4px 0 0">For major villains, rivals and elite mercenaries: a monster stat block with chosen abilities from two classes, not a full character sheet.</p>`;
  const opt = (v, sel, label = v) => `<option value="${esc(v)}" ${v === sel ? "selected" : ""}>${esc(label)}</option>`;
  const cls = id => `<label class="lbl" style="margin:0;flex:1 1 130px">Class ${id.toUpperCase()}<select data-gn="${id}"><option value="">Choose…</option>${GN_CLASSES.filter(k => k !== G[id === "a" ? "b" : "a"]).map(k => opt(k, G[id])).join("")}</select></label>`;
  const X = gnCtx(f, G.lv); X.atks = gnAttacks([G.a, G.b], G.lv);
  const offer = gnAbilities(G, f), groups = [[G.a, offer.filter(a => a.cls === G.a)], [G.b, offer.filter(a => a.cls === G.b)], ["Either class", offer.filter(a => !a.cls)]];
  const box = a => { const e = gnEntry(G, X, a); return `<label class="check"><input type="checkbox" data-gnpick="${esc(a.id)}" ${G.picks.includes(a.id) ? "checked" : ""}><span>${esc(e.n)} <small class="muted">${esc(GN_LIST_NAME[a.list])}</small></span></label>`; };
  return head + `<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:6px">${cls("a")}${cls("b")}
      <label class="lbl" style="margin:0;flex:1 1 90px">Class level<select data-gn="lv">${Array.from({ length: 20 }, (_, i) => opt(String(i + 1), String(G.lv))).join("")}</select></label>
      <label class="lbl" style="margin:0;flex:1 1 150px">Limited uses<select data-gn="pool">${opt("separate", G.pool, "Each ability its own")}${opt("shared", G.pool, "One shared pool")}</select></label>
      <label class="lbl" style="margin:0;flex:1 1 170px">Start from<select data-gn="example"><option value="">An example…</option>${GN_EXAMPLES.map(([n, a, b]) => `<option value="${esc(n)}">${esc(n)} (${esc(a)}/${esc(b)})</option>`).join("")}</select></label></div>
    ${G.a && G.b ? `<div class="gn-picks" data-gnpicks>${groups.filter(([, l]) => l.length).map(([h, l]) => `<h4 class="gb-group">${esc(h)}</h4><div class="cb-skills">${l.map(box).join("")}</div>`).join("")}</div>
    <div class="row" style="flex-wrap:wrap;gap:8px;margin-top:8px"><button class="btn sm primary" type="button" data-gnapply>Add to the stat block</button><button class="btn sm" type="button" data-gnphase>Add a second phase</button><button class="btn sm" type="button" data-gnclear>Remove class abilities</button></div>
    <p class="hint" style="margin:6px 0 0">Numbers come from this creature's scores and proficiency bonus. Your own traits and actions stay as they are; an added ability you edit keeps your words. Check the recommended CR in the preview afterwards (§15), and press Add again after changing the CR or scores to update the numbers.</p>` : `<p class="hint">Choose two different classes.</p>`}`;
}
function gnRender() { const box = $("#mbGestalt"); if (box && MB.f) box.innerHTML = gnCardHTML(MB.f); }
function gnAfterChange() { Object.keys(MB_LISTS).forEach(mbRenderList); gnRender(); mbPreview(); }
(function gnWire() {
  const box = document.getElementById("mbGestalt"); if (!box) return;
  box.addEventListener("change", e => {
    const t = e.target, f = MB.f; if (!f) return;
    if (t.dataset.gn === "on") { if (t.checked) f.gestalt = f.gestalt || { a: "", b: "", lv: 5, pool: "separate", picks: [] }; else { gnClear(f); delete f.gestalt; gnAfterChange(); return; } gnRender(); return; }
    const G = f.gestalt; if (!G) return;
    if (t.dataset.gn === "example") { const ex = GN_EXAMPLES.find(x => x[0] === t.value); if (ex) { G.a = ex[1]; G.b = ex[2]; G.picks = []; if (!f.name.trim()) { f.name = ex[0]; $("#mbName").value = ex[0]; } } gnRender(); return; }
    if (t.dataset.gn === "a" || t.dataset.gn === "b") { G[t.dataset.gn] = t.value; G.picks = []; gnRender(); return; }
    if (t.dataset.gn === "lv") { G.lv = clamp(+t.value || 1, 1, 20); const ok = new Set(gnAbilities(G, f).map(a => a.id)); G.picks = G.picks.filter(id => ok.has(id)); gnRender(); return; }
    if (t.dataset.gn === "pool") { G.pool = t.value === "shared" ? "shared" : "separate"; gnRender(); return; }
    if (t.dataset.gnpick) { const id = t.dataset.gnpick; G.picks = t.checked ? [...new Set([...G.picks, id])] : G.picks.filter(x => x !== id); return; }
  });
  box.addEventListener("click", e => {
    const f = MB.f; if (!f?.gestalt) return;
    if (e.target.closest("[data-gnapply]")) { const err = gnApply(f); if (err) { toast(err); return; } gnAfterChange(); toast("Class abilities added to the stat block"); return; }
    if (e.target.closest("[data-gnphase]")) { if (!f.gestalt.b) return; gnPhase(f); gnAfterChange(); toast("Second phase added (Boss phases)"); return; }
    if (e.target.closest("[data-gnclear]")) { gnClear(f); gnAfterChange(); return; }
  });
})();

/* 14.10: one monster as a file (⬇ Save as file), and reading one back (Open a monster file) */
const MON_FILE_APP = "dmforge-monster";
function monFileMake(f) { const monster = JSON.parse(JSON.stringify(f)); delete monster.needsStats; return { app: MON_FILE_APP, v: 1, made: new Date().toISOString(), monster }; }
/* a file's monster, checked field by field onto a blank one; never trusts its id */
function monFileRead(D) {
  if (!D || typeof D !== "object" || D.app !== MON_FILE_APP || !D.monster || typeof D.monster !== "object" || Array.isArray(D.monster)) return { error: "That isn't a Forge monster file." };
  const s = D.monster, f = mbBlank(), str = (v, n = 4000) => typeof v === "string" ? v.slice(0, n) : "", num = (v, lo, hi, d) => Number.isFinite(+v) && v !== "" && v !== null ? clamp(+v, lo, hi) : d;
  for (const k of ["name", "sub", "al", "role", "acd", "lang", "res", "imm", "vul", "ci"]) if (typeof s[k] === "string") f[k] = str(s[k], k === "name" ? 80 : 600);
  if (typeof s.desc === "string") f.desc = str(s.desc, 8000);
  if (["tiny", "small", "medium", "large", "huge", "gargantuan"].includes(s.size)) f.size = s.size;
  if (MB_TYPES.includes(s.type)) f.type = s.type;
  f.cr = num(s.cr, 0, 30, 1); f.ac = num(s.ac, 1, 30, 13); f.hdN = num(s.hdN, 0, 60, 5); f.hdD = [4, 6, 8, 10, 12, 20].includes(+s.hdD) ? +s.hdD : 8; f.hp = s.hp === "" ? "" : num(s.hp, 1, 9999, ""); f.legN = num(s.legN, 1, 5, 3);
  if (Array.isArray(s.scores) && s.scores.length === 6) f.scores = s.scores.map(x => num(x, 1, 30, 10));
  if (Array.isArray(s.saves)) f.saves = [...new Set(s.saves.filter(i => Number.isInteger(i) && i >= 0 && i < 6))];
  if (s.skills && typeof s.skills === "object") for (const k of Object.keys(MB_SKILLS)) if ([1, 2].includes(s.skills[k])) f.skills[k] = s.skills[k];
  if (s.speed && typeof s.speed === "object") { for (const k of ["walk", "fly", "swim", "climb", "burrow"]) f.speed[k] = s.speed[k] === "" ? "" : num(s.speed[k], 0, 500, k === "walk" ? 30 : ""); f.speed.hover = s.speed.hover === true; }
  if (s.senses && typeof s.senses === "object") for (const k of ["dark", "blind", "tremor", "true"]) f.senses[k] = s.senses[k] === "" ? "" : num(s.senses[k], 0, 1000, "");
  const entry = x => { const e = { n: str(x?.n, 200), t: str(x?.t) }; if (typeof x?.gx === "string") { e.gx = x.gx.slice(0, 60); if (typeof x.gxn === "string") e.gxn = x.gxn.slice(0, 200); if (typeof x.gxt === "string") e.gxt = x.gxt.slice(0, 4000); if (Number.isFinite(+x.gxd)) e.gxd = clamp(+x.gxd, 0, 500); } return e; };
  for (const k of Object.keys(GN_LIST_NAME)) f[k] = Array.isArray(s[k]) ? s[k].slice(0, 60).filter(x => x && typeof x === "object").map(entry) : [];
  f.phases = Array.isArray(s.phases) ? s.phases.slice(0, 12).filter(x => x && typeof x === "object").map(x => ({ ...entry(x), hp: num(x.hp, 1, 99999, 1) })) : [];
  const G = s.gestalt;
  if (G && typeof G === "object" && GN_CLASSES.includes(G.a) && GN_CLASSES.includes(G.b) && G.a !== G.b)
    f.gestalt = { a: G.a, b: G.b, lv: num(G.lv, 1, 20, 5), pool: G.pool === "shared" ? "shared" : "separate", picks: Array.isArray(G.picks) ? G.picks.filter(x => typeof x === "string").slice(0, 100).map(x => x.slice(0, 60)) : [] };
  if (s.bossKit) { try { f.bossKit = bossConfig({ ...s.bossKit, owner: "" }); } catch (err) { return { error: "Its boss kit isn't valid: " + err.message }; } }
  if (!f.name.trim()) return { error: "The monster in that file has no name." };
  return { f };
}

/* 13n-barbarian-subclasses.js: Barbarian subclass features that need more than their book text (2026-12-17):
   Abilities-box entries with live numbers (DCs, dice, uses) and effects while raging (resistances, speeds, AC, natural weapons).
   Entries join SUB_ABL (07a) and ACT (13b), which are keyed by feature name. Check: test:barbarian-subs. */
const bDC = (c, ab) => 8 + c.prof + (c.mods?.[ab] || 0);
const bLv = c => classFeatureLevel(c, "Barbarian");
const bPB = () => c => Math.max(1, c.prof);
const BARB_SURGES = [
  "Shadowy tendrils: each creature of your choice within 30 ft makes a CON save or takes 1d12 necrotic damage; you gain 1d12 temporary hit points.",
  "Teleport up to 30 ft to an unoccupied space you can see. Until the rage ends you can do it again as a bonus action on each of your turns.",
  "An intangible spirit appears within 5 ft of a creature you can see within 30 ft. At the end of the turn it explodes: creatures within 5 ft make a DEX save or take 1d6 force damage. You can summon another as a bonus action on each of your turns until the rage ends.",
  "Magic infuses a weapon you hold: until the rage ends its damage is force and it gains light and thrown (20/60 ft). It returns to your hand at the end of the turn if it leaves it.",
  "Until the rage ends, a creature that hits you takes 1d6 force damage.",
  "Until the rage ends you and allies within 10 ft gain +1 AC from protective lights.",
  "Until the rage ends the ground within 15 ft of you is difficult terrain for your enemies.",
  "A bolt of light: another creature you can see within 30 ft makes a CON save or takes 1d6 radiant damage and is blinded until the start of your next turn. You can repeat it as a bonus action on each of your turns until the rage ends.",
];
const beastNatural = (c, name, die, type, note, extra = {}) => ({ name, hit: (c.mods.str || 0) + c.prof, die, mod: c.mods.str || 0, type, prof: true, melee: true, unarmed: true, ab: "str", altNote: note, magic: bLv(c) >= 6, ...extra });

Object.assign(SUB_ABL, {
  /* ---- 2014 books ---- */
  "Magic Awareness": { book: true, when: "Action", res: ["Magic Awareness", bPB(), "long"], text: c => `Until the end of your next turn you know the location of any spell or magic effect within 60 ft, and the school of each. (${bPB()(c)} uses per long rest.)` },
  "Wild Surge": { book: true, when: "When you enter Rage", text: () => "Roll a d8 for a magical surge that lasts until the rage ends. Use the button to roll." },
  "Unstable Backlash": { book: true, when: "Reaction while raging", text: () => "When you are hit or fail a saving throw while raging, use your reaction to roll again on the Wild Surge table. The new effect replaces the old one." },
  "Controlled Surge": { book: true, when: "When you roll a Wild Surge", text: () => "When you roll on the Wild Surge table, roll twice and use either result." },
  "Bestial Soul": { book: true, when: "After a rest", text: c => `Your natural weapons count as magical. Choose one adaptation until your next rest: swim speed ${c.speed || 30} ft and underwater breathing, climb speed ${c.speed || 30} ft, or a longer jump (${Math.max(0, (c.mods.con || 0) + 1) * 10} ft extra, once per turn).` },
  "Infectious Fury": { book: true, when: "On a natural weapon hit while raging", res: ["Infectious Fury", bPB(), "long"], text: c => `The target makes a WIS save (DC ${bDC(c, "con")}). On a failure it takes 2d12 psychic damage, or uses its reaction to make a melee attack against a creature of your choice.` },
  "Call the Hunt": { book: true, when: "When you rage", res: ["Call the Hunt", bPB(), "long"], text: c => `Choose up to ${Math.max(1, c.mods.con || 0)} willing creatures you can see within 30 ft. You gain 5 temporary hit points for each, and each can add 1d6 damage to one hit on each of its turns while the rage lasts.` },
  "Elemental Cleaver": { book: true, when: "When you rage", text: c => `Infuse a weapon you hold with acid, cold, fire, lightning or thunder: it deals +${bLv(c) >= 14 ? 2 : 1}d6 of that type, becomes thrown (20/60) and returns to your hand.` },
  "Giant's Havoc": { book: true, when: "While raging", text: () => "Your reach grows 5 ft, thrown Strength weapons add your Rage damage, and you grow to Large if there is room." },
  "Demiurgic Colossus": { book: true, when: "While raging", text: () => "Reach +10 ft, you can grow to Large or Huge, Mighty Impel moves Large creatures, and Elemental Cleaver deals 2d6." },
  "Giant Power": { book: true, when: "Cantrip", text: () => "You know Giant and the Druidcraft or Thaumaturgy cantrip you chose (Wisdom is the casting ability)." },
  "Spirit Walker": { book: true, when: "Ritual", text: () => "You can cast Commune with Nature as a ritual." },
  /* ---- 2024 books ---- */
  "Animal Speaker": { book: true, when: "Ritual", text: c => `You can cast Beast Sense and Speak with Animals as rituals (Wisdom, spell save DC ${bDC(c, "wis")}).` },
  "Nature Speaker": { book: true, when: "Ritual", text: c => `You can cast Commune with Nature as a ritual (Wisdom, spell save DC ${bDC(c, "wis")}).` },
  "Battering Roots": { book: true, when: "Your turn", text: () => "Your reach with a Heavy or Versatile melee weapon is 10 ft greater on your turn. When you hit with it on your turn you can add Push or Topple to the weapon's other mastery." },
  "Branches of the Tree": { book: true, when: "Reaction while raging", text: c => `A creature you see starts its turn within 30 ft: it makes a STR save (DC ${8 + (c.mods.str || 0) + c.prof}) or is teleported next to you. You can set its Speed to 0 this turn.` },
  "Travel Along the Tree": { book: true, when: "Start of Rage and bonus action", text: () => "Teleport up to 60 ft to a space you can see. Once per Rage extend one teleport to 150 ft and bring up to six willing creatures." },
  "Raging Elements": { book: true, when: "When you rage, then bonus action", text: c => `Choose one: Icefury (${rageDmg(c)}d8 cold, spell attack with Constitution, melee within 5 ft or ranged within 30 ft; the target's next fire damage takes +1d10), Lava Burst (${rageDmg(c)}d4 fire, DEX save DC ${bDC(c, "con")}, half on a success; its next lightning damage takes +1d8) or Lightning Bolt (${rageDmg(c)}d6 lightning at another creature within 30 ft, DEX save DC ${bDC(c, "con")}, half on a success; its next cold damage takes +1d6). Use the Raging Elements button to roll.` },
  "Echo of the Elements": { book: true, when: "While raging", uses: "rage", text: c => `You know Elementalism. Spend one Rage use to cast Daylight, Water Walk or Wind Wall (Wisdom, spell save DC ${bDC(c, "wis")}).` },
  "Primordial Bond": { book: true, when: "While raging", text: () => "You resist cold, fire and lightning damage while raging." },
  "Elemental Overload": { book: true, when: "Upgrades Raging Elements", text: () => "Icefury halves the target's next damage roll even on a miss; Lava Burst sets the target and enemies within 10 ft of it burning even on a success; Lightning Bolt also arcs to a second creature within 30 ft of the first (DEX save for half)." },
  "Spirits' Fury": { book: true, when: "On an 18 to 20 attack roll", text: () => "When you roll 18 to 20 on a melee weapon attack on the Attack action, make one extra attack with that weapon as part of the action. This works again once your next turn starts." },
  /* ---- Booming Magnificence ---- */
  "Roar of Defiance": { book: true, when: "When you rage (bonus action)", text: c => `Creatures that hear you within 30 ft have disadvantage on attacks not targeting you until your next turn. If one damages you from within 5 ft, react: CON save DC ${bDC(c, "cha")} or ${bLv(c) >= 10 ? 2 : 1}d6 thunder.` },
  "Running Leap": { book: true, when: "While raging", text: c => `Standing long jump ${c.scores.str || 10} ft, or ${2 * (c.scores.str || 10)} ft with a 10 ft run-up.` },
  "Lion's Glory": { book: true, when: "When you rage", res: ["Lion's Glory", () => 1, "long"], text: c => `Choose up to ${Math.max(1, c.mods.cha || 0)} allies who see you: their melee weapon attacks add +${rageDmg(c)} damage until the rage ends.` },
  "Resonant Bellow": { book: true, when: "Bonus action", res: ["Resonant Bellow", () => 1, "short"], text: c => `End Frightened on yourself and chosen creatures within 60 ft; each gains 1d12 + ${Math.max(1, c.mods.cha || 0)} temporary hit points for 1 hour.` },
  "Victorious Roar": { book: true, when: "Bonus action after 2 hits this turn", text: c => `A creature within 30 ft: WIS save DC ${bDC(c, "cha")} or ${bLv(c)} psychic damage and Frightened until the end of its next turn (half damage, no fright on success).` },
  /* ---- Hellfire ---- */
  "Hellish Aspect": { book: true, when: "While raging", text: c => `Resist fire. Your first weapon hit each turn deals +${bLv(c) >= 10 ? 2 : 1}d6 fire damage.` },
  "Hell's Vengeance": { book: true, when: "Reaction while raging", text: c => `An ally within 60 ft takes damage: the attacker takes ${c.prof} fire damage.` },
  "Hellfire Shield": { book: true, when: "When you rage", res: ["Hellfire Shield", () => 1, "short"], text: () => "Surround yourself with flames (a warm Fire Shield) until the rage ends." },
  "Devilish Essence": { book: true, when: "While raging", text: c => `Advantage on saves against spells and magical effects. Reaction when a spell damages you: gain ${bLv(c)} temporary hit points.` },
  /* ---- Mistwood ---- */
  "Mistwood Defender": { book: true, when: "While raging", text: () => "Reckless Attack covers thrown weapons; if no hostile is in melee range you can draw and throw as a bonus action; thrown Strength weapons add your Rage damage." },
  "From the Mist": { book: true, when: "Bonus action", res: ["From the Mist", bPB(), "long"], text: () => "Cast Misty Step, even while raging, and make one thrown weapon attack before or after it. Fog and mist never obscure your sight." },
  "Mist Dance": { book: true, when: "Attack action while raging", res: ["Mist Dance", bPB(), "long"], text: () => "Trade one attack for one attack against each creature within 5 ft of you." },
  "War Band's Passage": { book: true, when: "With From the Mist", text: () => "Up to two willing creatures within 5 ft can come along; attacks against you and them have disadvantage until your next turn." },
  /* ---- Dragon ---- */
  "Wyrm Teeth": { book: true, when: "Bonus action while raging", text: c => `Bite a creature within 5 ft: 1d8 + ${c.mods.str} piercing plus ${c.prof} damage of your dragon's type.` },
  "Legendary Might": { book: true, when: "On a failed save", res: ["Legendary Might", c => (bLv(c) >= 14 ? 2 : 1), "long"], text: () => "Turn a failed saving throw into a success." },
  "Aspect of the Dragon": { book: true, when: "When you rage", text: c => `Choose one: Heart (1d12 + ${bLv(c)} temporary hit points, not again before a rest), Hide (+2 AC), Sight (blindsight 60 ft) or Wings (fly 30 ft).` },
  "Wyrm Lungs": { book: true, when: "Action while raging", res: ["Wyrm Lungs", () => 1, "long"], text: c => `Breathe a 60 ft cone of your dragon's element: DEX save DC ${bDC(c, "con")}, 12d8 damage, half on a success.` },
  /* ---- Herald ---- */
  "Battle Fervor": { book: true, when: "When you rage", text: c => `Spend another Rage use to share the rage with up to ${Math.max(1, Math.floor(c.prof / 2))} willing creatures within 30 ft.` },
  "Lorekeeper": { book: true, when: "Ritual trance", res: ["Lorekeeper", () => 1, "short"], text: () => "Cast Augury, Comprehend Languages or Identify as a ritual." },
  "Bolstering Chant": { book: true, when: "Ending your rage (bonus action)", text: c => `Regain ${3 * bLv(c)} hit points, or if others still rage through Battle Fervor, you and they regain ${bLv(c) + Math.max(0, c.mods.cha || 0)}.` },
  "Thunderous Oratory": { book: true, when: "While raging", text: c => `Your attacks deal +2d6 thunder. On a melee crit you or a Fervor ally force a STR save DC ${bDC(c, "cha")} or the target is pushed 10 ft and knocked prone.` },
  /* ---- Inner Eye ---- */
  "Anticipatory Stance": { book: true, when: "Before your first turn", text: () => "You can't be surprised; attacks against you before your first turn have disadvantage; if damaged first, react to enter Rage and resist that attack's damage." },
  "Insightful Dodge": { book: true, when: "Reaction while raging", res: ["Insightful Dodge", bPB(), "long"], text: () => "When an attack hits you, move 5 ft; if that takes you out of range it misses." },
  "Foretelling Tactics": { book: true, when: "On a weapon hit while raging", res: ["Foretelling Tactics", () => 1, "short"], text: () => "Up to two creatures that see and hear you use their reaction to move half speed toward the target and attack it." },
  "Preemptive Parry": { book: true, when: "Reaction while raging", text: () => "A creature within reach hits another creature: it rerolls and takes the lower result; if it still hits, reduce the damage by your weapon die + Strength modifier." },
  /* ---- Thorns ---- */
  "Blossoming Thorns": { book: true, when: "While raging", text: c => `Unarmed Strikes deal 1d${bLv(c) >= 14 ? 8 : bLv(c) >= 8 ? 6 : 4} + ${c.mods.str} piercing. After an Unarmed Strike with the Attack action, make another as a bonus action.` },
  "Thorned Grasp": { book: true, when: "While raging", text: c => `A successful grapple deals ${bLv(c) >= 10 ? "2d4" : "1d4"} piercing, and again at the start of each of your turns while it stays grappled.` },
  "Nature's Blessing": { book: true, when: "While raging", text: c => `Thorns ignore nonmagical resistance. A creature hitting you in melee takes ${bLv(c) >= 10 ? "2d4" : "1d4"} piercing, or you can disarm it (STR save DC ${bDC(c, "con")}).` },
  "Toxic Infusion": { book: true, when: "When you rage or bonus action", res: ["Toxic Infusion", bPB(), "long"], text: c => `Coat your thorns for 1 minute: the first creature you hit each turn with an Unarmed Strike makes a CON save DC ${bDC(c, "con")} or is Poisoned until its next turn ends.` },
  "Thorn Barrage": { book: true, when: "Action while raging", res: ["Thorn Barrage", bPB(), "long"], text: c => `Creatures within 10 ft: DEX save DC ${bDC(c, "con")}, 4d6 piercing, half on a success.` },
  /* ---- Juggernaut ---- */
  "Stance of the Mountain": { book: true, when: "While raging", text: () => "You can't be knocked prone unless unconscious." },
  "Thunderous Blows": { book: true, when: "Once per turn while raging", text: c => `After a melee hit: STR save DC ${bDC(c, "str")} or the target is pushed 5 ft and you may advance 5 ft.` },
  "Demolishing Might": { book: true, when: "Passive", text: () => "Melee attacks deal double damage to objects and structures, and +1d8 to Constructs." },
  "Overwhelming Cleave": { book: true, when: "Bonus action while raging", text: () => "After a weapon attack, one attack with the same weapon against a different creature within 5 ft of the first target." },
  "Unstoppable": { book: true, when: "When you rage", text: () => "Your speed can't be reduced and you ignore Frightened, Paralyzed and Stunned for this rage. You gain a level of exhaustion when it ends." },
  /* ---- Battlerager ---- */
  "Battlerager Armor": { book: true, when: "Bonus action while raging in spiked armor", text: c => `Make a melee attack with the spikes: 1d4 + ${c.mods.str} piercing. A successful grapple also deals 3 piercing.` },
  "Reckless Abandon": { book: true, when: "On Reckless Attack while raging", text: c => `Gain ${Math.max(1, c.mods.con || 0)} temporary hit points that vanish when the rage ends.` },
  "Battlerager Charge": { book: true, when: "Bonus action while raging", text: () => "Take the Dash action." },
  "Spiked Retribution": { book: true, when: "While raging in spiked armor", text: () => "A creature within 5 ft that hits you with a melee attack takes 3 piercing damage." },
});

Object.assign(ACT, {
  "Raging Elements": { kind: "instant", noCost: true, choices: [["icefury", "Icefury"], ["lava", "Lava Burst"], ["lightning", "Lightning Bolt"]], use: (c, ch) => {
    const n = rageDmg(c), dc = bDC(c, "con"), atk = (c.mods.con || 0) + c.prof;
    if (!isActive(c, "Rage")) return "Raging Elements only works while you are raging.";
    return ch === "lava" ? rollMsg("Lava Burst", n + "d4", `fire, DEX save DC ${dc} (half on a success); its next lightning damage before your next turn ends takes +1d8`)
      : ch === "lightning" ? rollMsg("Lightning Bolt", n + "d6", `lightning at another creature within 30 ft, DEX save DC ${dc} (half on a success); its next cold damage before your next turn ends takes +1d6`)
      : rollMsg("Icefury", n + "d8", `cold, spell attack ${sgn(atk)} (Constitution): melee within 5 ft or ranged within 30 ft; its next fire damage before your next turn ends takes +1d10`);
  } },
  "Wild Surge": { kind: "instant", noCost: true, use: c => {
    const r = rollDice("1d8"), n = r.total, again = bLv(c) >= 14 && characterSubclassLevel(c, "Barbarian", "Path of Wild Magic") >= 14 ? rollDice("1d8").total : 0;
    const pick = again ? ` Controlled Surge: second roll ${again} (${BARB_SURGES[again - 1]}). Use either.` : "";
    c.wildSurge = n;
    return `Wild Surge ${n}: ${BARB_SURGES[n - 1]} Save DC ${bDC(c, "con")}.${pick}`;
  } },
  "Form of the Beast": { kind: "persist", choices: [["bite", "Bite"], ["claws", "Claws"], ["tail", "Tail"]], fx: (c, ch) => !isActive(c, "Rage") ? {} : ch === "bite"
    ? { attacks: [beastNatural(c, "Bite (Form of the Beast)", "1d8", "piercing", "Once per turn, if you were below half HP, hit points equal to your proficiency bonus (" + c.prof + ")")], notes: ["Form of the Beast: Bite"] }
    : ch === "claws" ? { attacks: [beastNatural(c, "Claws (Form of the Beast)", "1d6", "slashing", "One extra claw attack once per turn when you attack with a claw on the Attack action")], notes: ["Form of the Beast: Claws"] }
      : { attacks: [beastNatural(c, "Tail (Form of the Beast)", "1d8", "piercing", "Reach 10 ft. Reaction: add 1d8 to your AC against one attack by a creature within 10 ft", { reach: 10 })], notes: ["Form of the Beast: Tail"] } },
  "Totem Dragon": { kind: "persist", choices: [["acid", "Black or copper (acid)"], ["lightning", "Blue or bronze (lightning)"], ["fire", "Brass, gold or red (fire)"], ["poison", "Green (poison)"], ["cold", "Silver or white (cold)"]], fx: (c, ch) => ({ res: [ch], notes: [`Totem Dragon: resistance to ${ch} damage`] }) },
  "Aspect of the Dragon": { kind: "persist", choices: [["heart", "Heart"], ["hide", "Hide"], ["sight", "Sight"], ["wings", "Wings"]], fx: (c, ch) => !isActive(c, "Rage") ? {} : ch === "hide" ? { ac: [2, "Aspect of the Dragon (Hide)"] } : ch === "wings" ? { fly: 30, notes: ["Aspect of the Dragon (Wings): fly 30 ft"] } : ch === "sight" ? { notes: ["Aspect of the Dragon (Sight): blindsight 60 ft"] } : { notes: ["Aspect of the Dragon (Heart): you gained 1d12 + Barbarian level temporary hit points when you raged"] } },
  "Elemental Cleaver": { kind: "persist", choices: [["acid", "Acid"], ["cold", "Cold"], ["fire", "Fire"], ["lightning", "Lightning"], ["thunder", "Thunder"]], fx: (c, ch) => !isActive(c, "Rage") ? {} : { atk: [{ f: "weapon", extra: `+${bLv(c) >= 14 ? 2 : 1}d6 ${ch}`, label: `Elemental Cleaver (${ch})` }] } },
});

/* Totem Warrior's Elk and Tiger (Xanathar's Guide), added beside the Bear, Eagle and Wolf choices */
const totemExtra = (name, elk, tiger) => {
  const prev = ACT[name];
  ACT[name] = { ...prev, choices: [...prev.choices, ["elk", "Elk"], ["tiger", "Tiger"]], fx: (c, ch) => ch === "elk" ? elk(c) : ch === "tiger" ? tiger(c) : prev.fx(c, ch) };
};
totemExtra("Totem Spirit",
  c => !isActive(c, "Rage") ? {} : wearingHeavyArmor(c) ? { notes: ["Elk totem: no speed bonus in heavy armor"] } : { speed: [15, "Elk totem"], notes: ["Elk totem: +15 ft walking speed while raging without heavy armor"] },
  c => !isActive(c, "Rage") ? {} : { notes: ["Tiger totem: +10 ft to your long jump and +3 ft to your high jump while raging"] });
totemExtra("Aspect of the Beast",
  () => ({ notes: ["Elk aspect: your travel pace doubles, and so does that of up to ten companions within 60 ft while you lead"] }),
  () => ({ notes: ["Tiger aspect: proficiency in two of Athletics, Acrobatics, Stealth and Survival (choose them under Proficiencies)"] }));
totemExtra("Totemic Attunement",
  c => !isActive(c, "Rage") ? {} : { notes: [`Elk attunement: bonus action while moving to pass through a Large or smaller creature's space: STR save DC ${bDC(c, "str")} or it is knocked prone and takes 1d12 + ${c.mods.str} bludgeoning`] },
  c => !isActive(c, "Rage") ? {} : { notes: ["Tiger attunement: after moving 20+ ft straight at a Large or smaller target, make one extra melee weapon attack against it as a bonus action"] });

/* 13o-bard-subclasses.js: Bard class and college features that need more than their book text (Bard QA, 2026-12-17).
   Song of Rest, Countercharm, Font of Inspiration and Superior Inspiration become buttons; every college's active features
   join SUB_ABL (07a) and ACT (13b), keyed by feature name; bonus skills the colleges grant are applied here (bardSubSkills, called from 13a).
   Check: test:bard-qa. */
const bardLv = c => classFeatureLevel(c, "Bard");
const bardDie = c => { const l = bardLv(c); return l >= 15 ? 12 : l >= 10 ? 10 : l >= 5 ? 8 : 6; };
const bardChaMin = c => Math.max(1, c.mods?.cha || 0);
const bardDC = c => 8 + c.prof + (c.mods?.cha || 0);
const bardPB = () => c => Math.max(1, c.prof);
const bardChaUses = () => c => Math.max(1, c.mods?.cha || 0);
const bardRollTail = (label, tail, expr) => c => rollMsg(label, expr ? expr(c) : `1d${bardDie(c)}`, tail);
/* spell slots the character still has, as the choices of a Use button */
const bardSlotChoices = c => pcResources(c).filter(r => /^slot\d$/.test(r.key) && resLeft(c, r) > 0).map(r => [r.key.slice(4), r.name.replace(/ slots$/, " slot")]);
const bardSpendSlot = (c, level) => { c.used = c.used || {}; c.used["slot" + level] = (+c.used["slot" + level] || 0) + 1; };

/* ---- the class's own buttons ---- */
function bardClassAbilities(c, add, ed) {
  const l = bardLv(c); if (!l) return;
  if (ed === "2014" && l >= 2) add("Song of Rest", "Short rest", `When you and friends who can hear you spend Hit Dice to heal in a short rest, each regains an extra 1d${l >= 17 ? 12 : l >= 13 ? 10 : l >= 9 ? 8 : 6} hit points. Use the button to roll it.`);
  if (l >= (ed === "2024" ? 7 : 6)) add("Countercharm", ed === "2024" ? "Reaction" : "Action", ed === "2024"
    ? "When you or a creature within 30 ft fails a save against an effect that causes Charmed or Frightened, that creature rerolls the save with Advantage."
    : "Start a performance until the end of your next turn: you and friendly creatures within 30 ft that can hear you have advantage on saves against being frightened or charmed. It ends if you are incapacitated or silenced, or if you end it (no action).");
  if (ed === "2024" && l >= 5) add("Font of Inspiration: spend a spell slot", "No action", "Expend one spell slot to regain one expended use of Bardic Inspiration.");
  if (l >= (ed === "2024" ? 18 : 20)) add("Superior Inspiration", "When you roll initiative", ed === "2024" ? "Regain expended Bardic Inspiration uses until you have two." : "If you have no Bardic Inspiration uses left, regain one.");
  bardExtraBard(c, add, ed);
  if (ed === "2024" && l >= 20) add("Words of Creation", "Casting", "Power Word Heal and Power Word Kill are always prepared. When you cast either, you can also target a second creature within 10 ft of the first.");
}
Object.assign(ACT, {
  "Song of Rest": { kind: "instant", noCost: true, use: c => { const l = bardLv(c); return rollMsg("Song of Rest", `1d${l >= 17 ? 12 : l >= 13 ? 10 : l >= 9 ? 8 : 6}`, "Each creature that spent Hit Dice to heal in this short rest regains this much extra"); } },
  "Countercharm": { kind: "instant", noCost: true, use: c => edOf(c) === "2024" ? "Countercharm: the creature rerolls the failed save with Advantage and must use the new roll." : "Countercharm: you and friendly creatures within 30 ft that can hear you have advantage on saves against being frightened or charmed until the end of your next turn." },
  "Font of Inspiration: spend a spell slot": { kind: "instant", noCost: true, choices: c => (c.used?.bardic > 0 ? bardSlotChoices(c) : []),
    use: (c, ch) => { if (!(c.used?.bardic > 0)) return "You have no spent Bardic Inspiration uses to regain."; bardSpendSlot(c, ch); c.used.bardic -= 1; return `Spent a level ${ch} slot to regain one Bardic Inspiration use.`; } },
  "Superior Inspiration": { kind: "instant", noCost: true, use: c => {
    const r = pcResources(c).find(x => x.key === "bardic"); if (!r) return ""; c.used = c.used || {}; const left = r.max - (+c.used.bardic || 0), want = edOf(c) === "2024" ? Math.min(2, r.max) : 1;
    if (edOf(c) === "2024" ? left >= want : left > 0) return "Superior Inspiration: you already have enough Bardic Inspiration uses.";
    c.used.bardic = r.max - want; return `Superior Inspiration: Bardic Inspiration uses restored to ${want}.`; } },
  "Words of Creation": { kind: "instant", noCost: true, use: () => "Words of Creation: a second creature within 10 ft of the first target is also affected by Power Word Heal or Power Word Kill." },
});

/* ---- the colleges ---- */
const flourish = (name, tail) => { ACT[name] = { kind: "instant", use: bardRollTail(name, tail) }; };
flourish("Defensive Flourish", "Add it to the hit's damage and to your AC until the start of your next turn");
flourish("Mobile Flourish", "Add it to the hit's damage; push the target 5 ft + the roll in feet, then use your reaction to move up to your speed next to it");
flourish("Slashing Flourish", "The target and each other creature you choose within 5 ft of you takes this much damage");
Object.assign(ACT, {
  "Master's Flourish": { kind: "instant", noCost: true, use: bardRollTail("Master's Flourish", "Use it for a Blade Flourish instead of spending Bardic Inspiration", () => "1d6") },
  "Psychic Blades": { kind: "instant", use: c => { const l = bardLv(c); return rollMsg("Psychic Blades", `${l >= 15 ? 8 : l >= 10 ? 5 : l >= 5 ? 3 : 2}d6`, "Extra psychic damage on a weapon hit, once per round"); } },
  "Words of Terror": { kind: "instant", use: c => `Words of Terror: the humanoid makes a Wisdom save against DC ${bardDC(c)} or is frightened of you or a creature you choose for 1 hour. On a success it doesn't know you tried.` },
  "Mantle of Whispers": { kind: "instant", noCost: true, use: () => "Mantle of Whispers: capture the shadow of a humanoid that just died within 30 ft (reaction), then consume it as an action to look like that person for up to 1 hour." },
  "Performance of Creation": { kind: "instant", use: c => { const l = bardLv(c); return `Performance of Creation: place a nonmagical item worth up to ${20 * l} gp (${l >= 14 ? "Huge" : l >= 6 ? "Large" : "Medium"} or smaller) within 10 ft. It lasts ${c.prof} hour${c.prof === 1 ? "" : "s"}.`; } },
  "Unsettling Words": { kind: "instant", use: bardRollTail("Unsettling Words", "Subtract it from the first saving throw the chosen creature within 60 ft makes before your next turn") },
  "Infectious Inspiration": { kind: "instant", use: () => "Infectious Inspiration: grant a new Bardic Inspiration die, at no cost, to a different creature within 60 ft that can hear you." },
  "Alter Sound": { kind: "instant", noCost: true, choices: () => [["enhance", "Enhance (double range, advantage to hear)"], ["dampen", "Dampen (halve range, disadvantage to hear)"]],
    use: (c, ch) => `Alter Sound: ${ch === "dampen" ? "Dampen" : "Enhance"} a sound within 30 ft. You may also spend a Bardic Inspiration use (use that button) to roll your die and ${ch === "dampen" ? "reduce thunder damage you take" : "add it to thunder damage you deal"}.` },
  "Resounding Strikes": { kind: "instant", noCost: true, choices: c => bardSlotChoices(c),
    use: (c, ch) => { bardSpendSlot(c, ch); return rollMsg("Resounding Strikes", `${Math.min(6, +ch)}d6`, `Extra thunder damage on a melee weapon hit (level ${ch} slot spent); +1d6 against inorganic material`); } },
  "Reverberating Strikes": { kind: "instant", noCost: true, use: c => `Reverberating Strikes: an ally holding your die adds it to the weapon damage and the damage becomes thunder; the target is knocked prone unless it passes a Strength save against DC ${bardDC(c)}.` },
  "Quick Read": { kind: "instant", use: bardRollTail("Quick Read", "Add it to your Wisdom (Insight) check against the creature's Charisma (Deception)") },
  "Bardic Instinct": { kind: "instant", noCost: true, use: () => "Bardic Instinct: the creature holding your die uses its reaction, rolls it, and reduces the damage by twice the roll; if none gets through it can make one melee attack." },
  "Hot Pursuit": { kind: "instant", noCost: true, use: bardRollTail("Hot Pursuit", "Subtract it from the marked creature's attack roll, or add it to your save against its magic (spend a Bardic Inspiration use with its button)") },
  "Mantle of Shadows": { kind: "instant", noCost: true, use: () => "Mantle of Shadows: while in dim light or darkness you have advantage on Dexterity (Stealth) checks and can Dash as a bonus action, for up to 1 minute (concentration)." },
  "Cunning Insight": { kind: "instant", noCost: true, use: c => `Cunning Insight: the creature makes a Wisdom save against DC ${bardDC(c)} (spend a Bardic Inspiration use for a bonus-action version and subtract your die from its save). On a failure choose one benefit from the feature.` },
  "Shadowed Performance": { kind: "instant", noCost: true, use: c => `Shadowed Performance: up to ${1 + Math.max(0, c.mods.cha || 0)} humanoids who watched make a Wisdom save against DC ${bardDC(c)}; choose the effect for those who fail.` },
  "Artist of Renown": { kind: "instant", use: () => "Artist of Renown: cast an Enchantment spell you don't know with a spell slot of sufficient level (use the slot counter). This Bardic Inspiration use returns only on a long rest." },
  "Setting the Board": { kind: "instant", use: () => "Setting the Board: up to three willing allies who can see or hear you each use their reaction to move up to half their speed without provoking opportunity attacks." },
  "Song of Strategy": { kind: "instant", choices: () => [["bait", "Bait and Bleed"], ["counter", "Counter Offensive"], ["charge", "Frightening Charge"]],
    use: (c, ch) => ({ bait: "Bait and Bleed: after the creature takes the Dodge action, it makes one melee attack against a target within 5 ft.", counter: "Counter Offensive: after a creature damages it, the creature uses its reaction to attack that creature within normal range or reach.", charge: "Frightening Charge: after the creature takes the Dash action it makes a melee attack; on a critical hit the target is frightened until the end of your next turn." })[ch] },
  "Ablative Inspiration": { kind: "instant", use: bardRollTail("Ablative Inspiration", "Add it to your saving throw against the spell or area effect; if you succeed, every friendly creature within 10 ft counts as having succeeded") },
  "Inspired Pounce": { kind: "instant", noCost: true, use: () => "Inspired Pounce: when an ally spends your die on a weapon attack, use your reaction to move up to half your speed and make one melee weapon attack against the same target, adding the ally's die roll." },
  "Tales from Beyond": { kind: "instant", use: bardRollTail("Tales from Beyond", "Read the matching tale in the feature text; keep it until you use it or finish a rest") },
  "Spirit Session": { kind: "instant", noCost: true, use: c => `Spirit Session: a 1-hour ritual with ${c.prof} willing participants (including you); learn one Divination or Necromancy spell of a level up to the participants and up to your highest slot.` },
  "Spiritual Focus": { kind: "instant", noCost: true, use: () => rollMsg("Spiritual Focus", "1d6", "Add to one damage or healing roll of a Bard spell cast through your focus") },
  "Spirits from Beyond": { kind: "instant", use: bardRollTail("Spirits from Beyond", "The matching spirit is channelled; read its entry in the feature text. It lasts until unleashed or a rest") },
  "Empowered Channeling": { kind: "instant", noCost: true, use: () => rollMsg("Empowered Channeling", "1d6", "Once per turn, after a slot Bard spell: add to one damage roll or the spell's total healing") },
  "Moon's Inspiration": { kind: "instant", noCost: true, choices: () => [["eclipse", "Inspired Eclipse (free with giving Inspiration)"], ["vitality", "Lunar Vitality (spend a die on healing)"]],
    use: (c, ch) => { const big = bardLv(c) >= 14; if (ch === "vitality") { if (!(pcResources(c).find(x => x.key === "bardic")) || (+c.used?.bardic || 0) >= pcResources(c).find(x => x.key === "bardic").max) return "No Bardic Inspiration uses left."; c.used = c.used || {}; c.used.bardic = (+c.used.bardic || 0) + 1; return rollMsg("Lunar Vitality", `1d${bardDie(c)}`, "Add to the Hit Points a spell restores (once per turn); the creature's Speed rises 10 ft until the end of its next turn. One Bardic Inspiration use spent"); }
      return "Inspired Eclipse: when you give Bardic Inspiration as a Bonus Action, you also become Invisible and teleport up to 30 ft to an unoccupied space you can see. Invisibility lasts until the start of your next turn, or ends after you attack, deal damage or cast a spell." + (big ? " (Shadow of the New Moon, level 14: the creature you inspire can also turn Invisible and teleport 30 ft as a Reaction.)" : ""); } },
  "Blessing of Moonlight": { kind: "instant", use: () => "Blessing of Moonlight: Moonbeam sheds dim light 5 ft around it, and whenever a creature fails its save you heal another visible creature within 60 ft for 2d4." },
  "Dazzling Footwork": { kind: "instant", use: (c) => rollMsg("Dazzling Footwork", `1d${bardDie(c)}`, `Unarmed Strike (use Dexterity): bludgeoning damage equals this roll ${(c.mods.dex || 0) >= 0 ? "+ " : "- "}${Math.abs(c.mods.dex || 0)}; made as part of the action, Bonus Action or Reaction on which you spent Bardic Inspiration`) },
});
const bardAbl = (when, text, extra = {}) => ({ book: true, when, text, ...extra });
Object.assign(SUB_ABL, {
  "Defensive Flourish": bardAbl("On a weapon hit (Blade Flourish)", c => `Spend a Bardic Inspiration use (d${bardDie(c)}): add the roll to the hit's damage and to your AC until the start of your next turn.`, { uses: "bardic" }),
  "Mobile Flourish": bardAbl("On a weapon hit (Blade Flourish)", c => `Spend a Bardic Inspiration use (d${bardDie(c)}): add the roll to the damage, push the target 5 ft + the roll, then use your reaction to move next to it.`, { uses: "bardic" }),
  "Slashing Flourish": bardAbl("On a weapon hit (Blade Flourish)", c => `Spend a Bardic Inspiration use (d${bardDie(c)}): the target and creatures you choose within 5 ft of you take the roll as damage.`, { uses: "bardic" }),
  "Master's Flourish": bardAbl("Blade Flourish", () => "Roll a d6 instead of spending a Bardic Inspiration use for a flourish."),
  "Psychic Blades": bardAbl("On a weapon hit, once per round", c => { const l = bardLv(c); return `Spend a Bardic Inspiration use: +${l >= 15 ? 8 : l >= 10 ? 5 : l >= 5 ? 3 : 2}d6 psychic damage.`; }, { uses: "bardic" }),
  "Words of Terror": bardAbl("1 minute alone with a humanoid", c => `Wisdom save DC ${bardDC(c)} or frightened for 1 hour. Once per short or long rest.`, { res: ["Words of Terror", () => 1, "short"] }),
  "Mantle of Whispers": bardAbl("Reaction, then action", () => "Capture a dying humanoid's shadow (reaction); wear its appearance for 1 hour (action)."),
  "Mote of Potential": bardAbl("When you give Bardic Inspiration", () => "The recipient gets a Tiny mote with an extra effect when the die is used: a check roll twice, an attack roll a Constitution-save burst of thunder, or a save temporary hit points."),
  "Performance of Creation": bardAbl("Action", c => `Create a nonmagical item worth up to ${20 * bardLv(c)} gp, lasting ${c.prof} hour${c.prof === 1 ? "" : "s"}. Once per long rest, or spend a spell slot of level 2 or higher.`, { res: ["Performance of Creation", () => 1, "long"] }),
  "Unsettling Words": bardAbl("Bonus action", c => `Spend a Bardic Inspiration use: subtract a d${bardDie(c)} from a creature's next saving throw before your next turn.`, { uses: "bardic" }),
  "Unfailing Inspiration": bardAbl("Passive", () => "A creature keeps your Bardic Inspiration die if it still fails after adding it."),
  "Infectious Inspiration": bardAbl("Reaction", () => "When a creature succeeds after adding your die, give a new die (no use spent) to another creature within 60 ft.", { res: ["Infectious Inspiration", bardChaUses(), "long"] }),
  "Alter Sound": bardAbl("Reaction", () => "Imitate sounds; Enhance or Dampen a sound within 30 ft."),
  "Echolocation": bardAbl("Passive", c => `Blindsight 10 ft (15 ft from level 14) while you can hear${bardLv(c) >= 14 ? "." : "; disadvantage on saves against being deafened."}`),
  "Resounding Strikes": bardAbl("On a melee weapon hit", () => "Spend a spell slot: 1d6 thunder per slot level (up to 6d6)."),
  "Reverberating Strikes": bardAbl("Ally holding your die", c => `The ally adds the roll to weapon damage and it becomes thunder; target prone unless it passes a Strength save (DC ${bardDC(c)}).`),
  "Quick Read": bardAbl("Bonus action", c => `Spend a Bardic Inspiration use (d${bardDie(c)}), add the roll to a Wisdom (Insight) check against a creature's Deception.`, { uses: "bardic" }),
  "Bardic Instinct": bardAbl("Reaction (ally)", () => "A creature holding your die reduces damage from a hostile attack by twice the roll."),
  "Hot Pursuit": bardAbl("When a creature fails a save against your Bard spell", () => "Mark it for 24 hours; spend Bardic Inspiration to subtract your die from its attack roll or add it to your save."),
  "Mantle of Shadows": bardAbl("Action", () => "In dim light or darkness: advantage on Stealth and Dash as a bonus action for 1 minute."),
  "Cunning Insight": bardAbl("Action or bonus action", c => `A creature within 60 ft makes a Wisdom save (DC ${bardDC(c)}); on a failure learn a weakness or gain advantage.`),
  "Shadowed Performance": bardAbl("1-minute performance", c => `Wisdom save DC ${bardDC(c)} for up to ${1 + Math.max(0, c.mods.cha || 0)} humanoids.`),
  "Artist of Renown": bardAbl("Casting", () => "Spend a die and a slot to cast an Enchantment spell you don't know.", { uses: "bardic" }),
  "Setting the Board": bardAbl("Bonus action", () => "Three willing allies use their reactions to move half their speed without opportunity attacks.", { res: ["Setting the Board", bardPB(), "long"] }),
  "Song of Strategy": bardAbl("Ally holding your die", () => "The creature spends the die for Bait and Bleed, Counter Offensive or Frightening Charge.", { uses: "bardic" }),
  "Ablative Inspiration": bardAbl("Reaction", c => `Spend a Bardic Inspiration use and add a d${bardDie(c)} to your save against a spell or area effect; on a success your friends within 10 ft also succeed.`, { uses: "bardic" }),
  "Inspired Pounce": bardAbl("Reaction", () => "When an ally spends your die on a weapon attack, move and attack the same target."),
  "Tales from Beyond": bardAbl("Bonus action", c => `Spend a Bardic Inspiration use and roll the d${bardDie(c)} for a tale.`, { uses: "bardic" }),
  "Spirit Session": bardAbl("1-hour ritual", c => `With ${c.prof} participants learn a Divination or Necromancy spell.`),
  "Spiritual Focus": bardAbl("With your focus", c => bardLv(c) >= 6 ? "Add 1d6 to a damage or healing roll of a Bard spell cast through your focus." : "Focus your Bard spells through a candle, crystal ball, skull, spirit board or tarokka deck."),
  "Spirits from Beyond": bardAbl("Bonus action, then Magic action", c => `Roll your die when you give Bardic Inspiration, or spend a use (d${bardDie(c)}), to channel a spirit; unleash it as a Magic action.`, { uses: "bardic" }),
  "Empowered Channeling": bardAbl("After a Bard spell with a slot", () => "Once per turn add 1d6 to the damage or healing; Spirit Guardians always prepared, free once per long rest.", { res: ["Free Spirit Guardians", () => 1, "long"] }),
  "Moon's Inspiration": bardAbl("When you give Inspiration / when a spell heals", c => `Inspired Eclipse: turn Invisible and teleport 30 ft. Lunar Vitality: once per turn spend a Bardic Inspiration die (d${bardDie(c)}) to add its roll to a spell's healing and give +10 ft Speed.`),
  "Blessing of Moonlight": bardAbl("Casting Moonbeam", () => "Moonbeam sheds dim light and heals another creature within 60 ft for 2d4 when a creature fails.", { res: ["Blessing of Moonlight", () => 1, "long"] }),
  "Dazzling Footwork": bardAbl("With an action, Bonus Action or Reaction", c => `While unarmored and without a shield, spend a Bardic Inspiration use (d${bardDie(c)}) to make an Unarmed Strike using Dexterity; roll the die plus Dexterity as bludgeoning damage.`, { uses: "bardic" }),
});

/* ---- Tactics: Combat Tactician makes the inspiration pool Charisma + proficiency ---- */
const bardTacticsPool = c => characterSubclassLevel(c, "Bard", "College of Tactics") >= 3;

/* ---- skills the colleges grant ---- */
const BARD_INV_SKILLS = ["Acrobatics", "Deception", "Investigation", "Performance", "Sleight of Hand", "Stealth"];
const BARD_MOON_SKILLS = ["Animal Handling", "Insight", "Medicine", "Nature", "Perception", "Survival"];
const bardFreeSkills = (c, key, from) => opt3((c.skills || []).filter(s => (!s.p || s[key]) && (!from || from.includes(s.s))).map(s => s.s));
Object.assign(CHOICES, {
  "Bonus Proficiencies (College of Investigation)": { label: "College of Investigation skills (Insight is automatic)", n: c => characterSubclassLevel(c, "Bard", "College of Investigation") >= 3 ? 2 : 0, opts: c => bardFreeSkills(c, "invGranted", BARD_INV_SKILLS) },
  "Bonus Proficiencies (College of Shadows)": { label: "College of Shadows skills (Stealth is automatic)", n: c => characterSubclassLevel(c, "Bard", "College of Shadows") >= 3 ? 2 : 0, opts: c => bardFreeSkills(c, "shadGranted").filter(o => o[0] !== "Stealth") },
  "Primal Lore": { label: "College of the Moon skill", n: c => characterSubclassLevel(c, "Bard", "College of the Moon") >= 3 ? 1 : 0, opts: c => bardFreeSkills(c, "moonGranted", BARD_MOON_SKILLS) },
  "Additional Magical Secrets": { label: "Two spells from any class list", n: c => edOf(c) === "2014" && characterSubclassLevel(c, "Bard", "College of Lore") >= 6 ? 2 : 0,
    opts: c => choiceSpellOptions(c, s => s.l <= (FULL_SLOTS[clsLv(c, "Bard")] || []).length && !s.hb && !s.ref && !s.referenceOnly && !s.rulesSummary && !s.shadow) },
});
function bardSubSkills(c) {
  const grant = (name, flag) => { const s = (c.skills || []).find(x => x.s === name); if (s && !s.p) { s.p = true; s[flag] = true; } };
  const fromChoice = (key, flag, from) => { const ok = new Set(CHOICES[key].opts(c).map(x => x[0])); [...new Set(choiceOf(c, key))].filter(n => ok.has(n) && (!from || from.includes(n))).slice(0, CHOICES[key].n(c)).forEach(n => grant(n, flag)); };
  if (characterSubclassLevel(c, "Bard", "College of Investigation") >= 3) { grant("Insight", "invGranted"); fromChoice("Bonus Proficiencies (College of Investigation)", "invGranted", BARD_INV_SKILLS); }
  if (characterSubclassLevel(c, "Bard", "College of Shadows") >= 3) { grant("Stealth", "shadGranted"); fromChoice("Bonus Proficiencies (College of Shadows)", "shadGranted"); }
  if (characterSubclassLevel(c, "Bard", "College of the Cat") >= 3) { grant("Acrobatics", "catGranted"); grant("Stealth", "catGranted"); }
  if (characterSubclassLevel(c, "Bard", "College of the Moon") >= 3) fromChoice("Primal Lore", "moonGranted", BARD_MOON_SKILLS);
}

/* Magical Secrets (level 10). 2024: prepare from the Bard, Cleric, Druid and Wizard lists, no cap. 2014: two spells from any list at 10, two more at 14 and at 18 (they count as Bard spells), so an off-list spell is offered only while the picks aren't used up. */
const bardSecretsAllowed = lv => (lv >= 10 ? 2 : 0) + (lv >= 14 ? 2 : 0) + (lv >= 18 ? 2 : 0);
function bardSecretsUsed(c, ed) {
  const data = SP.data?.[ed] || [];
  return (c.prepared || []).filter(p => !p.src).filter(p => { const sp = data.find(x => x.n === p.n && x.l === p.l) || data.find(x => x.n === p.n); return sp && (sp.c || []).length && !(sp.c || []).includes("Bard"); }).length;
}
function bardMagicalSecretsList(c, s, ed, k) {
  if (!k || k.cls !== "Bard" || !(k.lv >= 10)) return false;
  if (ed === "2024") return (s.c || []).some(x => ["Cleric", "Druid", "Wizard"].includes(x));
  if (!(s.c || []).length) return false;
  if ((c.prepared || []).some(p => !p.src && p.n === s.n)) return true;
  return bardSecretsUsed(c, ed) < bardSecretsAllowed(k.lv);
}

/* ---- Valor, Skalds, Sincerity, Eloquence and the Moon's cantrip (the second batch) ---- */
const bardCombatInsp = name => ({ kind: "instant", noCost: true, choices: () => [["damage", "Add to weapon damage (after a hit)"], ["defense", "Add to AC (reaction, before the hit is known)"]],
  use: (c, ch) => rollMsg(name, `1d${bardDie(c)}`, ch === "defense" ? "The creature holding your die uses its reaction and adds the roll to its AC against that attack, possibly turning the hit into a miss. The die is used up" : "The creature holding your die adds the roll to the damage it just dealt with a weapon attack. The die is used up") });
Object.assign(ACT, {
  "Combat Inspiration": bardCombatInsp("Combat Inspiration"),
  "Saga of Deeds": bardCombatInsp("Saga of Deeds"),
  "Battle Magic": { kind: "instant", noCost: true, use: c => edOf(c) === "2024" ? "Battle Magic: after casting a spell with a casting time of one action, make one weapon attack as a Bonus Action." : "Battle Magic: when you use your action to cast a Bard spell, you can make one weapon attack as a bonus action." },
  "Song and Strike": { kind: "instant", noCost: true, use: () => "Song and Strike: after casting a bard spell as an action, make one weapon attack as a bonus action." },
  "Extra Attack: swap for a cantrip": { kind: "instant", noCost: true, use: () => "College of Valor: when you take the Attack action you may replace one of your two attacks with casting a Bard cantrip that has a casting time of one action." },
  "Unfailing Inspiration": { kind: "instant", noCost: true, use: () => "Unfailing Inspiration: a creature that used your Bardic Inspiration die and still failed keeps the die; it is not used up." },
  "Lingering Presence": { kind: "instant", noCost: true, use: () => "Lingering Presence: a creature that failed its save against your Enchantment or Illusion spell has disadvantage on later saves to end that spell's effect." },
});
Object.assign(SUB_ABL, {
  "Combat Inspiration": bardAbl("Ally holding your die", c => `The creature adds the die (d${bardDie(c)}) to a weapon damage roll, or uses its reaction to add it to its AC against an attack.`),
  "Saga of Deeds": bardAbl("Ally holding your die", c => `The creature adds the die (d${bardDie(c)}) to a weapon damage roll it just made, or uses its reaction to add it to its AC against an attack.`),
  "Battle Magic": bardAbl("Bonus action", () => "After casting a Bard spell with your action (2024: a spell with a casting time of one action), make one weapon attack."),
  "Song and Strike": bardAbl("Bonus action", () => "After casting a bard spell as an action, make one weapon attack."),
  "Unfailing Inspiration": bardAbl("Passive", () => "An ally keeps your Bardic Inspiration die when the roll still fails."),
  "Lingering Presence": bardAbl("Passive", () => "Disadvantage on later saves against your Enchantment or Illusion spell's lasting effect."),
  "Entourage": bardAbl("Always", () => "Two commoners serve you (charmed by you). They don't join combat or enter obvious danger; you pay for their lifestyle. They leave if mistreated."),
  "Kind-Eyed Smile": bardAbl("Passive", () => "A target of your Enchantment spell stays unaware you affected its mind."),
});
const bardExtraBard = (c, add, ed) => {
  if (ed === "2024" && characterSubclassLevel(c, "Bard", "College of Valor") >= 6) add("Extra Attack: swap for a cantrip", "Attack action", "Replace one of your two attacks with a Bard cantrip that has a casting time of one action.");
};
/* Primal Lore's free Druid cantrip (2024 College of the Moon, level 3), granted in 07g */
CHOICES["Primal Lore cantrip"] = { label: "College of the Moon Druid cantrip (counts as a Bard spell)", n: c => characterSubclassLevel(c, "Bard", "College of the Moon") >= 3 ? 1 : 0,
  opts: c => choiceSpellOptions(c, s => s.l === 0 && (s.c || []).includes("Druid") && !s.hb && !s.ref && !s.referenceOnly && !s.rulesSummary && !s.shadow) };
additionalFeatureChoices["Primal Lore"] = ["Primal Lore cantrip"];

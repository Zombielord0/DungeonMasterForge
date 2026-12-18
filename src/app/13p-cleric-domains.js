/* Cleric domain features added after the 2026-12-17 Cleric QA pass (owner: "fix all").
   13b calls clericDomainResources / clericDomainAbilities from pcResources / pcAbilities; the dialogs are in ACT below.
   Choices (Knowledge and Nature domains) are in CHOICES, their skills in applyCoreSkillChoices (13a), languages in profInfo (12). */
const CLERIC_KNOWLEDGE_SKILLS = ["Arcana", "History", "Nature", "Religion"];
const CLERIC_NATURE_SKILLS = ["Animal Handling", "Nature", "Survival"];
const clericDomainOn = (c, sub) => edOf(c) === "2014" && characterSubclassLevel(c, "Cleric", sub) >= 1;
function clericDomainResources(c, add, m, ed) {
  if (classFeatureLevel(c, "Cleric") >= 10) add("divineIntervention", "Divine Intervention", 1, "long");
  if (ed === "2024" && characterSubclassLevel(c, "Cleric", "Light Domain") >= 17) add("coronaOfLight", "Corona of Light", Math.max(1, m.wis), "long");
}
function clericDomainAbilities(c, add, ed) {
  const sub = n => characterSubclassLevel(c, "Cleric", n);
  if (sub("Light Domain") >= 17)
    add("Corona of Light", ed === "2024" ? "Magic action" : "Action",
      ed === "2024" ? "Shed sunlight for 1 minute: Bright Light 60 ft, Dim Light another 30 ft. Enemies in the Bright Light have Disadvantage on saves against your Radiance of the Dawn and spells that deal Fire or Radiant damage. Dismiss it without an action."
        : "Shed sunlight for 1 minute: bright light 60 ft, dim light another 30 ft. Enemies in the bright light have disadvantage on saves against spells that deal fire or radiant damage. End it early with an action.",
      ed === "2024" ? "coronaOfLight" : null, "Light Domain");
  if (ed === "2014" && sub("Tempest Domain") >= 6)
    add("Thunderbolt Strike", "On lightning damage", "When you deal lightning damage to a Large or smaller creature, you can push it up to 10 feet away from you.", null, "Tempest Domain");
  if (ed === "2014" && sub("Tempest Domain") >= 17)
    add("Stormborn", "Outdoors", "Your flying speed equals your current walking speed while you are neither indoors nor underground. Turn it on while that is true.", null, "Tempest Domain");
  if (ed === "2014" && sub("Nature Domain") >= 17)
    add("Master of Nature", "Bonus action", "On your turn, give verbal commands to creatures still charmed by your Channel Divinity: Charm Animals and Plants. Specify what each does on its next turn.", null, "Nature Domain");
  if (ed === "2014" && sub("Trickery Domain") >= 17)
    add("Improved Duplicity", "With Invoke Duplicity", "Invoke Duplicity can create up to four doubles instead of one. On your turn, one bonus action moves any number of them up to 30 feet each, within 120 feet of you.", null, "Trickery Domain");
  if (ed === "2024" && sub("Trickery Domain") >= 6)
    add("Trickster's Transposition", "With Invoke Duplicity", "As part of the Bonus Action that creates or moves your Invoke Duplicity image, you can teleport, swapping places with it.", null, "Trickery Domain");
  if (ed === "2024" && sub("Trickery Domain") >= 17)
    add("Improved Duplicity", "With Invoke Duplicity", "You and your allies have Advantage on attack rolls against a creature within 5 feet of the image. When the image ends, you or one creature you choose within 5 feet of it regains Hit Points equal to your Cleric level.", null, "Trickery Domain");
  if (ed === "2014" && sub("Light Domain") >= 6)
    add("Improved Flare", "With Warding Flare", "You can also use Warding Flare when a creature you can see within 30 feet attacks another creature (the distance is to the attacker).", null, "Light Domain");
  if (ed === "2024" && sub("Light Domain") >= 6)
    add("Improved Warding Flare", "With Warding Flare", "When you use Warding Flare, the attack's target gains Temporary Hit Points equal to 2d6 + your Wisdom modifier. Warding Flare also comes back on a Short Rest.", null, "Light Domain");
}
/* Corona of Light, Stormborn, Master of Nature and Thunderbolt Strike are listed once by their feature (they have ACT entries) and once above:
   keep one of each, the one that carries a resource. */
function clericDedupeAbilities(A) {
  const names = new Set(["Corona of Light", "Stormborn", "Master of Nature", "Thunderbolt Strike"]), seen = new Map(), out = [];
  for (const a of A) {
    if (!names.has(a.name)) { out.push(a); continue; }
    const i = seen.get(a.name);
    if (i === undefined) { seen.set(a.name, out.length); out.push(a); } else if (!out[i].res && a.res) out[i] = a;
  }
  return out;
}
/* Divine Intervention: the 2014 percentile roll, and the 2024 spell pick */
const CLERIC_DI_2024 = ACT["Divine Intervention"];
ACT["Divine Intervention"] = {
  ...CLERIC_DI_2024,
  choices: c => edOf(c) === "2014" ? [["roll", "Ask for aid (roll d100)"]] : CLERIC_DI_2024.choices(c),
  use: (c, ch) => {
    if (edOf(c) !== "2014") return CLERIC_DI_2024.use(c, ch);
    const u = pcResources(c).find(r => r.key === "divineIntervention");
    if (!u || !resLeft(c, u) || (+c.divineInterventionCooldown || 0) > 0) return "Divine Intervention isn't available: wait for a Long Rest, or for the 7 days after a success to pass.";
    const lv = classFeatureLevel(c, "Cleric");
    c.used = c.used || {}; c.used.divineIntervention = 1;
    if (lv >= 20) { c.divineInterventionCooldown = 7; return { msg: "Divine Intervention: it works automatically. Describe the help you ask for; the DM chooses the effect. You can't use it again for 7 days." }; }
    const d = rollDice("1d100").total;
    if (d <= lv) { c.divineInterventionCooldown = 7; return { msg: `Divine Intervention: rolled ${d} (needs ${lv} or less). Your deity intervenes; the DM chooses the effect. You can't use it again for 7 days.` }; }
    return { msg: `Divine Intervention: rolled ${d} (needs ${lv} or less). Nothing happens. You can try again after a Long Rest.` };
  }
};
/* Warding Flare: the improved forms (2014 Improved Flare, 2024 Improved Warding Flare temporary hit points) */
ACT["Warding Flare"] = { ...ACT["Warding Flare"], use: c => {
  const lv = characterSubclassLevel(c, "Cleric", "Light Domain"), wis = c.mods.wis;
  if (edOf(c) === "2024" && lv >= 6) { const t = rollDice("2d6").total + wis; return { msg: `Warding Flare: impose Disadvantage on that attack roll. The attack's target gains ${t} Temporary Hit Points (2d6 + WIS).` }; }
  return "Warding Flare: impose disadvantage on that attack roll." + (edOf(c) === "2014" && lv >= 6 ? " Improved Flare: it also works when the attacker targets another creature, if you can see the attacker within 30 feet." : "");
} };
Object.assign(ACT, {
  "Corona of Light": { kind: "toggle", fx: c => ({ notes: [edOf(c) === "2024" ? "Corona of Light: Bright Light 60 ft and Dim Light 30 ft more; enemies in the Bright Light have Disadvantage on saves against your Radiance of the Dawn and Fire or Radiant spells." : "Corona of Light: bright light 60 ft and dim light 30 ft more; enemies in the bright light have disadvantage on saves against your fire or radiant spells."] }) },
  "Stormborn": { kind: "toggle", noCost: true, fx: () => ({ fly: "speed", notes: ["Stormborn: flying speed equal to your walking speed while outdoors."] }) },
  "Master of Nature": { kind: "instant", noCost: true, use: () => "Master of Nature: command creatures still charmed by your Charm Animals and Plants. Say what each does on its next turn." },
  "Thunderbolt Strike": { kind: "instant", noCost: true, use: () => "Thunderbolt Strike: push the Large or smaller creature that took your lightning damage up to 10 feet away." }
});
/* Invoke Duplicity: say what the improved forms add */
for (const key of ["Channel Divinity: Invoke Duplicity", "Invoke Duplicity"]) {
  const base = ACT[key];
  ACT[key] = { ...base, fx: (c, ch) => {
    const x = base.fx(c, ch) || {}, lv = characterSubclassLevel(c, "Cleric", "Trickery Domain");
    const notes = [...(x.notes || [])];
    if (lv >= 17) notes.push(edOf(c) === "2024" ? "Improved Duplicity: you and your allies have Advantage on attacks against a creature within 5 ft of the image; when it ends, you or a creature within 5 ft of it regains HP equal to your Cleric level." : "Improved Duplicity: up to four doubles; one bonus action moves any of them 30 ft.");
    if (lv >= 6 && edOf(c) === "2024") notes.push("Trickster's Transposition: swap places with the image when you create or move it.");
    return { ...x, notes };
  } };
}
/* Blessings of Knowledge (2014 Knowledge Domain) and Acolyte of Nature (2014 Nature Domain) */
Object.assign(CHOICES, {
  "Knowledge Languages": { label: "Blessings of Knowledge: two languages", n: c => clericDomainOn(c, "Knowledge Domain") ? 2 : 0, opts: () => opt3(FEATURE_CHOICE_LANGUAGES.filter(l => l !== "Common")) },
  "Knowledge Skills": { label: "Blessings of Knowledge: two skills (proficiency, doubled)", n: c => clericDomainOn(c, "Knowledge Domain") ? 2 : 0, opts: () => opt3(CLERIC_KNOWLEDGE_SKILLS) },
  "Nature Skill": { label: "Acolyte of Nature: skill proficiency", n: c => clericDomainOn(c, "Nature Domain") ? 1 : 0, opts: () => opt3(CLERIC_NATURE_SKILLS) },
  "Acolyte of Nature Cantrip": { label: "Acolyte of Nature: Druid cantrip", n: c => clericDomainOn(c, "Nature Domain") ? 1 : 0, opts: c => choiceSpellOptions(c, s => s.l === 0 && s.c.includes("Druid") && !s.hb && !s.referenceOnly && !s.rulesSummary) }
});
additionalFeatureChoices["Blessings of Knowledge"] = ["Knowledge Languages", "Knowledge Skills"];
additionalFeatureChoices["Acolyte of Nature"] = ["Nature Skill", "Acolyte of Nature Cantrip"];
function clericDomainSkills(c) {
  const skills = c.skills || [], pick = key => [...new Set(choiceOf(c, key))].filter(n => CHOICES[key].opts(c).some(([id]) => id === n));
  if (clericDomainOn(c, "Knowledge Domain"))
    for (const name of pick("Knowledge Skills").slice(0, 2)) { const s = skills.find(x => x.s === name); if (!s) continue; if (!s.p) { s.p = true; s.domainGranted = true; } if (!s.x) { s.x = true; s.domainExpert = true; } }
  if (clericDomainOn(c, "Nature Domain")) { const s = skills.find(x => x.s === pick("Nature Skill")[0]); if (s && !s.p) { s.p = true; s.domainGranted = true; } }
}
function clericKnowledgeLanguages(c) { return clericDomainOn(c, "Knowledge Domain") ? [...new Set(choiceOf(c, "Knowledge Languages"))].slice(0, 2) : []; }

/* ---------- Batch 2: the book domains (Xanathar's Forge and Grave, Tasha's Order, Peace and Twilight, SCAG Arcana, DMG Death) ---------- */
const clericWisUses = c => Math.max(1, c.mods.wis);
const clericHeavyArmor = c => (c.inv || []).some(i => i.eq && (+i.qty || 0) > 0 && (a => a && /^(plate|splint|chain mail|ring mail)/i.test(a.n || ""))(eqArmorOf(i, edOf(c))));
/* the Destroy Undead / Arcane Abjuration challenge rating limit by Cleric level */
const clericCrLimit = lv => lv >= 17 ? 4 : lv >= 14 ? 3 : lv >= 11 ? 2 : lv >= 8 ? 1 : lv >= 5 ? "1/2" : null;
Object.assign(SUB_ABL, {
  "Eyes of the Grave": { book: true, when: "Action", res: ["Eyes of the Grave", clericWisUses, "long"] },
  "Eyes of Night": { book: true, when: "Action", res: ["Eyes of Night", () => 1, "long"] },
  "Embodiment of the Law": { book: true, when: "When you cast an Enchantment spell", res: ["Embodiment of the Law", clericWisUses, "long"] },
  "Voice of Authority": { book: true, when: "When you cast a spell on an ally with a slot" },
  "Vigilant Blessing": { book: true, when: "Action" },
  "Protective Bond": { book: true, when: "Reaction" },
  "Circle of Mortality": { book: true, when: "When you heal a creature at 0 HP" },
  "Reaper": { book: true, when: "When you cast a necromancy cantrip" },
  "Improved Reaper": { book: true, when: "When you cast a necromancy spell" },
  "Keeper of Souls": { book: true, when: "When an enemy dies within 60 ft" }
});
const clericDc = c => 8 + c.prof + c.mods.wis;
Object.assign(ACT, {
  "Channel Divinity: Artisan's Blessing": { kind: "instant", noCost: true, use: () => "Artisan's Blessing: in a 1-hour ritual, create one nonmagical item that is made of metal (a simple or martial weapon, a suit of armor, tools or an adventuring item), worth no more than 100 gp. It appears in an unoccupied space within 60 ft." },
  "Channel Divinity: Path to the Grave": { kind: "instant", noCost: true, use: () => "Path to the Grave: choose a creature you can see within 30 ft. The next attack against it, from you or an ally, treats it as vulnerable to all of that attack's damage. It ends at the start of your next turn." },
  "Channel Divinity: Order's Demand": { kind: "instant", noCost: true, use: c => `Order's Demand: creatures of your choice within 30 ft make a WIS save (DC ${clericDc(c)}) or are charmed by you until the end of your next turn. A creature charmed this way drops whatever it is holding.` },
  "Channel Divinity: Balm of Peace": { kind: "instant", noCost: true, use: c => `Balm of Peace: move up to your speed without provoking opportunity attacks. Each creature you pass within 5 ft of regains 2d6 + ${c.mods.wis} hit points (2d6 + your WIS modifier).` },
  "Channel Divinity: Twilight Sanctuary": { kind: "instant", noCost: true, use: c => `Twilight Sanctuary: a 30-ft sphere of dim light centered on you for 1 minute. When a creature (you included) ends its turn in it, you choose: it gains 1d6 + ${clsLv(c, "Cleric")} temporary hit points, or one charm or fright effect on it ends.` },
  "Channel Divinity: Arcane Abjuration": { kind: "instant", noCost: true, use: c => { const cr = clericCrLimit(clsLv(c, "Cleric")); return `Arcane Abjuration: a celestial, elemental, fey or fiend within 30 ft makes a WIS save (DC ${clericDc(c)}) or is turned for 1 minute. ${cr ? `One of challenge rating ${cr} or lower that fails the save is banished to its home plane instead (it stays there if it is not native here).` : "At level 5 it can banish low-CR creatures instead."}`; } },
  "Channel Divinity: Touch of Death": { kind: "instant", noCost: true, use: c => { const n = 5 + 2 * clsLv(c, "Cleric"); return { title: "Touch of Death", msg: `Touch of Death: when you hit a creature with a melee attack, deal an extra ${n} necrotic damage (5 + 2 x Cleric level).` }; } },
  "Eyes of the Grave": { kind: "instant", noCost: true, use: c => "Eyes of the Grave: until the end of your next turn you know the location of every undead within 60 ft that isn't behind total cover (it doesn't find constructs or those hidden from divination)." },
  "Eyes of Night": { kind: "instant", noCost: true, use: () => "Eyes of Night: you have darkvision to 300 ft. As an action, you can share it with a number of willing creatures within 10 ft of you equal to your Wisdom modifier (min. 1) for 1 hour. You can use it again after a Long Rest, or by spending a spell slot of any level." },
  "Vigilant Blessing": { kind: "instant", noCost: true, use: () => "Vigilant Blessing: touch a creature (not yourself). It has advantage on its next initiative roll. This ends if you use it on someone else." },
  "Voice of Authority": { kind: "instant", noCost: true, use: () => "Voice of Authority: when you cast a spell with a slot that targets an ally (not yourself), that ally can use its reaction right after to make one weapon attack against a creature of your choice you can see." },
  "Protective Bond": { kind: "instant", noCost: true, use: () => "Protective Bond: when a creature affected by your Emboldening Bond is about to take damage, a second affected creature within 30 ft of it can use its reaction to teleport to an unoccupied space within 5 ft of the first. The second creature then takes all that damage instead." },
  "Embodiment of the Law": { kind: "instant", noCost: true, use: () => "Embodiment of the Law: cast an Enchantment spell (1st level or higher) that normally takes 1 action as a bonus action instead." },
  "Circle of Mortality": { kind: "instant", noCost: true, use: () => "Circle of Mortality: when you restore HP to a creature at 0 HP with a spell, it regains the maximum number of HP the spell's dice can give." },
  "Reaper": { kind: "instant", noCost: true, use: () => "Reaper: a necromancy cantrip that targets one creature can instead target two creatures within 5 ft of each other." },
  "Improved Reaper": { kind: "instant", noCost: true, use: () => "Improved Reaper: a 1st to 5th-level necromancy spell that targets one creature can also target a second creature within 5 ft of the first." },
  "Keeper of Souls": { kind: "instant", noCost: true, use: () => "Keeper of Souls: once per round, when an enemy you can see dies within 60 ft, you or an ally of your choice within 60 ft regains hit points equal to the number of Hit Dice of the enemy that died." },
});
/* passive effects of the book domains, read by pcFx */
function clericDomainFx(c, F) {
  if (edOf(c) !== "2014" && !(c.feats || []).some(f => f.bookSub)) return;
  const lv = sub => characterSubclassLevel(c, "Cleric", sub);
  if (lv("Forge Domain") >= 6) {
    F.res.add("fire");
    F.notes.push("Soul of the Forge: resistance to fire damage; +1 AC while wearing heavy armor.");
    if (clericHeavyArmor(c)) F.ac.push([1, "Soul of the Forge"]);
  }
  if (lv("Forge Domain") >= 17) {
    F.res.add("fire");
    F.notes.push("Saint of Forge and Fire: immune to fire damage (shown as resistance below; treat fire damage as 0); resistance to nonmagical bludgeoning, piercing and slashing damage while in heavy armor (the sheet applies it to all such damage; ignore it for magical weapons).");
    if (clericHeavyArmor(c)) for (const t of ["bludgeoning", "piercing", "slashing"]) F.res.add(t);
  }
  if (lv("Death Domain") >= 6) F.notes.push("Inescapable Destruction: necrotic damage from your Cleric spells and Channel Divinity ignores resistance to necrotic damage.");
}

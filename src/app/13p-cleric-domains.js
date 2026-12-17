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

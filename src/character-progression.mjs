// Shared by the character app and the campaign API.
// Gestalt Campaign Rules 2024, §§1–8, 14 and 16.
export const GESTALT_RULES_VERSION = 1;
export const DEFAULT_GESTALT_VARIANT = "balanced";
export const GESTALT_VARIANTS = Object.freeze({
  restrained: Object.freeze({
    startingSaves: "two", classSkills: "higher", overlappingFeats: "one",
    standardSlots: "higher", pactSlots: "limited-with-spellcasting", baseAttunement: 3,
  }),
  balanced: Object.freeze({
    startingSaves: "two", classSkills: "higher-plus-one", overlappingFeats: "one",
    standardSlots: "higher", pactSlots: "full", baseAttunement: 3,
  }),
  heroic: Object.freeze({
    startingSaves: "combined", classSkills: "combined", overlappingFeats: "both",
    standardSlots: "separate", pactSlots: "full", baseAttunement: 4,
  }),
});

// The 12 core classes and the Artificer (owner's request, 2026-12-01; the Forge's 2024 Artificer data).
const coreClasses = new Set([
  "Artificer", "Barbarian", "Bard", "Cleric", "Druid", "Fighter", "Monk", "Paladin",
  "Ranger", "Rogue", "Sorcerer", "Warlock", "Wizard",
]);
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const isLevel = level => Number.isInteger(level) && level >= 1 && level <= 20;
const isId = value => typeof value === "string" && value.length > 0 && value === value.trim();

// ---- Phase 12: homebrew classes in a Gestalt track (12.9–12.14) ----
// A track may hold a homebrew class the DM made. The record carries a copy of that class's rules (gestaltClasses:
// { name: def }), so the server and other devices check it without the homebrew list. registerClassDefs: the browser's
// own homebrew classes, used when no record is in scope (the builder). withClassDefs: a record's copy, while checking it.
// Gestalt is 2024 only, so every Gestalt class takes its subclass at level 3 (§5: additional classes are adapted).
export const GESTALT_CASTER_KINDS = Object.freeze(["none", "full", "half", "pact"]);
const CLASS_NAME = /^[^\u0000-\u001f<>"`|]{1,60}$/;
let recordDefs = null, registeredDefs = {};
const defOf = cls => (recordDefs && Object.hasOwn(recordDefs, cls) ? recordDefs[cls] : null) || (Object.hasOwn(registeredDefs, cls) ? registeredDefs[cls] : null);
export function withClassDefs(character, fn) {
  const before = recordDefs;
  recordDefs = isRecord(character?.gestaltClasses) ? character.gestaltClasses : null;
  try { return fn(); } finally { recordDefs = before; }
}
const strList = (v, n) => Array.isArray(v) && v.length <= n && v.every(t => typeof t === "string" && t.length <= 80 && CLASS_NAME.test(t));
export function classDefError(name, def) {
  if (typeof name !== "string" || !CLASS_NAME.test(name) || name !== name.trim() || coreClasses.has(name) || name in Object.prototype || name === "__proto__" || name === "default") return "A homebrew class needs a plain name.";
  if (!isRecord(def)) return `${name}'s Gestalt rules are missing.`;
  if (![6, 8, 10, 12].includes(def.hd)) return `${name}'s Hit Die must be a d6, d8, d10 or d12.`;
  if (!Array.isArray(def.saves) || def.saves.length !== 2 || new Set(def.saves).size !== 2 || !def.saves.every(a => ABILITIES.includes(a))) return `${name} needs two different saving throws.`;
  if (!Array.isArray(def.prereq) || def.prereq.length > 2 || !def.prereq.every(g => Array.isArray(g) && g.length >= 1 && g.length <= 3 && g.every(a => ABILITIES.includes(a)))) return `${name}'s prerequisites are malformed.`;
  if (!GESTALT_CASTER_KINDS.includes(def.caster)) return `${name}'s spellcasting must be none, full, half or Pact Magic.`;
  const T = def.training;
  if (!isRecord(T) || !strList(T.armor, 4) || !strList(T.weapons, 4) || !strList(T.tools, 6)) return `${name}'s training is malformed.`;
  if (!Array.isArray(def.featLevels) || def.featLevels.length > 10 || new Set(def.featLevels).size !== def.featLevels.length || !def.featLevels.every(isLevel)) return `${name}'s feat levels are malformed.`;
  return "";
}
// A homebrew class entry (the Homebrew tab's record, as stored in the campaign) -> its Gestalt rules. The browser and
// the campaign server both use it, so a player's copy can be compared with the DM's class (Phase 12 security review).
const ARMOR_NAMES = { light: "Light", medium: "Medium", heavy: "Heavy", shield: "Shields" };
const textList = (text, n) => String(text || "").slice(0, 300).split(/[,;]/).map(t => t.replace(/[\u0000-\u001f<>"`|]/g, "").trim().slice(0, 80)).filter(Boolean).slice(0, n);
export function classDefFromHomebrew(x) {
  if (!isRecord(x) || x.kind !== "class" || x.book) return null;
  const ab = a => ABILITIES.includes(a);
  const pri = Array.isArray(x.pri) ? x.pri.filter(ab) : [];
  const asi = (Array.isArray(x.asi) ? x.asi : [4, 8, 12, 16, 19]).map(Number).filter(l => Number.isInteger(l) && l >= 1 && l <= 20);
  return {
    hd: [6, 8, 10, 12].includes(+x.hd) ? +x.hd : 8,
    saves: (Array.isArray(x.saves) ? x.saves.filter(ab) : []).slice(0, 2),
    prereq: [[pri[0] || "str"]],
    caster: ["full", "half", "pact"].includes(x.cast) ? x.cast : "none",
    training: { armor: [...new Set((Array.isArray(x.armor) ? x.armor : []).map(k => ARMOR_NAMES[k]).filter(Boolean))].slice(0, 4), weapons: textList(x.weapons, 4), tools: textList(x.tools, 6) },
    featLevels: [...new Set(asi)].sort((a, b) => a - b).slice(0, 10),
  };
}
const canonDef = d => JSON.stringify([d?.hd, d?.saves, d?.prereq, d?.caster, d?.training?.armor, d?.training?.weapons, d?.training?.tools, d?.featLevels]);
export const sameClassDef = (a, b) => canonDef(a) === canonDef(b);
// Only well-formed entries are kept.
export function registerClassDefs(map) {
  registeredDefs = Object.fromEntries(Object.entries(isRecord(map) ? map : {}).filter(([k, v]) => !classDefError(k, v)));
}
export const isTrackClass = cls => coreClasses.has(cls) || !!defOf(cls);
export const isCoreClass = cls => coreClasses.has(cls);
export const gestaltClassDef = cls => defOf(cls);
// The record's copies: one for each track class that isn't a core class, and nothing else.
function gestaltClassesError(character) {
  const defs = character.gestaltClasses, extra = character.classTracks.flatMap(t => t.classes.map(e => e.classId)).filter(k => !coreClasses.has(k));
  if (defs === undefined) return extra.length ? `Add ${extra[0]}'s Gestalt rules.` : "";
  if (!isRecord(defs) || Object.keys(defs).length > 2 * MAX_TRACK_CLASSES) return "Homebrew class rules are malformed.";
  for (const [k, v] of Object.entries(defs)) { if (!extra.includes(k)) return "Homebrew class rules must belong to a track."; const e = classDefError(k, v); if (e) return e; }
  for (const k of extra) if (!Object.hasOwn(defs, k)) return `Add ${k}'s Gestalt rules.`;
  return "";
}

export const isGestalt = character => character?.ruleset === "gestalt";

export function gestaltRecordError(character) {
  return withClassDefs(character, () => recordError(character));
}
function recordError(character) {
  return gestaltTracksError(character) || (isGestalt(character) && character.gestaltBuild !== undefined ? gestaltBuildError(character) : "") ||
    (isGestalt(character) ? gestaltPlayError(character) : "");
}
// The record's identity, level and class tracks, without the build: what class levels depend on.
export function gestaltTracksError(character) {
  return withClassDefs(character, () => tracksError(character));
}
function tracksError(character) {
  if (!isGestalt(character)) return "";
  if (character.ed !== "2024") return "Gestalt requires the 2024 rules.";
  if (character.rulesVersion !== GESTALT_RULES_VERSION) return "This Gestalt rules version is unsupported.";
  if (typeof character.gestaltVariant !== "string" || !Object.hasOwn(GESTALT_VARIANTS, character.gestaltVariant)) {
    return "Choose a supported Gestalt variant.";
  }
  if (!isId(character.id)) return "A Gestalt character needs an id.";
  if (!isLevel(character.characterLevel)) return "Choose a Gestalt character level from 1 to 20.";
  for (const field of ["level", "totalLevel"]) {
    if (character[field] !== undefined && character[field] !== character.characterLevel) {
      return "Gestalt character levels must agree.";
    }
  }
  const options = character.gestaltOptions;
  if (options !== undefined &&
      (!isRecord(options) || (Object.hasOwn(options, "allowMulticlassing") && typeof options.allowMulticlassing !== "boolean"))) {
    return "Gestalt multiclassing must be on or off.";
  }
  const multi = options?.allowMulticlassing === true;
  if (character.multi !== undefined && (!Array.isArray(character.multi) || character.multi.length)) {
    return "Gestalt class levels must be stored in their tracks.";
  }

  const tracks = character.classTracks;
  if (!Array.isArray(tracks) || tracks.length !== 2 ||
      !tracks.some(track => track?.id === "A") || !tracks.some(track => track?.id === "B")) {
    return "A Gestalt character needs two class tracks, A and B.";
  }
  const selected = new Set();
  for (const track of tracks) {
    /* §16.1 (Phase 13): with the DM's permission a track holds several classes, whose levels add up to the character level */
    if (!Array.isArray(track.classes) || track.classes.length < 1 || track.classes.length > (multi ? MAX_TRACK_CLASSES : 1)) {
      return multi ? `Each Gestalt track needs one to ${MAX_TRACK_CLASSES} classes.` : "Each Gestalt track needs exactly one class.";
    }
    let sum = 0;
    for (const entry of track.classes) {
      const { classId, level, subclassId } = isRecord(entry) ? entry : {};
      if (!isTrackClass(classId)) return "Choose a supported class for each Gestalt track.";
      if (selected.has(classId)) return "Choose two different Gestalt classes."; /* §16.1: never on both tracks, nor twice */
      if (!isLevel(level)) return "Both Gestalt tracks must match the character level.";
      if (level >= 3 ? !isId(subclassId) : subclassId != null) {
        return "Each Gestalt track needs a subclass starting at level 3.";
      }
      selected.add(classId); sum += level;
    }
    if (sum !== character.characterLevel) return "Both Gestalt tracks must match the character level.";
  }
  /* edition | source | class | name: the class must be the track's own (the sheet finds a subclass by the track's class
     and its name, so a different class here would slip past the DM's rules; security review) */
  for (const { classId, level, subclassId } of tracks.flatMap(t => t.classes)) {
    if (level >= 3) { const [ed, src, cls, ...name] = subclassId.split("|"); if (ed !== "2024" || !src || cls !== classId || !name.join("|")) return "A Gestalt subclass must belong to its track's class."; }
  }
  /* §16.1: which class advanced on each track at each character level (Hit Dice, feats; owner, 2026-12-02) */
  const hist = character.gestaltLevels, several = tracks.some(t => t.classes.length > 1);
  if (hist !== undefined || several) {
    if (!Array.isArray(hist) || hist.length !== character.characterLevel || !hist.every(l => isRecord(l) && typeof l.A === "string" && typeof l.B === "string")) {
      return "Record which class advanced on each track at every level.";
    }
    for (const t of tracks) {
      if (hist[0][t.id] !== t.classes[0].classId) return "Each track starts with its first class at level 1.";
      for (const e of t.classes) if (hist.filter(l => l[t.id] === e.classId).length !== e.level) return "The level history doesn't match the class levels.";
    }
  }
  const defsError = gestaltClassesError(character);
  if (defsError) return defsError;
  if ([...selected].filter(k => casterKind(k) === "pact").length > 1) return "Two Pact Magic classes can't be combined.";
  return "";
}

export function characterLevel(character) {
  if (isGestalt(character)) {
    return gestaltTracksError(character) ? 0 : character.characterLevel;
  }
  return (character.level || 0) + (character.multi || []).reduce((sum, entry) => sum + (+entry.lv || 0), 0);
}

export function classLevel(character, classId) {
  if (!character) return 0;
  if (isGestalt(character)) {
    if (gestaltTracksError(character)) return 0;
    return character.classTracks.flatMap(t => t.classes).find(e => e.classId === classId)?.level ?? 0;
  }
  if (character.cls === classId) return character.level;
  return (character.multi || []).find(entry => entry.cls === classId)?.lv || 0;
}

// ---- Phase 13: multiclassing inside a track (§16.1), with the DM's permission ----
export const MAX_TRACK_CLASSES = 4;
// Every class on the character, with its track: [{ track, classId, level, subclassId }], each track's starting class first.
export function gestaltClassList(character) {
  const tracks = Array.isArray(character?.classTracks) ? character.classTracks : [];
  return ["A", "B"].flatMap(id => (tracks.find(t => t?.id === id)?.classes || []).map(e => ({ ...e, track: id })));
}
export const isGestaltMulticlass = character => (character?.classTracks || []).some(t => Array.isArray(t?.classes) && t.classes.length > 1);
// The class that advanced on each track at each level: [{ A, B }] (gestaltLevels, or each track's one class every level).
export function gestaltLevelHistory(character) {
  if (Array.isArray(character?.gestaltLevels)) return character.gestaltLevels;
  const [a, b] = ["A", "B"].map(id => character.classTracks.find(t => t.id === id).classes[0].classId);
  return Array.from({ length: character.characterLevel }, () => ({ A: a, B: b }));
}
// §2 with §16.1: a level's Hit Die is the larger of the two classes that advanced at that level (owner, 2026-12-02).
export const levelHitDice = character => withClassDefs(character, () => gestaltLevelHistory(character).map(l => Math.max(hitDieOf(l.A), hitDieOf(l.B))));
// 2024 multiclassing: the training a class gives when it isn't a starting class (skills are chosen on the sheet).
export const GESTALT_MULTICLASS_TRAINING = Object.freeze({
  Artificer: { armor: ["Light", "Medium", "Shields"], weapons: [], tools: ["Thieves' tools", "Tinker's tools"] },
  Barbarian: { armor: ["Shields"], weapons: ["Martial"], tools: [] },
  Bard: { armor: ["Light"], weapons: [], tools: ["One musical instrument of your choice"] },
  Cleric: { armor: ["Light", "Medium", "Shields"], weapons: [], tools: [] },
  Druid: { armor: ["Light", "Shields"], weapons: [], tools: [] },
  Fighter: { armor: ["Light", "Medium", "Shields"], weapons: ["Martial"], tools: [] },
  Monk: { armor: [], weapons: [], tools: [] },
  Paladin: { armor: ["Light", "Medium", "Shields"], weapons: ["Martial"], tools: [] },
  Ranger: { armor: ["Light", "Medium", "Shields"], weapons: ["Martial"], tools: [] },
  Rogue: { armor: ["Light"], weapons: [], tools: ["Thieves' tools"] },
  Sorcerer: { armor: [], weapons: [], tools: [] },
  Warlock: { armor: ["Light"], weapons: [], tools: [] },
  Wizard: { armor: [], weapons: [], tools: [] },
});
// …and one skill of the class's list from a Bard, Ranger or Rogue taken later.
export const GESTALT_MULTICLASS_SKILL = Object.freeze(["Bard", "Ranger", "Rogue"]);
// §6 with §16.1: each class gives feats at its own class levels; two at the same character level are one (two in Heroic).
export function gestaltFeatOpportunities(character) {
  const both = GESTALT_VARIANTS[character.gestaltVariant]?.overlappingFeats === "both", seen = {}, out = [];
  gestaltLevelHistory(character).forEach((l, i) => {
    const classes = [];
    for (const id of ["A", "B"]) { const k = l[id]; seen[k] = (seen[k] || 0) + 1; if (featLevelsOf(k).includes(seen[k])) classes.push(k); }
    if (classes.length) out.push({ level: i + 1, slots: both ? classes.length : 1, classes });
  });
  return out;
}

// ---- Phase 2: the Gestalt build (Forge Character), §§1.1, 1.3, 1.5, 3.2, 3.3 and 16 ----
export const GESTALT_CORE_CLASSES = Object.freeze([...coreClasses]);
export const ABILITIES = Object.freeze(["str", "dex", "con", "int", "wis", "cha"]);
// §1.1: the normal multiclass prerequisites (13 in each listed ability; inner lists are "or").
export const GESTALT_PREREQUISITES = Object.freeze({
  Artificer: [["int"]], Barbarian: [["str"]], Bard: [["cha"]], Cleric: [["wis"]], Druid: [["wis"]], Fighter: [["str", "dex"]],
  Monk: [["dex"], ["wis"]], Paladin: [["str"], ["cha"]], Ranger: [["dex"], ["wis"]], Rogue: [["dex"]],
  Sorcerer: [["cha"]], Warlock: [["cha"]], Wizard: [["int"]],
});
// Starting saving throw proficiencies of the 2024 classes.
export const GESTALT_CLASS_SAVES = Object.freeze({
  Artificer: ["con", "int"], Barbarian: ["str", "con"], Bard: ["dex", "cha"], Cleric: ["wis", "cha"], Druid: ["int", "wis"],
  Fighter: ["str", "con"], Monk: ["str", "dex"], Paladin: ["wis", "cha"], Ranger: ["str", "dex"],
  Rogue: ["dex", "int"], Sorcerer: ["con", "cha"], Warlock: ["wis", "cha"], Wizard: ["int", "wis"],
});
// §3.2: one save from each group, only from the two classes' own saves (owner, 2026-12-01).
export const SAVE_GROUPS = Object.freeze([Object.freeze(["dex", "con", "wis"]), Object.freeze(["str", "int", "cha"])]);
// §1.3: one shared set of scores.
export const ABILITY_METHODS = Object.freeze({
  "standard-array": { label: "Standard array", array: [15, 14, 13, 12, 10, 8] },
  "enhanced-array": { label: "Enhanced array", array: [16, 15, 14, 13, 10, 8] },
  "point-buy-27": { label: "27-point buy", budget: 27 },
  "point-buy-32": { label: "32-point buy (recommended)", budget: 32 },
  "rolled": { label: "Roll 4d6, drop lowest" },
  "manual": { label: "Enter manually" },
});
const POINT_COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const SKILLS = Object.freeze([
  "Acrobatics", "Animal Handling", "Arcana", "Athletics", "Deception", "History", "Insight", "Intimidation",
  "Investigation", "Medicine", "Nature", "Perception", "Performance", "Persuasion", "Religion",
  "Sleight of Hand", "Stealth", "Survival",
]);

export const pointBuyCost = base => ABILITIES.reduce((sum, a) => sum + (POINT_COST[base?.[a]] ?? Infinity), 0);

const own = (table, k) => Object.hasOwn(table, k) ? table[k] : undefined;
const prereqOf = cls => own(GESTALT_PREREQUISITES, cls) || defOf(cls)?.prereq || [];
export const classSavesOf = cls => own(GESTALT_CLASS_SAVES, cls) || defOf(cls)?.saves || [];
export function meetsPrerequisites(classId, scores) {
  return prereqOf(classId).every(group => group.some(a => (scores?.[a] ?? 0) >= 13));
}
export const prerequisiteText = classId =>
  prereqOf(classId).map(group => group.map(a => `${a.toUpperCase()} 13`).join(" or ")).join(" and ");

// §3.2 and §16: what the variant lets the character pick from.
export function saveOptions(variant, classA, classB) {
  const combined = [...new Set([...classSavesOf(classA), ...classSavesOf(classB)])];
  if (GESTALT_VARIANTS[variant]?.startingSaves === "combined") return { combined: ABILITIES.filter(a => combined.includes(a)) };
  /* Restrained and Balanced: one save from each group, only from the saves the two classes give (owner, 2026-12-01) */
  /* two homebrew classes with no save in a group: any save from that group */
  return { groups: SAVE_GROUPS.map(group => group.some(a => combined.includes(a)) ? group.filter(a => combined.includes(a)) : [...group]) };
}
// §3.3 and §16: the number of class skills (not counting background or species skills).
export function classSkillCount(variant, countA, countB) {
  const rule = GESTALT_VARIANTS[variant]?.classSkills;
  if (rule === "combined") return countA + countB;
  return Math.max(countA, countB) + (rule === "higher-plus-one" ? 1 : 0);
}
export function finalScores(abilities) {
  const out = {};
  for (const a of ABILITIES) out[a] = (abilities?.base?.[a] ?? 0) + (abilities?.bonus?.[a] ?? 0);
  return out;
}
const sameValues = (values, array) => JSON.stringify([...values].sort((x, y) => x - y)) === JSON.stringify([...array].sort((x, y) => x - y));

// Checks the parts of a build that don't need the Forge's catalog. The builder also checks
// background abilities, the class skill lists and subclass names against the catalog.
export function gestaltBuildError(character) {
  const build = character.gestaltBuild;
  if (!isRecord(build)) return "A Gestalt build needs its choices.";
  const [classA, classB] = ["A", "B"].map(id => character.classTracks.find(t => t.id === id).classes[0].classId);
  const abilities = build.abilities;
  if (!isRecord(abilities) || !Object.hasOwn(ABILITY_METHODS, abilities.method) ||
      character.gestaltOptions?.abilityScoreMethod !== abilities.method) return "Choose an ability score method.";
  const method = ABILITY_METHODS[abilities.method];
  const base = abilities.base, bonus = abilities.bonus;
  if (!isRecord(base) || !isRecord(bonus) || !ABILITIES.every(a => Number.isInteger(base[a]) && Number.isInteger(bonus[a]))) {
    return "Assign every ability score.";
  }
  const values = ABILITIES.map(a => base[a]);
  if (method.array && !sameValues(values, method.array)) return "Use each array score once.";
  if (method.budget && pointBuyCost(base) > method.budget) return `Spend no more than ${method.budget} points (scores 8 to 15).`;
  if (abilities.method === "rolled" && !values.every(v => v >= 3 && v <= 18)) return "Rolled scores are 3 to 18.";
  if (abilities.method === "manual" && !values.every(v => v >= 3 && v <= 20)) return "Scores entered by hand are 3 to 20.";
  // Kept dice: six rolls of four d6, whose three highest make the six scores.
  if (abilities.rolls !== undefined) {
    const rolls = abilities.rolls, die = d => Number.isInteger(d) && d >= 1 && d <= 6;
    if (abilities.method !== "rolled" || !Array.isArray(rolls) || rolls.length !== 6 ||
        !rolls.every(r => Array.isArray(r) && r.length === 4 && r.every(die)) ||
        !sameValues(rolls.map(r => [...r].sort((x, y) => y - x).slice(0, 3).reduce((s, d) => s + d, 0)), values)) {
      return "The rolled dice don't match the scores.";
    }
  }
  const ups = ABILITIES.map(a => bonus[a]).filter(v => v !== 0).sort();
  if (!ABILITIES.every(a => bonus[a] >= 0 && bonus[a] <= 2) || !(sameValues(ups, [1, 2]) || sameValues(ups, [1, 1, 1]))) {
    return "Background increases are +2 and +1, or +1 to three scores.";
  }
  const scores = finalScores(abilities), all = gestaltClassList(character);
  for (const { classId: cls } of all) {
    if (!meetsPrerequisites(cls, scores)) return `${cls} needs ${prerequisiteText(cls)}.`;
  }
  const saves = build.saves, options = saveOptions(character.gestaltVariant, classA, classB);
  if (!Array.isArray(saves) || new Set(saves).size !== saves.length) return "Choose the saving throws.";
  if (options.combined) {
    if (!sameValues(saves.map(a => ABILITIES.indexOf(a)), options.combined.map(a => ABILITIES.indexOf(a)))) return "Heroic characters keep both classes' saves.";
  } else if (saves.length !== 2 || !options.groups.every(group => saves.filter(a => group.includes(a)).length === 1)) {
    return "Choose one save from DEX, CON or WIS and one from STR, INT or CHA, from the saves your classes give.";
  }
  const skills = build.skills;
  if (!Array.isArray(skills) || new Set(skills).size !== skills.length || !skills.every(s => SKILLS.includes(s))) {
    return "Choose your class skills.";
  }
  if (!["A", "B"].includes(character.gestaltOptions?.startingEquipmentTrack)) return "Choose one class's starting equipment.";
  // Phase 3. Hit points: fixed, or one roll of the larger die for each level after the first (§2).
  /* each level's own die (§16.1: the larger of the two classes that advanced at that level) */
  const hp = build.hp, dice = levelHitDice(character), die = Math.max(...dice), level = character.characterLevel;
  if (hp !== undefined) {
    if (!isRecord(hp) || !["fixed", "rolled"].includes(hp.method)) return "Choose fixed or rolled hit points.";
    if (hp.method === "fixed" ? hp.rolls !== undefined
      : !Array.isArray(hp.rolls) || hp.rolls.length !== level - 1 || !hp.rolls.every((d, i) => Number.isInteger(d) && d >= 1 && d <= dice[i + 1])) {
      return `Roll a d${die} for each level after the first.`;
    }
  }
  // Expertise from both classes (§3.4): each skill once, no more than each class grants.
  const expertise = build.expertise;
  if (expertise !== undefined) {
    if (!Array.isArray(expertise) || !expertise.every(e => isRecord(e) && SKILLS.includes(e.skill) && all.some(k => k.classId === e.classId) && expertiseAllowed(e.classId, e.skill)) ||
        new Set(expertise.map(e => e.skill)).size !== expertise.length ||
        all.some(k => expertise.filter(e => e.classId === k.classId).length > expertiseCount(k.classId, k.level))) {
      return "Choose Expertise in different skills, as many as each class grants.";
    }
  }
  if (build.acBase !== undefined && !AC_BASES.includes(build.acBase)) return "Choose a base AC calculation.";
  // §4.6: on a Channel Divinity tie, the class whose recovery the shared pool uses.
  if (build.channelDivinity !== undefined && (!all.some(k => k.classId === build.channelDivinity) ||
      !channelDivinityUses(build.channelDivinity, classLevel(character, build.channelDivinity)))) return "Choose a class that gives Channel Divinity.";
  /* §16.1: one skill from a Bard, Ranger or Rogue taken later on a track (2024 multiclassing) */
  const mc = build.mcSkills;
  if (mc !== undefined) {
    const later = all.filter(k => k.classId !== classA && k.classId !== classB).map(k => k.classId);
    if (!Array.isArray(mc) || mc.length > MAX_TRACK_CLASSES * 2 || new Set(mc.map(x => x?.classId)).size !== mc.length ||
        !mc.every(x => isRecord(x) && later.includes(x.classId) && GESTALT_MULTICLASS_SKILL.includes(x.classId) && SKILLS.includes(x.skill))) {
      return "Multiclass skills are one for each Bard, Ranger or Rogue taken later.";
    }
  }
  return featPicksError(character, classA, classB);
}

// ---- Phase 3: statistics and proficiencies, §§1.2, 2, 3 and 16 ----
// §1.2: proficiency by character level, never the sum of class levels.
export const proficiencyBonus = level => 2 + Math.floor((Math.max(1, Math.min(20, level)) - 1) / 4);
// §2 table: Hit Die and fixed hit points by class.
export const GESTALT_HIT_DIE = Object.freeze({
  Barbarian: 12, Fighter: 10, Paladin: 10, Ranger: 10, Artificer: 8, Bard: 8, Cleric: 8, Druid: 8, Monk: 8, Rogue: 8, Warlock: 8,
  Sorcerer: 6, Wizard: 6,
});
export const fixedHitPoints = die => die / 2 + 1;
export const hitDieOf = cls => own(GESTALT_HIT_DIE, cls) || defOf(cls)?.hd || 0;
export const gestaltHitDie = (classA, classB) => Math.max(hitDieOf(classA), hitDieOf(classB));
// §2: the larger die's maximum + CON at level 1; each later level the die's fixed value or a roll, + CON once.
// Each level adds at least 1 hit point. Features such as Tough are added by the caller.
// die: one die for every level, or a list of each level's die (§16.1).
export function baseHitPoints(die, level, conMod, rolls) {
  const at = lv => Array.isArray(die) ? die[lv - 1] : die;
  let hp = Math.max(1, at(1) + conMod);
  for (let lv = 2; lv <= level; lv++) hp += Math.max(1, (rolls?.[lv - 2] ?? fixedHitPoints(at(lv))) + conMod);
  return hp;
}
// §3.1 and §3.3: starting training of the 2024 classes, combined; duplicates give nothing extra.
export const GESTALT_TRAINING = Object.freeze({
  Artificer: { armor: ["Light", "Medium", "Shields"], weapons: ["Simple"], tools: ["Thieves' tools", "Tinker's tools", "One artisan's tool of your choice"] },
  Barbarian: { armor: ["Light", "Medium", "Shields"], weapons: ["Simple", "Martial"], tools: [] },
  Bard: { armor: ["Light"], weapons: ["Simple"], tools: ["Three musical instruments of your choice"] },
  Cleric: { armor: ["Light", "Medium", "Shields"], weapons: ["Simple"], tools: [] },
  Druid: { armor: ["Light", "Shields"], weapons: ["Simple"], tools: ["Herbalism kit"] },
  Fighter: { armor: ["Light", "Medium", "Heavy", "Shields"], weapons: ["Simple", "Martial"], tools: [] },
  Monk: { armor: [], weapons: ["Simple", "Martial weapons with the Light property"], tools: ["One artisan's tool or musical instrument of your choice"] },
  Paladin: { armor: ["Light", "Medium", "Heavy", "Shields"], weapons: ["Simple", "Martial"], tools: [] },
  Ranger: { armor: ["Light", "Medium", "Shields"], weapons: ["Simple", "Martial"], tools: [] },
  Rogue: { armor: ["Light"], weapons: ["Simple", "Martial weapons with the Finesse or Light property"], tools: ["Thieves' tools"] },
  Sorcerer: { armor: [], weapons: ["Simple"], tools: [] },
  Warlock: { armor: ["Light"], weapons: ["Simple"], tools: [] },
  Wizard: { armor: [], weapons: ["Simple"], tools: [] },
});
// Each entry: [training, [classes that give it]]. Full Martial training covers the narrower Monk and Rogue grants.
// later: classes taken later on a track (§16.1), which give their multiclass training only.
export function combinedTraining(classA, classB, later = []) {
  const out = {};
  for (const kind of ["armor", "weapons", "tools"]) {
    const map = new Map();
    for (const cls of [classA, classB]) for (const t of (own(GESTALT_TRAINING, cls) || defOf(cls)?.training)?.[kind] || []) map.set(t, [...(map.get(t) || []), cls]);
    for (const cls of later) for (const t of own(GESTALT_MULTICLASS_TRAINING, cls)?.[kind] || []) map.set(t, [...(map.get(t) || []), cls]);
    if (kind === "weapons" && map.has("Martial")) for (const t of [...map.keys()]) if (t.startsWith("Martial weapons with")) map.delete(t);
    out[kind] = [...map.entries()];
  }
  return out;
}
// §3.4: Expertise from both classes, as [class level, skills] grants.
// Wizard Scholar (2): one Expertise, from its own six skills.
export const GESTALT_EXPERTISE = Object.freeze({ Bard: [[2, 2], [9, 2]], Ranger: [[2, 1], [9, 2]], Rogue: [[1, 2], [6, 2]], Wizard: [[2, 1]] });
export const EXPERTISE_SKILLS = Object.freeze({ Wizard: Object.freeze(["Arcana", "History", "Investigation", "Medicine", "Nature", "Religion"]) });
export const expertiseAllowed = (classId, skill) => !EXPERTISE_SKILLS[classId] || EXPERTISE_SKILLS[classId].includes(skill);
export const expertiseCount = (classId, level) => (GESTALT_EXPERTISE[classId] || []).reduce((n, [lv, k]) => n + (level >= lv ? k : 0), 0);
// Saving throws later class features add: Rogue Slippery Mind (15), Monk Disciplined Survivor (14).
export function featureSaves(classId, level) {
  if (classId === "Monk" && level >= 14) return [...ABILITIES];
  if (classId === "Rogue" && level >= 15) return ["wis", "cha"];
  return [];
}
// §4.3: one base AC calculation, chosen by the player.
export const AC_BASES = Object.freeze(["unarmored", "armor", "barbarian", "monk", "subclass"]);

// ---- Phase 4: feat opportunities, §6 and §16 ----
// Levels at which each class grants a feat (Ability Score Improvement or another feat; 19 is the Epic Boon).
export const GESTALT_FEAT_LEVELS = Object.freeze({ default: [4, 8, 12, 16, 19], Fighter: [4, 6, 8, 12, 14, 16, 19], Rogue: [4, 8, 10, 12, 16, 19] });
const featLevelsOf = cls => (cls !== "default" && own(GESTALT_FEAT_LEVELS, cls)) || defOf(cls)?.featLevels || GESTALT_FEAT_LEVELS.default;
// §6: when both classes grant a feat at the same level, gain one (Restrained, Balanced) or both (Heroic).
// Distinct levels are all kept. Returns [{ level, slots, classes }] up to the character level.
export function featOpportunities(variant, classA, classB, level) {
  const both = GESTALT_VARIANTS[variant]?.overlappingFeats === "both", out = [];
  for (const lv of [...new Set([...featLevelsOf(classA), ...featLevelsOf(classB)])].sort((x, y) => x - y)) {
    if (lv > level) continue;
    const classes = [classA, classB].filter(cls => featLevelsOf(cls).includes(lv));
    out.push({ level: lv, slots: both ? classes.length : 1, classes });
  }
  return out;
}
// The structure of feat picks; the Forge's catalog checks names and prerequisites in the browser.
function featPicksError(character, classA, classB) {
  const picks = character.gestaltBuild.feats;
  if (picks === undefined) return "";
  const opps = gestaltFeatOpportunities(character), seen = new Set();
  if (!Array.isArray(picks)) return "Feat choices are malformed.";
  for (const p of picks) {
    const opp = isRecord(p) && opps.find(o => o.level === p.level);
    if (!opp || !Number.isInteger(p.slot) || p.slot < 0 || p.slot >= opp.slots || seen.has(`${p.level}|${p.slot}`)) return "Choose feats only at your feat levels.";
    seen.add(`${p.level}|${p.slot}`);
    if (typeof p.feat !== "string" || !p.feat.trim() || p.feat.length > 80) return "Name each feat.";
    const ups = p.abilities === undefined ? {} : p.abilities;
    if (!isRecord(ups) || !Object.entries(ups).every(([a, v]) => ABILITIES.includes(a) && (v === 1 || v === 2))) return "Feat ability increases are +1 or +2.";
    const total = Object.values(ups).reduce((n, v) => n + v, 0);
    if (p.feat === "Ability Score Improvement" ? total !== 2 : total > 1) return "An Ability Score Improvement is +2 to one score or +1 to two; other feats give at most +1.";
  }
  return "";
}

// ---- Phase 4, part 2: features that don't stack, §4 ----
// §4.4: Weapon Mastery uses the greater number of selections, never the sum ([class level, count]).
export const WEAPON_MASTERY = Object.freeze({
  Barbarian: [[1, 2], [4, 3], [10, 4]], Fighter: [[1, 3], [4, 4], [10, 5], [16, 6]], Paladin: [[1, 2]], Ranger: [[1, 2]], Rogue: [[1, 2]],
});
const byLevel = (table, level) => (table || []).reduce((n, [lv, k]) => level >= lv ? k : n, 0);
export const masteryCount = (classId, level) => byLevel(WEAPON_MASTERY[classId], level);
// §4.6: Channel Divinity is one pool, the greater number of uses, recovered as the supplying class does.
export const CHANNEL_DIVINITY = Object.freeze({ Cleric: [[2, 2], [6, 3], [18, 4]], Paladin: [[3, 2], [11, 3]] });
export const channelDivinityUses = (classId, level) => byLevel(CHANNEL_DIVINITY[classId], level);
// [{ classId, level }, …] → { uses, suppliers } (more than one supplier is a tie: the player chooses)
export function sharedChannelDivinity(tracks) {
  const rows = tracks.map(t => ({ classId: t.classId, uses: channelDivinityUses(t.classId, t.level) })).filter(r => r.uses);
  const uses = Math.max(0, ...rows.map(r => r.uses));
  return { uses, suppliers: rows.filter(r => r.uses === uses).map(r => r.classId) };
}
// §4.2: the strongest Extra Attack, by feature name ("Extra Attack" 2 attacks, "Extra Attack (2)" 3, "Extra Attack (3)" 4).
export function attacksFromFeature(name) {
  const m = /^Extra Attack(?: \((\d)\))?$/.exec(name);
  return m ? (m[1] ? +m[1] + 1 : 2) : 1;
}

// ---- Phase 5: spell slots, §§7, 8 and 16 ----
// 2024 full-caster slots by caster level (index 0 unused).
export const FULL_CASTER_SLOTS = Object.freeze([null, [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2],
  [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1]]);
// §7.1: Full (Bard, Cleric, Druid, Sorcerer, Wizard), Half (Paladin, Ranger), One-third (Eldritch Knight, Arcane Trickster),
// Pact (Warlock, a separate pool).
/* the Artificer is a half caster that rounds up from level 1, as 2024's Paladin and Ranger do */
const CASTER_KIND = { Artificer: "half", Bard: "full", Cleric: "full", Druid: "full", Sorcerer: "full", Wizard: "full", Paladin: "half", Ranger: "half", Warlock: "pact" };
const THIRD_CASTER = { Fighter: "Eldritch Knight", Rogue: "Arcane Trickster" };
export function casterKind(classId, subclassName) {
  if (Object.hasOwn(CASTER_KIND, classId)) return CASTER_KIND[classId];
  const def = !coreClasses.has(classId) && defOf(classId);
  if (def) return def.caster === "none" ? "" : def.caster;
  return THIRD_CASTER[classId] && THIRD_CASTER[classId] === subclassName ? "third" : "";
}
// A class's own Spellcasting progression as a full-caster level (2024: half casters from level 1, one-third from 3).
export function casterLevel(kind, level) {
  if (kind === "full") return level;
  if (kind === "half") return Math.ceil(level / 2);
  if (kind === "third") return level >= 3 ? Math.ceil(level / 3) : 0;
  return 0;
}
export const slotsForCasterLevel = cl => cl > 0 ? [...FULL_CASTER_SLOTS[Math.min(20, cl)]] : [];
// The highest spell level a class can prepare: its own progression (§7.2), Pact Magic's slot level for a Warlock.
export function classSpellLevel(kind, level) {
  if (kind === "pact") return pactSlots(level).level;
  return slotsForCasterLevel(casterLevel(kind, level)).length;
}
export const pactSlots = level => ({ n: level >= 17 ? 4 : level >= 11 ? 3 : level >= 2 ? 2 : 1, level: Math.min(5, Math.ceil(level / 2)) });
// tracks: [{ classId, subclass (name), level }]. Returns standard pools ({ classes, casterLevel, slots }) and Pact Magic.
// Restrained and Balanced: one pool, the better progression (§7.1). Heroic: one pool per standard caster (§16).
// Pact Magic stays separate; Restrained halves it, rounding up, when Spellcasting is also present (§16).
// §16.1: classes given with a track ({ track: "A" }) are one track; within a track with several Spellcasting classes the
// 2024 multiclass caster level applies (full levels, half rounded up, a third rounded down), then the tracks compare.
export function gestaltSpellSlots(variant, tracks) {
  const groups = new Map();
  tracks.forEach((t, i) => { const k = t.track ?? i, g = groups.get(k) || []; g.push(t); groups.set(k, g); });
  const casters = [...groups.values()].map(list => {
    const cast = list.map(t => ({ ...t, kind: casterKind(t.classId, t.subclass) })).filter(t => t.kind && t.kind !== "pact" && casterLevel(t.kind, t.level) > 0);
    const cl = cast.length === 1 ? casterLevel(cast[0].kind, cast[0].level)
      : cast.reduce((n, t) => n + (t.kind === "full" ? t.level : t.kind === "half" ? Math.ceil(t.level / 2) : Math.floor(t.level / 3)), 0);
    return { classes: cast.map(t => t.classId), cl: Math.min(20, cl) };
  }).filter(g => g.classes.length && g.cl > 0);
  let standard;
  if (GESTALT_VARIANTS[variant]?.standardSlots === "separate") {
    standard = casters.map(t => ({ classes: t.classes, casterLevel: t.cl, slots: slotsForCasterLevel(t.cl) }));
  } else if (casters.length) {
    const best = Math.max(...casters.map(t => t.cl));
    standard = [{ classes: casters.filter(t => t.cl === best).flatMap(t => t.classes), casterLevel: best, slots: slotsForCasterLevel(best) }];
  } else standard = [];
  const lock = tracks.find(t => casterKind(t.classId, t.subclass) === "pact");
  let pact = null;
  if (lock) {
    const P = pactSlots(lock.level), halve = GESTALT_VARIANTS[variant]?.pactSlots === "limited-with-spellcasting" && standard.length > 0;
    pact = { classes: [lock.classId], n: halve ? Math.ceil(P.n / 2) : P.n, level: P.level, halved: halve };
  }
  return { standard, pact };
}

// ---- Phase 6: advancement, §§1–2, 5–7 ----
// One level up or down. Both tracks move together; subclasses at 3 (from opts.subclassIds { A, B }), removed below 3;
// a rolled Hit Die for each level gained (opts.hpRoll), the last one dropped on the way down; feat picks, Expertise and
// prepared spells the new level no longer allows are dropped; scores, other choices, equipment and notes are kept.
// Returns { character } (a new record) or { error }. opts.at stamps the history entry (defaults to now).
export function gestaltLevelTo(character, level, opts = {}) {
  return withClassDefs(character, () => levelTo(character, level, opts));
}
function levelTo(character, level, opts) {
  const error = gestaltRecordError(character);
  if (error) return { error };
  if (!isLevel(level)) return { error: "Choose a level from 1 to 20." };
  const from = character.characterLevel;
  if (Math.abs(level - from) !== 1) return { error: "Change one level at a time." };
  const c = structuredClone(character), up = level > from;
  c.characterLevel = level;
  for (const field of ["level", "totalLevel"]) if (c[field] !== undefined) c[field] = level;
  /* §16.1: opts.advance { A, B } names the class that gains this level on each track (default: the one that gained the
     last). A class not yet on the track is added (multiclassing: the DM's permission, checked with the campaign's rules). */
  const hist = gestaltLevelHistory(character).map(l => ({ ...l }));
  let last;
  if (up) {
    const next = {};
    for (const track of c.classTracks) {
      const want = opts.advance?.[track.id] ?? hist[hist.length - 1][track.id];
      let entry = track.classes.find(e => e.classId === want);
      if (!entry) {
        if (!isTrackClass(want)) return { error: "Choose a supported class for each Gestalt track." };
        if (c.classTracks.some(t => t.classes.some(e => e.classId === want))) return { error: `${want} is already on the other track.` };
        entry = { classId: want, level: 0 }; track.classes.push(entry);
        c.gestaltOptions = { ...(c.gestaltOptions || {}), allowMulticlassing: true };
        /* a homebrew class brings a copy of its rules (Phase 12), as the builder's classes do (code review) */
        if (!coreClasses.has(want)) c.gestaltClasses = { ...(isRecord(c.gestaltClasses) ? c.gestaltClasses : {}), [want]: structuredClone(defOf(want)) };
      }
      entry.level += 1; next[track.id] = want;
      if (entry.level >= 3 && !entry.subclassId) {
        const id = opts.subclassIds?.[track.id];
        if (!isId(id)) return { error: `Choose a ${entry.classId} subclass.` };
        entry.subclassId = id;
      }
    }
    hist.push(next); last = next;
  } else {
    last = hist.pop();
    for (const track of c.classTracks) {
      const entry = track.classes.find(e => e.classId === last[track.id]);
      entry.level -= 1;
      if (entry.level < 3) delete entry.subclassId;
      if (entry.level === 0) {
        track.classes = track.classes.filter(e => e !== entry);
        if (isRecord(c.gestaltClasses) && Object.hasOwn(c.gestaltClasses, entry.classId)) { delete c.gestaltClasses[entry.classId]; if (!Object.keys(c.gestaltClasses).length) delete c.gestaltClasses; }
      }
    }
  }
  if (c.classTracks.some(t => t.classes.length > 1)) c.gestaltLevels = hist; else delete c.gestaltLevels;
  const all = gestaltClassList(c);
  const build = c.gestaltBuild;
  if (build) {
    if (build.hp?.method === "rolled") {
      if (up) {
        const die = gestaltHitDie(last.A, last.B);
        if (!Number.isInteger(opts.hpRoll) || opts.hpRoll < 1 || opts.hpRoll > die) return { error: `Roll a d${die} for level ${level}.` };
        build.hp.rolls = [...build.hp.rolls, opts.hpRoll];
      } else build.hp.rolls = build.hp.rolls.slice(0, level - 1);
    }
    if (Array.isArray(build.feats)) {
      const opps = gestaltFeatOpportunities(c);
      build.feats = build.feats.filter(p => { const o = opps.find(x => x.level === p.level); return o && p.slot < o.slots; });
    }
    if (Array.isArray(build.expertise)) {
      const kept = {};
      build.expertise = build.expertise.filter(e => { kept[e.classId] = (kept[e.classId] || 0) + 1; const k = all.find(x => x.classId === e.classId); return !!k && kept[e.classId] <= expertiseCount(k.classId, k.level); });
    }
    if (Array.isArray(build.mcSkills)) { build.mcSkills = build.mcSkills.filter(x => all.some(k => k.classId === x?.classId)); if (!build.mcSkills.length) delete build.mcSkills; }
    if (build.channelDivinity !== undefined) {
      const cd = sharedChannelDivinity(all);
      if (!(cd.suppliers.length > 1 && cd.suppliers.includes(build.channelDivinity))) delete build.channelDivinity;
    }
  }
  if (Array.isArray(c.prepared)) {
    const max = Object.fromEntries(all.map(t => [t.classId, classSpellLevel(casterKind(t.classId, (t.subclassId || "").split("|").slice(3).join("|")), t.level)]));
    /* a class left behind entirely (a level-down) keeps nothing prepared */
    for (const p of c.prepared) if (p && typeof p.cls === "string" && !Object.hasOwn(max, p.cls) && character.classTracks.some(t => t.classes.some(e => e.classId === p.cls))) max[p.cls] = 0;
    /* above the class's new highest spell level, or everything once a class has no Spellcasting yet (Eldritch Knight 2) */
    c.prepared = c.prepared.filter(p => !(p && Object.hasOwn(max, p.cls) && Number.isInteger(p.l) && (p.l > max[p.cls] || max[p.cls] === 0)));
  }
  const history = Array.isArray(character.gestaltHistory) ? character.gestaltHistory : [];
  c.gestaltHistory = [...history, { kind: up ? "level-up" : "level-down", from, to: level, at: opts.at || new Date().toISOString(), ...(c.gestaltLevels || character.gestaltLevels ? { classes: { ...last } } : {}) }].slice(-50);
  const after = gestaltRecordError(c);
  return after ? { error: after } : { character: c };
}

// ---- Phase 8: play state, resources and rests (§§2, 4.6, 7.4, 8, 11) ----
// gestaltUsed: { id: uses spent }. Ids name one pool each, so the same resource can't be counted twice:
//   "hd" Hit Dice, "channel" Channel Divinity, "slot:std:<level>" the standard pool (Restrained, Balanced),
//   "slot:<Class>:<level>" a class's own pool (Heroic), "pact" Pact Magic, "<Class>:<key>" a class's own resource,
//   "other:<key>" species and feats. conc: { spell, cls } — one Concentration effect for the whole character.
// ids are never shown on the page; species and feat spell pools carry encoded names ("other:speciesSpell:Tiefling%7C…")
const USED_ID = /^[^\u0000-\u001f<>"`]{1,200}$/, BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);
export function gestaltPlayError(character) {
  const used = character.gestaltUsed;
  if (used !== undefined) {
    if (!isRecord(used) || Object.keys(used).length > 200) return "Resource uses must be a list of counts.";
    for (const [id, n] of Object.entries(used)) if (!USED_ID.test(id) || BAD_KEYS.has(id) || !Number.isInteger(n) || n < 0 || n > 999) return "Resource uses must be whole numbers from 0.";
  }
  const conc = character.conc;
  if (conc !== undefined && (!isRecord(conc) || typeof conc.spell !== "string" || !conc.spell.trim() || conc.spell.length > 120 ||
      (conc.cls !== undefined && !isTrackClass(conc.cls)))) return "Concentration must name one spell.";
  for (const field of ["hpCur", "hpTemp"]) {
    const v = character[field];
    if (v !== undefined && v !== "" && v !== null && (!Number.isInteger(v) || v < -9999 || v > 9999)) return "Hit points must be whole numbers.";
  }
  if (character.gestaltAfterShort !== undefined && typeof character.gestaltAfterShort !== "boolean") return "The rest marker must be true or false.";
  if (character.gestaltRage !== undefined && typeof character.gestaltRage !== "boolean") return "Rage must be on or off.";
  const turn = character.gestaltTurn;
  if (turn !== undefined) {
    if (!isRecord(turn)) return "The turn tracker must be a record.";
    for (const k of ["action", "bonus", "reaction", "slot", "sneak", "surged", "leveled", "quickened"]) if (turn[k] !== undefined && typeof turn[k] !== "boolean") return "The turn tracker must be a record.";
    for (const k of ["moved", "dash", "extra", "extraUsed", "round", "attacks", "replaced"]) if (turn[k] !== undefined && (!Number.isInteger(turn[k]) || turn[k] < 0 || turn[k] > 9999)) return "The turn tracker must be a record.";
  }
  if (character.concCheck !== undefined && character.concCheck !== "" && (!Number.isInteger(character.concCheck) || character.concCheck < 10 || character.concCheck > 99)) return "The Concentration save reminder must be a DC.";
  const conds = character.conds;
  if (conds !== undefined && (!isRecord(conds) || Object.entries(conds).some(([k, v]) => !/^[a-z]{1,24}$/.test(k) || typeof v !== "boolean"))) return "Conditions must be a list of names.";
  if (character.exh !== undefined && character.exh !== "" && (!Number.isInteger(character.exh) || character.exh < 0 || character.exh > 6)) return "Exhaustion must be a level from 0 to 6.";
  const death = character.death;
  if (death !== undefined && (!isRecord(death) || ["s", "f"].some(k => death[k] !== undefined && (!Number.isInteger(death[k]) || death[k] < 0 || death[k] > 3)) ||
      ["dead", "stable"].some(k => death[k] !== undefined && typeof death[k] !== "boolean"))) return "Death saves must be counts from 0 to 3.";
  const invError = gestaltInventoryError(character); if (invError) return invError;
  /* 5.14: charges spent per item (keyed by the item's id) */
  const spent = character.gbItemSpent;
  if (spent !== undefined && (!isRecord(spent) || Object.keys(spent).length > 200 || Object.entries(spent).some(([id, n]) => !USED_ID.test(id) || BAD_KEYS.has(id) || !Number.isInteger(n) || n < 0 || n > 999))) return "Item charges must be whole numbers.";
  const made = character.gestaltCreated;
  if (made !== undefined && (!isRecord(made) || Object.entries(made).some(([l, n]) => !/^[1-5]$/.test(l) || !Number.isInteger(n) || n < 0 || n > 20))) return "Created spell slots must be counts of 1st to 5th level.";
  return "";
}
// One rest for a list of pools [{ id, max, recharge }]: "long" all back (2024: every Hit Die too), "short" all back on a
// Short Rest, "short1" one back on a Short Rest, "never" stays spent. A Long Rest also drops uses of pools the character
// no longer has (a changed variant, level or class). Returns { used, back: [ids that recovered] }.
export function restRecovery(pools, used, kind) {
  const next = { ...(isRecord(used) ? used : {}) }, back = [];
  if (kind === "long") for (const id of Object.keys(next)) if (!pools.some(p => p.id === id)) delete next[id];
  for (const p of pools) {
    const u = Math.min(p.max, Math.max(0, +next[p.id] || 0));
    if (!u || p.recharge === "never") continue;
    const nu = kind === "long" ? 0 : p.recharge === "short" ? 0 : p.recharge === "short1" ? u - 1 : u;
    if (nu !== u) { next[p.id] = nu; back.push(p.id); }
  }
  for (const id of Object.keys(next)) if (!next[id]) delete next[id];
  return { used: next, back };
}
// Arcane Recovery and Natural Recovery (§7.4): expended slots of combined level up to half the class level (rounded up),
// none of 6th level or higher, never above the pool's maximum. spent: { level: expended }, picks: { level: count }.
export const slotRecoveryCap = classLevel => Math.ceil(classLevel / 2);
export function slotRecoveryError(spent, picks, cap) {
  let total = 0;
  for (const [l, n] of Object.entries(picks || {})) {
    const level = +l;
    if (!Number.isInteger(n) || n < 0) return "Choose whole numbers of slots.";
    if (!n) continue;
    if (!Number.isInteger(level) || level < 1 || level > 9) return "Choose slot levels from 1 to 9.";
    if (level >= 6) return "No slots of 6th level or higher.";
    if (n > (spent?.[level] || 0)) return `Only ${spent?.[level] || 0} expended ${level}-level slot(s) to recover.`;
    total += level * n;
  }
  if (!total) return "Choose at least one slot.";
  if (total > cap) return `Up to ${cap} combined slot levels.`;
  return "";
}
// Magical Cunning: up to half the Pact slots (rounded up). Sorcerous Restoration: up to half the Sorcerer level (rounded down).
export const magicalCunningSlots = pactMax => Math.ceil(pactMax / 2);
export const sorcerousRestorationPoints = sorcererLevel => Math.floor(sorcererLevel / 2);

// ---- Phase 8, part 2: one turn's action economy (§9), Rage (§10), Sneak Attack (§10), Font of Magic (§8) ----
// A turn: { action, bonus, reaction, slot, sneak, surged: booleans; moved, dash, extra, extraUsed, round: counts }.
// One Action, one Bonus Action, one Reaction (back at the start of your turn), one movement allowance (Dash adds your speed),
// Action Surge adds one action that can't be the Magic action, and one spell slot per turn whatever pool it comes from.
export const newTurn = (prev = {}) => ({ round: (Number.isInteger(prev.round) ? prev.round : 0) + 1, action: false, bonus: false, reaction: false, slot: false, sneak: false, surged: false, leveled: false, quickened: false, moved: 0, dash: 0, extra: 0, extraUsed: 0, attacks: 0, replaced: 0 });
export function castingTime(text) {
  const t = String(text || "").trim();
  return /^(1\s+)?action\b/i.test(t) ? "action" : /^(1\s+)?bonus\b/i.test(t) ? "bonus" : /^(1\s+)?reaction\b/i.test(t) ? "reaction" : "long";
}
// what: "action" | "attack" (an Attack action: an action that counts for attack replacements) | "replace" (one class feature
// that replaces an attack, §4.2: once per Attack action) | "magic" (the Magic action) | "bonus" | "reaction" | "slot" | "sneak" | "surge" | "dash"; returns { turn } or { error }
export function turnUse(turn, what) {
  const t = { ...newTurn(), ...turn };
  if (what === "attack") {
    const r = turnUse(t, "action");
    if (r.error) return r;
    return { turn: { ...r.turn, attacks: (r.turn.attacks || 0) + 1 } };
  }
  if (what === "replace") {
    if (!t.attacks) return { error: "An attack can be replaced only as part of an Attack action (§4.2)." };
    if (t.replaced >= t.attacks) return { error: "Only one attack-replacing feature per Attack action (§4.2)." };
    return { turn: { ...t, replaced: (t.replaced || 0) + 1 } };
  }
  if (what === "action" || what === "magic") {
    /* an Attack (or other non-Magic) action uses Action Surge's extra action first, keeping the normal one for Magic */
    if (what !== "magic" && t.extraUsed < t.extra) t.extraUsed += 1;
    else if (!t.action) t.action = true;
    else return { error: t.extraUsed < t.extra ? "Action Surge's extra action can't be used for the Magic action (§9)." : "You've used your action this turn." };
  } else if (what === "bonus") { if (t.bonus) return { error: "You've used your Bonus Action this turn." }; t.bonus = true; }
  else if (what === "reaction") { if (t.reaction) return { error: "Your Reaction is used until the start of your next turn." }; t.reaction = true; }
  else if (what === "slot") { if (t.slot) return { error: "Only one spell slot per turn, from any pool (§9)." }; t.slot = true; }
  else if (what === "sneak") { if (t.sneak) return { error: "Sneak Attack is once per turn." }; t.sneak = true; }
  else if (what === "surge") { if (t.surged) return { error: "Action Surge only once on the same turn." }; t.surged = true; t.extra += 1; }
  else if (what === "dash") t.dash += 1;
  else return { error: "Unknown action." };
  return { turn: t };
}
export function moveError(turn, feet, speed) {
  if (!Number.isInteger(feet) || feet <= 0) return "Enter the feet you moved.";
  const left = speed * (1 + ((turn && turn.dash) || 0)) - ((turn && turn.moved) || 0);
  return feet > left ? `Only ${Math.max(0, left)} ft of movement left this turn.` : "";
}
// a spell cast during a tracked turn: { turn } or { error }. Rage forbids casting (and so Concentration).
export function castTurnError(turn, { time, slot, raging }) {
  if (raging) return { error: "You can't cast spells while raging (§10)." };
  if (!turn) return { turn };
  let t = turn;
  for (const what of [...(time === "action" ? ["magic"] : time === "bonus" ? ["bonus"] : time === "reaction" ? ["reaction"] : []), ...(slot ? ["slot"] : [])]) {
    const r = turnUse(t, what); if (r.error) return r; t = r.turn;
  }
  return { turn: t };
}
// Sneak Attack (2024): a Finesse or Ranged weapon, and Advantage on the roll, or another enemy of the target within 5 ft of it
// (not Incapacitated) without Disadvantage. Advantage and Disadvantage together cancel out to a plain roll.
export function sneakAttackError({ finesseOrRanged, advantage, allyAdjacent, disadvantage }) {
  if (!finesseOrRanged) return "Sneak Attack needs a Finesse or Ranged weapon, even for a Strength attack (§10).";
  const net = advantage && !disadvantage ? 1 : disadvantage && !advantage ? -1 : 0;
  if (net > 0 || (net === 0 && allyAdjacent)) return "";
  return net < 0 ? "Not with Disadvantage." : "You need Advantage, or another enemy of the target within 5 ft of it (and no Disadvantage).";
}
export const sneakAttackDice = rogueLevel => Math.ceil(rogueLevel / 2);
// Font of Magic (2024): a slot level and its cost; the Sorcerer level it needs. Pact Magic slots never convert (§8).
export const FONT_SLOT_COST = Object.freeze({ 1: [2, 2], 2: [3, 3], 3: [5, 5], 4: [6, 7], 5: [7, 9] });
export function fontCreateError(level, sorcererLevel, points) {
  const row = FONT_SLOT_COST[level];
  if (!row) return "Create slots of 1st to 5th level.";
  if (sorcererLevel < row[1]) return `A ${level}-level slot needs Sorcerer level ${row[1]}.`;
  if (points < row[0]) return `It costs ${row[0]} Sorcery Points.`;
  return "";
}
export const METAMAGIC_COST = Object.freeze({ quickened: 2, heightened: 2 });
export const metamagicCost = id => METAMAGIC_COST[id] || 1;

// ---- Phase 9: equipment and magic items (§§11, 12; variant attunement §16) ----
// One inventory and one set of coins for the character. Items are { id, n, qty, ref?, note?, eq?, attuned?, att?, w?, value? };
// the browser escapes every text field, and these checks keep the shapes and sizes sane for the campaign API.
const COINS = ["cp", "sp", "ep", "gp", "pp"];
export function gestaltInventoryError(character) {
  const inv = character.inv;
  if (inv !== undefined) {
    if (!Array.isArray(inv) || inv.length > 500) return "The inventory must be a list of up to 500 items.";
    for (const i of inv) {
      if (!isRecord(i) || typeof i.n !== "string" || i.n.length > 200 || typeof (i.id ?? "") !== "string" || String(i.id ?? "").length > 80) return "Each item needs a name.";
      if (i.qty !== undefined && i.qty !== "" && (!Number.isFinite(+i.qty) || +i.qty < 0 || +i.qty > 99999)) return "Item quantities must be numbers from 0.";
      if (i.w !== undefined && i.w !== "" && (!Number.isFinite(+i.w) || +i.w < 0 || +i.w > 100000)) return "Item weights must be numbers from 0.";
      for (const k of ["eq", "attuned"]) if (i[k] !== undefined && typeof i[k] !== "boolean") return "Equipped and attuned must be true or false.";
      for (const k of ["note", "ref", "value", "baseWeapon", "baseArmor"]) if (i[k] !== undefined && i[k] !== null && (typeof i[k] !== "string" || i[k].length > 500)) return "Item details must be text.";
    }
  }
  const coins = character.coins;
  if (coins !== undefined && (!isRecord(coins) || Object.entries(coins).some(([k, v]) => !COINS.includes(k) || !Number.isFinite(+v) || +v < 0 || +v > 1e9))) return "Coins must be amounts of cp, sp, ep, gp and pp.";
  return "";
}
// Attunement (§16): 3 for Restrained and Balanced, 4 for Heroic. Features that raise the limit add their increase to it:
// the Artificer +1 at 10, +2 at 14, +3 at 18; the 2024 Thief's Use Magic Device +1 at Rogue 13 (the larger one counts).
export function gestaltAttunementLimit(variant, { artificer = 0, thief = 0 } = {}) {
  const base = GESTALT_VARIANTS[variant]?.baseAttunement || 3;
  const art = artificer >= 18 ? 3 : artificer >= 14 ? 2 : artificer >= 10 ? 1 : 0, rogue = thief >= 13 ? 1 : 0;
  /* the larger of the variant's limit and the feature's (3 plus its increase); they don't add (owner, 2026-12-01) */
  return Math.max(base, 3 + Math.max(art, rogue));
}
// "Required by a Wizard", "by a druid or warlock", "by a Sorcerer, Warlock, or Wizard", "by a Spellcaster": either class counts (§12).
// Requirements the Forge can't check (a Humanoid, a dwarf, its creator) are left to the DM. Returns "" or what's missing.
export function attunementRequirementError(att, classes, isSpellcaster) {
  const m = String(att || "").match(/required by an? (.+)$/i);
  if (!m) return "";
  const words = m[1].split(/,\s*|\s+or\s+/i).map(w => w.replace(/^(?:or|an?)\s+/i, "").trim().toLowerCase()).filter(Boolean);
  const known = new Set([...GESTALT_CORE_CLASSES.map(k => k.toLowerCase()), "spellcaster"]);
  if (!words.every(w => known.has(w))) return "";
  const ok = words.some(w => w === "spellcaster" ? isSpellcaster : classes.some(k => k.toLowerCase() === w));
  return ok ? "" : `Attunement needs ${words.map(w => w === "spellcaster" ? "a spellcaster" : `a ${w[0].toUpperCase()}${w.slice(1)}`).join(" or ")}.`;
}

// ---- Phase 10: campaign Gestalt rules (§§1, 11, 16; handoff 10.1–10.13) ----
// Kept in the DM's Tracker campaign (c.gestaltRules), shared to players in the journal record, and checked by the campaign
// API on every save. mode: "standard" (no Gestalt characters, the default), "mixed" (both), "gestalt" (Gestalt only).
// variants: the Gestalt variants allowed. approval: new Gestalt characters wait for the DM. gritty: gritty resting (a Short
// Rest of 4 hours, a Long Rest of 24 hours: PDF §13). approved: character ids the DM has approved, which also overrides the rules.
export const GESTALT_MODES = Object.freeze(["standard", "mixed", "gestalt"]);
export function normalizeCampaignDefaults(value) {
  const edition = ["2014", "2024"].includes(value?.edition) ? value.edition : "";
  const mode = edition === "2024" && GESTALT_MODES.includes(value?.mode) ? value.mode : "standard";
  const variant = mode !== "standard" && typeof value?.variant === "string" && Object.hasOwn(GESTALT_VARIANTS, value.variant) ? value.variant : "";
  return { edition, mode, variant };
}
export function normalizeGestaltRules(value) {
  const v = isRecord(value) ? value : {};
  const variants = Array.isArray(v.variants) ? [...new Set(v.variants.filter(x => typeof x === "string" && Object.hasOwn(GESTALT_VARIANTS, x)))] : [];
  return {
    mode: GESTALT_MODES.includes(v.mode) ? v.mode : "standard",
    variants: variants.length ? Object.keys(GESTALT_VARIANTS).filter(x => variants.includes(x)) : Object.keys(GESTALT_VARIANTS),
    approval: v.approval === true, gritty: v.gritty === true,
    approved: Array.isArray(v.approved) ? [...new Set(v.approved.filter(x => typeof x === "string" && /^[\w-]{1,64}$/.test(x)))].slice(0, 500) : [],
    /* 12.13, 12.14: the homebrew classes the DM approved for Gestalt tracks, and whether 2014 subclasses are allowed */
    classes: Array.isArray(v.classes) ? [...new Set(v.classes.filter(x => typeof x === "string" && CLASS_NAME.test(x) && x === x.trim() && !coreClasses.has(x)))].slice(0, 50) : [],
    legacy: v.legacy !== false,
    /* §16.1 (Phase 13): multiclassing inside a track, only with the DM's permission */
    multiclass: v.multiclass === true,
    /* 4.22: the DM's rulings on interactions the Forge doesn't automate (§4): one line each, shown on players' sheets */
    rulings: normalizeRulings(v.rulings),
  };
}
function normalizeRulings(list) {
  const out = [], seen = new Set();
  for (const r of Array.isArray(list) ? list : []) {
    if (out.length >= 50) break;
    if (!isRecord(r) || typeof r.id !== "string" || !/^[\w-]{1,40}$/.test(r.id) || seen.has(r.id) || typeof r.text !== "string") continue;
    const text = r.text.replace(/\s+/g, " ").trim().slice(0, 500); if (!text) continue;
    const t = typeof r.at === "string" ? Date.parse(r.at) : NaN;
    seen.add(r.id); out.push({ id: r.id, text, at: Number.isFinite(t) ? new Date(t).toISOString() : "" });
  }
  return out;
}
// 2014 subclasses offered with the 2024 rules ("2014 subclass compatibility"): their sources in a subclass id.
export const LEGACY_SUBCLASS_SOURCES = Object.freeze(["phb-2014", "tce", "xge", "scag", "vrgr", "dmg-2014", "bgg", "ftd", "ggr", "mot"]);
// …and their names, by class, whatever source an id claims (the sheet finds a subclass by its name). The Forge's
// legacySubclassEntries; test:gestalt-homebrew checks the two agree.
export const LEGACY_SUBCLASS_NAMES = Object.freeze({
  Barbarian: ["Path of Wild Magic", "Path of the Ancestral Guardian", "Path of the Battlerager", "Path of the Beast", "Path of the Giant", "Path of the Storm Herald"],
  Bard: ["College of Creation", "College of Eloquence", "College of Swords", "College of Whispers"],
  Cleric: ["Death Domain", "Forge Domain", "Nature Domain", "Order Domain", "Peace Domain", "Tempest Domain", "Twilight Domain"],
  Druid: ["Circle of Dreams", "Circle of Spores", "Circle of Stars", "Circle of Wildfire", "Circle of the Shepherd"],
  Fighter: ["Cavalier", "Rune Knight", "Samurai"],
  Monk: ["Way of the Ascendant Dragon", "Way of the Astral Self", "Way of the Drunken Master", "Way of the Kensei", "Way of the Long Death", "Way of the Sun Soul"],
  Paladin: ["Oath of Conquest", "Oath of Redemption", "Oath of the Crown", "Oath of the Watchers", "Oathbreaker"],
  Ranger: ["Drakewarden", "Horizon Walker", "Monster Slayer", "Swarmkeeper"],
  Rogue: ["Inquisitive", "Mastermind", "Scout"],
  Sorcerer: ["Divine Soul", "Storm Sorcery"],
  Warlock: ["The Fathomless", "The Genie", "The Hexblade", "The Undying"],
  Wizard: ["Order of Scribes", "War Magic"],
});
export const isLegacySubclassId = id => {
  if (typeof id !== "string") return false;
  const [, src, cls, ...name] = id.split("|");
  return LEGACY_SUBCLASS_SOURCES.includes(src) || (Object.hasOwn(LEGACY_SUBCLASS_NAMES, cls) && LEGACY_SUBCLASS_NAMES[cls].includes(name.join("|")));
};
// What in a character these rules don't allow, one message each.
function gestaltRuleProblems(rules, character) {
  const gestalt = isGestalt(character), out = [];
  if (!gestalt) { if (rules.mode === "gestalt") out.push("This campaign is for Gestalt characters only."); return out; }
  if (rules.mode === "standard") out.push("This campaign doesn't allow Gestalt characters.");
  else if (!rules.variants.includes(character.gestaltVariant)) out.push(`This campaign doesn't allow the ${character.gestaltVariant} Gestalt variant.`);
  const tracks = Array.isArray(character.classTracks) ? character.classTracks.flatMap(t => Array.isArray(t?.classes) ? t.classes.map(e => e || {}) : []) : [];
  for (const t of tracks) if (typeof t.classId === "string" && !coreClasses.has(t.classId) && !rules.classes.includes(t.classId)) out.push(`The DM hasn't approved ${t.classId} for Gestalt characters.`);
  if (!rules.multiclass && Array.isArray(character.classTracks) && character.classTracks.some(t => Array.isArray(t?.classes) && t.classes.length > 1)) out.push("This campaign doesn't allow multiclassing inside a Gestalt track.");
  if (!rules.legacy) for (const t of tracks) if (isLegacySubclassId(t.subclassId)) out.push(`This campaign doesn't allow 2014 subclasses (${t.subclassId.split("|").slice(3).join("|")}) for Gestalt characters.`);
  return out;
}
// Whether a character may be saved in a campaign with these rules. existing: the stored character before this save, if any.
// The DM may always save (their override); an approved character may too. Characters made before the rules changed keep
// saving as long as they don't change ruleset or move to a variant the rules don't allow. With approval on, a new Gestalt
// character outside the rules is accepted and waits for the DM, who approves or removes it.
// id: the id the character is stored under (the API's own, never the sheet's), so a copied approved id unlocks nothing.
export function gestaltCampaignError(rulesValue, character, { existing = null, isDM = false, id = character?.id } = {}) {
  if (isDM) return "";
  const rules = normalizeGestaltRules(rulesValue), gestalt = isGestalt(character);
  if (rules.approved.includes(id)) return "";
  const problems = gestaltRuleProblems(rules, character);
  if (!problems.length) return "";
  /* made before the rules changed: it keeps saving (10.13), as long as nothing it changes is newly outside them */
  if (existing) return problems.find(p => !gestaltRuleProblems(rules, existing).includes(p)) || "";
  return gestalt && rules.approval ? "" : problems[0];
}
// A Gestalt character in this campaign that waits for the DM: approval is on and it isn't approved, or it's outside the rules.
export function gestaltPending(rulesValue, character) {
  if (!isGestalt(character)) return "";
  const rules = normalizeGestaltRules(rulesValue);
  if (rules.approved.includes(character.id)) return "";
  if (gestaltRuleProblems(rules, character).length) return "outside";
  return rules.approval ? "pending" : "";
}
// One line for each change, for the campaign's rules log (10.12).
export function gestaltRulesChanges(beforeValue, afterValue, names = {}) {
  const a = normalizeGestaltRules(beforeValue), b = normalizeGestaltRules(afterValue), out = [];
  const label = { standard: "Standard characters only", mixed: "Standard and Gestalt characters", gestalt: "Gestalt characters only" };
  if (a.mode !== b.mode) out.push(`Characters: ${label[b.mode]}`);
  if (a.variants.join() !== b.variants.join()) out.push(`Gestalt variants: ${b.variants.join(", ")}`);
  if (a.approval !== b.approval) out.push(b.approval ? "New Gestalt characters need the DM's approval" : "No approval needed for new Gestalt characters");
  if (a.gritty !== b.gritty) out.push(b.gritty ? "Gritty resting: a Short Rest is 4 hours, a Long Rest 24 hours" : "Normal resting");
  for (const k of b.classes.filter(x => !a.classes.includes(x))) out.push(`Gestalt class approved: ${k}`);
  for (const k of a.classes.filter(x => !b.classes.includes(x))) out.push(`Gestalt class no longer approved: ${k}`);
  if (a.multiclass !== b.multiclass) out.push(b.multiclass ? "Multiclassing inside a Gestalt track allowed" : "No multiclassing inside a Gestalt track");
  if (a.legacy !== b.legacy) out.push(b.legacy ? "2014 subclasses allowed for Gestalt characters" : "No 2014 subclasses for Gestalt characters");
  for (const r of b.rulings.filter(x => !a.rulings.some(y => y.id === x.id))) out.push(`DM ruling: ${r.text}`);
  for (const r of a.rulings.filter(x => !b.rulings.some(y => y.id === x.id))) out.push(`DM ruling withdrawn: ${r.text}`);
  for (const id of b.approved.filter(x => !a.approved.includes(x))) out.push(`Approved ${names[id] || id}`);
  for (const id of a.approved.filter(x => !b.approved.includes(x))) out.push(`Approval withdrawn: ${names[id] || id}`);
  return out;
}

// ---- Phase 11: encounter balancing (§§12–13) ----
// How much of a normal character's encounter budget one Gestalt character counts as, by variant. The rules PDF gives
// guidance only; these are the Forge's starting values (owner may change them), and the DM sets their own per campaign.
// PDF §12 (owner, 2026-12-02): by character level, whatever the variant: 1–4 ×1.25, 5–10 ×1.5, 11–16 ×1.75, 17–20 ×2.
export const GESTALT_ENCOUNTER_WEIGHTS = Object.freeze({ t1: 1.25, t2: 1.5, t3: 1.75, t4: 2 });
export const GESTALT_ENCOUNTER_BANDS = Object.freeze({ t1: "levels 1–4", t2: "levels 5–10", t3: "levels 11–16", t4: "levels 17–20" });
export const encounterWeightKey = level => { const l = Math.min(20, Math.max(1, Math.trunc(Number(level)) || 1)); return l <= 4 ? "t1" : l <= 10 ? "t2" : l <= 16 ? "t3" : "t4"; };
// The DM's weights: 1 to 3 in steps of 0.05; anything else falls back to the starting value.
export function normalizeEncounterWeights(value) {
  const v = isRecord(value) ? value : {}, out = {};
  for (const [k, d] of Object.entries(GESTALT_ENCOUNTER_WEIGHTS)) {
    const n = Number(v[k]);
    out[k] = Number.isFinite(n) && n >= 1 && n <= 3 ? Math.round(n * 20) / 20 : d;
  }
  return out;
}
const ENC_DIFFS = ["easy", "medium", "hard", "deadly"];
// The party's XP thresholds. members: [{ level, gestalt, variant }]; thresholds: { easy: [20 numbers], … } (the DMG table).
// Each character adds the threshold for its own level (11.5), a Gestalt character times its level band's weight (11.3, 11.4).
// Rounding (decided 2026-12-01): the sum is rounded to the nearest whole XP once, at the end.
export function encounterThresholds(members, thresholds, weightsValue) {
  const w = normalizeEncounterWeights(weightsValue), out = {};
  for (const d of ENC_DIFFS) {
    let sum = 0;
    for (const m of Array.isArray(members) ? members : []) {
      const lv = Math.min(20, Math.max(1, Math.trunc(Number(m?.level)) || 1));
      sum += thresholds[d][lv - 1] * (m?.gestalt ? w[encounterWeightKey(lv)] : 1);
    }
    out[d] = Math.round(sum);
  }
  return out;
}
// A difficulty from adjusted XP and the party's thresholds.
export function encounterRating(adjustedXP, thr) {
  const x = Number(adjustedXP) || 0;
  return x >= thr.deadly ? "Deadly" : x >= thr.hard ? "Hard" : x >= thr.medium ? "Medium" : x >= thr.easy ? "Easy" : "Trivial";
}
// What brings an encounter back to the difficulty it has for a Standard party, against a Gestalt party (11.8–11.10).
// target: "Easy" … "Deadly"; thr: the Gestalt-adjusted thresholds; raw: the monsters' XP; count: how many;
// each: XP of one more of the main monster; mult: the DMG count multiplier (n → ×).
// Hit points carry most of it (at most +50%); damage moves cautiously (at most +20%, PDF §12.2, half the shortfall), because
// damage is what drops characters. Extra enemies: the fewest of the main monster that reach the target.
export function encounterSuggestions({ target, thr, raw, count, each, mult }) {
  const key = String(target || "").toLowerCase();
  if (!ENC_DIFFS.includes(key) || !(count > 0)) return null;
  const needed = thr[key], adj = Math.round(raw * mult(count));
  if (!(adj > 0) || adj >= needed) return null;
  const ratio = needed / adj;
  let extra = 0;
  if (each > 0) for (let k = 1; k <= 12; k++) if (Math.round((raw + k * each) * mult(count + k)) >= needed) { extra = k; break; }
  return {
    needed, adj, ratio,
    hpPct: Math.min(50, Math.ceil((ratio - 1) * 100 / 5) * 5),
    dmgPct: Math.min(20, Math.ceil((ratio - 1) * 50 / 5) * 5),
    extra,
  };
}

// ---- Phase 12: feature classifications (12.6–12.8, 12.16) ----
// How a feature is used, read from its 2024 text: "action", "bonus", "reaction", "magic" or "passive" (12.6).
export function featureActivation(text) {
  const t = String(text || "").slice(0, 20000);
  if (/\bBonus Action\b/i.test(t)) return "bonus";
  if (/\b(?:as a|take a|use your|with your|using your|expend your) Reaction\b|\bReaction to\b/i.test(t)) return "reaction";
  if (/\bMagic action\b/i.test(t)) return "magic";
  if (/\b(?:as an action|take an action|use an action|an action to|take the (?:Attack|Dash|Disengage|Dodge|Help|Hide|Influence|Search|Study|Utilize) action|as a Utilize action)\b/i.test(t)) return "action";
  return "passive";
}
// How a feature that both classes may give combines (§4): the Gestalt rules' named cases, else each class keeps its own (12.7).
export const GESTALT_FEATURE_STACKING = Object.freeze({
  "Extra Attack": "best", "Weapon Mastery": "best", "Channel Divinity": "shared", "Unarmored Defense": "one",
  "Fighting Style": "different", "Expertise": "different", "Evasion": "once", "Uncanny Dodge": "once",
  "Ability Score Improvement": "variant", "Epic Boon": "variant", "Spellcasting": "separate", "Pact Magic": "separate",
});
export const STACKING_TEXT = Object.freeze({
  best: "doesn't stack: the stronger one counts", shared: "one pool for both classes", one: "choose one base AC",
  different: "each class's choice must be different", once: "the same benefit counts once", variant: "feat levels follow your variant",
  separate: "each class keeps its own",
});
export const featureStacking = name => Object.hasOwn(GESTALT_FEATURE_STACKING, name) ? GESTALT_FEATURE_STACKING[name] : "separate";
// When a feature's uses come back, read from its text: "short" (Short or Long Rest), "long", "dawn", "turn" or "" (12.8).
export function featureRecovery(text) {
  const t = String(text || "").slice(0, 20000);
  if (/\bShort or Long Rest\b|\bShort Rest\b/i.test(t)) return "short";
  if (/\bLong Rest\b/i.test(t)) return "long";
  if (/\bdawn\b/i.test(t)) return "dawn";
  if (/\bonce (?:on|per) (?:each of )?your turns?\b|\bonce per turn\b/i.test(t)) return "turn";
  return "";
}
// A feature with limited uses that come back on a rest or at dawn: the sheet should count them (12.16).
export const featureHasUses = text => ["short", "long", "dawn"].includes(featureRecovery(text)) &&
  /\b(?:once|twice|uses?|number of times|expended|regain)\b/i.test(String(text || "").slice(0, 20000));

// ---- Phase 5, 5.19: spellcasting focuses and components (§7.4) ----
// The focus a class casts with, by 2024 name. A focus is the class's kind only: a Holy Symbol doesn't serve a Wizard.
const FOCUS_KIND = { Artificer: "tools", Bard: "instrument", Cleric: "holy", Paladin: "holy", Druid: "druid", Ranger: "druid" };
const FOCUS_LABEL = { tools: "Thieves' Tools or Artisan's Tools", instrument: "a Musical Instrument", holy: "a Holy Symbol", druid: "a Druidic Focus",
  arcane: "an Arcane Focus", spellbook: "an Arcane Focus or your spellbook" };
const FOCUS_NAMES = {
  holy: /^(Amulet|Emblem|Reliquary|Holy Symbol)$/i,
  druid: /^(Sprig of Mistletoe|Totem|Wooden Staff|Yew Wand|Druidic Focus)$/i,
  instrument: /^(Bagpipes|Drum|Dulcimer|Flute|Horn|Lute|Lyre|Pan Flute|Shawm|Viol|Harp)$|Instrument of the Bards/i,
  tools: /^(Thieves' Tools|Tinker's Tools|Artisan's Tools)$/i,
  arcane: /\b(Crystal|Orb|Rod|Staff|Wand)\b/i,
};
export const GESTALT_FOCUS_KEYWORDS = Object.freeze(Object.fromEntries(Object.entries(FOCUS_KIND).map(([k, v]) => [k, v])));
// Whether an inventory item name is a focus for this class (a Crystal Ball is not an arcane focus).
export function focusMatches(classId, itemName) {
  const name = String(itemName || "");
  if (!Object.hasOwn(FOCUS_KIND, classId) && !["Sorcerer", "Warlock", "Wizard", "Fighter", "Rogue"].includes(classId)) return false;
  const kind = Object.hasOwn(FOCUS_KIND, classId) ? FOCUS_KIND[classId] : "arcane";
  if (kind === "arcane") return FOCUS_NAMES.arcane.test(name) && !/Crystal Ball/i.test(name) || (classId === "Wizard" && /^Spellbook$/i.test(name));
  return FOCUS_NAMES[kind].test(name);
}
// A spell's material component, by the casting class. A focus of the right kind replaces a material component with no cost;
// a costed one must be the component itself, which the Forge can't check, so it's noted. Returns { error, note } (§7.4).
export function spellComponentCheck(spell, classId, inventory) {
  const none = { error: "", note: "" };
  if (!/M/.test(String(spell?.cp || ""))) return none;
  const material = String(spell.m || ""), costed = /\b(gp|worth|consumes?|consumed)\b/i.test(material);
  if (costed) return { error: "", note: `${spell.n}'s material component has a cost (${material}), so a focus can't stand in for it: you need the component itself.` };
  const hasFocus = (inventory || []).some(i => i && +i.qty > 0 && focusMatches(classId, i.n));
  if (hasFocus) return none;
  const label = FOCUS_LABEL[Object.hasOwn(FOCUS_KIND, classId) ? FOCUS_KIND[classId] : "arcane"] || FOCUS_LABEL.arcane;
  return { error: `${spell.n} needs its material component${material ? ` (${material})` : ""} or ${label} in your inventory.`, note: "" };
}

// ---- Phase 5, 5.14: spells a magic item grants, cast with its charges (§12) ----
// An item's charges, from its text ("This wand has 7 charges"); null when the text gives none.
export function itemChargesMax(text) {
  const t = String(text || "").slice(0, 20000);
  const m = t.match(/\bhas (\d{1,3}) charges?\b/i) || t.match(/\b(\d{1,3}) charges?\b/i);
  return m ? +m[1] : null;
}
// Casting one of the item's spells spends its charge cost. Returns { error, spent }; with no recorded maximum or cost,
// nothing is tracked (the item still casts). Too few charges is refused, with what's left.
export function itemSpellCharge(maxCharges, spent, cost) {
  const used = Number.isInteger(spent) && spent > 0 ? spent : 0;
  if (!Number.isInteger(cost) || cost <= 0 || !Number.isInteger(maxCharges)) return { error: "", spent: used };
  const left = maxCharges - used;
  if (cost > left) return { error: `Not enough charges: ${Math.max(0, left)} left.`, spent: used };
  return { error: "", spent: used + cost };
}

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

const coreClasses = new Set([
  "Barbarian", "Bard", "Cleric", "Druid", "Fighter", "Monk", "Paladin",
  "Ranger", "Rogue", "Sorcerer", "Warlock", "Wizard",
]);
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const isLevel = level => Number.isInteger(level) && level >= 1 && level <= 20;
const isId = value => typeof value === "string" && value.length > 0 && value === value.trim();

export const isGestalt = character => character?.ruleset === "gestalt";

export function gestaltRecordError(character) {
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
      (!isRecord(options) || (Object.hasOwn(options, "allowMulticlassing") && options.allowMulticlassing !== false))) {
    return "Gestalt multiclassing is unavailable.";
  }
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
    if (!Array.isArray(track.classes) || track.classes.length !== 1) {
      return "Each Gestalt track needs exactly one class.";
    }
    const { classId, level, subclassId } = track.classes[0] ?? {};
    if (!coreClasses.has(classId)) return "Choose a supported class for each Gestalt track.";
    if (selected.has(classId)) return "Choose two different Gestalt classes.";
    if (level !== character.characterLevel) return "Both Gestalt tracks must match the character level.";
    if (level >= 3 ? !isId(subclassId) : subclassId != null) {
      return "Each Gestalt track needs a subclass starting at level 3.";
    }
    selected.add(classId);
  }
  return "";
}

export function characterLevel(character) {
  if (isGestalt(character)) {
    return gestaltRecordError(character) ? 0 : character.characterLevel;
  }
  return (character.level || 0) + (character.multi || []).reduce((sum, entry) => sum + (+entry.lv || 0), 0);
}

export function classLevel(character, classId) {
  if (!character) return 0;
  if (isGestalt(character)) {
    if (gestaltRecordError(character)) return 0;
    const track = character.classTracks.find(track => track.classes[0].classId === classId);
    return track?.classes[0].level ?? 0;
  }
  if (character.cls === classId) return character.level;
  return (character.multi || []).find(entry => entry.cls === classId)?.lv || 0;
}

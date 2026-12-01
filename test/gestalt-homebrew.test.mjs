import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  gestaltRecordError, gestaltTracksError, classDefError, registerClassDefs, withClassDefs, isTrackClass,
  gestaltHitDie, saveOptions, meetsPrerequisites, combinedTraining, featOpportunities, casterKind, gestaltSpellSlots,
  gestaltLevelTo, gestaltCampaignError, gestaltPending, gestaltRulesChanges, normalizeGestaltRules, isLegacySubclassId,
  characterLevel, classLevel, classDefFromHomebrew, sameClassDef, LEGACY_SUBCLASS_NAMES,
} from "../src/character-progression.mjs";

const base = JSON.parse(readFileSync(new URL("./e2e/fixtures/gestalt-fighter-wizard.json", import.meta.url)));
const HUNTER = { hd: 10, saves: ["dex", "int"], prereq: [["dex"]], caster: "pact", featLevels: [4, 8, 12, 16, 19],
  training: { armor: ["Light", "Medium"], weapons: ["Simple", "Martial"], tools: ["Alchemist's supplies"] } };
/* a Fighter / Blood Hunter (a DM's homebrew class) at level 5 */
function hunter(over = {}) {
  const c = structuredClone(base);
  c.classTracks[1].classes[0] = { classId: "Blood Hunter", subclassId: "2024|homebrew|Blood Hunter|Order of the Lycan", level: 5 };
  c.gestaltClasses = { "Blood Hunter": structuredClone(HUNTER) };
  return Object.assign(c, over);
}

test("12.9, 12.14: a homebrew class in a track is valid when the record carries its rules", () => {
  assert.equal(gestaltRecordError(hunter()), "");
  assert.equal(characterLevel(hunter()), 5);
  assert.equal(classLevel(hunter(), "Blood Hunter"), 5);
  const missing = hunter(); delete missing.gestaltClasses;
  assert.match(gestaltRecordError(missing), /Choose a supported class/);
  const stray = structuredClone(base); stray.gestaltClasses = { "Blood Hunter": HUNTER };
  assert.match(gestaltRecordError(stray), /belong to a track/);
  assert.match(gestaltRecordError(hunter({ gestaltClasses: { "Blood Hunter": { ...HUNTER, hd: 7 } } })), /Hit Die/);
  assert.match(gestaltRecordError(hunter({ gestaltClasses: { "Blood Hunter": { ...HUNTER, saves: ["dex", "dex"] } } })), /two different saving throws/);
  assert.match(gestaltRecordError(hunter({ gestaltClasses: { "Blood Hunter": { ...HUNTER, caster: "third" } } })), /spellcasting/);
  assert.match(gestaltRecordError(hunter({ gestaltClasses: { "Blood Hunter": { ...HUNTER, training: { armor: ["<b>"], weapons: [], tools: [] } } } })), /training/);
  assert.match(gestaltRecordError(hunter({ gestaltClasses: { "Blood Hunter": { ...HUNTER, featLevels: [4, 4] } } })), /feat levels/);
  /* a core class can't be redefined, and a homebrew class still takes its subclass at 3 */
  assert.match(classDefError("Wizard", HUNTER), /plain name/);
  assert.match(classDefError("Bad|Name", HUNTER), /plain name/);
  const noSub = hunter(); delete noSub.classTracks[1].classes[0].subclassId;
  assert.match(gestaltRecordError(noSub), /subclass starting at level 3/);
  /* two Pact Magic classes can't be combined (only one Pact pool) */
  const twoPact = hunter(); twoPact.classTracks[0].classes[0] = { classId: "Warlock", subclassId: "2024|phb-2024|Warlock|Fiend Patron", level: 5 };
  assert.match(gestaltRecordError(twoPact), /Two Pact Magic/);
});

test("12.12: the homebrew class's rules feed hit dice, saves, prerequisites, training, feats and spell slots", () => {
  withClassDefs(hunter(), () => {
    assert.equal(isTrackClass("Blood Hunter"), true);
    assert.equal(gestaltHitDie("Wizard", "Blood Hunter"), 10);
    assert.deepEqual(saveOptions("balanced", "Wizard", "Blood Hunter").groups, [["dex", "wis"], ["int"]]);
    assert.equal(meetsPrerequisites("Blood Hunter", { dex: 12 }), false);
    assert.equal(meetsPrerequisites("Blood Hunter", { dex: 13 }), true);
    assert.deepEqual(combinedTraining("Wizard", "Blood Hunter").tools, [["Alchemist's supplies", ["Blood Hunter"]]]);
    assert.deepEqual(featOpportunities("heroic", "Fighter", "Blood Hunter", 6).map(o => [o.level, o.slots]), [[4, 2], [6, 1]]);
    assert.equal(casterKind("Blood Hunter"), "pact");
    const S = gestaltSpellSlots("balanced", [{ classId: "Wizard", level: 5 }, { classId: "Blood Hunter", level: 5 }]);
    assert.deepEqual(S.pact, { classes: ["Blood Hunter"], n: 2, level: 3, halved: false });
    assert.deepEqual(S.standard[0].slots, [4, 3, 2]);
  });
  /* outside the record, the class is unknown unless the browser registered it */
  assert.equal(isTrackClass("Blood Hunter"), false);
  registerClassDefs({ "Blood Hunter": HUNTER, "Broken": { hd: 3 } });
  assert.equal(isTrackClass("Blood Hunter"), true);
  assert.equal(isTrackClass("Broken"), false);
  assert.equal(casterKind("Blood Hunter"), "pact");
  registerClassDefs({});
  assert.equal(isTrackClass("Blood Hunter"), false);
  /* two homebrew classes with no save in a group: any save from that group */
  const other = { ...HUNTER, saves: ["dex", "con"], caster: "full" };
  withClassDefs({ gestaltClasses: { "Blood Hunter": HUNTER, "Mystic": other } }, () => {
    assert.deepEqual(saveOptions("balanced", "Blood Hunter", "Mystic").groups, [["dex", "con"], ["int"]]);
    assert.equal(casterKind("Mystic"), "full");
  });
  withClassDefs({ gestaltClasses: { A: { ...HUNTER, saves: ["dex", "con"] }, B: { ...HUNTER, saves: ["wis", "con"] } } }, () => {
    assert.deepEqual(saveOptions("balanced", "A", "B").groups, [["dex", "con", "wis"], ["str", "int", "cha"]]);
  });
});

test("a homebrew-class character levels up and down with its own Hit Die", () => {
  const c = hunter(); c.gestaltBuild = undefined; delete c.gestaltBuild;
  const up = gestaltLevelTo(c, 6);
  assert.equal(up.error, undefined);
  assert.equal(up.character.characterLevel, 6);
  assert.equal(gestaltRecordError(up.character), "");
  assert.equal(gestaltTracksError(gestaltLevelTo(up.character, 5).character), "");
});

test("12.13, 12.14: the DM approves homebrew classes and 2014 subclasses for a campaign", () => {
  const R = normalizeGestaltRules({ mode: "mixed", classes: ["Blood Hunter", "Wizard", "<x>", "Blood Hunter"], legacy: false });
  assert.deepEqual(R.classes, ["Blood Hunter"]);
  assert.equal(R.legacy, false);
  assert.equal(normalizeGestaltRules({}).legacy, true);
  const mixed = { mode: "mixed" };
  assert.match(gestaltCampaignError(mixed, hunter()), /hasn't approved Blood Hunter/);
  assert.equal(gestaltCampaignError({ ...mixed, classes: ["Blood Hunter"] }, hunter()), "");
  assert.equal(gestaltCampaignError(mixed, hunter(), { isDM: true }), "");
  assert.equal(gestaltPending(mixed, hunter()), "outside");
  assert.equal(gestaltPending({ ...mixed, classes: ["Blood Hunter"] }, hunter()), "");
  /* with approval on, a new one waits for the DM instead of being refused */
  assert.equal(gestaltCampaignError({ ...mixed, approval: true }, hunter()), "");
  /* a character saved before the DM withdrew the class keeps saving; switching to an unapproved class doesn't */
  assert.equal(gestaltCampaignError(mixed, hunter(), { existing: hunter() }), "");
  assert.match(gestaltCampaignError(mixed, hunter(), { existing: structuredClone(base) }), /hasn't approved/);
  /* legacy subclasses */
  const legacy = structuredClone(base); legacy.classTracks[0].classes[0].subclassId = "2024|phb-2014|Fighter|Purple Dragon Knight";
  assert.equal(isLegacySubclassId(legacy.classTracks[0].classes[0].subclassId), true);
  assert.equal(isLegacySubclassId(base.classTracks[0].classes[0].subclassId), false);
  assert.equal(gestaltCampaignError(mixed, legacy), "");
  assert.match(gestaltCampaignError({ ...mixed, legacy: false }, legacy), /2014 subclasses \(Purple Dragon Knight\)/);
  assert.equal(gestaltCampaignError({ ...mixed, legacy: false }, legacy, { existing: legacy }), "");
  assert.deepEqual(gestaltRulesChanges(mixed, { ...mixed, classes: ["Blood Hunter"], legacy: false }),
    ["Gestalt class approved: Blood Hunter", "No 2014 subclasses for Gestalt characters"]);
  assert.deepEqual(gestaltRulesChanges({ ...mixed, classes: ["Blood Hunter"] }, mixed), ["Gestalt class no longer approved: Blood Hunter"]);
});

test("security review: legacy subclasses are known by name, whatever source an id claims; odd class names are refused", () => {
  assert.equal(isLegacySubclassId("2024|phb-2024|Fighter|Samurai"), true);
  assert.equal(isLegacySubclassId("2024|homebrew|Fighter|Samurai"), true);
  assert.equal(isLegacySubclassId("2024|phb-2024|Wizard|Samurai"), false);
  assert.equal(isLegacySubclassId("2024|phb-2024|Fighter|Eldritch Knight"), false);
  assert.ok(LEGACY_SUBCLASS_NAMES.Fighter.includes("Samurai"));
  for (const name of ["toString", "constructor", "__proto__", "hasOwnProperty", "default"]) assert.match(classDefError(name, HUNTER), /plain name/, name);
  withClassDefs({}, () => { assert.equal(gestaltHitDie("toString", "Wizard"), 6); assert.equal(casterKind("toString"), ""); assert.equal(meetsPrerequisites("valueOf", {}), true); });
});

test("security review: a homebrew class entry gives the same Gestalt rules on every device", () => {
  const hb = { kind: "class", name: "Blood Hunter", hd: 10, pri: ["dex", "int"], saves: ["dex", "int", "con"], armor: ["light", "medium", "plate"], weapons: "Simple, Martial; <b>Bombs</b>", tools: "", cast: "pact", asi: [8, 4, 4, 30] };
  const def = classDefFromHomebrew(hb);
  assert.deepEqual(def, { hd: 10, saves: ["dex", "int"], prereq: [["dex"]], caster: "pact", training: { armor: ["Light", "Medium"], weapons: ["Simple", "Martial", "bBombs/b"], tools: [] }, featLevels: [4, 8] });
  assert.equal(classDefError("Blood Hunter", def), "");
  assert.equal(sameClassDef(def, structuredClone(def)), true);
  assert.equal(sameClassDef(def, { ...def, hd: 12 }), false);
  assert.equal(classDefFromHomebrew({ ...hb, book: true }), null);
  assert.deepEqual(classDefFromHomebrew({ kind: "class" }), { hd: 8, saves: [], prereq: [["str"]], caster: "none", training: { armor: [], weapons: [], tools: [] }, featLevels: [4, 8, 12, 16, 19] });
});

test("security re-review: a subclass id must name its own track's class (no 2014 subclass under another class)", () => {
  const legacy = structuredClone(base);
  for (const id of ["2024|phb-2024|Wizard|Samurai", "2024|phb-2024||Samurai", "2014|phb-2024|Fighter|Samurai", "2024||Fighter|Samurai", "2024|phb-2024|Fighter|", "Samurai"]) {
    legacy.classTracks[0].classes[0].subclassId = id;
    assert.match(gestaltRecordError(legacy), /belong to its track's class/, id);
  }
  legacy.classTracks[0].classes[0].subclassId = "2024|phb-2024|Fighter|Samurai";
  assert.equal(gestaltRecordError(legacy), "");
  assert.match(gestaltCampaignError({ mode: "mixed", legacy: false }, legacy), /2014 subclasses \(Samurai\)/);
});

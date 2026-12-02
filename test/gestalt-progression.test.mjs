import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DEFAULT_GESTALT_VARIANT, GESTALT_RULES_VERSION, GESTALT_VARIANTS,
  characterLevel, classLevel, gestaltRecordError, isGestalt,
} from "../src/character-progression.mjs";

const fighterWizard = JSON.parse(readFileSync(new URL("./e2e/fixtures/gestalt-fighter-wizard.json", import.meta.url)));

test("legacy 2014, revised 2024 and ordinary multiclass saves keep their existing rules", () => {
  const legacy = { cls: "Paladin", level: 5 };
  const revised = { ruleset: "standard", ed: "2024", cls: "Monk", level: 12 };
  const multiclass = { ed: "2024", cls: "Fighter", level: 2, multi: [{ cls: "Wizard", lv: 3 }] };
  for (const [record, expected] of [[legacy, 5], [revised, 12], [multiclass, 5]]) {
    const original = structuredClone(record);
    assert.equal(isGestalt(record), false);
    assert.equal(gestaltRecordError(record), "");
    assert.equal(characterLevel(record), expected);
    assert.equal(classLevel(record, record.cls), record.level);
    assert.deepEqual(record, original);
  }
  assert.equal(classLevel(multiclass, "Wizard"), 3);
  assert.equal(classLevel(multiclass, "Rogue"), 0);
});

test("Gestalt has one level across two complete tracks in all variants and track orders", () => {
  for (const variant of ["restrained", "balanced", "heroic"]) {
    for (let level = 1; level <= 20; level++) {
      const record = structuredClone(fighterWizard);
      record.gestaltVariant = variant;
      record.characterLevel = level;
      for (const track of record.classTracks) {
        const entry = track.classes[0];
        entry.level = level;
        if (level < 3) delete entry.subclassId;
      }
      for (let order = 0; order < 2; order++) {
        assert.equal(gestaltRecordError(record), "");
        assert.equal(characterLevel(record), level);
        assert.equal(classLevel(record, "Fighter"), level);
        assert.equal(classLevel(record, "Wizard"), level);
        assert.equal(classLevel(record, "Rogue"), 0);
        record.classTracks.reverse();
      }
    }
  }
  assert.equal(GESTALT_RULES_VERSION, 1);
  assert.equal(DEFAULT_GESTALT_VARIANT, "balanced");
  assert.equal(GESTALT_VARIANTS.balanced.classSkills, "higher-plus-one");
  assert.equal(GESTALT_VARIANTS.restrained.pactSlots, "limited-with-spellcasting");
  assert.equal(GESTALT_VARIANTS.heroic.standardSlots, "separate");
  assert.equal(GESTALT_VARIANTS.heroic.baseAttunement, 4);
});

test("invalid and future Gestalt records are rejected without changing the payload", () => {
  const cases = [
    ["2024", c => { c.ed = "2014"; }],
    ["version", c => { c.rulesVersion = 2; }],
    ["variant", c => { c.gestaltVariant = "__proto__"; }],
    ["id", c => { delete c.id; }],
    ["1 to 20", c => { c.characterLevel = 0; }],
    ["1 to 20", c => { c.characterLevel = 21; }],
    ["1 to 20", c => { c.characterLevel = "5"; }],
    ["agree", c => { c.totalLevel = 10; }],
    ["multiclassing", c => { c.gestaltOptions.allowMulticlassing = "yes"; /* Phase 13: on or off only */ }],
    ["multiclassing", c => { c.gestaltOptions = null; }],
    ["in their tracks", c => { c.multi = [{ cls: "Bard", lv: 1 }]; }],
    ["tracks", c => { c.classTracks.pop(); }],
    ["tracks", c => { c.classTracks[1].id = "A"; }],
    ["exactly one class", c => { c.classTracks[0].classes.push({ classId: "Monk", level: 1 }); }],
    ["supported class", c => { c.classTracks[0].classes[0] = null; }],
    ["supported class", c => { c.classTracks[0].classes[0].classId = "Blood Hunter"; }],
    ["different", c => { c.classTracks[0].classes[0].classId = "Wizard"; }],
    ["match the character level", c => { c.classTracks[1].classes[0].level = 4; }],
    ["subclass", c => { delete c.classTracks[1].classes[0].subclassId; }],
  ];
  for (const [message, modify] of cases) {
    const record = structuredClone(fighterWizard);
    modify(record);
    const original = structuredClone(record);
    assert.match(gestaltRecordError(record), new RegExp(message));
    assert.equal(characterLevel(record), 0);
    assert.equal(classLevel(record, "Fighter"), 0);
    assert.deepEqual(record, original);
  }
});

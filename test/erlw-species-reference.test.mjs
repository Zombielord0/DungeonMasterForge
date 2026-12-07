import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { joinSummaries } from "../tools/ref-summaries.mjs";

const load = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const all = joinSummaries(load("book-references"), load("reference-summaries"));
const erlw = all.filter(row => row.kind === "Species" && row.src === "erlw");
const refs = new Map(erlw.map(row => [row.name, row]));
/* Since 2026-12-07 every entry carries the book's full text, trait by trait (full: true). */
const trait = (name, label) => refs.get(name).details.find(([key]) => key === label)?.[1] ?? "";
const rule = name => refs.get(name).details.map(([label, text]) => label + ": " + text).join(" ");
const expected = {
  "Bugbear":25, "Changeling":17, "Dwarf (Mark of Warding)":51, "Elf (Mark of Shadow)":49,
  "Gnome (Mark of Scribing)":47, "Goblin":26, "Half-Elf (Variant; Mark of Detection)":40,
  "Half-Elf (Variant; Mark of Storm)":50, "Half-Orc (Variant; Mark of Finding)":41,
  "Halfling (Mark of Healing)":43, "Halfling (Mark of Hospitality)":44, "Hobgoblin":26,
  "Human (Mark of Handling)":42, "Human (Mark of Making)":45, "Human (Mark of Passage)":46,
  "Human (Mark of Sentinel)":48, "Human (Variant; Mark of Finding)":41, "Kalashtar":29,
  "Orc":31, "Shifter":33, "Shifter (Beasthide)":34, "Shifter (Longtooth)":34,
  "Shifter (Swiftstride)":34, "Shifter (Wildhunt)":34, "Warforged":35,
};
test("the existing ERLW references retain their source identities, pages and read-only lineage distinctions", () => {
  assert.deepEqual(Object.fromEntries(erlw.map(row => [row.name, row.page])), expected);
  assert.equal(erlw.length, Object.keys(expected).length);
  assert.ok(erlw.every(row => (row.ed || "2014") === "2014" && !row.srd && !row.playable));
  assert.ok(erlw.every(row => row.full === true && rule(row.name).length >= 200));
  assert.ok(erlw.every(row => !row.details.some(([label]) => ["Rules summary", "Named features", "Source status"].includes(label))));
  const revised = load("extra-options").filter(row => row.kind === "species" && row.src === "efota");
  assert.ok(["Changeling", "Kalashtar", "Shifter", "Warforged"].every(name =>
    revised.some(row => row.name === name && row.ed === "2024")));
  assert.match(trait("Hobgoblin", "Saving Face"), /allies you can see within 30 feet.*maximum bonus of \+5/);
});
test("legacy details preserve triggering boundaries, recharge and corrected publisher wording", () => {
  assert.match(trait("Bugbear", "Surprise Attack"), /surprise a creature and hit it.*first turn in combat.*2d6.*once per combat/);
  assert.match(trait("Goblin", "Fury of the Small"), /larger than yours.*extra damage equals your level.*short or long rest/);
  assert.match(trait("Shifter", "Shifting"), /Constitution modifier.*short or long rest/);
  assert.match(trait("Changeling", "Ability Score Increase"), /Charisma \+2, \+1 to one other ability score/);
  assert.match(trait("Warforged", "Integrated Protection"), /\+1 bonus to Armor Class.*other than a shield.*can't be removed against your will/);
  assert.match(trait("Half-Elf (Variant; Mark of Detection)", "Ability Score Increase"), /Wisdom \+2/);
  assert.match(trait("Human (Mark of Handling)", "Primal Connection"), /short or long rest/);
  assert.match(trait("Gnome (Mark of Scribing)", "Scribe's Insight"), /comprehend languages.*short or long rest.*magic mouth.*long rest/);
});
test("every Eberron reference is the full printed rules, not a partial summary", () => {
  for (const row of erlw) assert.ok(row.details.every(([, text]) => text.trim().length > 0), row.name);
  assert.match(rule("Dwarf (Mark of Warding)"), /Wards and Seals/);
  assert.match(rule("Elf (Mark of Shadow)"), /Shape Shadows/);
  for (const name of Object.keys(expected).filter(name => /^Shifter \(/.test(name))) assert.match(trait(name, "Shifting Feature"), /shift/i);
});
test("legacy builder receipts fill only directly evidenced core species mechanics", () => {
  assert.match(trait("Changeling", "Shapechanger"), /As an action.*never seen.*arrangement of limbs/);
  assert.match(trait("Changeling", "Changeling Instincts"), /two of the following skills.*Deception, Insight, Intimidation, and Persuasion/);
  assert.match(rule("Kalashtar"), /Wisdom saving throws.*psychic damage.*telepathically.*1 hour.*not to spells and other magical effects that put you to sleep/);
  assert.match(trait("Warforged", "Sentry's Rest"), /six hours in an inactive, motionless state.*doesn't render you unconscious/);
  assert.ok(!/creature type.*Construct|become a Construct/i.test(rule("Warforged")));
});

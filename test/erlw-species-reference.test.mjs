import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { joinSummaries } from "../tools/ref-summaries.mjs";

const load = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const all = joinSummaries(load("book-references"), load("reference-summaries"));
const erlw = all.filter(row => row.kind === "Species" && row.src === "erlw");
const refs = new Map(erlw.map(row => [row.name, row]));
const rule = name => refs.get(name).details.find(([label]) => label === "Rules summary")[1];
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
  assert.ok(erlw.every(row => rule(row.name).length >= 90));
  assert.ok(erlw.every(row => row.details.filter(([label]) => label === "Rules summary").length === 1));
  const revised = load("extra-options").filter(row => row.kind === "species" && row.src === "efota");
  assert.ok(["Changeling", "Kalashtar", "Shifter", "Warforged"].every(name =>
    revised.some(row => row.name === name && row.ed === "2024")));
  assert.match(refs.get("Hobgoblin").sum, /Saving Face/);
});
test("legacy details preserve triggering boundaries, recharge and corrected publisher wording", () => {
  assert.match(rule("Bugbear"), /if you surprised the target.*first turn/);
  assert.match(rule("Goblin"), /larger creature.*character level.*short or long rest/);
  assert.match(rule("Shifter"), /Constitution modifier.*short or long rest/);
  assert.match(rule("Hobgoblin"), /up to \+5.*visible allies/);
  assert.match(rule("Changeling"), /\+1 to a different score/);
  assert.match(rule("Warforged"), /non-shield armor.*against your will while you live/);
  assert.match(rule("Half-Elf (Variant; Mark of Detection)"), /Wisdom after errata/);
  assert.match(rule("Human (Mark of Handling)"), /short or long rest/);
  assert.match(rule("Gnome (Mark of Scribing)"), /Comprehend Languages once per short or long rest.*Magic Mouth.*long rest/);
});
test("unverified printed material stays expressly partial rather than borrowing a newer edition", () => {
  for (const name of ["Changeling","Kalashtar","Orc","Warforged","Dwarf (Mark of Warding)","Elf (Mark of Shadow)"]) {
    assert.match(refs.get(name).details.find(([label]) => label === "Source status")[1], /^Partial:/);
  }
  for (const name of Object.keys(expected).filter(name => /^Shifter \(/.test(name))) {
    assert.match(refs.get(name).details.find(([label]) => label === "Source status")[1], /not independently confirmed/);
  }
});
test("legacy builder receipts fill only directly evidenced core species mechanics", () => {
  assert.match(rule("Changeling"), /as an action.*limb arrangement.*must have seen it/i);
  assert.match(rule("Changeling"), /two of Deception, Insight, Intimidation, and Persuasion/);
  assert.match(rule("Kalashtar"), /Wisdom saves.*psychic damage.*visible creature.*one language.*one hour.*puts you to sleep/);
  assert.match(rule("Warforged"), /six motionless.*remain conscious.*\+1 AC.*one skill and one tool proficiency.*takes one hour/);
  assert.ok(!/creature type.*Construct|become a Construct/i.test(rule("Warforged")));
});

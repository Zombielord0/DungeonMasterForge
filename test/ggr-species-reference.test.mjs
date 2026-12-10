import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { joinSummaries } from "../tools/ref-summaries.mjs";

const load = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const all = joinSummaries(load("book-references"), load("reference-summaries"));
const ravnica = all.filter(row => row.kind === "Species" && row.src === "ggr");
const refs = new Map(ravnica.map(row => [row.name, row]));
/* Since 2026-12-07 every entry carries the book's full text, trait by trait (full: true). */
const facts = (name, label) => refs.get(name).details.find(([key]) => key === label)?.[1] ?? "";

test("existing Ravnica source identities remain separate nonplayable legacy references", () => {
  assert.deepEqual(ravnica.map(({name,page}) => [name,page]), [
    ["Centaur",15], ["Goblin",16], ["Loxodon",17], ["Minotaur",18], ["Simic Hybrid",20], ["Vedalken",21],
  ]);
  assert.ok(ravnica.every(x => (x.ed || "2014")==="2014" && !x.playable && !x.srd));
  assert.ok(!load("extra-options").some(x => x.kind==="species" && x.src==="ggr"));
  assert.ok(["Centaur", "Minotaur"].every(name => all.some(x => x.kind==="Species" && x.name===name && x.src==="mot")));
  assert.match(facts("Goblin", "Fury of the Small"), /short or long rest/);
  assert.match(facts("Goblin", "Alignment"), /neutral evil/);
  assert.ok(ravnica.every(x => x.full === true && !x.details.some(([label]) => label==="Legacy rules overview")));
});
test("Centaur, Loxodon and Minotaur retain the original action costs and restrictions", () => {
  assert.match(facts("Centaur","Charge"), /at least 30 feet straight.*same turn.*bonus action/);
  assert.match(facts("Centaur","Hooves"), /1d4 \+ your Strength modifier/);
  assert.match(facts("Centaur","Equine Build"), /4 extra feet/);
  assert.match(facts("Centaur","Survivor"), /Animal Handling, Medicine, Nature, or Survival/);
  assert.match(facts("Loxodon","Natural Armor"), /12 \+ your Constitution modifier.*shield's benefits apply.*Don't Stack/);
  assert.match(facts("Loxodon","Trunk"), /reach of 5 feet.*five times your Strength score.*can't wield weapons or shields/);
  assert.match(facts("Minotaur","Hammering Horns"), /Attack action.*bonus action.*within 5 feet.*Strength saving throw.*10 feet/);
});
test("Simic choices and Vedalken rest requirements remain printing-specific", () => {
  assert.match(facts("Simic Hybrid","Animal Enhancement"), /Manta Glide.*100 feet.*Nimble Climber.*Underwater Adaptation/);
  assert.match(facts("Simic Hybrid","Animal Enhancement"), /5th level.*Grappling Appendage.*Carapace.*heavy armor/);
  assert.match(facts("Simic Hybrid","Animal Enhancement"), /Acid Spit.*30 feet.*2d10.*Dexterity saving throw.*11th level.*3d10.*17th level.*4d10.*long rest/);
  assert.match(facts("Vedalken","Tireless Precision"), /Sleight of Hand.*one tool.*chosen skill or tool.*d4/);
  assert.match(facts("Vedalken","Partially Amphibious"), /1 hour.*long rest/);
});

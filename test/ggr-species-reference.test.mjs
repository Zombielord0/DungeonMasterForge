import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { joinSummaries } from "../tools/ref-summaries.mjs";

const load = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const all = joinSummaries(load("book-references"), load("reference-summaries"));
const ravnica = all.filter(row => row.kind === "Species" && row.src === "ggr");
const refs = new Map(ravnica.map(row => [row.name, row]));
const facts = (name, label) => refs.get(name).details.find(([key]) => key === label)[1];

test("existing Ravnica source identities remain separate nonplayable legacy references", () => {
  assert.deepEqual(ravnica.map(({name,page}) => [name,page]), [
    ["Centaur",15], ["Goblin",16], ["Loxodon",17], ["Minotaur",18], ["Simic Hybrid",20], ["Vedalken",21],
  ]);
  assert.ok(ravnica.every(x => (x.ed || "2014")==="2014" && !x.playable && !x.srd));
  assert.ok(!load("extra-options").some(x => x.kind==="species" && x.src==="ggr"));
  assert.ok(["Centaur", "Minotaur"].every(name => all.some(x => x.kind==="Species" && x.name===name && x.src==="mot")));
  assert.match(refs.get("Goblin").sum, /Fury of the Small.*once per short or long rest/);
  assert.ok(!refs.get("Goblin").details.some(([label]) => label==="Legacy rules overview"));
});
test("Centaur, Loxodon and Minotaur retain the original action costs and restrictions", () => {
  assert.match(facts("Centaur","Charge and Hooves"), /at least 30 ft.*on the same turn.*bonus action.*1d4/);
  assert.match(facts("Centaur","Equine Build and Survivor"), /4 extra ft.*Animal Handling, Medicine, Nature, or Survival/);
  assert.match(facts("Loxodon","Natural Armor"), /12 \+ Constitution modifier.*shields.*Do not combine/);
  assert.match(facts("Loxodon","Trunk and Keen Smell"), /5 ft.*five times your Strength score.*cannot wield weapons or shields/);
  assert.match(facts("Minotaur","Hammering Horns"), /Attack action.*bonus action.*within 5 ft.*Strength save.*10 ft/);
});
test("Simic choices and Vedalken rest requirements remain printing-specific", () => {
  assert.match(facts("Simic Hybrid","Animal Enhancement: level 1"), /Manta Glide.*100 ft.*Nimble Climber.*Underwater Adaptation/);
  assert.match(facts("Simic Hybrid","Animal Enhancement: level 5"), /different level-1 option.*Grappling Appendages.*bonus action.*Carapace.*not wearing heavy armor/);
  assert.match(facts("Simic Hybrid","Acid Spit: level-5 choice"), /creature or object.*within 30 ft.*2d10.*Dexterity save.*no damage on success.*3d10 at level 11.*4d10 at level 17.*minimum 1.*long rest/);
  assert.match(facts("Vedalken","Tireless Precision"), /one tool.*Sleight of Hand.*1d4.*chosen skill or tool/);
  assert.match(facts("Vedalken","Partially Amphibious"), /one hour.*long rest/);
});

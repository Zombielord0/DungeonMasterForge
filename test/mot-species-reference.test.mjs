import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { joinSummaries } from "../tools/ref-summaries.mjs";

const load = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const all = joinSummaries(load("book-references"), load("reference-summaries"));
const theros = all.filter(row => row.kind === "Species" && row.src === "mot");
const refs = new Map(theros.map(row => [row.name, row]));
const fact = (name, label) => refs.get(name).details.find(([key]) => key === label)[1];

test("Theros keeps five exact legacy source identities while publishing no new selectable species", () => {
  assert.deepEqual(theros.map(({name,page}) => [name,page]), [
    ["Centaur",18], ["Leonin",20], ["Minotaur",22], ["Satyr",24], ["Triton",26],
  ]);
  assert.ok(theros.every(row => (row.ed || "2014") === "2014" && !row.playable && !row.srd));
  assert.ok(!load("extra-options").some(row => row.kind==="species" && row.src==="mot"));
  for (const name of ["Centaur","Minotaur","Triton"]) {
    assert.ok(refs.get(name).sum.length > 200);
    assert.ok(!refs.get(name).details.some(([label]) => label === "Legacy rules overview"));
  }
  assert.ok(all.some(row => row.kind==="Species" && row.name==="Satyr" && row.src==="mpmm"));
});
test("the two thin Theros references show checked legacy details without full-source certification", () => {
  assert.match(fact("Leonin", "Claws and Hunter’s Instincts"), /1d4.*slashing.*Athletics, Intimidation, Perception, or Survival/);
  assert.match(fact("Leonin", "Daunting Roar"), /bonus action.*within 10 ft.*hear you.*Wisdom.*Constitution modifier.*end of your next turn.*short or long rest/);
  assert.match(fact("Satyr", "Ram and Magic Resistance"), /1d4.*bludgeoning.*spells or other magical effects.*not the later spell-only version/);
  assert.match(fact("Satyr", "Mirthful Leaps and Reveler"), /1d8 feet.*from standing.*movement normally.*Performance, Persuasion.*musical instrument/);
  assert.match(fact("Leonin", "Source status"), /^Partial source review: exact legacy p\. 21/);
  assert.match(fact("Satyr", "Source status"), /^Partial source review: exact legacy p\. 25/);
});

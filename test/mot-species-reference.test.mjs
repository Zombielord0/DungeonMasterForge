import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { joinSummaries } from "../tools/ref-summaries.mjs";

const load = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const all = joinSummaries(load("book-references"), load("reference-summaries"));
const theros = all.filter(row => row.kind === "Species" && row.src === "mot");
const refs = new Map(theros.map(row => [row.name, row]));
/* Since 2026-12-07 every entry carries the book's full text, trait by trait (full: true). */
const fact = (name, label) => refs.get(name).details.find(([key]) => key === label)?.[1] ?? "";

test("Theros keeps five exact legacy source identities while publishing no new selectable species", () => {
  assert.deepEqual(theros.map(({name,page}) => [name,page]), [
    ["Centaur",18], ["Leonin",20], ["Minotaur",22], ["Satyr",24], ["Triton",26],
  ]);
  assert.ok(theros.every(row => (row.ed || "2014") === "2014" && !row.playable && !row.srd));
  assert.ok(!load("extra-options").some(row => row.kind==="species" && row.src==="mot"));
  for (const name of ["Centaur","Minotaur","Triton"]) {
    assert.ok(refs.get(name).full === true && refs.get(name).details.length >= 8);
    assert.ok(!refs.get(name).details.some(([label]) => label === "Legacy rules overview"));
  }
  assert.match(fact("Centaur", "Alignment"), /Lagonna.*Pheres/);
  assert.match(fact("Minotaur", "Alignment"), /Skophos/);
  assert.ok(all.some(row => row.kind==="Species" && row.name==="Satyr" && row.src==="mpmm"));
});
test("the two thin Theros references now show the full printed traits", () => {
  assert.match(fact("Leonin", "Claws"), /slashing damage equal to 1d4 \+ your Strength modifier/);
  assert.match(fact("Leonin", "Hunter's Instincts"), /Athletics, Intimidation, Perception, or Survival/);
  assert.match(fact("Leonin", "Daunting Roar"), /bonus action.*within 10 feet.*hear you.*Wisdom saving throw.*end of your next turn.*Constitution modifier.*short or long rest/);
  assert.match(fact("Satyr", "Ram"), /1d4 \+ your Strength modifier/);
  assert.match(fact("Satyr", "Magic Resistance"), /spells and other magical effects/);
  assert.match(fact("Satyr", "Mirthful Leaps"), /d8.*standing jump.*costs movement as normal/);
  assert.match(fact("Satyr", "Reveler"), /Performance and Persuasion.*musical instrument/);
  assert.ok(["Leonin", "Satyr"].every(name => refs.get(name).full === true && !refs.get(name).details.some(([label]) => label === "Source status")));
});

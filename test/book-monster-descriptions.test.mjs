import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describeBookMonsters } from "../tools/book-monster-descriptions.mjs";
import { annotateMonsterContent } from "../tools/monster-content-metadata.mjs";

const raw = JSON.parse(readFileSync(new URL("../data/monsters.json", import.meta.url), "utf8"));
const books = JSON.parse(readFileSync(new URL("../data/extra-books.json",import.meta.url),"utf8")).books;
const rows=raw["2024"];
const after=describeBookMonsters(raw)["2024"];
test("five matched private source entries gain original descriptions without an eligibility change",()=>{
  for (const [n,src,page] of [["Dracolich","mm-2025",102],["Larva","mm-2025",193],
      ["Ebonbane","rthw",150],["Harkon Lukas","rthw",124],["Swarm of Corrupted Rats","wthc",undefined]]) {
    const i=rows.findIndex(r=>r.n===n&&r.src===src&&r.page===page);
    assert.ok(i>=0,n);
    assert.ok(after[i].desc?.trim(),n);
    const {desc,...rest}=after[i];
    assert.deepEqual(rest,rows[i],n);
    assert.equal(annotateMonsterContent([after[i]],"2024",books)[0].monsterContentStatus,"reference_only",n);
  }
});
test("an unpaginated homonym cannot receive the Hellfire Club description",()=>{
  const rat = rows.find(r=>r.n==="Swarm of Corrupted Rats");
  for(const set of [[{...rat,src:"mm-2025"}],[{...rat,traits:[]}],[rat,rat],[{...rat,page:12}]]) {
    assert.deepEqual(describeBookMonsters({"2024":set})["2024"],set);
  }
});

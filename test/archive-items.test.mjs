import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { integrateArchiveItems, mergeArchiveItemBooks } from "../tools/archive-items.mjs";

const read = name => JSON.parse(readFileSync(new URL("../data/" + name + ".json", import.meta.url), "utf8"));
const rows = read("archive-item-index").flatMap(name => read(name.slice(0,-5)));
const existingBooks = read("extra-books").books;
const books = mergeArchiveItemBooks(existingBooks, read("archive-item-books"));
const core = read("items"), extras = read("extra-items"), refs = read("book-references");

test("731 accepted archive items append without changing prior entries or inferred weights/prices", () => {
  const result = integrateArchiveItems(core, extras, refs, rows, books);
  assert.equal(rows.length, 731);
  assert.equal(result.magic.length, 437);
  assert.ok(result.magic.every(x => x.ed==="2014"));
  assert.equal(result.core["2014"].eq.length - core["2014"].eq.length, 120);
  assert.equal(result.core["2024"].eq.length - core["2024"].eq.length, 174);
  for (const ed of ["2014","2024"]) {
    assert.equal(result.core[ed].mi,core[ed].mi);
    assert.deepEqual(result.core[ed].eq.slice(0,core[ed].eq.length),core[ed].eq);
    assert.ok(result.core[ed].eq.slice(core[ed].eq.length).every(item => item.k && item.ed===ed && item.gp===null && item.w===null));
  }
  assert.ok(result.magic.every(x => x.archiveManual && x.manualEffects && x.src && x.page));
  const helm=result.magic.find(x=>x.n==="Spelljamming Helm");
  assert.deepEqual([helm.ed,helm.src,helm.page,helm.r,helm.att],["2014","aag",23,"Rare","Required by a spellcaster"]);
});

test("rejects both existing and new within-edition collisions, missing pages and wrong editions", () => {
  const x=rows[0];
  assert.throws(()=>integrateArchiveItems(core,extras,refs,[x,x],books),/colliding/);
  assert.throws(()=>integrateArchiveItems(core,extras,refs,[{...x,n:core[x.ed].eq[0].n}],books),/colliding/);
  assert.throws(()=>integrateArchiveItems(core,extras,refs,[{...x,ed:"2024",src:"phb-2024",n:"Portable Ram"}],books),/colliding/);
  assert.throws(()=>integrateArchiveItems(core,extras,refs,[{...x,ed:"2024",src:"dmg-2024",n:"Apparatus of Kwalish"}],books,read("archive-item-known-aliases")),/colliding/);
  assert.throws(()=>integrateArchiveItems(core,extras,refs,[{...x,page:null}],books),/Invalid/);
  for (const n of ["Ceremonial dagger (Legion of", "Embossed stopper with", "X".repeat(60)]) {
    assert.throws(()=>integrateArchiveItems(core,extras,refs,[{...x,n}],books),/Invalid/);
  }
  assert.throws(()=>integrateArchiveItems(core,extras,refs,[{...x,ed:x.ed==="2024"?"2014":"2024"}],books),/Invalid/);
});

test("matching explicit book metadata is preserved and conflicting source mappings fail closed", () => {
  const [code,value]=Object.entries(read("archive-item-books"))[0];
  const rich={...value,year:"test"};
  assert.equal(mergeArchiveItemBooks({[code]:rich},{[code]:value})[code],rich);
  assert.throws(()=>mergeArchiveItemBooks({[code]:{...value,name:"Wrong source"}},{[code]:value}), /collision/);
});

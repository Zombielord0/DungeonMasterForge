import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {refCR, refStandIn, standInPool, joinStandIns} from "../tools/ref-standins.mjs";
/* Free stand-ins for the legacy monster book references (owner, 2026-12-08): the closest SRD or open-licensed stat block. */
const data = f => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf8"));
const refs = data("book-references.json"), pool = standInPool(data("monsters.json")["2014"], data("extra-monsters.json"));
const mon = (name, d) => ({ kind: "Monster", name, src: "x", details: Object.entries(d) });

test("challenge ratings read from the book line", () => {
  assert.equal(refCR("1/4 (50 XP)"), 0.25);
  assert.equal(refCR("13"), 13);
  assert.equal(refCR(""), null);
});
test("a shared name, then type, CR and size decide", () => {
  const p = [
    { n: "Duergar", type: "humanoid", cr: 1, size: "Medium", hp: 26, actions: [["War Pick", ""]] },
    { n: "Knight", type: "humanoid", cr: 3, size: "Medium", hp: 52, actions: [["Longsword", ""]] },
    { n: "Ogre", type: "giant", cr: 2, size: "Large", hp: 59, actions: [["Club", ""]] },
    { n: "Imp", type: "fiend", cr: 1, size: "Tiny", hp: 10, actions: [["Sting", ""]] }];
  assert.deepEqual(refStandIn(mon("Duergar Soulblade", { "Creature type": "humanoid (dwarf)", "Challenge rating": "1", Size: "Medium" }), p), { n: "Duergar", src: null });
  assert.deepEqual(refStandIn(mon("Giff", { "Creature type": "humanoid", "Challenge rating": "3", Size: "Medium" }), p), { n: "Knight", src: null });
  assert.deepEqual(refStandIn(mon("Vargouille", { "Creature type": "fiend", "Challenge rating": "1", Size: "Tiny" }), p), { n: "Imp", src: null });
});
test("the pool keeps playable stat blocks only, and extras need their book", () => {
  const p = standInPool([{ n: "A", cr: 1, hp: 5, size: "Small", actions: [["Hit", ""]] }, { n: "B", cr: 1, hp: 5, size: "Small", actions: [] }],
    [{ n: "C", src: "tob", cr: 1, hp: 5, size: "Small", actions: [["Hit", ""]] }, { n: "D", cr: 1, hp: 5, size: "Small", actions: [["Hit", ""]] },
      { n: "E", src: "tob", ed: "2024", cr: 1, hp: 5, size: "Small", actions: [["Hit", ""]] }]);
  assert.deepEqual(p.map(m => m.n), ["A", "C"]);
});
test("references with no fixed CR: name matches only, never scaling spirits", () => {
  assert.deepEqual(refStandIn(mon("Simic Merfolk", {}), pool), { n: "Merfolk", src: null });
  assert.deepEqual(refStandIn(mon("Adult Red Dracolich", {}), pool), { n: "Adult Red Dragon", src: null });
  assert.equal(refStandIn(mon("Shadow Spirit", {}), pool), null);
  assert.equal(refStandIn(mon("Homunculus Servant", {}), pool), null);
});
test("census: every legacy monster reference with a challenge rating has a stand-in, and every stand-in exists", () => {
  const rows = joinStandIns(refs, pool).filter(r => r.kind === "Monster");
  assert.equal(rows.length, 1136);
  const withCR = rows.filter(r => r.src !== "mm-2014" && refCR(Object.fromEntries(r.details)["Challenge rating"]) !== null);
  /* owner, 2026-12-16: the 2014 Monster Manual's 128 are book references with their numbers and no stand-in */
  const mm = rows.filter(r => r.src === "mm-2014");
  assert.equal(mm.length, 128);
  assert.deepEqual(mm.filter(r => r.standIn).map(r => r.name), []);
  assert.deepEqual(mm.filter(r => !Object.fromEntries(r.details)["Armor class"] || !Object.fromEntries(r.details)["Actions"]).map(r => r.name), []);
  assert.deepEqual(withCR.filter(r => !r.standIn).map(r => r.name), []);
  const known = new Set(pool.map(m => m.n + "|" + (m.src || "")));
  assert.deepEqual(rows.filter(r => r.standIn && !known.has(r.standIn.n + "|" + (r.standIn.src || ""))).map(r => r.name), []);
  assert.ok(rows.filter(r => r.standIn).length >= 960);
  /* the same data gives the same picks */
  assert.deepEqual(joinStandIns(refs, pool).map(r => r.standIn ?? null), joinStandIns(refs, [...pool]).map(r => r.standIn ?? null));
  /* other kinds and 2024 rows are untouched */
  assert.ok(joinStandIns(refs, pool).every(r => r.kind === "Monster" || !r.standIn));
});
import {joinMonsterNotes} from "../tools/ref-monster-notes.mjs";
import {joinSummaries} from "../tools/ref-summaries.mjs";
test("own-words descriptions: a reprint's text covers the older book, a typo stops the build", () => {
  const rows = [{ kind: "Monster", name: "Giff", src: "vgm" }, { kind: "Monster", name: "Giff", src: "mpmm" }, { kind: "Monster", name: "Cow", src: "vgm" }, { kind: "Spell", name: "Giff", src: "vgm" }];
  const out = joinMonsterNotes(rows, { mpmm: { Giff: "A hippo-headed mercenary." }, vgm: { Cow: "A cow." } });
  assert.deepEqual(out.map(r => r.sum ?? null), ["A hippo-headed mercenary.", "A hippo-headed mercenary.", "A cow.", null]);
  assert.equal(joinMonsterNotes([{ kind: "Monster", name: "Giff", src: "vgm", sum: "Kept." }], { vgm: { Giff: "New." } })[0].sum, "Kept.");
  assert.throws(() => joinMonsterNotes(rows, { vgm: { Giffy: "Typo." } }), /no vgm monster reference named Giffy/);
});
test("census: all 1,136 legacy monster references have a short description", () => {
  const rows = joinMonsterNotes(joinSummaries(refs, data("reference-summaries.json")), data("reference-monster-notes.json")).filter(r => r.kind === "Monster");
  assert.equal(rows.length, 1136);
  assert.deepEqual(rows.filter(r => !r.sum).map(r => r.src + ":" + r.name), []);
  /* short: one or two sentences, never a pasted block */
  assert.deepEqual(rows.filter(r => r.sum.length > 400).map(r => r.name), []);
});

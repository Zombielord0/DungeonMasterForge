import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
/* C7 (2026-12-08): the sheet's explicit magic item rules (src/app/13j-item-rules.js). Every number must match the SRD
   wording in data/items.json, so a data change can't quietly break a rule. */
const items = JSON.parse(readFileSync(new URL("../data/items.json", import.meta.url), "utf8"));
const ctx = { AB: ["str", "dex", "con", "int", "wis", "cha"], mod: s => Math.floor((s - 10) / 2), itemRulesIncomplete: () => false, inventoryEffectActive: i => i.eq !== false,
  edOf: c => c.ed, totalLv: c => c.level, inventoryCatalogItem: i => i.refObj };
vm.createContext(ctx);
const plain = v => v == null ? v : JSON.parse(JSON.stringify(v)); /* objects made inside the vm have another Object prototype */
vm.runInContext(readFileSync(new URL("../src/app/13j-item-rules.js", import.meta.url), "utf8") + ";this.itemRuleOf=itemRuleOf;this.itemScores=itemScores;this.itemHpApply=itemHpApply;this.effScore=effScore;this.itemVariantChoices=itemVariantChoices;", ctx);
const core = ed => items[ed].mi.filter(x => !x.src);
const find = (ed, n) => { const x = core(ed).find(y => y.n === n); assert.ok(x, ed + " " + n); return { ...x, ed }; };
const text = x => String(x.d).replace(/[*_]/g, "");
const NAME = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };

test("score items: the number in the rule is the number in the book", () => {
  let n = 0;
  for (const ed of ["2014", "2024"]) for (const x of core(ed)) {
    const r = plain(ctx.itemRuleOf({ n: x.n }, { ...x, ed }));
    if (!r?.set && !r?.add) continue;
    for (const [a, v] of Object.entries(r.set || {})) { assert.match(text(x), new RegExp(`${NAME[a]}(?: score)? (?:is|changes to)(?: a)? ${v}\\b`), ed + " " + x.n); n++; }
    for (const [a, [plus, max]] of Object.entries(r.add || {})) { assert.match(text(x), new RegExp(`${NAME[a]}(?: score)? increases by ${plus}, to a maximum of ${max}`), ed + " " + x.n); n++; }
  }
  assert.ok(n >= 16, "score rules found: " + n);
});
test("2024 Belt of Giant Strength and Ioun Stone: the kind decides, and every kind is in the book", () => {
  const belt = find("2024", "Belt of Giant Strength");
  for (const [k, v] of [["Hill", 21], ["Frost", 23], ["Stone", 23], ["Fire", 25], ["Cloud", 27], ["Storm", 29]]) {
    assert.deepEqual(plain(ctx.itemRuleOf({ n: belt.n, variant: k }, belt).set), { str: v });
    assert.match(text(belt), new RegExp(`\\((?:[a-z ]*\\b${k.toLowerCase()}\\b[a-z ]*)\\)${v}`), k);
  }
  assert.deepEqual(plain(ctx.itemRuleOf({ n: "Belt of Giant Strength (fire)" }, belt).set), { str: 25 }, "kind from the name");
  assert.deepEqual(plain(ctx.itemRuleOf({ n: belt.n }, belt)), { needsVariant: true });
  const ioun = find("2024", "Ioun Stone");
  for (const k of ctx.itemVariantChoices(ioun)) assert.match(text(ioun), new RegExp(`(^|\\n)\\s*${k} \\(`), "Ioun Stone kind " + k);
  assert.deepEqual(plain(ctx.itemRuleOf({ n: ioun.n, variant: "Leadership" }, ioun).add), { cha: [2, 20] });
  assert.equal(ctx.itemRuleOf({ n: ioun.n, variant: "Protection" }, ioun), null, "Protection is counted with the other protective items");
});
test("spell, AC and armor rules match the book", () => {
  for (const ed of ["2014", "2024"]) {
    const robe = find(ed, "Robe of the Archmagi"), power = find(ed, "Staff of Power"), magi = find(ed, "Staff of the Magi");
    assert.match(text(robe), /base Armor Class is 15 (?:\+|plus) your Dexterity modifier/);
    assert.match(text(robe), /spell save DC and spell attack bonus each increase by 2/);
    assert.deepEqual(plain(ctx.itemRuleOf({}, robe)), { baseAC: { base: 15, dex: true, cap: null }, spellAtk: 2, spellDC: 2 });
    assert.match(text(power), /\+2 bonus to Armor Class, saving throws, and spell attack rolls/);
    assert.deepEqual(plain(ctx.itemRuleOf({}, power)), { ac: 2, spellAtk: 2 });
    assert.match(text(magi), /\+2 bonus to spell attack rolls/);
    for (const k of [1, 2, 3]) { const w = find(ed, ed === "2014" ? `Wand of the War Mage, +${k}` : `Wand of the War Mage +${k}`); assert.match(text(w), new RegExp(`\\+${k} bonus to spell attack rolls`)); assert.equal(ctx.itemRuleOf({}, w).spellAtk, k); }
    assert.match(text(find(ed, "Elven Chain")), /considered (?:proficient|trained) with this armor/);
    assert.match(text(find(ed, "Mithral Armor")), /Disadvantage on Dexterity \(Stealth\) checks or has a Strength requirement, the mithral version of the armor doesn't/i);
    const sun = text(find(ed, "Sun Blade"));
    assert.match(sun, /Finesse property/i); assert.match(sun, /Radiant damage instead of Slashing damage/i); assert.match(sun, /extra 1d8 Radiant damage/i);
    assert.match(text(find(ed, "Flame Tongue")), /extra 2d6 fire damage/i);
    assert.match(text(find(ed, "Frost Brand")), /extra 1d6 cold damage/i);
    assert.match(text(find(ed, "Mace of Disruption")), /Fiend or an Undead[\s\S]*extra 2d6 Radiant damage/i);
    for (const k of [1, 2, 3]) { const a = find(ed, `Ammunition, +${k}`); assert.equal(ctx.itemRuleOf({}, a).ammo, k); if (ed === "2014" || k > 1) assert.match(text(a), new RegExp(`\\+${k} bonus to attack`)); }
  }
  assert.match(text(find("2014", "Winged Boots")), /flying speed equal to your walking speed/);
  assert.match(text(find("2024", "Winged Boots")), /4 charges[\s\S]*expend 1 charge, gaining a Fly Speed of 30 feet for 1 hour/);
  assert.equal(ctx.itemRuleOf({}, find("2024", "Winged Boots")).fly, undefined, "2024 boots fly only on a charge");
});
test("book items get only their ability-score rule; custom items and reference rows never get a rule", () => {
  const amulet = find("2014", "Amulet of Health");
  /* QA 2026-12-17: a book-printed score item sets its score; its other rules (AC, spell bonuses...) still need the core row */
  assert.equal(JSON.stringify(ctx.itemRuleOf({}, { ...amulet, src: "dmg" })), JSON.stringify({ set: { con: 19 } }));
  assert.equal(ctx.itemRuleOf({}, { ...find("2014", "Staff of Power"), src: "dmg" }), null);
  assert.equal(ctx.itemRuleOf({}, { ...amulet, kind: "custom" }), null);
  assert.equal(ctx.itemRuleOf({}, { ...amulet, referenceOnly: true }), null);
});
test("scores take the higher value, raises stop at their maximum, and HP follows Constitution", () => {
  const ed = "2014", belt = find(ed, "Belt of Hill Giant Strength"), dwarf = find(ed, "Belt of Dwarvenkind"), amulet = find(ed, "Amulet of Health");
  const c = { ed, level: 3, scores: { str: 22, dex: 10, con: 19, int: 10, wis: 10, cha: 10 }, hp: 30, hpCur: 30,
    inv: [{ n: belt.n, refObj: belt, qty: 1, eq: true }, { n: dwarf.n, refObj: dwarf, qty: 1, eq: true }] };
  const S = ctx.itemScores(c);
  assert.equal(S.scores.str, 22, "never lower");
  assert.equal(S.scores.con, 20, "+2 up to 20");
  c.inv.push({ n: amulet.n, refObj: amulet, qty: 1, eq: true }); c.scores.con = 12;
  c.itemScores = { con: ctx.itemScores(c).scores.con }; ctx.itemHpApply(c);
  assert.equal(c.itemScores.con, 19); assert.equal(c.hp, 30 + (4 - 1) * 3); assert.equal(c.hpItemAdj, 9);
  c.itemScores = undefined; ctx.itemHpApply(c);
  assert.equal(c.hp, 30); assert.equal(c.hpItemAdj, undefined);
});

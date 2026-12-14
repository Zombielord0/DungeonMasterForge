// Combat C8 (2026-12-08): area damage order, Evasion, heroes' turn economy and the 2014 Lucky feat, as pure helpers.
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
const area = readFileSync(new URL("../src/app/05e-area-effects.js", import.meta.url), "utf8");
const fight = readFileSync(new URL("../src/app/05b-fight.js", import.meta.url), "utf8");
const dice = readFileSync(new URL("../src/app/13c-dice-conditions-casting.js", import.meta.url), "utf8");
const undo = readFileSync(new URL("../src/app/13k-cast-undo.js", import.meta.url), "utf8");
const stub = { document: { addEventListener() {} }, Store: { readOnly: false }, window: {}, FOE_ECON_SLOTS: [["action"], ["bonus"], ["reaction"]],
  COND_INCAP: ["incapacitated", "paralyzed", "petrified", "stunned", "unconscious"], condOn: (c, k) => !!(c.conds || {})[k], hasChoice: (c, k, id) => (c.choices?.[k] || []).includes(id),
  edOf: c => c.ed, starryForm: () => null, classFeatureLevel: () => 0, resLeft: (c, r) => r.max - (+c.used?.[r.key] || 0),
  d20: () => 10, pcResources: c => c.res || [], revisedLuckyResource: () => null };
const ctx = vm.createContext(stub);
vm.runInContext(area.slice(0, area.indexOf("/* ---- the panel ---- */")) + area.slice(area.indexOf("/* ---- C8.3"), area.indexOf("/* ---- events ---- */")), ctx);
vm.runInContext(fight.slice(fight.indexOf("function fightSaveTotal("), fight.indexOf("function fightOnTurn(")), ctx);
vm.runInContext(dice.slice(dice.indexOf("function deathSaveAdjust("), dice.indexOf("function concSave(")), ctx);
vm.runInContext(dice.slice(dice.indexOf("const PARTY_SUPPORT_TARGET_RULES"), dice.indexOf("function castSupportTargetsUpdate")), ctx);
const run = s => vm.runInContext(s, ctx);

test("area damage: the save halves (rounding down), Evasion only on DEX saves for half", () => {
  const base = run("areaBaseDamage");
  assert.equal(base(21, { ab: "dex", onSave: "half" }, true, false), 10);
  assert.equal(base(21, { ab: "dex", onSave: "half" }, false, false), 21);
  assert.equal(base(21, { ab: "dex", onSave: "half" }, true, true), 0);
  assert.equal(base(21, { ab: "dex", onSave: "half" }, false, true), 10);
  assert.equal(base(21, { ab: "con", onSave: "half" }, false, true), 21, "Evasion is for Dexterity saves only");
  assert.equal(base(21, { ab: "dex", onSave: "none" }, false, true), 21, "Evasion doesn't change a save for no damage");
  assert.equal(base(21, { ab: "dex", onSave: "none" }, true, false), 0);
  assert.equal(base(21, { ab: "dex", onSave: "half" }, null, false), null, "an unresolved save waits for the DM");
  assert.equal(base(21, { ab: "" }, null, false), 21);
});
test("a hero has Evasion from a class feature, a species trait or Superior Hunter's Defense, but not while incapacitated", () => {
  const ev = run("areaEvasionPC");
  assert.equal(ev({ feats: [{ f: "Evasion" }] }), true);
  assert.equal(ev({ traits: ["Evasion"] }), true);
  assert.equal(ev({ choices: { "Superior Hunter's Defense": ["evasion"] } }), true);
  assert.equal(ev({ feats: [{ f: "Evasion" }], conds: { stunned: true } }), false);
  assert.equal(ev({ feats: [{ f: "Evasion" }], death: { dead: true } }), false);
  assert.equal(ev({ feats: [] }), false);
});
test("a hero's action, bonus action and reaction: marked, cleared, and back at the start of their turn", () => {
  const e = {}, w = { t: "pc", id: "pt1" };
  assert.equal(run("pcEconToggle")(e, w, "reaction"), true);
  assert.deepEqual(JSON.parse(JSON.stringify(e.pcEcon)), { pt1: { reaction: true } });
  assert.equal(run("pcEconToggle")(e, w, "nonsense"), false);
  run("pcEconToggle")(e, w, "reaction");
  assert.deepEqual(JSON.parse(JSON.stringify(e.pcEcon)), {}, "un-marking the last one leaves no empty entry");
  run("pcEconToggle")(e, w, "action"); run("pcEconTurnStart")(e, w);
  assert.equal(e.pcEcon.pt1, undefined);
});
test("2014 Lucky: after the roll, one more d20 and keep the better; once per roll; spends a point", () => {
  const pc = { ed: "2014", used: {}, res: [{ key: "luckfeat", max: 3 }], scores: {} };
  const spec = { w: { pc }, ab: "dex", dc: 15, bonus: 3, state: { adv: [], dis: [], pen: 0, fail: "" }, conc: false };
  const p = { saveRoll: { ok: false, raw: 6, text: "DEX save: 6" } };
  const r = run("fightResourceSave")(spec, p, "lucky14", "normal", () => 14);
  assert.equal(r.ok, true); assert.equal(r.raw, 14); assert.equal(r.lucky14, true); assert.equal(pc.used.luckfeat, 1);
  assert.equal(run("fightResourceSave")(spec, { saveRoll: r }, "lucky14", "normal", () => 20), null, "not twice on the same roll");
  const low = run("fightResourceSave")(spec, { saveRoll: { ok: false, raw: 9 } }, "lucky14", "normal", () => 2);
  assert.equal(low.raw, 9, "a worse new die keeps the old one");
  assert.equal(run("fightResourceSave")({ ...spec, w: { pc: { ...pc, ed: "2024" } } }, p, "lucky14"), null, "2014 rules only");
  assert.equal(run("fightResourceSave")(spec, { }, "lucky14"), null, "only after a roll");
});
test("manual death-save adjustments enforce limits, stable state and death", () => {
  const effects = [];
  const c = vm.createContext({ toast() {}, artificerRecordDeath: () => effects.push("artificer"), companionOnOwnerDeath: () => effects.push("companion") });
  vm.runInContext(dice.slice(dice.indexOf("function deathSaveAdjust("), dice.indexOf("function concSave(")), c);
  const adjust = vm.runInContext("deathSaveAdjust", c), pc = { name: "Mira", hpCur: 0, death: { s: 0, f: 0 } };
  assert.equal(adjust(pc, "s"), true); assert.equal(pc.death.s, 1); assert.ok(!pc.death.stable);
  adjust(pc, "s"); assert.equal(adjust(pc, "s"), true); assert.equal(pc.death.stable, true);
  assert.equal(adjust(pc, "s"), false, "success count is capped at three");
  adjust(pc, "f"); assert.equal(pc.death.stable, false, "a new failure clears stable status");
  adjust(pc, "f"); assert.equal(adjust(pc, "f"), true); assert.equal(pc.death.dead, true);
  assert.deepEqual(effects, ["artificer", "companion"]);
  assert.equal(adjust(pc, "f"), false, "death-save controls stop once dead");
  assert.equal(adjust({ hpCur: 1, death: {} }, "s"), false, "death saves require zero HP");
});
test("party support spell target limits scale by slot where the spell allows it", () => {
  const limit=run("spellSupportTargetLimit");
  assert.equal(limit({n:"Bless",l:1},1),3);
  assert.equal(limit({n:"Bless",l:1},3),5);
  assert.equal(limit({n:"Haste",l:3},5),1);
  assert.equal(limit({n:"Aid",l:2},4),3);
  assert.equal(limit({n:"Fireball",l:3},5),0,"non-support spells do not get the party picker");
});
test("party support target limits match the SRD higher-level text in each edition", () => {
  const limit=run("spellSupportTargetLimit");
  for (const ed of ["2014","2024"]) {
    assert.equal(limit({n:"Darkvision",l:2},5,ed),1,`Darkvision ${ed} doesn't scale`);
    assert.equal(limit({n:"Enhance Ability",l:2},2,ed),1,`Enhance Ability ${ed} at 2nd`);
    assert.equal(limit({n:"Enhance Ability",l:2},4,ed),3,`Enhance Ability ${ed}: one more per slot above 2nd`);
    assert.equal(limit({n:"Fly",l:3},5,ed),3);
    assert.equal(limit({n:"Invisibility",l:2},3,ed),2);
    assert.equal(limit({n:"Longstrider",l:1},3,ed),3);
    assert.equal(limit({n:"Heroism",l:1},2,ed),2);
    assert.equal(limit({n:"Aid",l:2},5,ed),3,"Aid's higher slots add hit points, not targets");
    assert.equal(limit({n:"Magic Weapon",l:2},6,ed),1,"Magic Weapon's higher slots raise the bonus, not targets");
    for (const n of ["Death Ward","Enlarge/Reduce","Haste","Protection from Energy","Protection from Evil and Good","Shield of Faith","Warding Bond"])
      assert.equal(limit({n,l:1},9,ed),1,`${n} ${ed} stays one target`);
  }
  assert.equal(limit({n:"Freedom of Movement",l:4},6,"2014"),1,"2014 Freedom of Movement doesn't scale");
  assert.equal(limit({n:"Freedom of Movement",l:4},6,"2024"),3,"2024 Freedom of Movement: one more per slot above 4");
  assert.equal(limit({n:"Bless",l:1,hb:true},1,"2014"),0,"a homebrew spell with the same name isn't assumed to match");
});
test("cast undo: puts back only what the cast changed, and only while it's unchanged", () => {
  const c2 = vm.createContext({ document: { addEventListener() {} }, rollLog() {}, pcPersist() {}, esc: s => s });
  vm.runInContext(undo, c2);
  const c = { id: "a", name: "Odo", used: { slot1: 0 }, hp: 30, rollLog: [] };
  const before = JSON.stringify(c);
  c.used = { slot1: 1 }; c.conc = { spell: "Bless" }; c.rollLog = [{ label: "Cast Bless" }];
  vm.runInContext("castUndoTake", c2)(c, before, "Bless");
  assert.equal(vm.runInContext("castUndoReady", c2)(c), true);
  c.hp = 20; /* something the cast didn't touch */
  assert.match(vm.runInContext("castUndo", c2)(c), /Bless undone/);
  assert.equal(JSON.stringify(c.used), "{\"slot1\":0}"); assert.equal(c.conc, undefined); assert.equal(c.hp, 20);
  const again = JSON.stringify(c); c.used = { slot1: 1 };
  vm.runInContext("castUndoTake", c2)(c, again, "Bless"); c.used = { slot1: 2 };
  assert.equal(vm.runInContext("castUndoReady", c2)(c), false);
});
test("a failed Tracker save (Store.readOnly) doesn't block changing your own heroes; only sheet ownership does", () => {
  const c3 = vm.createContext({ document: { addEventListener() {} }, Store: { readOnly: true }, window: {} });
  vm.runInContext(area.slice(0, area.indexOf("/* ---- C8.1")), c3);
  assert.equal(vm.runInContext("fightCanChangePC", c3)({ id: "a" }), true);
  c3.window.Portal = { cloud: true, canChangeSheet: id => id === "a" };
  assert.equal(vm.runInContext("fightCanChangePC", c3)({ id: "b" }), false);
  assert.equal(vm.runInContext("fightCanChangePC", c3)({ id: "a" }), true);
});

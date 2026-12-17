// 2024 Artificer plans: a sheet's Abilities list asks for the Replicate Magic Item options on every render.
// Each list must scan the item catalogue a fixed number of times, not once per plan (PR 41 review, fix 8:
// a level-10 Artificer's sheet took about 5 seconds to draw, and a reload about 10).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const src = readFileSync(new URL("../src/app/13b-abilities-rests.js", import.meta.url), "utf8");
const fn = name => {
  const at = src.indexOf(`function ${name}(`);
  assert.ok(at >= 0, name);
  const end = src.slice(at + 1).search(/\n(?:function |const |let |\/\/|\/\*)/);
  return src.slice(at, end < 0 ? undefined : at + 1 + end);
};
const names = ["artificerGenericPlanEligible", "artificerPlanEligible", "artificerPlanOptions", "artificerKnownPlans",
  "artificerReplicas", "artificerCreateOptions", "artificerTransmuteOptions"];

function setup(n = 400) {
  const items = Array.from({ length: n }, (_, i) => ({ id: "2024-item-" + i, n: "Item " + i, kind: "magic", ed: "2024", d: "A handy thing.", r: "Common", type: "Wondrous item" }));
  const counter = { scans: 0 };
  const ctx = vm.createContext({
    IT: { data: { "2024": items } }, itLoad() {}, edOf: () => "2024", clsLv: () => 10,
    itemRulesIncomplete: () => { counter.scans++; return false; },
    ARTIFICER_PLAN_TIERS: {}, artificerPlanLimits: () => ({ known: 6, active: 3 }), artificerPlanLimitsFor: () => ({ known: 6, active: 3 }),
    choiceOf: () => items.slice(0, 6).map(x => x.id)
  });
  vm.runInContext(names.map(fn).join("\n"), ctx);
  const c = { id: "art", inv: [0, 1].map(i => ({ id: "inv" + i, n: items[i].n, ref: items[i].id, qty: 1, artificerOrigin: { kind: "replica", owner: "art", plan: items[i].id } })) };
  return { ctx, c, n, counter, run: s => vm.runInContext(s, ctx) };
}

test("Replicate Magic Item options scan the catalogue a fixed number of times, not once per plan", () => {
  const { c, n, counter, run } = setup();
  const create = run("artificerCreateOptions")(c);
  assert.deepEqual(create.map(x => x[0]), ["2024-item-2", "2024-item-3", "2024-item-4", "2024-item-5"], "known plans not already active");
  assert.ok(counter.scans <= 2 * n, `artificerCreateOptions checked ${counter.scans} items for a ${n}-item catalogue`);
  counter.scans = 0;
  const transmute = run("artificerTransmuteOptions")(c);
  assert.equal(transmute.length, 2 * 4, "each replica can become each other known plan");
  assert.ok(counter.scans <= 2 * n, `artificerTransmuteOptions checked ${counter.scans} items for a ${n}-item catalogue`);
});

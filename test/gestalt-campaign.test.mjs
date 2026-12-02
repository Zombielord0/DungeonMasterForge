// Gestalt Phase 10: campaign rules, checked by the campaign API (10.1–10.13).
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeGestaltRules, gestaltCampaignError, gestaltPending, gestaltRulesChanges } from "../src/character-progression.mjs";

const g = (variant = "balanced", id = "g1") => ({ id, ruleset: "gestalt", gestaltVariant: variant });
const s = (id = "s1") => ({ id, cls: "Fighter" });

test("10.1 rules are normalized: Standard only by default, every variant, nothing approved", () => {
  assert.deepEqual(normalizeGestaltRules(undefined), { mode: "standard", variants: ["restrained", "balanced", "heroic"], approval: false, gritty: false, approved: [], classes: [], legacy: true, multiclass: false });
  assert.deepEqual(normalizeGestaltRules({ mode: "mixed", variants: ["heroic", "nope", "heroic"], approval: true, approved: ["a", "<b>", 3] }).variants, ["heroic"]);
  assert.deepEqual(normalizeGestaltRules({ approved: ["a", "<b>", 3] }).approved, ["a"]);
  assert.equal(normalizeGestaltRules({ mode: "everything" }).mode, "standard");
});

test("10.3/10.4 new characters follow the mode and the variants", () => {
  assert.match(gestaltCampaignError(undefined, g()), /doesn't allow Gestalt/);
  assert.equal(gestaltCampaignError({ mode: "mixed" }, g()), "");
  assert.equal(gestaltCampaignError({ mode: "mixed" }, s()), "");
  assert.match(gestaltCampaignError({ mode: "gestalt" }, s()), /Gestalt characters only/);
  assert.match(gestaltCampaignError({ mode: "mixed", variants: ["balanced"] }, g("heroic")), /heroic Gestalt variant/);
});

test("10.8 the DM may always save, approval overrides, and approval mode accepts new characters to wait", () => {
  assert.equal(gestaltCampaignError(undefined, g(), { isDM: true }), "");
  assert.equal(gestaltCampaignError({ approved: ["g1"] }, g()), "");
  assert.equal(gestaltCampaignError({ mode: "standard", approval: true }, g()), "");
  assert.equal(gestaltPending({ mode: "standard", approval: true }, g()), "outside");
  assert.equal(gestaltPending({ mode: "mixed", approval: true }, g()), "pending");
  assert.equal(gestaltPending({ mode: "mixed", approval: true, approved: ["g1"] }, g()), "");
  assert.equal(gestaltPending({ mode: "mixed" }, g()), "");
  assert.equal(gestaltPending({ mode: "mixed" }, s()), "");
});

test("10.13 characters made before the rules changed keep saving, but can't switch ruleset or variant", () => {
  assert.equal(gestaltCampaignError({ mode: "standard" }, g(), { existing: g() }), "");
  assert.match(gestaltCampaignError({ mode: "mixed", variants: ["balanced"] }, g("heroic"), { existing: g("balanced") }), /heroic/);
  assert.equal(gestaltCampaignError({ mode: "gestalt" }, s(), { existing: s() }), "");
  assert.match(gestaltCampaignError({ mode: "standard" }, g(), { existing: s() }), /doesn't allow/);
});

test("10.12 each rules change is one line, with names for approvals", () => {
  assert.deepEqual(gestaltRulesChanges(undefined, { mode: "mixed", variants: ["balanced"], approval: true, approved: ["g1"] }, { g1: "Brann" }),
    ["Characters: Standard and Gestalt characters", "Gestalt variants: balanced", "New Gestalt characters need the DM's approval", "Approved Brann"]);
  assert.deepEqual(gestaltRulesChanges({ mode: "mixed", approved: ["g1"] }, { mode: "mixed", gritty: true }), ["Gritty resting: a Short Rest is 4 hours, a Long Rest 24 hours", "Approval withdrawn: g1"]);
  assert.deepEqual(gestaltRulesChanges({ mode: "mixed" }, { mode: "mixed" }), []);
});

import test from "node:test";
import assert from "node:assert/strict";
import { certify } from "../tools/compendium-certification.mjs";

const commit = "a".repeat(40);
function snapshot(graph) {
  const master = Object.keys(graph).map(stableId => ({
    stableId, kind: "Spell", name: "Fixture " + stableId,
    source: "fixture", edition: "2024", printing: "1"
  }));
  return {
    version: 1, catalogCommit: commit, expectedMasterCount: master.length, master,
    ledger: master.map(record => ({
      ...record, disposition: "approved", sourceVerified: true, sourceLocator: "Fixture page 1",
      descriptionComplete: true, mechanics: [{ rule: "Fixture", status: "verified", evidence: "Fixture test" }],
      distributionCleared: true, licenseEvidence: "Fixture permission",
      runtimeVerified: true, testCommit: commit, testEvidence: "Fixture run",
      dependencies: graph[record.stableId]
    })),
    catalog: master.map(record => ({ ...record, homebrew: false, playable: true, aliases: [] }))
  };
}

test("certification verifies a dependency diamond regardless of input order", () => {
  const input = snapshot({ item: ["left", "right"], left: ["base"], right: ["base"], base: [] });
  const report = certify(input);
  assert.equal(report.gate, "PASS");
  assert.equal(report.counts.playableVerified, 4);
  assert.deepEqual(certify({ ...input, master: [...input.master].reverse() }), report);
});

test("stale dependency evidence blocks every downstream record", () => {
  const input = snapshot({ item: ["spell"], spell: ["creature"], creature: [], independent: [] });
  input.ledger.find(record => record.stableId === "creature").testCommit = "b".repeat(40);
  const { gate, counts, errors } = certify(input);
  assert.equal(gate, "BLOCKED");
  assert.equal(counts.playableVerified, 1);
  assert.equal(counts.blocked, 3);
  assert.ok(errors.some(error => error.id === "item" && error.code === "DEPENDENCY_NOT_VERIFIED" && error.dependency === "spell"));
  assert.ok(errors.some(error => error.id === "spell" && error.code === "DEPENDENCY_NOT_VERIFIED" && error.dependency === "creature"));
});

test("certification blocks circular requirements and dependents while resolving unrelated records", () => {
  const input = snapshot({ item: ["spell"], spell: ["creature"], creature: ["spell"], independent: [] });
  const { gate, counts, errors } = certify(input);
  assert.equal(gate, "BLOCKED");
  assert.equal(counts.playableVerified, 1);
  assert.equal(counts.blocked, 3);
  const blocked = errors.filter(error => error.code === "DEPENDENCY_NOT_VERIFIED");
  assert.equal(blocked.length, 3);
  assert.deepEqual(new Set(blocked.map(error => error.id)), new Set(["creature", "item", "spell"]));
});

test("self-dependencies remain invalid and block otherwise qualified dependents", () => {
  const { counts, errors } = certify(snapshot({ item: ["spell"], spell: ["spell"] }));
  assert.equal(counts.playableVerified, 0);
  assert.equal(counts.blocked, 2);
  assert.ok(errors.some(error => error.id === "spell" && error.code === "UNRESOLVED_DEPENDENCY"));
  assert.ok(errors.some(error => error.id === "item" && error.code === "DEPENDENCY_NOT_VERIFIED"));
});

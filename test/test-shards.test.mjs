import { execFileSync, spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../tools/test-all.mjs", import.meta.url));
const command = (...args) => [script, "--list", ...args];
const list = (...args) => execFileSync(process.execPath, command(...args), { encoding: "utf8" }).trim().split("\n");

test("the two hosted shards select every cumulative check exactly once", () => {
  const unsharded = list(), a = list("--shard=1/2"), b = list("--shard=2/2");
  assert.ok(a.length > 1 && b.length > 1);
  assert.equal(new Set([...a, ...b]).size, unsharded.length);
  assert.deepEqual([...a, ...b].sort(), [...unsharded].sort());
  assert.deepEqual(list("--shard=1/2"), a);
});

test("invalid shards and shard name filters cannot produce a partial green check", () => {
  for (const args of [["--shard=0/2"], ["--shard=3/2"], ["--shard=1/2", "--shard=2/2"], ["--shard=2/2", "gestalt"]]) {
    assert.equal(spawnSync(process.execPath, command(...args)).status, 2);
  }
  const selected = list("gestalt");
  assert.ok(selected.length && selected.every(name => name.startsWith("test:gestalt-")));
});

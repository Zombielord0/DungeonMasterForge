// tools/monster-art-shrink.py --verify (2026-12-21): problems are reported, never crash the run, and a
// picture only counts as fixed by a flag, not by the word "fixed" in its name. Needs python3 with Pillow; skipped otherwise.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../tools/monster-art-shrink.py", import.meta.url));
const hasPillow = spawnSync("python3", ["-c", "import PIL"]).status === 0;

const harness = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("shrink", sys.argv[1]); s = importlib.util.module_from_spec(spec); spec.loader.exec_module(s)
now = "2099-01-01T00:00:00Z"
keys = ["art/prefixed-thing-000000000001.webp", "art/broken-000000000002.webp", "art/fine-000000000003.webp", "art/no-time-000000000004.webp", "art/odd-time-000000000005.webp"]
originals = {k: now for k in keys}; originals["art/no-time-000000000004.webp"] = ""; originals["art/odd-time-000000000005.webp"] = "yesterday"
s.keys = lambda store: dict(originals)
s.curl = lambda args, data=None: b"x"
def problem(key, sha):
    if "broken" in key: raise RuntimeError("download failed")
    return "checksum doesn't match" if "prefixed" in key else None
s.problem = problem
s.copy = lambda key: (1, 1)
out = s.verify(3, originals)
print(json.dumps(out))
`;

test("--verify reports errors and still-wrong copies without crashing", { skip: !hasPillow && "python3 with Pillow is not installed" }, () => {
  const r = spawnSync("python3", ["-c", harness, script], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const lines = r.stdout.trim().split("\n");
  const unresolved = JSON.parse(lines.at(-1));
  assert.ok(unresolved.some(n => n.includes("broken") && n.includes("download failed")), "an error is reported as a problem");
  assert.ok(unresolved.some(n => n.includes("prefixed") && n.includes("still wrong")), "a slug containing 'fixed' still counts as unresolved");
  assert.ok(!unresolved.some(n => n.includes("fine-")), "a good copy is not a problem");
  assert.match(r.stdout, /verified 5 pictures/, "pictures with no or odd timestamps are checked too");
});

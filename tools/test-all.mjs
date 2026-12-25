// Runs every check in one go and prints one pass/fail list at the end:  npm run test:all
// Works on Windows, macOS and Linux (no bash needed).
//   npm run test:all                 every check, three at a time
//   npm run test:all -- --serial     one at a time (slower, steadier on a slow computer)
//   npm run test:all -- --shard=1/2  first of two disjoint CI shards
//   npm run test:all -- map tv       only the checks whose names contain "map" or "tv"
// A check that fails is run once more on its own, because the TV picture checks are sometimes slow
// in a headless browser. A check that only passes the second time is listed as "passed on retry".
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const args = process.argv.slice(2);
const serial = args.includes("--serial");
const shardArgs = args.filter(a => a.startsWith("--shard"));
const listOnly = args.includes("--list");
const only = args.filter(a => !a.startsWith("--"));
if (args.some(a => a.startsWith("--") && !["--serial", "--list"].includes(a) && !/^--shard=[12]\/2$/.test(a))
    || shardArgs.length > 1 || (shardArgs.length && only.length)) {
  console.error("Use --shard=1/2 or --shard=2/2 without a name filter.");
  process.exit(2);
}
// Checks left out of a full run; they still run when a name filter picks them (npm run test:all -- <name>).
// Empty now: test:ru-qa-visual joined the full run once its baselines were approved (2026-12-14).
const MANUAL = [];
let names = ["test", ...Object.keys(pkg.scripts).filter(n => n.startsWith("test:") && n !== "test:all")];
if (only.length) names = names.filter(n => only.some(o => n.includes(o)));
else names = names.filter(n => !MANUAL.includes(n));
if (shardArgs.length) {
  // Longest suites first, balanced across runners. Weights are seconds measured on a CI runner (three checks at a time) on 2026-12-22;
  // refresh the biggest ones when a check gets much slower or faster.
  // New checks use the default estimate and are included automatically.
  const weights = {
    "test:live2": 400,
    "test:character-reference": 303,
    "test:live": 174,
    "test:pulse": 164,
    "test:layout": 143,
    "test:sidebar": 142,
    "test:live5b": 118,
    "test:home": 98,
    "test:share": 88,
    "test:live5a": 88,
    "test": 79,
    "test:sync": 76,
    "test:gestalt-data": 60,
    "test:chat": 59,
    "test:fight": 57,
    "test:phone-table": 56,
    "test:live-qa": 56,
    "test:gestalt-campaign": 55,
    "test:c1-multiclass": 48,
    "test:setup": 47,
    "test:world": 43,
    "test:qabrowser": 41,
    "test:map3d": 39,
    "test:join-pick": 38,
    "test:live4": 37,
    "test:cast": 36,
    "test:gestalt-matrix": 35,
    "test:campqa": 33,
    "test:gestalt-turn": 31,
    "test:atlas": 30,
    "test:gestalt-foundation": 29,
    "test:class-pages": 29,
  };
  const longestFirst = [...names].sort((a, b) => (weights[b] ?? 20) - (weights[a] ?? 20)
    || (a < b ? -1 : a > b ? 1 : 0));
  const groups = [[], []], totals = [0, 0];
  for (const name of longestFirst) {
    const index = totals[0] <= totals[1] ? 0 : 1;
    groups[index].push(name);
    totals[index] += weights[name] ?? 20;
  }
  names = groups[Number(shardArgs[0][8]) - 1];
}
if (!names?.length) {
  console.error("No checks selected.");
  process.exit(2);
}
if (listOnly) {
  console.log(names.join("\n"));
  process.exit(0);
}

function run(name) {
  return new Promise(resolve => {
    const t0 = Date.now(), child = spawn("npm", ["run", "--silent", name], { shell: true, env: process.env });
    let out = "";
    child.stdout.on("data", d => out += d);
    child.stderr.on("data", d => out += d);
    child.on("close", code => resolve({ name, ok: code === 0, out, secs: Math.round((Date.now() - t0) / 1000) }));
  });
}

async function pool(list, size) {
  const results = [], queue = [...list];
  const worker = async () => {
    while (queue.length) {
      const n = queue.shift(), r = await run(n);
      console.log(`${r.ok ? "pass" : "FAIL"}  ${n}  (${r.secs}s)`);
      results.push(r);
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, list.length) }, worker));
  return results;
}

// build the page once (each check would otherwise rebuild it), then tell the checks it's done
const built = await new Promise(r => spawn("node", ["tools/build.mjs", "--quiet"], { shell: true, stdio: "inherit" }).on("close", r));
if (built !== 0) process.exit(1);
process.env.DMFORGE_BUILT = "1";

const t0 = Date.now();
console.log(`Running ${names.length} checks${serial ? " one at a time" : ""}...\n`);
const first = await pool(names, serial ? 1 : 3);
const failed = first.filter(r => !r.ok).map(r => r.name);
const retried = {};
if (failed.length) {
  console.log(`\nRunning ${failed.length} failed check(s) again, one at a time...`);
  for (const r of await pool(failed, 1)) retried[r.name] = r;
}

console.log("\n================ Summary ================");
let bad = 0;
for (const n of names) {
  const a = first.find(r => r.name === n), b = retried[n];
  const status = a.ok ? "pass" : b && b.ok ? "pass (passed on retry)" : "FAIL";
  if (status === "FAIL") bad++;
  console.log(`${status.startsWith("pass") ? "  " : "x "}${n.padEnd(18)} ${status}`);
}
for (const n of names) {
  const b = retried[n];
  if (b && !b.ok) {
    console.log(`\n---------------- ${n} output ----------------`);
    const lines=b.out.split("\n"), failures=[];
    // Keep TAP failure diagnostics even when later passing tests fill the log tail.
    for(let i=0;i<lines.length;i++)if(/^not ok\b/.test(lines[i])){
      let j=i+1;while(j<lines.length&&!/^(?:# Subtest:|ok \d|not ok \d|1\.\.\d)/.test(lines[j]))j++;
      failures.push(lines.slice(i,j).join("\n"));
    }
    if(failures.length)console.log(failures.join("\n"));
    console.log(lines.filter(l => !/^PASS /.test(l)).slice(-40).join("\n"));
  }
}
console.log(`\n${names.length - bad} of ${names.length} checks passed in ${Math.round((Date.now() - t0) / 1000)}s.`);
process.exit(bad ? 1 : 0);

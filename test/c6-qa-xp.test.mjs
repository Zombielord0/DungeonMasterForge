import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
const root = new URL("../", import.meta.url);
const core = readFileSync(new URL("src/app/01-core.js", root), "utf8");
const s = core.indexOf("const CR_XP ="), e = core.indexOf("const monsterReferenceOnly");
const ctx = vm.createContext({}); vm.runInContext(core.slice(s, e), ctx);
const all = Object.values(JSON.parse(readFileSync(new URL("data/monsters.json", root)))).flat().concat(JSON.parse(readFileSync(new URL("data/extra-monsters.json", root))));
test("every monster with a positive CR is worth XP", () => {
  const zero = all.filter(m => m.cr > 0 && vm.runInContext("monsterXP", ctx)(m) === 0).map(m => `${m.n} (CR ${m.cr})`);
  assert.deepEqual(zero, []);
});

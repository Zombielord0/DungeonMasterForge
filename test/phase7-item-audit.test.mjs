// Phase 7 structural baseline: npm run build:app; node --test test/phase7-item-audit.test.mjs
// DMFORGE_PHASE7_DETAILS=1 prints the remediation queue. No source/runtime certification is implied.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const editions = ["2014", "2024"];
const incomplete = x => !!(x.referenceOnly || x.rulesSummary ||
  /\bsee (?:the )?(?:sourcebook|book) for (?:the )?(?:full|complete) rules\b/i.test(x.d || ""));
function audit(core, extras) {
  const report = {};
  for (const ed of editions) {
    assert.ok(Array.isArray(core[ed]?.eq) && Array.isArray(core[ed]?.mi), "Missing edition " + ed);
    const gear = core[ed].eq, magic = core[ed].mi.concat(extras.filter(x => !x.ed || x.ed === ed));
    const queue = [], ids = new Set(), names = new Map(), bySource = Object.create(null);
    const counts = { equipment: gear.length, magicItems: magic.length, emptyDescriptions: 0,
      referenceOnly: 0, manualEffects: 0, attunement: 0, consumables: 0, baseItemVariants: 0,
      mentionsCharges: 0, chargeContracts: 0, chargeReview: 0, spellChargeContracts: 0,
      duplicateIds: 0, sameNameGroups: 0 };
    function inspect(x, i, kind) {
      const id = ed + "-" + (kind === "gear" ? "g" + i : x.k || "m" + i);
      const src = x.src || "srd", flags = [], name = String(x.n ?? "").trim();
      bySource[src] = (bySource[src] || 0) + 1;
      if (ids.has(id)) { counts.duplicateIds++; flags.push("duplicate-runtime-id"); }
      ids.add(id);
      const key = kind + ":" + name.toLowerCase();
      names.set(key, (names.get(key) || 0) + 1);
      if (!name) flags.push("missing-name");
      if (typeof x.d !== "string" || !x.d.trim()) { counts.emptyDescriptions++; flags.push("missing-description"); }
      const ref = incomplete(x);
      if (ref) { counts.referenceOnly++; flags.push("incomplete-rules"); }
      if (kind === "magic") {
        if (x.manualEffects) { counts.manualEffects++; flags.push("manual-effect-review"); }
        if (x.att) counts.attunement++;
        if (x.cons) counts.consumables++;
        if (x.base) counts.baseItemVariants++;
        const mentions = /\bcharges?\b/i.test(x.d || "");
        const contract = Number.isInteger(x.maxCharges) && x.maxCharges > 0;
        if (mentions) counts.mentionsCharges++;
        if (contract) counts.chargeContracts++;
        if (mentions && !contract && !ref) { counts.chargeReview++; flags.push("charge-text-review"); }
        if (x.spellChargeCosts && Object.keys(x.spellChargeCosts).length) counts.spellChargeContracts++;
        if (x.maxCharges != null && !contract) flags.push("invalid-charge-maximum");
        for (const map of [x.chargeActions, x.spellChargeCosts]) {
          if (map && Object.values(map).some(v => !Number.isInteger(v) || v < 0 || (contract && v > x.maxCharges)))
            flags.push("invalid-charge-cost");
        }
      }
      if (flags.length) queue.push({ id, name, source: src, flags });
    }
    gear.forEach((x, i) => inspect(x, i, "gear"));
    magic.forEach((x, i) => inspect(x, i, "magic"));
    counts.sameNameGroups = [...names.values()].filter(n => n > 1).length;
    report[ed] = { counts, bySource, queue };
  }
  return report;
}

// Parse the build's inert double-JSON-encoded assignments, without executing JS.
function readCatalog(dir, name, key) {
  const files = readdirSync(dir).filter(f => f.startsWith(name + ".") && f.endsWith(".js") && f.split(".").length === 3);
  assert.equal(files.length, 1, "Expected one built asset for " + name);
  const prefix = "(window.DMDATA = window.DMDATA || {})." + key + " = ";
  const line = readFileSync(join(dir, files[0]), "utf8").split("\n").find(s => s.startsWith(prefix));
  assert.ok(line?.endsWith(";"), "Unexpected emitted catalog format: " + name);
  return JSON.parse(JSON.parse(line.slice(prefix.length, -1)));
}

test("Phase 7 audit separates editions, reference records, charge contracts and identity collisions", () => {
  const a = { n: "Example Wand", k: "wand", d: "Has charges.", att: "Required", maxCharges: 3, spellChargeCosts: { Example: 1, Free: 0 } };
  const b = { n: "Example Wand", k: "other", d: "Has charges.", src: "fixture" };
  const c = { n: "Incomplete", k: "missing", d: "See the sourcebook for complete rules." };
  const r = audit({
    "2014": { eq: [{ n: "Shield", d: "Armor." }], mi: [a, b, c] },
    "2024": { eq: [], mi: [a] }
  }, [{ ...a, ed: "2024", d: "", maxCharges: 0, spellChargeCosts: { Example: -1 } }]);
  assert.equal(r["2014"].counts.equipment, 1);
  assert.equal(r["2014"].counts.magicItems, 3);
  assert.equal(r["2014"].counts.sameNameGroups, 1);
  assert.equal(r["2014"].counts.chargeReview, 1);
  assert.equal(r["2014"].counts.referenceOnly, 1);
  assert.equal(r["2014"].counts.chargeContracts, 1);
  assert.ok(!r["2014"].queue.some(x => x.flags.includes("invalid-charge-cost")));
  assert.equal(r["2024"].counts.magicItems, 2);
  assert.equal(r["2024"].counts.duplicateIds, 1);
  assert.equal(r["2024"].counts.emptyDescriptions, 1);
  assert.ok(r["2024"].queue[0].flags.includes("invalid-charge-cost"));
  assert.ok(r["2024"].queue[0].flags.includes("invalid-charge-maximum"));
});

test("Phase 7 built catalog baseline after recovery overlays", t => {
  const dir = fileURLToPath(new URL("../public/assets/", import.meta.url));
  if (!existsSync(dir) || !readdirSync(dir).some(f => /^items\.[^.]+\.js$/.test(f))) {
    assert.notEqual(process.env.DMFORGE_BUILT, "1", "Expected built item assets during cumulative regression");
    t.skip("Run npm run build:app first to audit the effective catalog");
    return;
  }
  const core = readCatalog(dir, "items", "itemData");
  const extras = readCatalog(dir, "extra-items", "itemExtra");
  assert.ok(Array.isArray(extras));
  const report = audit(core, extras);
  for (const ed of editions) {
    const { counts, bySource, queue } = report[ed];
    assert.ok(counts.magicItems > 0 && counts.equipment > 0);
    t.diagnostic("PHASE7 " + ed + " " + JSON.stringify({ counts, bySource, queued: queue.length }));
    if (process.env.DMFORGE_PHASE7_DETAILS === "1") t.diagnostic("PHASE7 QUEUE " + ed + " " + JSON.stringify(queue));
  }
});

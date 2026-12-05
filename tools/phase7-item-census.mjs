// Metadata-only census of the emitted item catalog. Run after npm run build:app.
// Review flags are not defect or completion claims; no private source text is exported.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = new URL("../public/assets/", import.meta.url);
function catalog(name, key) {
  const files = readdirSync(dir).filter(f => f.startsWith(name + ".") && f.endsWith(".js") && f.split(".").length === 3);
  if (files.length !== 1) throw Error(`Expected one built ${name} asset, found ${files.length}`);
  const prefix = `(window.DMDATA = window.DMDATA || {}).${key} = `;
  const line = readFileSync(new URL(files[0], dir), "utf8").split("\n").find(s => s.startsWith(prefix));
  if (!line?.endsWith(";")) throw Error(`Unexpected ${name} asset format`);
  return JSON.parse(JSON.parse(line.slice(prefix.length, -1)));
}

const core = catalog("items", "itemData"), extras = catalog("extra-items", "itemExtra");
const rows = [], totals = {};
for (const edition of ["2014", "2024"]) {
  const list = [
    ...core[edition].eq.map((record, index) => ({ record, kind: "equipment", origin: "core", index })),
    ...core[edition].mi.map((record, index) => ({ record, kind: "magic", origin: "core", index })),
    ...extras.map((record, index) => ({ record, kind: "magic", origin: "supplemental", index }))
      .filter(({ record }) => !record.ed || record.ed === edition)
  ];
  const identities = new Map();
  for (const { record: x, kind, origin, index } of list) {
    const source = x.src || "srd", name = String(x.n || "").trim();
    const identity = `${edition}|${kind}|${source}|${x.k || name.toLowerCase()}`;
    const flags = [];
    if (!name) flags.push("missing-name");
    if (!String(x.d || "").trim()) flags.push("empty-description");
    if (x.referenceOnly || x.rulesSummary || /\bsee (?:the )?(?:sourcebook|book) for (?:the )?(?:full|complete) rules\b/i.test(x.d || "")) flags.push("incomplete-rules-marker");
    if (x.manualEffects) flags.push("manual-effects");
    if (kind === "magic" && /\bcharges?\b/i.test(x.d || "") && !(Number.isInteger(x.maxCharges) && x.maxCharges > 0) && !flags.includes("incomplete-rules-marker")) flags.push("charge-contract-review");
    const row = { identity, edition, kind, source, sourceId: x.k || null, name, origin, index, flags,
      description: flags.includes("empty-description") ? "empty" : flags.includes("incomplete-rules-marker") ? "incomplete-marker" : "nonempty-unverified",
      sourceVerification: "unverified", mechanicsVerification: "unverified", functionalVerification: "unverified" };
    if (identities.has(identity)) { row.flags.push("identity-collision"); identities.get(identity).flags.push("identity-collision"); }
    else identities.set(identity, row);
    rows.push(row);
  }
  totals[edition] = { equipment: list.filter(x => x.kind === "equipment").length,
    magic: list.filter(x => x.kind === "magic").length,
    reviewRows: rows.filter(x => x.edition === edition && x.flags.length).length };
}
const sharedSupplemental = extras.filter(x => !x.ed).length;
const report = { schema: 1, build: "emitted item assets", totals, sharedSupplemental,
  note: "Edition-scoped rows include shared supplemental items twice. Eligibility, unique printings, complete descriptions, source rights, mechanics and runtime closure require separate verification.", rows };
const target = process.argv[2];
if (target) writeFileSync(target, JSON.stringify(report, null, 2) + "\n");
else console.log(JSON.stringify({ totals, sharedSupplemental, rows: rows.length }));

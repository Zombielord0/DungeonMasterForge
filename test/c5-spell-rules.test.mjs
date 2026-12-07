// C5 (issue #34): spells promoted from a short summary to full rules in the Forge's own words.
// Every promoted printing must match its own book reference row (book, page, level, school, casting time,
// range, components, duration, concentration, ritual) and carry a class list, so a typo can't slip into a playable spell.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { validateRecoveryManifest, appendReferenceSpells, applyRecoveredContent } from "../tools/recovered-content.mjs";
const read = f => JSON.parse(fs.readFileSync(new URL("../data/" + f, import.meta.url), "utf8"));
const told = read("reference-spell-text.json").spells;
const manifest = read("recovered-content.json"), refs = read("book-references.json"), books = read("extra-books.json").books;
const c5 = manifest.entries.filter(e => e.kind === "Spell" && e.stableId.startsWith("c5:spell:"));
const norm = t => String(t || "").toLowerCase().replace(/^up to /, "").replace(/concentration, up to /, "").replace(/s\b/g, "").trim();

test("the manifest validates with the C5 spells in it", () => {
  const ok = validateRecoveryManifest(manifest, books);
  assert.ok(c5.length >= 12);
  for (const e of c5) assert.ok(ok.includes(e));
});

test("each C5 spell matches its own book reference row", () => {
  for (const e of c5) {
    const p = e.payload, rows = refs.filter(r => r.kind === "Spell" && r.name === e.name && r.src === e.src && (r.ed || "2014") === e.ed);
    assert.equal(rows.length, 1, e.name);
    const r = rows[0], f = Object.fromEntries(r.details || []);
    assert.equal(e.stableId, `c5:spell:${e.ed}:${e.src}:${e.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`);
    assert.deepEqual([p.n, p.src, p.ed, p.page], [e.name, e.src, e.ed, r.page], e.name);
    assert.equal(p.l, f.Level === "Cantrip" ? 0 : Number(f.Level), e.name + " level");
    assert.equal(p.s, f.School, e.name + " school");
    /* the book index drops plural s ("10 minute", "1 miles") */
    const unit = t => String(t).toLowerCase().replace(/(minute|hour|mile|foot|feet)s?\b/g, (m, u) => u);
    assert.equal(unit(p.t), unit(f["Casting time"]), e.name + " casting time");
    /* the book index writes "Self (30-foot radius)" as "30 feet (radius)" */
    const range = t => String(t).toLowerCase().replace(/^self \((\d+)-foot ([a-z-]+)\)$/, "$1 feet").replace(/\s*\([^)]*\)$/, ""); /* and sometimes "10 feet" for "Self (10-foot radius)" */
    assert.equal(unit(range(p.r)), unit(range(f.Range)), e.name + " range");
    assert.equal(p.cp, String(f.Components).replace(/[^VSM]/g, ""), e.name + " components");
    assert.equal(norm(p.du), norm(f.Duration), e.name + " duration");
    assert.equal(p.co, /concentration/i.test(f.Duration) ? 1 : 0, e.name + " concentration");
    assert.equal(p.ri, f.Ritual ? 1 : 0, e.name + " ritual");
    assert.equal(!!p.m, p.cp.includes("M"), e.name + " material text only with an M component");
    assert.ok(p.c.length && p.c.every(k => /^[A-Z][a-z]+$/.test(k)), e.name + " class list");
    assert.ok(p.d.length > 80, e.name + " full description");
    /* a spell whose effects the Forge can't play for you keeps saying so after promotion (Shape Water, Snare, Thorn Whip...) */
    const was = told[e.name + "|" + e.src] || told[e.name];
    assert.equal(!!p.manualEffects, !!was?.manualEffects, e.name + " manual effects");
  }
});

test("promotion replaces the summary shell and leaves no reference flags", () => {
  /* "replace" swaps a summary shell; "promote" adds a printing whose name another book already holds (its exact shell would come later in the build) */
  const shells = appendReferenceSpells([], { "2014": [], "2024": [] }, [], refs.filter(r => c5.some(e => e.action === "replace" && r.kind === "Spell" && r.name === e.name && r.src === e.src)), {}, books).data;
  assert.ok(c5.every(e => e.action === "replace" || e.action === "promote"));
  const out = applyRecoveredContent("extra-spells", shells, c5, refs);
  for (const e of c5) {
    const hits = out.filter(s => s.n === e.name && s.src === e.src && s.ed === e.ed);
    assert.equal(hits.length, 1, e.name);
    const s = hits[0];
    assert.equal(s.recoveryId, e.stableId);
    for (const k of ["ref", "referenceOnly", "referenceSummary", "rulesSummary", "pend", "shadow"]) assert.ok(!s[k], e.name + " " + k);
  }
});

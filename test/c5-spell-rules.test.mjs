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
const all5 = manifest.entries.filter(e => e.kind === "Spell" && e.stableId.startsWith("c5:spell:"));
/* book rows come from the book index (2014 reference books); core rows replace a short summary already in data/spells.json (the 2024 books) */
const c5 = all5.filter(e => e.catalog === undefined), core = all5.filter(e => e.catalog === "core-spells");
const spells = read("spells.json");
const norm = t => String(t || "").toLowerCase().replace(/^up to /, "").replace(/concentration, up to /, "").replace(/s\b/g, "").trim();

test("the manifest validates with the C5 spells in it", () => {
  const ok = validateRecoveryManifest(manifest, books);
  assert.ok(c5.length >= 12);
  for (const e of all5) assert.ok(ok.includes(e));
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

test("each C5 2024 spell replaces its own summary row and keeps its identity", () => {
  assert.ok(core.length >= 80);
  /* every summary row in data/spells.json now has its full rules (C5, 2026-12-08) */
  for (const ed of ["2014", "2024"]) for (const r of spells[ed].filter(x => x.rulesSummary)) assert.ok(core.some(e => e.name === r.n && e.src === r.src && e.ed === ed), r.n + " still a summary");
  /* a field the summary got wrong, fixed against the book (Cordon of Arrows' material) */
  const FIXED = { "Cordon of Arrows|phb-2024": ["m"] };
  for (const e of core) {
    const p = e.payload, rows = spells[e.ed].filter(x => x.n === e.name && x.src === e.src);
    assert.equal(rows.length, 1, e.name);
    const r = rows[0], fixed = FIXED[e.name + "|" + e.src] || [];
    assert.ok(r.rulesSummary, e.name + " was a summary");
    assert.equal(e.ed, "2024"); assert.equal(p.ed, "2024"); assert.equal(e.action, "replace");
    assert.equal(e.stableId, `c5:spell:${e.ed}:${e.src}:${e.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`);
    for (const k of ["n", "src", "page", "l", "s", "c", "t", "r", "cp", "m", "du", "co", "ri", "dt", "at", "sv"]) if (!fixed.includes(k)) assert.deepEqual(p[k], r[k], e.name + " " + k);
    assert.equal(!!p.m, p.cp.includes("M"), e.name + " material text only with an M component");
    assert.ok(!p.rulesSummary && p.d.length > 80 && p.d !== r.d, e.name + " full description");
  }
});

test("2024 casting times are written out in full, not cut short (QA 2026-12-09)", () => {
  for (const e of all5) {
    const t = e.payload.t;
    assert.notEqual(t, "Bonus", e.name);
    assert.ok(!/^\d+ (minute|hour)$/.test(t) || /^1 /.test(t), e.name + " " + t);
    const row = spells[e.ed].find(x => x.n === e.name && x.src === e.src);
    if (row) assert.notEqual(row.t, "Bonus", e.name + " summary row");
  }
});

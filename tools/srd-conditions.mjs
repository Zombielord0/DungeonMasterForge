// The conditions' full rules for both rule sets (C5, issue #34, 2026-12-08).
// 2014: SRD 5.1 Appendix PH-A (data/srd-5.1-conditions.json); the rest of the 2014 glossary is buildLegacyRules below. 2024: the SRD 5.2.1 glossary's "[Condition]" entries.
// Both are CC BY 4.0; the credits page carries the attribution.
export const CONDITION_KEYS = ["blinded", "charmed", "deafened", "exhaustion", "frightened", "grappled", "incapacitated", "invisible",
  "paralyzed", "petrified", "poisoned", "prone", "restrained", "stunned", "unconscious"];
const keyOf = name => (/^(\w+) \[Condition\]$/.exec(name) || [])[1]?.toLowerCase();

// The 2014 conditions as Compendium rows, shaped like the 2024 glossary rows.
export function buildLegacyConditions(data) {
  if (data?.version !== 1 || data.edition !== "2014" || data.source !== "SRD 5.1" || !data.attribution?.includes("Creative Commons Attribution 4.0") ||
    !Array.isArray(data.entries) || data.entries.length !== CONDITION_KEYS.length) throw Error("Invalid SRD 5.1 conditions");
  const seen = new Set();
  return data.entries.map(e => {
    const key = keyOf(e.name);
    if (!CONDITION_KEYS.includes(key) || seen.has(key) || !/^srd51:condition:[a-z]+$/.test(e.id) || !Number.isInteger(e.page) || !Number.isInteger(e.pageEnd) ||
      e.pageEnd < e.page || typeof e.text !== "string" || e.text.trim().length < 40 || /reference only|placeholder|see the book/i.test(e.text)) throw Error("Incomplete or duplicate SRD 5.1 condition: " + e.name);
    seen.add(key);
    return { kind: "Other rules", name: e.name, src: null, ed: "2014", page: e.page, pageEnd: e.pageEnd, details: [], srdGlossary: { id: e.id, text: e.text, source: "SRD 5.1", section: data.section } };
  });
}

// The rest of the 2014 rules glossary (C5, 2026-12-08): one row per rules heading of SRD 5.1's Using Ability Scores, Adventuring,
// Combat and Spellcasting chapters (data/srd-5.1-rules.json), with the page range of its section. Names can't repeat a condition's.
export function buildLegacyRules(data, conditionRows = []) {
  if (data?.version !== 1 || data.edition !== "2014" || data.source !== "SRD 5.1" || !data.attribution?.includes("Creative Commons Attribution 4.0") ||
    !Array.isArray(data.entries) || data.entries.length < 50) throw Error("Invalid SRD 5.1 rules");
  const names = new Set(conditionRows.map(r => r.name.toLowerCase())), ids = new Set();
  return data.entries.map(e => {
    if (typeof e.name !== "string" || !e.name.trim() || names.has(e.name.toLowerCase()) || !/^srd51:rule:[a-z0-9-]+$/.test(e.id) || ids.has(e.id) ||
      typeof e.section !== "string" || !/^(Using Ability Scores|Adventuring|Combat|Spellcasting): /.test(e.section) ||
      !Number.isInteger(e.page) || !Number.isInteger(e.pageEnd) || e.page < 77 || e.pageEnd > 105 || e.pageEnd < e.page ||
      typeof e.text !== "string" || e.text.trim().length < 40 || /reference only|placeholder|see the book|srd:/i.test(e.text)) throw Error("Incomplete or duplicate SRD 5.1 rule: " + e.name);
    names.add(e.name.toLowerCase()); ids.add(e.id);
    return { kind: "Other rules", name: e.name, src: null, ed: "2014", page: e.page, pageEnd: e.pageEnd, details: [], srdGlossary: { id: e.id, text: e.text, source: "SRD 5.1", section: e.section } };
  });
}

/* the 2024 glossary keeps the PDF's line breaks and hyphens; the sheet joins a line that carries on in lower case */
const unwrap = t => t.replace(/([a-z])-\n([a-z])/g, "$1$2").replace(/\n(?=[a-z(])/g, " ");

// { "2014": { blinded: { name, text, page }, ... }, "2024": { ... } } for the character sheet, which needs them without loading the Compendium.
export function conditionRules(legacyRows, revisedRows) {
  const out = {};
  for (const [ed, rows] of [["2014", legacyRows], ["2024", revisedRows]]) {
    out[ed] = {};
    for (const r of rows) { const k = keyOf(r.name); if (k && CONDITION_KEYS.includes(k)) out[ed][k] = { name: r.name, text: unwrap(r.srdGlossary.text), page: r.page === r.pageEnd ? String(r.page) : r.page + "–" + r.pageEnd }; }
    const missing = CONDITION_KEYS.filter(k => !out[ed][k]);
    if (missing.length) throw Error(`Condition rules missing for ${ed}: ${missing.join(", ")}`);
  }
  return out;
}

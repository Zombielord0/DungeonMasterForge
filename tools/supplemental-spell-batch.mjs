// New printings append after every existing recovery, alias and page pass.
// If two sources now cover the same name and edition, stop and reconcile.
const editions = ["2014", "2024"];
// Mirror the app's name-only character-import normalization (impLetters).
const key = (ed, n) => ed + "\0" + n.toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z]/g, "");
export function appendSupplementalSpellBatch(extra, core, batch, books) {
  const existing = new Set();
  for (const ed of editions) {
    for (const row of [...core[ed], ...extra.filter(x => !x.ed || x.ed === ed)]) {
      for (const label of [row.n, ...(row.aliases || [])]) existing.add(key(ed, label));
    }
  }
  const additions = batch.map(row => {
    const { n, ed, src, page, l, c, cp, co, ri, t, r, du, d, s } = row;
    const fail = why => { throw new Error(`Supplemental spell ${n || "(unknown)"}: ${why}`); };
    if (typeof n !== "string" || !n.trim() || !editions.includes(ed) || !Object.hasOwn(books, src) ||
      !Number.isInteger(page) || page < 1 || !Number.isInteger(l) || l < 0 || l > 9 ||
      !Array.isArray(c) || !c.length || !/^(?:V?S?M?)$/.test(cp) || !cp ||
      [co, ri].some(x => x !== 0 && x !== 1) || [t, r, du, d, s].some(x => typeof x !== "string" || !x.trim()) ||
      row.full !== true || row.manualEffects !== true) fail("invalid printing or incomplete manual-resolution metadata");
    const k = key(ed, n);
    if (existing.has(k)) fail("already present in this edition; reconcile the printing before adding it");
    existing.add(k);
    return row;
  });
  return [...extra, ...additions];
}

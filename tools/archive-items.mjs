const editions = ["2014", "2024"];
const ranks = ["Common", "Uncommon", "Rare", "Very Rare", "Legendary", "Artifact"];
const norm = value => String(value || "").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const itemKeys = n => {
  const title = String(n || ""), keys = new Set([norm(title)]);
  for (const form of [/^\+\s*([1-9])\s+(.+)$/, /^(.+?)[ ,]+\+\s*([1-9])$/, /^(.+?),\s*(.+)$/]) {
    const match = title.match(form);
    if (match) keys.add(norm(match[2]) + norm(match[1]));
  }
  return keys;
};
const titleNeedsReview = n => typeof n !== "string" || [...n].length >= 60 ||
  (n.match(/\(/g) || []).length !== (n.match(/\)/g) || []).length ||
  /\b(?:a|an|and|in|of|or|the|with|numerous|set)$/i.test(n);
const include = (seen, name) => { for (const k of itemKeys(name)) seen.add(k); };
const sourceEdition = (books, code) => books[code]?.ed === "2024" || /-202[45]$/.test(code || "") ? "2024" : "2014";

export function mergeArchiveItemBooks(books, itemBooks) {
  const result = { ...books };
  for (const [code, value] of Object.entries(itemBooks)) {
    if (!/^[a-z0-9-]{1,40}$/.test(code) || typeof value.name !== "string" || !norm(value.name) ||
        value.lic !== "reference" || !value.by || !value.short || (value.ed && value.ed !== "2024"))
      throw new Error("Invalid archive item source " + code);
    if (Object.hasOwn(books, code)) {
      if (norm(books[code].name) !== norm(value.name) || sourceEdition(books, code) !== sourceEdition(itemBooks, code))
        throw new Error("Archive item source collision " + code);
    } else result[code] = value;
  }
  return result;
}

export function integrateArchiveItems(core, extras, references, rows, books, approvedAliases = {}) {
  const gear = { "2014": [], "2024": [] }, magic = [];
  const names = Object.fromEntries(editions.map(ed => [ed, new Set()]));
  const ids = new Set();
  for (const ed of editions) {
    const m = [...core[ed].mi, ...extras.filter(x => !x.ed || x.ed === ed)];
    const g = core[ed].eq;
    for (const item of [...g, ...m]) {
      include(names[ed], item.n);
      for (const alias of Array.isArray(item.aliases) ? item.aliases : []) include(names[ed], alias);
      if (item.k) ids.add(ed + "-" + item.k);
    }
  }
  for (const ed of editions) for (const [printed, canonical] of Object.entries(approvedAliases[ed] || {})) {
    if ([...itemKeys(canonical)].some(k => names[ed].has(k))) include(names[ed], printed);
  }
  for (const row of references) if (row.kind === "Item") {
    const ed = row.ed || sourceEdition(books, row.src);
    for (const n of [row.name, row.srd, ...(row.srdVariants || [])]) if (n) include(names[ed], n);
  }
  for (const row of rows) {
    const { kind, ...item } = row;
    const { ed, k, n, src, page, d, type, cat } = item, id = ed + "-" + k;
    const invalid = !editions.includes(ed) || !norm(n) || titleNeedsReview(n) || !/^[a-z0-9-]{1,130}$/.test(k) ||
      !Object.hasOwn(books, src) || sourceEdition(books, src) !== ed ||
      !Number.isSafeInteger(page) || page < 1 || !type || !cat ||
      typeof d !== "string" || d.trim().length < 5 || item.full !== true ||
      item.manualEffects !== true || item.archiveManual !== true;
    if (invalid || ids.has(id) || [...itemKeys(n)].some(k => names[ed].has(k))) throw new Error("Invalid or colliding archive item: " + n + " [" + ed + ", " + src + "]");
    if (kind === "magic" && ranks[item.rk] && item.r === ranks[item.rk] && typeof item.att === "string" &&
        item.cons === false && item.base === false) magic.push(item);
    else if (kind === "gear" && item.g === "Sourcebook Gear" && item.gp === null && item.w === null &&
        item.c === "Not listed" && Array.isArray(item.st) && item.st.length === 0) gear[ed].push(item);
    else throw new Error("Unsupported archive item contract: " + n);
    ids.add(id); include(names[ed], n);
  }
  return { core: Object.fromEntries(editions.map(ed => [ed, { ...core[ed], eq: [...core[ed].eq, ...gear[ed]] }])), magic };
}

/*
 * Carefully screened source excerpts, for Compendium reading only. This data
 * cannot enter the game-mechanics option catalogue, nor replace an existing ref.
 */
const normalized = value => String(value ?? "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
const identity = (kind, ed, src, name) => JSON.stringify([kind, ed, src, normalized(name)]);
const editions = new Set(["2014","2024"]);
const supported = new Set(["Feat","Background","Species","Subclass"]);
const newBookFields = new Set(["name","short","by","lic","ed"]);
const fullPages = new Map([
  ["Subclass|psa|Ambition Domain",27], ["Subclass|psa|Solidarity Domain",24], ["Subclass|psa|Strength Domain",26],
  ["Subclass|psa|Zeal Domain",28], ["Subclass|psk|Pyromancer",9],
  ["Background|psa|Initiate",8], ["Background|psa|Initiate (Dissenter)",11], ["Background|psa|Vizier",10],
  ["Background|psa|Vizier (Dissenter)",11], ["Background|psi|Inquisitor",12],
]);
const rowFields = new Set(["kind","name","src","page","ed","details","archiveReference","archiveVariant","look","full"]);
const nonempty = x => typeof x === "string" && !!x.trim();
const ruleContent = x => nonempty(x) && !/\{@|<\/?[a-z][^>]*>|(?:^|\s)(?:level|dice|damage|dc|check|chance|scaledice|scaledamage)=\S/i.test(x);

export function registerSupplementalOptionBooks(books, extra) {
  const combined = { ...books };
  for (const [id, book] of Object.entries(extra)) {
    if (!/^[a-z][a-z0-9-]*$/.test(id) || ["constructor","prototype"].includes(id) || !book
      || Object.keys(book).some(k => !newBookFields.has(k))
      || ![book.name,book.short,book.by].every(nonempty) || book.lic !== "reference"
      || !editions.has(book.ed || "2014")) throw Error(`Invalid archive option book: ${id}`);
    if (Object.hasOwn(combined,id)) {
      if (normalized(combined[id].name) !== normalized(book.name) ||
        (combined[id].ed || "2014") !== (book.ed || "2014")) throw Error(`Conflicting archive option book: ${id}`);
    } else combined[id] = book;
  }
  return combined;
}

export function appendSupplementalOptionReferences(base, entries, books, playable) {
  const occupied = new Set(base.map(r => identity(r.kind,r.ed || "2014",r.src,r.name)));
  const kinds = { feat:"Feat", background:"Background", species:"Species", subclass:"Subclass" };
  for (const r of playable) {
    const k = kinds[r.kind];
    if (k) for (const ed of r.ed === "both" ? editions : [r.ed]) occupied.add(identity(k,ed,r.src,r.name));
  }
  for (const r of entries) {
    const fail = why => { throw Error(`Archive option reference ${String(r?.name)}: ${why}`); };
    if (!r || Object.keys(r).some(k => !rowFields.has(k)) || r.archiveReference !== true
      || !supported.has(r.kind) || !editions.has(r.ed) || !normalized(r.name)
      || !Object.hasOwn(books,r.src) || (books[r.src].ed || "2014") !== r.ed
      || !Number.isInteger(r.page) || r.page < 1 || r.page >= 2000
      || !Array.isArray(r.details) || !r.details.length
      || (r.archiveVariant != null && (r.kind !== "Species" || !nonempty(r.archiveVariant) ||
        !r.name.endsWith(" — " + r.archiveVariant) ||
        !r.details.some(([k,v]) => k === "Variant" && v === r.archiveVariant)))
      || (r.full !== undefined && (r.full !== true || r.ed !== "2014" || fullPages.get(r.kind + "|" + r.src + "|" + r.name) !== r.page))
      || (r.look !== undefined && (r.kind !== "Background" || !r.full || !Array.isArray(r.look) ||
          r.look.length !== 1 || !r.look.every(ruleContent)))
      || r.details.some(row => !Array.isArray(row) || row.length !== 2 || !row.every(ruleContent))
      || new Set(r.details.map(([k])=>normalized(k))).size!==r.details.length) fail("invalid non-playable reference metadata");
    const id=identity(r.kind,r.ed,r.src,r.name);
    if (occupied.has(id)) fail("duplicate reference/playable printing; leave the original intact");
    occupied.add(id);
  }
  return [...base,...entries];
}

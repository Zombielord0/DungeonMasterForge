// Joins data/extra-pages.json onto the extra books' options and spells as `page` (owner's book rule, 2026-12-07: every
// entry shows its book and page). Used by tools/build.mjs; tested in test/extra-pages.test.mjs.
// Keys are per book: options "kind|Name" ("subclass|Class|Name" for subclasses), spells "Name". It throws, stopping
// the build, when a key matches no entry (a typo or a renamed entry), or when an entry already has a different page.

const optionKey = row => [row.kind, ...(row.kind === "subclass" ? [row.cls] : []), row.name].join("|");
const spellKey = row => row.n;

function join(rows, byBook, keyOf, label) {
  const used = new Set();
  const out = rows.map(row => {
    const pages = Object.hasOwn(byBook, row.src) ? byBook[row.src] : null;
    const key = pages && keyOf(row);
    if (!pages || !Object.hasOwn(pages, key)) return row;
    const page = pages[key];
    if (!Number.isInteger(page) || page < 1) throw new Error(`data/extra-pages.json: ${label} ${row.src} "${key}" needs a whole page number`);
    if (row.page != null && row.page !== page) throw new Error(`data/extra-pages.json: ${label} ${row.src} "${key}" is p. ${row.page} already, not p. ${page}`);
    used.add(row.src + "\u0000" + key);
    return { ...row, page };
  });
  for (const [src, pages] of Object.entries(byBook)) {
    for (const key of Object.keys(pages)) {
      if (!used.has(src + "\u0000" + key)) throw new Error(`data/extra-pages.json: no ${label} ${src} "${key}"`);
    }
  }
  return out;
}

export const joinOptionPages = (rows, pages) => join(rows, pages.options || {}, optionKey, "option");
export const joinSpellPages = (rows, pages) => join(rows, pages.spells || {}, spellKey, "spell");

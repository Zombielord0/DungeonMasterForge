/* Where each playable species and lineage is printed: the book and the page its rules (traits) are printed on (owner's book rule,
   2026-12-07). The Progression tab shows it as "Source: <book>, p. N" and updates it when another lineage is picked.
   Keys are "edition|species key|lineage key" ("" for the species itself). Built-in species without a book code are the
   free SRD rules; their printed home is the Player's Handbook of that edition. A lineage missing here falls back to its
   species' line. Homebrew and imported books keep their catalogue page (catalogEntry.page). */
const SPECIES_SOURCE_PAGES = (() => {
  const pages = {};
  const put = (ed, key, src, page, lineages = {}) => {
    pages[`${ed}|${key}|`] = [src, page];
    for (const [lineage, at] of Object.entries(lineages)) pages[`${ed}|${key}|${lineage}`] = Array.isArray(at) ? at : [src, at];
  };
  /* Player's Handbook (2014), and the 2014 lineages printed in other books */
  put("2014", "Dwarf", "phb-2014", 18, { "Hill Dwarf": 20, "Mountain Dwarf": 20, Duergar: ["scag", 104], "Mark of Warding": ["erlw", 51] });
  put("2014", "Elf", "phb-2014", 21, { "High Elf": 23, "Wood Elf": 24, Drow: 24, Eladrin: ["mtf", 61], "Sea Elf": ["mtf", 62],
    "Shadar-kai": ["mtf", 62], "Mark of Shadow": ["erlw", 49] });
  put("2014", "Halfling", "phb-2014", 26, { "Lightfoot Halfling": 28, "Stout Halfling": 28, "Ghostwise Halfling": ["scag", 110],
    "Mark of Healing": ["erlw", 43], "Mark of Hospitality": ["erlw", 44] });
  put("2014", "Human", "phb-2014", 29, { "Standard Human": 29, "Variant Human": 31, "Mark of Finding": ["erlw", 41],
    "Mark of Handling": ["erlw", 42], "Mark of Making": ["erlw", 45], "Mark of Passage": ["erlw", 46], "Mark of Sentinel": ["erlw", 48] });
  put("2014", "Dragonborn", "phb-2014", 32, Object.fromEntries(["Black", "Blue", "Brass", "Bronze", "Copper", "Gold", "Green", "Red", "Silver", "White"].map(c => [c, 32])));
  put("2014", "Gnome", "phb-2014", 35, { "Forest Gnome": 37, "Rock Gnome": 37, "Deep Gnome": ["scag", 115], "Mark of Scribing": ["erlw", 47] });
  put("2014", "Half-Elf", "phb-2014", 38, { "Standard Half-Elf": 38, "Mark of Detection": ["erlw", 40], "Mark of Storm": ["erlw", 50] });
  put("2014", "Half-Orc", "phb-2014", 40, { "Standard Half-Orc": 40, "Mark of Finding": ["erlw", 41] });
  put("2014", "Tiefling", "phb-2014", 42);
  put("2014", "Aasimar", "vgm", 104, { "Protector Aasimar": 105, "Scourge Aasimar": 105, "Fallen Aasimar": 105 });
  put("2014", "Gith", "mtf", 96, { Githyanki: 96, Githzerai: 96 });
  put("2014", "Genasi", "mpmm", 16, { "Air Genasi": 16, "Earth Genasi": 17, "Fire Genasi": 17, "Water Genasi": 17 });
  put("2014", "species-print:book-eepc-genasi", "eepc", 9, { "Air Genasi": 9, "Earth Genasi": 9, "Fire Genasi": 9, "Water Genasi": 10 });
  put("2014", "Shifter", "erlw", 33, { "Beasthide Shifter": 34, "Longtooth Shifter": 34, "Swiftstride Shifter": 34, "Wildhunt Shifter": 34 });
  /* Player's Handbook (2024): the lineage and legacy tables sit inside each species' entry */
  for (const [key, page] of [["Aasimar", 186], ["Dragonborn", 187], ["Dwarf", 188], ["Elf", 189], ["Gnome", 191], ["Goliath", 192],
    ["Halfling", 193], ["Human", 194], ["Orc", 195], ["Tiefling", 197]]) put("2024", key, "phb-2024", page);
  return pages;
})();

/* [book code, page or null] for a species (and lineage), or null when nothing is known (homebrew). */
function speciesSourcePage(ed, key, lineage, species) {
  if (!species || species.hb && !species.catalogEntry?.book) return null;
  const at = SPECIES_SOURCE_PAGES[`${ed}|${key}|${lineage || ""}`];
  if (at) return at;
  const own = species.subs?.[lineage]?.src;
  if (lineage && own && own !== species.src) return [own, null];
  const base = SPECIES_SOURCE_PAGES[`${ed}|${key}|`];
  if (base) return base;
  const src = species.src || species.catalogEntry?.src;
  if (!src) return null;
  const tome = src === "toh" && TOME_SPECIES_OVERVIEWS[species.catalogEntry?.id];
  return [src, species.catalogEntry?.page ?? (tome ? tome[0] : null)];
}

/* The Progression tab's source line: book name, page, and for the SRD species the free rules the text comes from. */
function speciesSourceLineHTML(ed, key, lineage, species) {
  const at = speciesSourcePage(ed, key, lineage, species);
  if (!at) return species?.hb ? "Homebrew" : "";
  const [src, page] = at, book = dmBook(src);
  const srd = !species.src && !species.hb && (src === "phb-2014" || src === "phb-2024");
  const lineagePart = lineage && SPECIES_SOURCE_PAGES[`${ed}|${key}|${lineage}`] ? "" : lineage ? " (species entry)" : "";
  return `Source: <i>${esc(book?.name || src)}</i>${page ? `, p. ${esc(page)}` : " (page not yet recorded)"}${lineagePart}`
    + (srd ? `. Rules text from the free System Reference Document ${ed === "2024" ? "5.2.1" : "5.1"}.` : ".");
}

/* An Overview that cites a web edition with no page numbers (the Basic Rules) also names the printed book and page. */
function withSpeciesPage(ed, key, lineage, species, overview) {
  if (!overview || /\bp\. ?\d/.test(overview.sourceLabel || "")) return overview;
  const at = speciesSourcePage(ed, key, lineage, species);
  if (!at?.[1]) return overview;
  return { ...overview, sourceLabel: `${overview.sourceLabel} (printed in ${dmBook(at[0])?.name || at[0]}, p. ${at[1]})` };
}

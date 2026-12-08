// Short descriptions in our own words for the legacy monster book references (owner, 2026-12-08), joined as `sum`.
// data/reference-monster-notes.json is keyed by book code, then the reference's name. A creature reprinted in
// Mordenkainen Presents: Monsters of the Multiverse (mpmm) is described once there: the older book's reference with the
// same name and no text of its own uses it. A summary already in data/reference-summaries.json wins.
// The build stops when a key names no monster reference in that book (a typo can't hide). Tested in test/ref-standins.test.mjs.
export function joinMonsterNotes(rows, notes) {
  const have = new Set(rows.filter(r => r.kind === "Monster").map(r => r.src + "\u0000" + r.name));
  for (const [src, byName] of Object.entries(notes)) {
    if (src.startsWith("_")) continue;
    for (const name of Object.keys(byName)) if (!have.has(src + "\u0000" + name)) throw new Error(`data/reference-monster-notes.json: no ${src} monster reference named ${name}`);
  }
  const own = (src, name) => Object.hasOwn(notes, src) && Object.hasOwn(notes[src], name) ? notes[src][name] : null;
  return rows.map(row => {
    if (row.kind !== "Monster" || row.sum) return row;
    const text = own(row.src, row.name) ?? (have.has("mpmm\u0000" + row.name) ? own("mpmm", row.name) : null);
    return text ? { ...row, sum: text } : row;
  });
}

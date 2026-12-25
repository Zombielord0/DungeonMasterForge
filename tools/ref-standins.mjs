// Free stand-ins for the monster book references (owner, 2026-12-08). The 1,008 legacy monster references are
// Wizards of the Coast books outside the SRD, so their stat blocks can't be published here. Each one gets the closest
// free stat block instead, picked by creature type, challenge rating, size and shared name words (for example a
// "Duergar Soulblade" gets a duergar). The pick is fixed (the same data always gives the same stand-in) and joined onto
// the reference as `standIn: { n, src }` (src null for the SRD). Used by tools/build.mjs; tested in test/ref-standins.test.mjs.
const CR_LADDER = [0, 0.125, 0.25, 0.5, ...Array.from({ length: 30 }, (_, i) => i + 1)];
const SIZES = ["tiny", "small", "medium", "large", "huge", "gargantuan"];
const STOP = new Set(["the", "of", "and", "young", "adult", "ancient", "greater", "lesser", "elder", "spirit", "swarm", "giant"]);
export function refCR(text) {
  const t = String(text ?? "").trim().split(/[\s(]/)[0];
  if (/^\d+\/\d+$/.test(t)) { const [a, b] = t.split("/").map(Number); return a / b; }
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}
const step = cr => { let best = 0; CR_LADDER.forEach((c, i) => { if (Math.abs(c - cr) < Math.abs(CR_LADDER[best] - cr)) best = i; }); return best; };
const words = name => String(name).toLowerCase().replace(/\(.*?\)/g, " ").split(/[^a-z']+/).filter(w => w.length >= 4 && !STOP.has(w));
export function refStandIn(ref, pool) {
  if (ref.kind !== "Monster") return null;
  const d = Object.fromEntries(ref.details || []), cr = refCR(d["Challenge rating"]);
  const type = String(d["Creature type"] || "").toLowerCase().split(/[\s(,]/)[0];
  if (cr === null) return standInByName(ref, pool); /* variants listed by name only */
  if (!type) return null;
  const size = SIZES.indexOf(String(d.Size || "").toLowerCase().split(/[\s,]/)[0]), mine = new Set(words(ref.name));
  let best = null;
  for (const m of pool) {
    const shared = words(m.n).filter(w => mine.has(w)).length;
    const score = (m.type === type ? 0 : 3) + Math.abs(step(m.cr) - step(cr)) + (size >= 0 ? 0.5 * Math.abs(SIZES.indexOf(String(m.size).toLowerCase()) - size) : 0)
      - 2 * Math.min(shared, 1) + (m.src ? 0.5 : 0);
    if (!best || score < best.score || score === best.score && (m.n + (m.src || "")).localeCompare(best.m.n + (best.m.src || "")) < 0) best = { m, score };
  }
  return best ? { n: best.m.n, src: best.m.src || null } : null;
}
/* A reference with no challenge rating (a variant listed by name, like "Adult Red Dracolich") gets a free monster whose
   whole name is part of its own ("Adult Red Dragon" isn't; "Medusa" for "Medusa" is), SRD first. Scaling spirits and
   class companions get none: the Compendium's scaling preview covers them. */
const nameWords = n => String(n).toLowerCase().replace(/\(.*?\)/g, " ").split(/[^a-z']+/).filter(Boolean);
const BY_NAME = { "Adult Red Dracolich": "Adult Red Dragon" }; /* a dracolich is the dragon, undead */
function standInByName(ref, pool) {
  if (/\b(Spirit|Servant)$/.test(ref.name)) return null; /* they scale with the spell or class level */
  if (BY_NAME[ref.name]) { const m = pool.find(x => x.n === BY_NAME[ref.name] && !x.src); if (m) return { n: m.n, src: null }; }
  const mine = nameWords(ref.name);
  const fits = pool.filter(m => { const w = nameWords(m.n); return w.length && w.every(x => mine.includes(x)); })
    .sort((a, b) => nameWords(b.n).length - nameWords(a.n).length || (a.src ? 1 : 0) - (b.src ? 1 : 0) || (a.n + (a.src || "")).localeCompare(b.n + (b.src || "")));
  return fits.length ? { n: fits[0].n, src: fits[0].src || null } : null;
}
/* the stat blocks a stand-in may come from: the 2014 SRD and the open-licensed extra books, playable ones only */
export function standInPool(srd2014, extras) {
  const ok = m => m && typeof m.n === "string" && Number.isFinite(m.cr) && m.hp > 0 && Array.isArray(m.actions) && m.actions.length && !m.ref && !m.hb && !m.archiveMonster && SIZES.includes(String(m.size).toLowerCase());
  return [...srd2014.filter(m => !m.src && ok(m)), ...extras.filter(m => ok(m) && typeof m.src === "string" && (!m.ed || m.ed === "2014"))];
}
/* books whose monster references get no stand-in: the owner chose plain book references for the 2014 Monster Manual
   (2026-12-16): book, page, the numbers-only details and a short description; the rules text stays in the book */
export const NO_STANDIN_BOOKS = new Set(["mm-2014"]);
export function joinStandIns(rows, pool) {
  return rows.map(row => {
    if (row.kind !== "Monster" || (row.ed || "2014") !== "2014" || NO_STANDIN_BOOKS.has(row.src)) return row;
    const s = refStandIn(row, pool);
    return s ? { ...row, standIn: s } : row;
  });
}

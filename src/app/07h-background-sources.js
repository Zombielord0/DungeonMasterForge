/* Backgrounds and the owner's book rule (2026-12-07): every background shows an Overview (who the character was, in the
   book's own description) and its book and page, and the Rules tab holds the book's full rules.
   The Wizards books' text lives in the book references (data/book-references.json, kind "Background"): "look" holds the
   book's description paragraphs, "details" the full rules. A playable background finds its reference by name and book;
   the free-rules (SRD) backgrounds use the Player's Handbook of their edition, where those rules are printed. */
const BACKGROUND_SRD_BOOK = { "2014": "phb-2014", "2024": "phb-2024" };

/* The book code a playable background is printed in, or "" for homebrew. */
function backgroundBookSrc(ed, name) {
  const H = HB_BG[name];
  if (H) return H.book && H.src ? H.src : "";
  return BG_DATA[ed === "2014" ? "2014" : "2024"][name] ? BACKGROUND_SRD_BOOK[ed === "2014" ? "2014" : "2024"] : "";
}

/* The background references of each edition, once the reference catalogue has loaded. */
const BACKGROUND_BOOK_REFS = {};
const backgroundRefFind = (rows, src, name) => rows.find(r => r.src === src && r.name.toLowerCase() === name.toLowerCase()) || null;

/* The background's book reference (async: the reference catalogue loads on first use), or null. */
async function backgroundBookRef(ed, name) {
  const src = backgroundBookSrc(ed, name);
  if (!src || typeof compendiumCatalog !== "function") return null;
  const rows = await compendiumCatalog(`forge-book-references-${ed}`, `bookReferences${ed}`);
  if (rows) BACKGROUND_BOOK_REFS[ed] = rows.filter(r => r.kind === "Background");
  return rows ? backgroundRefFind(BACKGROUND_BOOK_REFS[ed], src, name) : null;
}

/* The same without waiting: undefined while the catalogue hasn't loaded yet. */
function backgroundBookRefCached(ed, name) {
  const src = backgroundBookSrc(ed, name);
  if (!src) return null;
  return BACKGROUND_BOOK_REFS[ed] ? backgroundRefFind(BACKGROUND_BOOK_REFS[ed], src, name) : undefined;
}

/* "What it gives you" in a line: skills, tools, languages, the feat or feature by name. */
function backgroundGivesText(rows) {
  const pick = [], seen = new Set();
  for (const [label, value] of rows) {
    const key = label.replace(/:$/, "").toLowerCase();
    const named = key.startsWith("feature:") ? ["Feature", label.slice(8).trim()]
      : key === "origin feat" || key === "feat" ? ["Origin feat", value.split(" — ")[0]]
      : ["skills", "skill proficiencies"].includes(key) ? ["Skills", value]
      : ["tools", "tool proficiencies"].includes(key) ? ["Tools", value]
      : key === "languages" ? ["Languages", value]
      : key === "ability scores" ? ["Ability scores", value.split(":")[0]] : null;
    if (named && !seen.has(named[0])) { seen.add(named[0]); pick.push(named[0] + ": " + named[1].replace(/\.$/, "")); }
  }
  return pick.length ? pick.join(". ") + "." : "";
}

/* The first paragraph of a description written in the app's own records (Markdown bold sections dropped). */
function backgroundOwnDescription(text) {
  const first = String(text || "").split(/\n\s*\n/)[0].trim();
  return /See the sourcebook|Background proficiencies, starting equipment/i.test(first) ? "" : first;
}

/* The Overview record bookOverviewBody shows. "ref" is the background's book reference (or a Compendium row itself). */
function backgroundOverview(ed, name, ref, givesRows) {
  const src = ref?.src || backgroundBookSrc(ed, name);
  const look = ref?.look?.length ? ref.look : null;
  const intro = look ? look[0] : backgroundOwnDescription(backgroundDescription(ed, name));
  const gives = backgroundGivesText(givesRows);
  if (!intro && !gives) return null;
  const page = backgroundPage(ed, name, ref);
  const book = src ? dmBook(src)?.name || src : "Homebrew";
  return { intro: intro || gives, detailTitle: "What it gives you", detail: gives || "See the Rules tab.",
    quoted: !!look && !ref?.archiveReference, source: (!page && bookPlace(src, "background")?.url) || (src && dmBook(src)?.url) || (src ? "/credits.html" : ""),
    sourceLabel: book + (src ? bookPageText(src, page, "background") : "") + ": " + name };
}

/* A background's page: its book reference's, or its extra-book record's (data/extra-options.json) when that record is
   the same book's. */
function backgroundPage(ed, name, ref) {
  if (ref?.page) return ref.page;
  const record = HB_BG[name];
  return record?.book && record.src === (ref?.src || backgroundBookSrc(ed, name)) ? record.page || null : null;
}

/* The Rules tab's source line for a playable background. */
function backgroundSourceLineHTML(ed, name, ref) {
  const src = backgroundBookSrc(ed, name);
  if (!src) return HB_BG[name] ? "Homebrew" : "";
  const book = dmBook(src)?.name || src, page = backgroundPage(ed, name, ref);
  const srd = !HB_BG[name];
  return `Source: <i>${esc(book)}</i>${bookPageHTML(src, page, "background")}`
    + (srd ? `. Rules text from the free System Reference Document ${ed === "2024" ? "5.2.1" : "5.1"}.` : ".");
}

/* A hand-written Overview that cites a web edition with no page also names the printed book and page. */
function withBackgroundPage(overview, ref) {
  if (!ref?.page || /\bp\. ?\d/.test(overview.sourceLabel || "")) return overview;
  return { ...overview, sourceLabel: `${overview.sourceLabel} (printed in ${dmBook(ref.src)?.name || ref.src}, p. ${ref.page})` };
}

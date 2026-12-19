/* Feats in the Compendium (owner's book rule, 2026-12-07): every feat has an Overview of what it does, its book and
   page, and the book's full rules. The book references (data/book-references.json) carry the Player's Handbook text
   and pages for the built-in feats, which the app words in its own short form; the extra books' feats
   (data/extra-options.json) carry their own full text and page. */
const FEAT_SRD_BOOK = { "2014": "phb-2014", "2024": "phb-2024" };
const FEAT_CATEGORY = { o: "Origin", g: "General", b: "Epic Boon", f: "Fighting Style", d: "Dragonmark" };

/* Built-in feats the 2024 Player's Handbook doesn't print: the app offers Tasha's versions in both editions. */
const FEAT_OTHER_BOOK = { "2024": { "Fey Touched": ["tce", 79], "Shadow Touched": ["tce", 80] } };

/* The book a feat row comes from: its own source, the Player's Handbook for a built-in feat, or "" for homebrew. */
const featBookSrc = (ed, F) => F[5] ? "" : F[6] || FEAT_OTHER_BOOK[ed]?.[F[0]]?.[0] || FEAT_SRD_BOOK[ed] || "";

/* The Feat book references of one edition, by "src|name". */
function featRefIndex(references, ed) {
  const index = new Map();
  /* a reference without an edition counts for the edition its book was printed for (dmBook(src).ed), else 2014 */
  for (const r of references || []) if (r.kind === "Feat" && (r.ed || dmBooks()[r.src]?.ed || "2014") === ed) index.set(r.src + "|" + r.name.toLowerCase(), r);
  return index;
}
const featRefFor = (index, ed, F) => index?.get(featBookSrc(ed, F) + "|" + F[0].toLowerCase()) || null;

/* The extra book's record of a feat row (data/extra-options.json), or null. */
function featBookRecord(F) {
  if (!F[6] || F[5]) return null;
  const lower = F[0].toLowerCase();
  return hbBook("feat").find(x => x.src === F[6] && String(x.name).toLowerCase() === lower) || null;
}

/* The page of a feat row: its reference's, or the extra book's record's. */
function featPage(ed, F, ref) {
  if (ref?.page) return ref.page;
  if (!F[6]) return F[5] ? null : FEAT_OTHER_BOOK[ed]?.[F[0]]?.[1] || null;
  return featBookRecord(F)?.page || null;
}

/* The book's full text of a feat row whose own text is the app's short version: a Player's Handbook reference's rows,
   or an extra book's record whose text the app replaces (the 2024 Dragonmarks, 07b). */
function featBookText(F, ref) {
  if (ref?.full && !F[6]) return { rows: ref.details };
  const record = featBookRecord(F);
  return record?.full && record.desc && !String(F[3]).startsWith(record.desc) ? { text: record.desc } : null;
}

/* A feat's text as benefits: [{ name, text }], in order. Accepts reference rows or the app's light Markdown. */
function featBenefits({ rows, text }) {
  const out = [], push = (name, body) => { body = String(body || "").replace(/\*\*/g, "").trim(); if (body || name) out.push({ name: name || "", text: body }); };
  const fromLines = block => {
    for (const raw of String(block || "").split(/\n+/)) {
      const line = raw.trim().replace(/^[-•]\s*/, "");
      if (!line || /^\|/.test(line)) continue;
      const named = /^\*\*([^*]+?)\.?\*\*\s*(.*)$/.exec(line);
      if (named) push(named[1].replace(/[.:]$/, ""), named[2]); else push("", line);
    }
  };
  if (rows) for (const [label, value] of rows) {
    if (/^Prerequisite/i.test(label)) continue;
    if (/^Benefits?$/i.test(label)) fromLines(value); else push(label, String(value).split("\n")[0]);
  }
  else for (const para of String(text || "").split(/\n\s*\n/)) fromLines(para);
  return out;
}

const featIsScore = b => /^Ability Score (Increase|Improvement)$/i.test(b.name) || /^Increase (your|one|two)\b.* scores? by \d/i.test(b.text);
const featLeadIn = text => /\bthe following benefits?[.:]?$/i.test(text);
/* "Always on the lookout for danger, you gain the following benefits:" → "Always on the lookout for danger." */
const featLeadText = text => text.replace(/(?:,[^,.]*|\.?\s*You gain| you gain) the following benefits?[.:]?$/i, ".").replace(/^\.$/, "");

/* What the feat does, in the book's words: its opening line and its first benefit, kept short. */
function featIntro(benefits) {
  const lead = benefits.find(b => !b.name && featLeadIn(b.text));
  const parts = [lead ? featLeadText(lead.text) : ""];
  for (const b of benefits) {
    if (b === lead || featIsScore(b) || !b.text || featLeadIn(b.text)) continue;
    parts.push((b.name ? b.name + ": " : "") + b.text);
    if (parts.join(" ").length >= 120) break;
  }
  let out = "";
  for (const sentence of parts.filter(Boolean).join(" ").match(/[^.!?]+[.!?]+["”’)]?(\s|$)|[^.!?]+$/g) || []) {
    if (out && (out + sentence).length > 360) break;
    out += sentence;
  }
  return out.trim();
}

/* "Origin feat. Prerequisite: …" and the names of its benefits. */
function featWhoText(category, prerequisite, benefits) {
  const names = benefits.filter(b => b.name && !/^Benefits?$/i.test(b.name)).map(b => b.name);
  return [category ? category + " feat." : "",
    prerequisite ? `Prerequisite: ${prerequisite.replace(/\.$/, "")}.` : "No prerequisite.",
    names.length ? `Benefits: ${names.join(", ")}.` : ""].filter(Boolean).join(" ");
}

function featSourceLabel(src, page, name) {
  if (!src) return "Homebrew: " + name;
  return (dmBook(src)?.name || src) + bookPageText(src, page, "feat") + ": " + name;
}

/* The Overview of a feat row, from its book reference where there is one (the book's text), else its own text. */
function featOverview(ed, F, ref) {
  const src = featBookSrc(ed, F), page = featPage(ed, F, ref);
  const own = featBenefits({ text: F[3] });
  const full = featBookText(F, ref) || (ref?.full ? { rows: ref.details } : null);
  const book = full ? featBenefits(full) : null;
  const intro = featIntro(book || own);
  if (!intro) return null;
  const category = FEAT_CATEGORY[F[4]] || ref?.cat || "";
  return { intro, detailTitle: "Who can take it", detail: featWhoText(category, featReqText(F), book || own),
    quoted: !!(book || F[6]), source: (src && !page && bookPlace(src, "feat")?.url) || (src && dmBook(src)?.url) || (src ? "/credits.html" : ""), sourceLabel: featSourceLabel(src, page, F[0]) };
}

/* The Overview of a Feat book reference row. */
function featReferenceOverview(entry) {
  if ((!entry.full && !entry.archiveReference) || !entry.details?.length) return null;
  const benefits = featBenefits({ rows: entry.details });
  const intro = featIntro(benefits);
  if (!intro) return null;
  const prerequisite = entry.details.find(([label]) => /^Prerequisite/i.test(label))?.[1] || "";
  return { intro, detailTitle: "Who can take it", detail: featWhoText(entry.cat || "", prerequisite, benefits),
    quoted: true, source: (!entry.page && bookPlace(entry.src, "feat")?.url) || dmBook(entry.src)?.url || "/credits.html", sourceLabel: featSourceLabel(entry.src, entry.page, entry.name) };
}

/* The Rules tab of a feat row: its source line, prerequisite and rules, and the book's full text where the app's own
   wording is a short version. */
function featRulesHTML(ed, F, ref) {
  const src = featBookSrc(ed, F), page = featPage(ed, F, ref);
  const book = featBookText(F, ref);
  const line = !src ? "Homebrew" : `Source: <i>${esc(dmBook(src)?.name || src)}</i>${bookPageHTML(src, page, "feat")}`
    + (book ? ". The rules below are the app's own wording; the book's full text follows." : ".")
    + (F[6] ? ` <a href="/credits.html" target="_blank" rel="noopener">Credits and licences</a>` : "");
  const prerequisite = featReqText(F);
  return `<p class="hint" data-feat-source>${line}</p>
    ${prerequisite ? `<p>${esc(prerequisite)}</p>` : ""}${spFormat(F[3])}${conditionLinksHTML(ed, F[3])}
    ${book ? `<h3>The book's full text</h3><div data-feat-book>${book.rows ? book.rows.map(([label, value]) =>
      `<p class="ref-row"><b>${esc(label)}</b> · ${esc(value)}</p>`).join("") : spFormat(book.text)}</div>` : ""}`;
}

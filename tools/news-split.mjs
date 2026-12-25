// Splits the What's new list for the build (tools/build.mjs, 2026-12-21). src/app/18-news.js holds every entry; the
// newest NEWS_RECENT stay in the app's code and the rest become the archive the bell loads on first opening.
// Returns { text, archive }: the file's text with only the newest entries (same number of lines as before, so a syntax
// error elsewhere in the file is still reported on the right line), and the older entries as plain objects.
import vm from "node:vm";

export const NEWS_RECENT = 30;
const FIELDS = ["id", "date", "title", "items", "go"];

export function splitNews(source, recentCount = NEWS_RECENT) {
  const text = source.replace(/\r\n/g, "\n"); /* a Windows checkout can have CRLF line endings */
  const open = "const NEWS = [\n", from = text.indexOf(open), to = text.indexOf("\n];", from);
  if (from < 0 || to < 0) throw new Error("src/app/18-news.js: couldn't find the NEWS list (const NEWS = [ … ];)");
  const body = text.slice(from + open.length, to);
  let all;
  try { all = vm.runInNewContext("[" + body + "\n]"); }
  catch (e) {
    /* a typo anywhere in the file: leave the text alone and let the build's own syntax check name the file and line */
    try { new vm.Script(text); } catch { return { text, archive: [] }; }
    /* the file is fine but the list can't be read on its own, so the split would quietly switch itself off */
    throw new Error(`src/app/18-news.js: the NEWS list must be plain entries, ending at the first line that starts with "];" (${e.message})`);
  }
  const ids = new Set();
  for (const x of all) {
    const ok = x && typeof x === "object" && typeof x.id === "string" && typeof x.date === "string" && typeof x.title === "string"
      && Array.isArray(x.items) && x.items.every(i => typeof i === "string") && (x.go === undefined || (typeof x.go === "string" && /^[\w-]+$/.test(x.go)));
    if (!ok) throw new Error(`src/app/18-news.js: a What's new entry needs id, date, title and items as plain text, and go as a tab's name (near "${x && x.id}")`);
    const extra = Object.keys(x).filter(k => !FIELDS.includes(k));
    if (extra.length) throw new Error(`src/app/18-news.js: entry "${x.id}" has a field the build doesn't know: ${extra.join(", ")}`);
    if (ids.has(x.id)) throw new Error(`src/app/18-news.js: two What's new entries share the id "${x.id}"`);
    ids.add(x.id);
  }
  const safe = t => t.replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029").replaceAll("<", "\\u003c");
  const recent = all.slice(0, recentCount).map(x => "  " + safe(JSON.stringify(x)) + ",").join("\n");
  const pad = "\n".repeat(Math.max(0, body.split("\n").length - recent.split("\n").length));
  return { text: text.slice(0, from + open.length) + recent + pad + text.slice(to), archive: JSON.parse(JSON.stringify(all.slice(recentCount))) }; /* plain copies: the list was read in its own context */
}

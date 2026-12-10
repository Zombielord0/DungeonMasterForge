/* Compendium row audit (issue #34, item 5; 2026-12-02).

   What it checks, in the built page (public/), offline, for both rule sets:
   compendiumMatches() hides a book reference whenever the app's own catalog has a row with the same kind, name and
   book (13g-compendium.js, `playable`). This lists every hidden book reference and says whether the catalog row that
   hid it is complete or itself reference-only, and whether the hidden reference had something the catalog row lacks
   (a summary in our own words, a free-rules link, details). It also lists reference-only catalog rows shown with no
   "Reference only" label.

   Run (any OS):  npm run build:app  then  node tools/audit-compendium-rows.cjs [out.json]
   Prints a summary; with a path, also writes every row as JSON. Read-only: it changes no data. */
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");

const root = path.resolve(__dirname, "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };

function serve() {
  return new Promise(resolve => {
    const srv = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
      const f = path.join(root, p);
      if (!f.startsWith(root)) { r.statusCode = 403; return r.end(); }
      fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", TYPES[path.extname(f)] || "application/octet-stream"); r.end(d); });
    }).listen(0, () => resolve(srv));
  });
}

(async () => {
  const srv = await serve(), port = srv.address().port;
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ serviceWorkers: "block" });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const page = await ctx.newPage();
    await page.goto(`http://localhost:${port}/`);
    await page.waitForFunction(() => typeof compendiumMatches === "function" && typeof dmLoadExtraMonsters === "function");
    const report = await page.evaluate(async () => {
      await dmLoadExtraMonsters();
      const out = { editions: {} };
      for (const ed of ["2014", "2024"]) {
        spLoad(); itLoad(); bsLoad();
        const refs = await compendiumCatalog(`forge-book-references-${ed}`, `bookReferences${ed}`) || [];
        const key = (kind, name, src) => JSON.stringify([kind, String(name).toLowerCase(), src || null]);
        /* the catalog rows compendiumMatches adds before book references, with the same incomplete tests the app uses */
        const catalog = new Map(), put = (kind, name, src, incomplete) => { const k = key(kind, name, src); if (!catalog.has(k)) catalog.set(k, { kind, name, src: src || null, incomplete: !!incomplete }); };
        for (const s of SP.data[ed]) if (!s.pend && !s.ref) put("Spell", s.n, s.src, spellRulesIncomplete(s));
        for (const i of IT.data[ed]) put("Item", i.n, i.src, itemRulesIncomplete(i));
        for (const m of BS.data[ed]) put("Monster", m.n, m.src, monsterReferenceOnly(m));
        for (const f of featList(ed)) put("Feat", f[0], f[6], false);
        for (const b of bgList(ed)) put("Background", b, HB_BG[b]?.src, false);
        const { rows } = await compendiumMatches({ query: "", ed });
        const shown = new Set(rows.filter(r => r.group === "Book reference").map(r => key(r.kind, r.name, r.source)));
        const hidden = [];
        for (const r of refs) {
          if ((r.ed || "2014") !== ed || r.srdGlossary) continue;
          const c = catalog.get(key(r.kind, r.name, r.src));
          if (!c) continue;
          const extra = [r.sum && "summary", (r.srd || r.srdSpell || r.srdVariants?.length) && "free-rules link", r.details?.length && "details"].filter(Boolean);
          hidden.push({ kind: r.kind, name: r.name, src: r.src, page: r.page ?? null, catalogIncomplete: c.incomplete, hiddenRefHas: extra,
            stillShown: shown.has(key(r.kind, r.name, dmBook(r.src).name)) });
        }
        const unlabeled = rows.filter(r => r.group !== "Book reference" && r.group !== "Rules glossary").filter(r => {
          const c = [...catalog.values()].find(x => x.kind === r.kind && x.name === r.name && (x.src ? dmBook(x.src).name : null) === (r.source && !/^SRD|^Homebrew$/.test(r.source) ? r.source : null));
          return c && c.incomplete && !/Reference only/.test(r.group || "");
        }).map(r => ({ kind: r.kind, name: r.name, source: r.source }));
        const byKind = {};
        for (const h of hidden) { const b = byKind[h.kind] ||= { hidden: 0, hiddenBehindIncomplete: 0, hiddenBehindIncompleteWithMore: 0 }; b.hidden++; if (h.catalogIncomplete) { b.hiddenBehindIncomplete++; if (h.hiddenRefHas.length) b.hiddenBehindIncompleteWithMore++; } }
        out.editions[ed] = { rows: rows.length, hiddenReferences: hidden.length, byKind, unlabeledIncomplete: unlabeled.length,
          problems: hidden.filter(h => h.catalogIncomplete), unlabeled };
      }
      return out;
    });
    for (const [ed, r] of Object.entries(report.editions)) {
      console.log(`\n${ed}: ${r.rows} compendium rows; ${r.hiddenReferences} book references hidden by a catalog row`);
      for (const [k, b] of Object.entries(r.byKind)) console.log(`  ${k}: ${b.hidden} hidden; ${b.hiddenBehindIncomplete} behind a reference-only row; ${b.hiddenBehindIncompleteWithMore} of those hid a summary, link or details`);
      console.log(`  reference-only catalog rows with no "Reference only" label: ${r.unlabeledIncomplete}`);
      for (const h of r.problems.slice(0, 8)) console.log(`    e.g. ${h.kind} ${h.name} (${h.src} p${h.page}) hid: ${h.hiddenRefHas.join(", ") || "nothing extra"}`);
      for (const u of r.unlabeled.slice(0, 5)) console.log(`    unlabeled: ${u.kind} ${u.name} (${u.source})`);
    }
    if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(report, null, 1));
  } finally { await browser.close(); srv.close(); }
})().catch(e => { console.error(e); process.exit(1); });

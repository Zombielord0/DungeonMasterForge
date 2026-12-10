// npm run test:background-overviews: every background in the Compendium (both editions) meets the owner's book rule
// (2026-12-07): an Overview tab (who the character was, from the book's own description), the book's name and page,
// and the book's full rules on the Rules tab (no "See the sourcebook", no bare list of feature names).
const assert = require("node:assert/strict");
const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

/* Online-only books have no page numbers; their rows name the chapter or section, with a link (owner, 2026-12-07). */
const ONLINE_BOOKS = ["Open5e Originals", "Lorwyn: First Light"];

(async () => {
  const root = path.join(__dirname, "../../public");
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const file = path.join(root, url.pathname === "/" ? "index.html" : url.pathname);
    try {
      const body = await readFile(file);
      const type = { ".css": "text/css", ".js": "text/javascript", ".html": "text/html" }[path.extname(file)];
      if (type) res.setHeader("Content-Type", type);
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch();
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#compendium`);
    await page.waitForFunction(() => typeof compendiumMatches === "function");

    const rows = await page.evaluate(async () => {
      const out = [];
      for (const ed of ["2014", "2024"]) {
        const { rows } = await compendiumMatches({ ed, type: "Background" });
        for (const row of rows) {
          document.querySelectorAll("dialog[open]").forEach(d => d.close());
          const button = document.createElement("button");
          document.body.append(button);
          await row.open(button);
          const dialog = [...document.querySelectorAll("dialog[open]")].pop();
          const tabs = [...dialog.querySelectorAll('[data-book-overview] [role="tab"]')];
          const panes = [...dialog.querySelectorAll('[data-book-overview] [role="tabpanel"]')];
          const flat = el => (el?.textContent || "").replace(/\s+/g, " ").trim();
          out.push({ ed, name: row.name, group: row.group, source: row.source,
            tabs: tabs.map(t => t.textContent), overviewHidden: tabs[0]?.hidden ?? true,
            overview: flat(panes[0]), rules: flat(panes[1]) });
          dialog.close();
          button.remove();
        }
      }
      return out;
    });
    assert.ok(rows.length >= 180, `expected the full background list, got ${rows.length}`);
    const label = r => `${r.ed} ${r.name} (${r.source}${r.group ? ", " + r.group : ""})`;
    const pageIn = text => /\bp\. ?\d+/.test(text);
    const noPageBook = r => ONLINE_BOOKS.some(b => r.source.startsWith(b));

    assert.deepEqual(rows.filter(r => r.tabs[0] !== "Overview" || r.overview.length < 60).map(label), [],
      "every background row has an Overview tab");
    assert.deepEqual(rows.filter(r => !noPageBook(r) && !pageIn(r.overview)).map(label), [],
      "every Overview names the book and page");
    assert.deepEqual(rows.filter(r => !noPageBook(r) && !/Source: .+, p\. ?\d+/.test(r.rules)).map(label), [],
      "every Rules tab shows its book and page");
    assert.deepEqual(rows.filter(r => noPageBook(r) && !(/online: \S/.test(r.rules) && /online: \S/.test(r.overview))).map(label), [],
      "an online-only book's entry names its chapter or section on both tabs");
    assert.deepEqual(rows.filter(r => /page not yet recorded/.test(r.rules + r.overview)).map(label), [],
      "every entry has its page, or its place in an online-only book");
    assert.deepEqual(rows.filter(r => /See the sourcebook|Named features/.test(r.rules)).map(label), [],
      "no background points to the sourcebook or lists bare feature names instead of the rules");
    assert.deepEqual(rows.filter(r => r.group === "Book reference" && r.rules.length < 400).map(label), [],
      "every book reference has its full rules text");

    const find = (ed, name, source) => rows.find(r => r.ed === ed && r.name === name && r.source.startsWith(source));
    // The book's description as the Overview, and the full feature and characteristics tables on the Rules tab.
    const acolyte = find("2014", "Acolyte", "Player");
    assert.match(acolyte.overview, /You have spent your life in the service of a temple/);
    assert.match(acolyte.overview, /Player’s Handbook \(2014\), p\. 127: Acolyte/);
    assert.match(acolyte.rules, /Feature: Shelter of the Faithful · As an acolyte, you command the respect/);
    assert.match(acolyte.rules, /d8 Personality Trait 1\. I idolize a particular hero of my faith/);
    // The free-rules Acolyte names its printed page and shows the book's full text under the builder's lines.
    const srd = find("2014", "Acolyte", "SRD 5.1");
    assert.match(srd.rules, /Source: Player’s Handbook \(2014\), p\. 127\. Rules text from the free System Reference Document 5\.1/);
    assert.match(srd.rules, /The book's full text/);
    // A 2024 book background that used to say "See the sourcebook" now carries the book's rules and page.
    const freebooter = find("2024", "Chondathan Freebooter", "Forgotten Realms");
    assert.match(freebooter.rules, /Source: Forgotten Realms: Heroes of Faerûn, p\. 28/);
    assert.doesNotMatch(freebooter.rules, /See the sourcebook/);
    assert.match(find("2024", "House Lyrandar Heir", "Eberron").rules, /p\. 29/);
    // A Player's Handbook variant says where it is printed.
    assert.match(find("2014", "Variant Noble (Knight)", "Player").rules, /variant inside the Noble background \(p\. 135\)/);
    // An online-only book names its chapter, and links to it.
    assert.match(find("2024", "Lorwyn Expert", "Lorwyn").rules, /Source: Lorwyn: First Light, online: Chapter 1: Lorwyn-Shadowmoor Origins/);
    assert.match(find("2014", "Con Artist", "Open5e").rules, /Source: Open5e Originals, online: Backgrounds/);
    const href = await page.evaluate(async () => {
      const row = (await compendiumMatches({ ed: "2024", type: "Background", query: "Lorwyn Expert" })).rows.find(r => r.group !== "Book reference");
      document.querySelectorAll("dialog[open]").forEach(d => d.close());
      await row.open(document.body);
      const a = [...document.querySelectorAll("dialog[open] [data-background-source] a")].find(x => /Chapter 1/.test(x.textContent));
      const out = a && a.href + "|" + a.target;
      document.querySelector("dialog[open]")?.close();
      return out;
    });
    assert.equal(href, "https://www.dndbeyond.com/sources/dnd/lfl/lorwyn-shadowmoor-origins|_blank");
    // The book's tables keep one entry per line.
    const lines = await page.evaluate(async () => {
      const row = (await compendiumMatches({ ed: "2014", type: "Background", query: "Acolyte" })).rows.find(r => r.group === "Book reference");
      await row.open(document.body);
      const p = [...document.querySelectorAll("#characterReference .ref-row")].find(x => /Suggested Characteristics/.test(x.textContent));
      const out = getComputedStyle(p).whiteSpace + "|" + p.textContent.split("\n").length;
      document.querySelector("#characterReference").close();
      return out;
    });
    assert.match(lines, /^pre-line\|(\d{2,})$/);

    // When the book's text arrives after the window opened, the window keeps the tab the reader picked meanwhile
    // (review, 2026-12-07; it used to jump back to the Overview).
    const kept = await page.evaluate(async () => {
      const realRef = backgroundBookRef, realCached = backgroundBookRefCached;
      const ref = await realRef("2014", "Sage");
      let release;
      const late = new Promise(resolve => { release = resolve; });
      window.backgroundBookRefCached = () => undefined;
      window.backgroundBookRef = () => late;
      try {
        const button = document.createElement("button");
        document.body.append(button);
        const pending = openBackgroundReference("2014", "Sage", button);
        const dialog = document.querySelector("#characterReference"), tabs = () => [...dialog.querySelectorAll('[data-book-overview] [role="tab"]')];
        const before = !!dialog.querySelector("[data-background-book]");
        tabs().find(tab => tab.textContent === "Rules").click();
        release(ref);
        await pending;
        const book = dialog.querySelector("[data-background-book]");
        const out = { before, tab: tabs().find(tab => tab.getAttribute("aria-selected") === "true")?.textContent, book: !!book && !book.closest("[hidden]") };
        dialog.close();
        button.remove();
        return out;
      } finally {
        window.backgroundBookRef = realRef;
        window.backgroundBookRefCached = realCached;
      }
    });
    assert.deepEqual(kept, { before: false, tab: "Rules", book: true });

    // A homebrew background names no book: no link to the credits page.
    const own = await page.evaluate(() => backgroundOverview("2014", "Our Own Background", null, [["Skills", "Insight"]]));
    assert.equal(own.source, "");
    assert.equal(own.sourceLabel, "Homebrew: Our Own Background");

    assert.deepEqual(errors, []);
    console.log(`PASS background overviews: ${rows.length} rows`);
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});

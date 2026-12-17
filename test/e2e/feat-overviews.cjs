// npm run test:feat-overviews: every feat in the Compendium (both editions) meets the owner's book rule (2026-12-07):
// an Overview tab (what the feat does, in the book's words, and who can take it), the book's name and page, and the
// book's full rules on the Rules tab.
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
        const { rows } = await compendiumMatches({ ed, type: "Feat" });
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
            tabs: tabs.map(t => t.textContent), overview: flat(panes[0]), rules: flat(panes[1]) });
          dialog.close();
          button.remove();
        }
      }
      return out;
    });
    assert.ok(rows.length >= 370, `expected the full feat list, got ${rows.length}`);
    const label = r => `${r.ed} ${r.name} (${r.source}${r.group ? ", " + r.group : ""})`;
    const pageIn = text => /\bp\. ?\d+/.test(text);
    const noPageBook = r => ONLINE_BOOKS.some(b => r.source.startsWith(b));

    assert.deepEqual(rows.filter(r => r.tabs[0] !== "Overview" || r.overview.length < 60).map(label), [],
      "every feat row has an Overview tab");
    assert.deepEqual(rows.filter(r => !/Who can take it|How it shows up/.test(r.overview)).map(label), [],
      "every Overview says who can take the feat");
    assert.deepEqual(rows.filter(r => !noPageBook(r) && !pageIn(r.overview)).map(label), [],
      "every Overview names the book and page");
    assert.deepEqual(rows.filter(r => !noPageBook(r) && !/Source: .+, p\. ?\d+/.test(r.rules)).map(label), [],
      "every Rules tab shows its book and page");
    assert.deepEqual(rows.filter(r => noPageBook(r) && !(/online: \S/.test(r.rules) && /online: \S/.test(r.overview))).map(label), [],
      "an online-only book's entry names its chapter or section on both tabs");
    assert.deepEqual(rows.filter(r => /page not yet recorded/.test(r.rules + r.overview)).map(label), [],
      "every entry has its page, or its place in an online-only book");
    assert.deepEqual(rows.filter(r => /See the sourcebook/.test(r.rules)).map(label), [],
      "no feat points to the sourcebook instead of the rules");

    const find = (ed, name, source, group = "") => rows.find(r => r.ed === ed && r.name === name && r.source.startsWith(source) && r.group === group);
    // A built-in 2014 feat: its Handbook page, the book's opening line, and the book's full text under the app's wording.
    const alert = find("2014", "Alert", "Player");  /* labelled as the Handbook since QA pass 1 on PR 41 (the 2014 SRD has only Grappler) */
    assert.match(alert.overview, /Always on the lookout for danger\. You gain a \+5 bonus to initiative\./);
    assert.match(alert.overview, /Player’s Handbook \(2014\), p\. 165: Alert/);
    assert.match(alert.rules, /Source: Player’s Handbook \(2014\), p\. 165\. The rules below are the app's own wording/);
    assert.match(alert.rules, /The book's full text ?Benefits · Always on the lookout/);
    // A 2024 book feat with its prerequisite, category and benefits; its book reference row is its own entry.
    const grappler = find("2024", "Grappler", "Player", "Book reference");
    assert.match(grappler.overview, /General feat\. Prerequisite: Level 4\+; Strength or Dexterity 13\+\. Benefits: Ability Score Increase, Punch and Grab/);
    assert.match(grappler.overview, /Player's Handbook \(2024\), p\. 204: Grappler/);
    // An extra book's feat names its page and keeps its full text.
    const fortune = rows.find(r => r.ed === "2024" && r.name === "Boon of Bloodshed");
    assert.match(fortune.rules, /Source: Forgotten Realms: Heroes of Faerûn, p\. \d+/);
    assert.match(fortune.rules, /Ability Score Increase\. Increase one ability score of your choice by 1, to a maximum of 30\./);
    // A 2024 Dragonmark, which the app words in its own short form, shows the book's full text too.
    const storm = rows.find(r => r.ed === "2024" && r.name === "Mark of Storm");
    assert.match(storm.rules, /The book's full text ?You gain the following benefits\.Windwright's Intuition\. When you make a Dexterity \(Acrobatics\) check/);
    assert.match(storm.overview, /^Windwright's Intuition: When you make/);
    // A named benefit in a list keeps the book's full stop ("Draconic Healing. You learn…").
    const metallic = rows.find(r => r.ed === "2014" && r.name === "Gift of the Metallic Dragon");
    assert.match(metallic.rules, /• Draconic Healing\. You learn the cure wounds spell/);
    assert.match(metallic.overview, /^You've manifested some of the power of metallic dragons\. Draconic Healing\. You learn/);
    // The hand-written 2024 Overview keeps its words and gains the printed page.
    assert.match(find("2024", "Alert", "SRD").overview, /\(printed in Player's Handbook \(2024\), p\. 200\)/);

    // A feat reference without an edition counts for its book's edition (review, 2026-12-07): the 2024 Player's Handbook's
    // is a 2024 reference, an older book's a 2014 one. A homebrew feat names no book: no link to the credits page.
    const editions = await page.evaluate(() => {
      const refs = [{ kind: "Feat", src: "phb-2024", name: "New Alert" }, { kind: "Feat", src: "xge", name: "Old Prodigy" }];
      const own = featOverview("2014", ["Our Own Feat", "", "", "You can see in the dark.", "", true], null);
      return { new: [...featRefIndex(refs, "2024").keys()], old: [...featRefIndex(refs, "2014").keys()], source: own?.source, label: own?.sourceLabel };
    });
    assert.deepEqual(editions, { new: ["phb-2024|new alert"], old: ["xge|old prodigy"], source: "", label: "Homebrew: Our Own Feat" });

    assert.deepEqual(errors, []);
    console.log(`PASS feat overviews: ${rows.length} rows`);
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});

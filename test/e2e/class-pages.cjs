// npm run test:class-pages: every class and subclass in the Compendium (both editions) names its book and page
// (owner's book rule, 2026-12-07), in its progression window, and opens on an Overview: the book's opening description
// and what it gives, with the book and page. Open5e's online-only subclasses name their class page, with a link.
const assert = require("node:assert/strict");
const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");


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
      for (const ed of ["2014", "2024"]) for (const type of ["Class", "Subclass"]) {
        const { rows } = await compendiumMatches({ ed, type });
        for (const row of rows) {
          document.querySelectorAll("dialog[open]").forEach(d => d.close());
          const button = document.createElement("button");
          document.body.append(button);
          await row.open(button);
          const dialog = [...document.querySelectorAll("dialog[open]")].pop();
          const flat = el => (el?.textContent || "").replace(/\s+/g, " ").trim();
          /* a book reference row opens the reference window, whose source line is its first hint */
          const line = row.group === "Book reference" ? [...dialog.querySelectorAll(".hint")].find(p => /^\s*Source:/.test(p.textContent))
            : dialog.querySelector(type === "Class" ? "[data-class-source]" : "[data-subclass-source]");
          const link = line?.querySelector("a");
          const tabs = [...dialog.querySelectorAll('[data-book-overview] [role="tab"]')].map(t => t.textContent);
          const overview = flat(dialog.querySelector('[data-book-overview] [role="tabpanel"]'));
          out.push({ ed, type, name: row.name, group: row.group, source: row.source, line: flat(line), href: link?.getAttribute("href") || "", tabs, overview });
          dialog.close();
          button.remove();
        }
      }
      return out;
    });
    const label = r => `${r.ed} ${r.type} ${r.name} (${r.source}${r.group ? ", " + r.group : ""})`;
    const count = type => rows.filter(r => r.type === type).length;
    assert.ok(count("Class") >= 34 && count("Subclass") >= 500, `expected every class and subclass, got ${count("Class")} and ${count("Subclass")}`);
    const online = r => /Open5e/.test(r.source);

    assert.deepEqual(rows.filter(r => !online(r) && !/^Source: .+, p\. \d+(\.( |$)| ·)/.test(r.line)).map(label), [],
      "every class and subclass from a printed book shows its book and page");
    assert.deepEqual(rows.filter(r => online(r) && !(/, online: \S/.test(r.line) && /^https:\/\/open5e\.com\//.test(r.href))).map(label), [],
      "an Open5e subclass names its class page online, with a link");
    assert.deepEqual(rows.filter(r => /page not yet recorded/.test(r.line)).map(label), [], "no page is missing");

    assert.deepEqual(rows.filter(r => r.tabs[0] !== "Overview" || r.overview.length < 120).map(label), [], "every row opens on an Overview");
    assert.deepEqual(rows.filter(r => !(online(r) ? /online: \S/ : /\bpp?\. ?\d/).test(r.overview)).map(label), [],
      "every Overview names its book and page, or its place online");

    const find = (ed, type, name, source) => rows.find(r => r.ed === ed && r.type === type && r.name === name && r.source.startsWith(source));
    assert.match(find("2014", "Class", "Wizard", "SRD").line, /^Source: Player’s Handbook \(2014\), p\. 112\. Rules text from the free System Reference Document 5\.1\./);
    assert.match(find("2024", "Class", "Barbarian", "SRD").line, /Player's Handbook \(2024\), p\. 50\. Rules text from the free System Reference Document 5\.2\.1\./);
    assert.match(find("2024", "Class", "Death Knight", "D&D").line, /, p\. 11\.$/);
    assert.match(find("2014", "Subclass", "Path of the Totem Warrior", "").line, /Player’s Handbook \(2014\), p\. 50\./);
    assert.match(find("2014", "Subclass", "Path of the Zealot", "Xanathar").line, /Xanathar.+, p\. 11\./);
    assert.match(rows.find(r => r.type === "Subclass" && r.name === "Path of Booming Magnificence").line, /Tome of Heroes, p\. \d+\./);
    assert.match(rows.find(r => r.type === "Subclass" && r.name === "Oath of the Ebon Blade").line, /, p\. 12\./);

    // A subclass's Overview quotes the book's opening and lists what it gives by level.
    const samurai = find("2014", "Subclass", "Samurai", "Xanathar");
    assert.match(samurai.overview, /^The Samurai is a fighter who draws on an implacable fighting spirit to overcome enemies\./);
    assert.match(samurai.overview, /What it gives ?Level 3: Bonus Proficiency, Fighting Spirit\. Level 7: Elegant Courtier\./);
    assert.match(samurai.overview, /From Xanathar's Guide to Everything, p\. 31: Samurai\.$/);
    // The 2024 books' subclass tagline starts the quote; the Tome of Heroes quotes its book, not the app's short summary.
    assert.match(find("2024", "Subclass", "Oath of the Holy", "D&D").overview, /^Serve as a Beacon of the Light\. The Oath of the Holy unites Paladins/);
    assert.match(find("2014", "Subclass", "Path of Booming Magnificence", "Tome").overview, /^Barbarians who walk the Path of Booming Magnificence strive to be as lions/);
    // An Open5e subclass's quote leaves out its "Compare to" note and names its class page online.
    const arcane = find("2014", "Subclass", "Arcane Warrior", "Open5e");
    assert.match(arcane.overview, /^Most fighters train exhaustively/);
    assert.match(arcane.overview, /Open5e Originals, online: Fighter class page: Arcane Warrior\.$/);
    // A Basic Rules summary written earlier also names the printed page; a book reference row quotes its book.
    assert.match(find("2014", "Subclass", "Thief", "SRD").overview, /Summary of 2014 Rogue: Thief \(printed in Player’s Handbook \(2014\), p\. 97\)\.$/);
    assert.match(rows.find(r => r.ed === "2014" && r.name === "Thief" && r.group === "Book reference").overview,
      /^You hone your skills in the larcenous arts\..+Level 9: Supreme Sneak\..+From Player’s Handbook \(2014\), p\. 97: Thief\.$/);

    // Comparing a subclass in a class's window names that subclass's book and page as well.
    const compared = await page.evaluate(() => {
      const button = document.createElement("button");
      document.body.append(button);
      openProgression("2014", "class", "Fighter", "", button);
      const dialog = [...document.querySelectorAll("dialog[open]")].pop(), select = dialog.querySelector("[data-progression-compare]");
      const line = dialog.querySelector("[data-subclass-source]"), before = line.hidden;
      select.value = "Samurai"; select.dispatchEvent(new Event("change"));
      return { before, after: line.hidden, text: line.textContent };
    });
    assert.deepEqual(compared, { before: true, after: false, text: "Samurai: Xanathar's Guide to Everything, p. 31." });

    assert.deepEqual(errors, []);
    console.log(`PASS class pages: ${count("Class")} classes, ${count("Subclass")} subclasses`);
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});

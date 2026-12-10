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
          const rules = flat([...dialog.querySelectorAll('[data-book-overview] [role="tabpanel"]')][1] || dialog.querySelector(".character-reference-body"));
          out.push({ ed, type, name: row.name, group: row.group, source: row.source, line: flat(line), href: link?.getAttribute("href") || "", tabs, overview, rules });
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

    // Book references carry the book's full text (step 3, 2026-12-07); the 2019 Eberron Artificer isn't in the source
    // the text came from, so its four references keep their summary.
    const refs = rows.filter(r => r.group === "Book reference");
    assert.ok(refs.length >= 50, "class and subclass book references: " + refs.length);
    assert.deepEqual(refs.filter(r => !/Eberron: Rising/.test(r.source) && !/· Full rules text\./.test(r.rules)).map(label), [],
      "every class and subclass reference has the book's full text");
    assert.deepEqual(refs.filter(r => /See the sourcebook/.test(r.rules)).map(r => r.name).sort(), ["Alchemist", "Artificer", "Artillerist", "Battle Smith"]);
    const thief = refs.find(r => r.ed === "2014" && r.name === "Thief");
    assert.match(thief.rules, /Fast Hands\. Starting at 3rd level, you can use the bonus action granted by your Cunning Action/);
    assert.match(thief.rules, /Thief's Reflexes \(17th level\) · When you reach 17th level/);
    const rogue = refs.find(r => r.ed === "2014" && r.type === "Class" && r.name === "Rogue");
    assert.match(rogue.rules, /Hit Points at 1st Level: 8 \+ your Constitution modifier/);
    assert.match(rogue.rules, /Armor: Light armor Weapons: Simple weapons, Hand crossbows, Longswords, Rapiers, Shortswords/);
    assert.match(rogue.rules, /Sneak Attack \(1st level\) · Beginning at 1st level, you know how to strike subtly/);
    assert.match(refs.find(r => r.name === "Way of Shadow").rules, /Shadow Arts\. You can use your ki to duplicate the effects of certain spells\./);

    // Every playable class and subclass from a printed book shows the book's full text under its progression table,
    // once it has loaded: from the book references (2014 Player's Handbook, Xanathar's, Tasha's) or data/subclass-text.json.
    // The extra books' own text is already the progression's. Nine World of Warcraft subclasses are core subclasses the
    // book reuses for its classes without printing their text.
    const REUSED = ["Hunter/Beast Master", "Hunter/Hunter", "Mage/Evoker", "Priest/Life Domain", "Priest/War Domain",
      "Shaman/Path of the Berserker", "Shaman/Path of the World Tree", "Warrior/Battle Master", "Warrior/Champion"];
    const withBook = await page.evaluate(async () => {
      await bookFullText("subclass", "xge", "Fighter", "Samurai");
      await bookFullText("subclass", "scag", "Barbarian", "Path of the Battlerager");
      const out = [];
      for (const ed of ["2014", "2024"]) for (const type of ["Class", "Subclass"]) {
        const { rows } = await compendiumMatches({ ed, type });
        for (const row of rows.filter(r => r.group !== "Book reference" && !/^(Tome of Heroes|Tal'dorei|Open5e|Homebrew)/i.test(r.source))) {
          document.querySelectorAll("dialog[open]").forEach(d => d.close());
          const button = document.createElement("button");
          document.body.append(button);
          await row.open(button);
          for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0));
          const dialog = [...document.querySelectorAll("dialog[open]")].pop(), slot = dialog.querySelector(`[data-${type.toLowerCase()}-book]`);
          out.push({ ed, type, name: row.name, group: row.group, source: row.source, shown: !!slot && !slot.hidden, text: (slot?.textContent || "").replace(/\s+/g, " "),
            rows: [...(slot?.querySelectorAll(".ref-row") || [])].map(p => p.textContent.replace(/\s+/g, " ").trim()),
            empty: [...(slot?.querySelectorAll(".ref-row") || [])].filter(p => /·\s*$/.test(p.textContent)).map(p => p.textContent) });
          dialog.close();
          button.remove();
        }
      }
      return out;
    });
    assert.ok(withBook.length >= 300, "playable classes and subclasses from printed books: " + withBook.length);
    const reused = r => r.source.includes("World of Warcraft") && REUSED.includes(r.group + "/" + r.name);
    assert.deepEqual(withBook.filter(r => !reused(r) && (!r.shown || !/^The book's full text ?From .+, p\. \d+\./.test(r.text))).map(r => `${r.ed} ${r.type} ${r.name} (${r.source}, ${r.group})`), [],
      "every playable class and subclass from a printed book shows the book's full text");
    assert.deepEqual(withBook.filter(reused).filter(r => r.shown).map(r => r.name), []);
    assert.deepEqual(withBook.filter(r => r.empty.length).map(r => `${r.name}: ${r.empty}`), [], "no feature heading without its text");
    // Every entry of the full text, not just a few samples, shows all its rows somewhere (review, 2026-12-07): each row of
    // data/subclass-text.json and of the class and subclass references with full text, as "Label · text".
    const shownRows = new Set(withBook.flatMap(r => r.rows));
    const norm = t => String(t).replace(/\s+/g, " ").trim();
    const wanted = rows => rows.filter(([label, value]) => !["Parent class", "Hit die"].includes(label) && !/^Level \d+$/.test(label) && norm(value))
      .map(([label, value]) => norm(label) + " · " + norm(value));
    const textFile = JSON.parse(await readFile(path.join(__dirname, "../../data/subclass-text.json"), "utf8"));
    const refFile = JSON.parse(await readFile(path.join(__dirname, "../../data/book-references.json"), "utf8"));
    const fullRefs = (Array.isArray(refFile) ? refFile : refFile.references).filter(r => r.full && ["Class", "Subclass"].includes(r.kind) && ["phb-2014", "xge", "tce"].includes(r.src));
    const entries = [...Object.entries(textFile).map(([key, rows]) => [key, rows]), ...fullRefs.map(r => [`${r.kind} ${r.src} ${r.name}`, r.details])];
    assert.ok(entries.length >= 240, "full-text entries: " + entries.length);
    assert.deepEqual(entries.map(([key, rows]) => [key, wanted(rows).filter(row => !shownRows.has(row))]).filter(([, missing]) => missing.length)
      .map(([key, missing]) => `${key}: ${missing.length} rows, first ${missing[0].slice(0, 80)}`), [], "every full-text row shows in its window");
    const shown = (ed, name, source) => withBook.find(r => r.ed === ed && r.name === name && r.source.startsWith(source)).text;
    assert.match(shown("2014", "Samurai", "Xanathar"), /Samurai \(3rd level\) · The Samurai is a fighter.+Fighting Spirit\. Starting at 3rd level/);
    assert.match(shown("2014", "Path of the Battlerager", "Sword"), /From Sword Coast Adventurer’s Guide, p\. 121\..+Battlerager Armor\. When you choose this path at 3rd level/);
    assert.match(shown("2024", "Barbarian", "SRD"), /From Player's Handbook \(2024\), p\. 50\..+Rage \(1st level\)/);
    assert.match(shown("2024", "Death Knight", "D&D"), /Death Coil \(1st level\)/);
    assert.match(shown("2014", "Wizard", "SRD"), /Hit Points · Hit Dice: 1d6 per wizard level.+Arcane Recovery \(1st level\)/);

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

    // A homebrew subclass opens on an Overview too, with or without a description, and names no book: no "Summary of"
    // and no link to the credits page (review, 2026-12-07).
    const homebrew = await page.evaluate(() => {
      const keep = HB.list;
      hbSet([...keep, { id: "hb-lantern", kind: "subclass", name: "Circle of Lanterns", cls: "Druid", ed: "both", desc: "Druids who carry the light of lost souls.", features: [{ l: 3, n: "Lantern Light", d: "Guide lost travelers." }] },
        { id: "hb-blank", kind: "subclass", name: "Circle of Nothing Yet", cls: "Druid", ed: "both", desc: "", features: [] }]);
      try {
        const read = sub => {
          const button = document.createElement("button");
          document.body.append(button);
          openProgression("2014", "subclass", "Druid", sub, button, { overviewFirst: true });
          const dialog = document.querySelector("#characterReference"), panel = dialog.querySelector('[data-book-overview] [role="tabpanel"]');
          const out = { overview: panel && !panel.hidden ? panel.textContent.replace(/\s+/g, " ").trim() : null, links: [...(panel?.querySelectorAll("a") || [])].map(a => a.getAttribute("href")) };
          dialog.close();
          button.remove();
          return out;
        };
        return [read("Circle of Lanterns"), read("Circle of Nothing Yet")];
      } finally { hbSet(keep); }
    });
    assert.match(homebrew[0].overview || "", /^Druids who carry the light of lost souls\. What it gives ?Level 3: Lantern Light\. Homebrew: Circle of Lanterns\.$/);
    assert.match(homebrew[1].overview || "", /^Circle of Nothing Yet is a homebrew Druid subclass\. What it gives ?No features added yet\. Homebrew: Circle of Nothing Yet\.$/);
    assert.deepEqual(homebrew.map(h => h.links), [[], []]);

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

// npm run test:species-overviews: every species, subrace and lineage in the Compendium (both editions) meets the
// owner's book rule (2026-12-07): an Overview tab that says what it is and looks like, the book's name and page,
// and full rules on the Rules or Progression tab.
const assert = require("node:assert/strict");
const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

/* Lorwyn: First Light is online only: its species name their chapter, with a link, in place of a page (owner, 2026-12-07). */
const ONLINE_ONLY = new Set(["Boggart", "Faerie", "Flamekin", "Kithkin", "Lorwyn Changeling", "Rimekin"]);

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
        const { rows } = await compendiumMatches({ ed, type: "Species" });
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
    assert.ok(rows.length >= 250, `expected the full species list, got ${rows.length}`);
    const label = r => `${r.ed} ${r.name} (${r.source}${r.group ? ", " + r.group : ""})`;
    const pageIn = text => /\bp\. ?\d+/.test(text);

    const noOverview = rows.filter(r => r.tabs[0] !== "Overview" || r.overviewHidden || r.overview.length < 60);
    assert.deepEqual(noOverview.map(label), [], "every species row has an Overview tab");

    const noPage = rows.filter(r => !ONLINE_ONLY.has(r.name) && !pageIn(r.overview));
    assert.deepEqual(noPage.map(label), [], "every Overview names the book and page");

    const playable = rows.filter(r => r.group !== "Book reference");
    const noSource = playable.filter(r => !ONLINE_ONLY.has(r.name) && !/Source: .+, p\. ?\d+/.test(r.rules));
    assert.deepEqual(noSource.map(label), [], "every playable species and lineage shows its book and page on Progression");
    assert.deepEqual(playable.filter(r => ONLINE_ONLY.has(r.name) && !/Source: Lorwyn: First Light, online: Chapter 1: Lorwyn-Shadowmoor Origins/.test(r.rules)).map(label), [],
      "a Lorwyn species names its chapter in place of a page");
    assert.deepEqual(rows.filter(r => /page not yet recorded/.test(r.rules + r.overview)).map(label), [],
      "every species has its page, or its place in an online-only book");

    const references = rows.filter(r => r.group === "Book reference");
    assert.deepEqual(references.filter(r => /Named features/.test(r.rules)).map(label), [],
      "no book reference lists trait names without their rules");
    assert.deepEqual(references.filter(r => !/Source: .+, p\. ?\d+/.test(r.rules)).map(label), [],
      "every book reference shows its book and page");
    assert.deepEqual(references.filter(r => r.rules.length < 250).map(label), [],
      "every book reference has its rules text, not just a source line");

    const find = (ed, name, source) => rows.find(r => r.ed === ed && r.name === name && r.source.startsWith(source));
    // Full book text, not a summary: Hill Dwarf's toughness and Variant Human's feat.
    assert.match(find("2014", "Dwarf (Hill)", "Player").rules, /hit point maximum increases by 1, and it increases by 1 every time you gain a level/);
    assert.match(find("2014", "Dwarf (Hill)", "Player").rules, /Full rules text/);
    assert.match(find("2014", "Human (Variant)", "Player").rules, /You gain one feat of your choice/);
    // The page on a lineage that comes from another book, and on a core species.
    assert.match(find("2014", "Eladrin", "Mordenkainen's Tome of Foes").rules, /Source: Mordenkainen's Tome of Foes, p\. 61/);
    assert.match(find("2014", "Dwarf", "SRD 5.1").rules, /Source: Player’s Handbook \(2014\), p\. 18\. Rules text from the free System Reference Document 5\.1/);
    assert.match(find("2024", "Tiefling", "SRD 5.2").rules, /Source: Player's Handbook \(2024\), p\. 197/);
    // An Overview is what it is and how it looks, with no game numbers.
    const githyanki = find("2014", "Githyanki", "Mordenkainen's Tome of Foes").overview;
    assert.match(githyanki, /Appearance/);
    assert.match(githyanki, /Mordenkainen's Tome of Foes, p\. 96: Gith \(Githyanki\)/);

    // Standard Half-Orc shares the Half-Orc Overview (it had none), and the tab follows the chosen lineage.
    await page.evaluate(() => openProgression("2014", "species", "Half-Orc", "Standard Half-Orc", document.body, { overviewFirst: true }));
    const dialog = page.locator("#characterReference");
    await assert.doesNotReject(dialog.getByRole("tab", { name: "Overview" }).waitFor());
    assert.match(await dialog.locator("[data-species-source]").textContent(), /Player’s Handbook \(2014\), p\. 40/);
    await dialog.getByRole("tab", { name: "Progression" }).click();
    await dialog.locator("[data-progression-compare]").selectOption("Mark of Finding");
    assert.match(await dialog.locator("[data-species-source]").textContent(), /Eberron: Rising from the Last War, p\. 41/);
    assert.match(await dialog.locator('[role="tabpanel"]').first().textContent(), /House Tharashk/);

    assert.deepEqual(errors, []);
    console.log(`PASS species overviews: ${rows.length} rows, ${references.length} book references`);
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});

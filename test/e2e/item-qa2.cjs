// npm run test:item-qa: fixes and ideas from the magic item QA pass (2026-12-08).
// QA-1 Staff of the Magi spell-save advantage; QA-2 2014 passive effects and the "apply by hand" note; QA-3 the 2024
// class, spellcaster and Dwarf attunement needs; QA-4 wording; QA-5 item spell DC and attack; QA-6 attunement needs
// the sheet can't check and short alignments; IDEA-1 a new dawn for all items; IDEA-2 new items start with charges;
// IDEA-3 Necklace of Fireballs, Ring of Spell Storing, Pearl of Power; IDEA-4 attuned count; IDEA-5 attunement warnings.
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
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`);
    await page.waitForFunction(() => typeof generateCharacter === "function" && typeof pcRecompute === "function");

    const r = await page.evaluate(() => {
      itLoad();
      /* QA3-2: backstories start sentences with capitals */
      let lower = 0;
      for (let k = 0; k < 400; k++) { const t = riFlavor({ type: "Ring" }); if (/[.!?] [a-z]/.test(t)) lower++; }
      /* QA3-3: editing a custom item updates the price on copies */
      const item = { id: "ci-qa3", kind: "custom", n: "Ring of Qa", cat: "Ring", type: "Ring", r: "Rare", rk: 2, att: "", cons: false, base: false, c: "4,000 gp", gp: 4000, w: 0, st: [], d: "x", combat: {} };
      const c = pcEnsure(generateCharacter({ ed: "2024", cls: "Fighter", level: 1, seed: "q3", race: "Human", bg: "Sage", method: "array", bonus: "fixed" }));
      c.id = "q3c"; c.inv = [{ id: uid("i"), ref: item.id, itemRules: inventoryRulesSnapshot(item), n: item.n, qty: 1, value: "4,000 gp", eq: true }];
      PCS.roster.push(c);
      Object.assign(item, { c: "40,000 gp", gp: 40000, rk: 3, r: "Very Rare" });
      updateCustomItemCopies(item);
      /* QA4-2: wrong-edition purchase warns */
      const g14 = IT.data["2014"].find(x => x.n === "Bag of Holding"); const msgs = [];
      const oldToast = window.toast; window.toast = m => msgs.push(String(m));
      const sel = document.getElementById("itTarget") || Object.assign(document.body.appendChild(document.createElement("select")), { id: "itTarget" });
      sel.innerHTML = `<option value="${c.id}">x</option>`; sel.value = c.id;
      itGive(g14); window.toast = oldToast;
      /* QA4-3: the Gestalt search finds custom items */
      IT.custom.push(item); const found = gbItemResults("qa").includes("Ring of Qa"); IT.custom.pop();
      return { lower, value: c.inv[0].value, warn: msgs.some(m => /2014 item/.test(m)), found };
    });
    assert.equal(r.lower, 0, "QA3-2: no lowercase sentence start in random item backstories");
    assert.equal(r.value, "40,000 gp", "QA3-3: carried copies follow a custom item's new price");
    assert.equal(r.warn, true, "QA4-2: a 2014 item given to a 2024 character says it loses its rules");
    assert.equal(r.found, true, "QA4-3: Gestalt item search lists custom items");
    assert.deepEqual(errors, []);
    console.log("item-qa2 ok");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})();

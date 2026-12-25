// npm run test:monsterqa: the 2026-12-20 monster QA pass: "Edit a copy" keeps a 2024 monster's senses, tidy alignments,
// one spelling for each habitat, hit dice that match hit points, and saves from the book that had lost a digit.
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
    } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch();
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#monsters`);
    await page.waitForFunction(() => typeof mbFromMonster === "function" && typeof dmLoadExtraMonsters === "function");
    const r = await page.evaluate(async () => {
      await dmLoadExtraMonsters(); bsLoad();
      const all = ["2014", "2024"].flatMap(ed => BS.data[ed].map(m => ({ ed, m })));
      const find = (ed, n, src) => BS.data[ed].find(m => m.n === n && (m.src || "") === (src || ""));
      const flayer = find("2024", "Mind Flayer", "mm-2025");
      const copy = mbCompile(mbFromMonster(flayer));
      const dvLost = all.filter(({ m }) => /darkvision|blindsight|tremorsense|truesight/i.test(m.senses || "")).filter(({ m }) => {
        const c = mbCompile(mbFromMonster(m));
        return ["darkvision", "blindsight", "tremorsense", "truesight"].some(w => new RegExp(w, "i").test(m.senses) && !new RegExp(w, "i").test(c.senses));
      }).map(({ m }) => m.n);
      const badAl = all.filter(({ m }) => /^[^(]*\)$/.test(m.al) || /[A-Z]/.test(m.al)).map(({ m }) => m.n + ":" + m.al);
      const envs = [...new Set(all.flatMap(({ m }) => m.env || []))];
      const hpOff = ["Giant Corrupted Rat", "Imp Trickster", "Korex", "Rilly June", "Vine Blight Tangler"].map(n => { const m = find("2024", n, "wthc"); const x = /^(\d+)d(\d+)\+(\d+)$/.exec(m.hd); return x ? Math.floor(+x[1] * (+x[2] + 1) / 2 + +x[3]) - m.hp : "no bonus in " + m.hd; });
      const lowSave = all.filter(({ m }) => (m.src === "tob3") && (m.saves || []).some(s => /\+1$/.test(s) && mod(m.scores["StrDexConIntWisCha".indexOf(s.slice(0, 3)) / 3]) >= 3)).map(({ m }) => m.n);
      const sleight = all.filter(({ m }) => (m.skills || []).some(s => /Sleight Of Hand/.test(s))).map(({ m }) => m.n);
      return { copySenses: copy.senses, dvLost, badAl, envs, hpOff, lowSave, sleight };
    });
    assert.match(r.copySenses, /darkvision 120 ft/, "Edit a copy of the Mind Flayer keeps its darkvision: " + r.copySenses);
    assert.deepEqual(r.dvLost, [], "Edit a copy loses senses: " + r.dvLost.slice(0, 5));
    assert.deepEqual(r.badAl, [], "alignments tidy: " + r.badAl.slice(0, 5));
    for (const e of ["hill", "coastal", "tob_badlands"]) assert.ok(!r.envs.includes(e), "habitat spelled once: " + e);
    assert.deepEqual(r.hpOff, [0, 0, 0, 0, 0], "hit dice match hit points: " + r.hpOff);
    assert.deepEqual(r.lowSave, [], "Tome of Beasts 3 saves not cut to +1: " + r.lowSave.slice(0, 5));
    assert.deepEqual(r.sleight, [], "Sleight of Hand spelled in book style");
    assert.deepEqual(errors, [], "no page errors");
    console.log("monster QA checks passed");
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

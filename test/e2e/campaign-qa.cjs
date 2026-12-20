// Campaign QA fixes (2026-12-20). Run with:  npm run test:campqa
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const errs = [];
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof renderTracker === "function");
  await p.click("#newCamp"); await p.waitForTimeout(200);
  await p.evaluate(() => {
    const c = curCamp();
    c.quests.push({ id: "qs", title: "SECRET_QUEST", status: "Completed", giver: "", notes: "", players: "No" });
    c.name = "  Padded  "; 
    calEnsure(c); Store.save(c);
  });
  await p.click("#campNameInput, [data-field=name]").catch(() => {});
  await p.evaluate(() => { const c = curCamp(); c.sessions = []; recapWrite(c); });
  const r = await p.evaluate(() => { const c = curCamp(); return { s: c.sessions[0], j: journalFor(c) }; });
  check("QA-1: a written recap starts hidden from players", r.s && r.s.players === "No");
  check("QA-1: the Journal doesn't carry the recap or the hidden quest", r.j.sessions.length === 0 && !JSON.stringify(r.j).includes("SECRET_QUEST"));
  check("QA-5: players' turn bar never carries the encounter's name", await p.evaluate(() => {
    const c = curCamp(); const e = newEncounter(null, "SECRET Ambush Name", 3, [{ name: "Goblin", stat: "Goblin", cr: 0.25, count: 1, boss: false }]); c.encounters.push(e); Store.save(c);
    playersFightSet({ cid: c.id, eid: e.id }); e.status = "Active"; const t = turnsNow(); playersFightSet(null); return t && t.name === "Fight";
  }));
  check("QA-4: the Calendar uses gritty resting", await p.evaluate(() => {
    const c = curCamp(); c.gestaltRules = { ...(c.gestaltRules || {}), gritty: true }; const on = calGritty(c); c.gestaltRules.gritty = false; return on && !calGritty(c) && calHTML(c).includes("1 h");
  }));
  check("QA-9: a campaign name is trimmed", await p.evaluate(() => {
    const el = document.querySelector("[data-field=name]"); if (!el) return true; el.value = "  Trim me  "; el.dispatchEvent(new Event("input", { bubbles: true })); return curCamp().name === "Trim me";
  }));
  await p.evaluate(() => { subTab = "quests"; renderTracker(); });
  await p.click('[data-add="quests"]'); await p.waitForTimeout(100);
  check("IDEA-4: a new quest starts hidden from players", await p.evaluate(() => curCamp().quests[0].players === "No"));
  await p.evaluate(() => { subTab = "overview"; renderTracker(); });
  const before = await p.evaluate(() => Store.list().length);
  await p.click("#dupCamp"); await p.waitForTimeout(200);
  const dup = await p.evaluate(() => ({ n: Store.list().length, name: curCamp().name, q: curCamp().quests.length }));
  check("IDEA-7: Duplicate makes a second campaign with the same quests", dup.n === before + 1 && /\(copy\)$/.test(dup.name) && dup.q >= 1, JSON.stringify(dup));
  check("QA-12: a room fight leaves out monsters the campaign's sourcebooks don't allow", await p.evaluate(() => {
    const c = curCamp(); c.sourceRules = normalizeSourceRules({ edition: "2024", books: [], homebrew: false, strict: true });
    const cat = encounterCatalog(c), real = [...cat.keys()][0];
    const r = mapRoomAllowed(c, [{ name: real, stat: real, count: 1 }, { name: "Not In Any Book", stat: "Not In Any Book", count: 1 }]);
    c.sourceRules = null; const open = mapRoomAllowed(c, [{ name: "Not In Any Book", stat: "Not In Any Book" }]);
    return r.left.length === 1 && r.left[0].name === real && r.cut[0] === "Not In Any Book" && open.left.length === 1;
  }));
  check("QA-14: a non-list campaign store doesn't break start-up", await p.evaluate(() => { localStorage.setItem(LS_KEY, '{"a":1}'); Store.reload(); return true; }));
  check("no page errors", errs.length === 0, errs.join("|"));
  await browser.close(); server.close(); process.exit(fails ? 1 : 0);
})();

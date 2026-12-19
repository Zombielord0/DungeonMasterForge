// Fixes from the 2026-12-19 encounters QA pass. Run with:  npm run test:encqa
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp" };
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
  await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof hostStart === "function");
  await p.click("#newCamp"); await p.waitForTimeout(300);
  const eid = await p.evaluate(() => {
    const c = curCamp(); c.sourceRules = normalizeSourceRules({ edition: "2014", books: Object.keys(dmBooks()), homebrew: true, strict: true }); c.party = [{ id: "pt1", name: "Mira" }, { id: "pt2", name: "Bran" }];
    const e = newEncounter(null, "Random: Forest — Goblin + Ogre", 3, [{ name: "Goblin", stat: "Goblin", cr: monCR("Goblin"), count: 3, boss: false }], {}, c);
    c.encounters = c.encounters || []; c.encounters.push(e); subTab = "encounters"; Store.save(c); renderTracker(); return e.id;
  });
  // numbering: first becomes "1", gaps don't repeat names
  await p.evaluate(id => { const c = curCamp(), e = findEnc(c, id); e.enemies = [e.enemies[0]]; e.enemies[0].name = "Goblin"; e.enemies[0].init = ""; openEncs.add(id); rerenderEnc(c, e); }, eid);
  await p.fill(`[data-addsel="${eid}"]`, "Goblin"); await p.click(`[data-ea="addMon"][data-eid="${eid}"]`); await p.waitForTimeout(300);
  let names = await p.evaluate(id => findEnc(curCamp(), id).enemies.map(m => m.name), eid);
  check("adding a second goblin renames the first to Goblin 1", names.join() === "Goblin 1,Goblin 2", names.join());
  await p.evaluate(id => { const c = curCamp(), e = findEnc(c, id); e.enemies = e.enemies.filter(m => m.name !== "Goblin 1"); rerenderEnc(c, e); }, eid);
  await p.fill(`[data-addsel="${eid}"]`, "Goblin"); await p.click(`[data-ea="addMon"][data-eid="${eid}"]`); await p.waitForTimeout(300);
  names = await p.evaluate(id => findEnc(curCamp(), id).enemies.map(m => m.name), eid);
  check("a removed number is not given to two goblins", new Set(names).size === names.length, names.join());
  // search list offers the whole catalogue, and extra-book monsters can be added at once
  const listed = await p.evaluate(() => document.querySelectorAll("#encMonList option").length);
  check("the monster search lists the whole catalogue (more than 200)", listed > 200, String(listed));
  await p.fill(`[data-addsel="${eid}"]`, "Ankheg"); await p.click(`[data-ea="addMon"][data-eid="${eid}"]`); await p.waitForTimeout(400);
  check("a monster outside the old short list (Ankheg) can be added", await p.evaluate(id => findEnc(curCamp(), id).enemies.some(m => /Ankheg/.test(m.name)), eid));
  // HP cap and negative damage
  await p.evaluate(id => { const e = findEnc(curCamp(), id); e.enemies.forEach((m, i) => { m.init = 20 - i; }); e.round = 1; e.status = "Active"; e.turn = e.enemies[1].id; e.pcInit = { pt1: 30, pt2: 1 }; Store.save(curCamp()); fightOpen(id); }, eid);
  await p.waitForSelector("#fightWin [data-ea=next]");
  const first = await p.evaluate(id => findEnc(curCamp(), id).enemies[0], eid);
  await p.fill(`#fightWin [data-amt="${first.id}"]`, "-5"); await p.click(`#fightWin [data-ea=dmg][data-mid="${first.id}"]`); await p.waitForTimeout(150);
  check("a negative damage amount does nothing", await p.evaluate(([id, mid]) => { const m = findEnc(curCamp(), id).enemies.find(x => x.id === mid); return m.hp === m.max; }, [eid, first.id]));
  await p.fill(`#fightWin [data-amt="${first.id}"]`, "-5"); await p.click(`#fightWin [data-ea=heal][data-mid="${first.id}"]`); await p.waitForTimeout(150);
  check("a negative heal amount does nothing", await p.evaluate(([id, mid]) => { const m = findEnc(curCamp(), id).enemies.find(x => x.id === mid); return m.hp === m.max; }, [eid, first.id]));
  // killing the foe whose turn it is: Next goes to the creature after it, not the top
  const order = await p.evaluate(id => { const c = curCamp(), e = findEnc(c, id); return encOrder(c, e).map(x => x.key); }, eid);
  const cur = await p.evaluate(id => findEnc(curCamp(), id).turn, eid), at = order.indexOf(cur);
  await p.fill(`#fightWin [data-amt="${cur}"]`, "500"); await p.click(`#fightWin [data-ea=dmg][data-mid="${cur}"]`); await p.waitForTimeout(150);
  await p.click("#fightWin [data-ea=next]"); await p.waitForTimeout(200);
  const after = await p.evaluate(id => { const e = findEnc(curCamp(), id); return { turn: e.turn, round: e.round }; }, eid);
  check("Next after the current foe dropped moves on to the next creature", after.turn === order[at + 1] && after.round === 1, JSON.stringify([after, order, at]));
  // spell autofill table
  const sp = await p.evaluate(() => ["Sleep", "Heroism", "Faerie Fire", "Hold Monster"].map(n => { const i = fightSpellInfo(n, "2014", null) || fightSpellInfo(n, "2024", null); return i && [i.n, i.cond]; }));
  check("spell autofill: Sleep → unconscious, Heroism/Faerie Fire → none, Hold Monster → paralyzed", sp[0]?.[1] === "unconscious" && sp[1]?.[1] === "" && sp[2]?.[1] === "" && sp[3]?.[1] === "paralyzed", JSON.stringify(sp));
  // 2014 Wight and Zombie
  const def = await p.evaluate(() => { const m = dmData("monsterData")["2014"]; const w = m.find(x => x.n === "Wight"), z = m.find(x => x.n === "Zombie"); return { wr: /necrotic/.test(w.res || ""), wi: w.imm, zi: z.imm }; });
  check("2014 Wight resists necrotic and is immune to poison; Zombie immune to poison", def.wr && def.wi === "poison" && def.zi === "poison", JSON.stringify(def));
  // turnsNow does not name hidden monsters
  const tn = await p.evaluate(id => { const c = curCamp(), e = findEnc(c, id); playersFightSet({ cid: c.id, eid: id }); e.enemies[0].hidden = true; return turnsNow(); }, eid);
  check("the players' turn bar title does not carry the name when a foe is hidden", tn && tn.name === "Fight", JSON.stringify(tn && tn.name));
  // hideNew applies to every way of adding
  const hn = await p.evaluate(id => { const c = curCamp(), e = findEnc(c, id); e.hideNew = true; const rows = makeEnemies([{ name: "Wolf", stat: "Wolf", cr: monCR("Wolf"), count: 1, boss: false }], c); encLateJoin(c, e, rows); return [rows[0].hidden === true, rows[0].init !== ""]; }, eid);
  check("encLateJoin hides new enemies and gives a turn to those joining late", hn[0] && hn[1]);
  // party size follows the real party
  check("difficulty uses the real party size", await p.evaluate(() => { const c = curCamp(); c.gen = { settings: { party: 4 } }; c.party = [1, 2, 3, 4, 5, 6].map(i => ({ id: "x" + i })); return partySize(c) === 6; }));
  check("no page errors", errs.length === 0, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} FAILED` : "\nall passed"); process.exit(fails ? 1 : 0);
})();

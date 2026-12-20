// Your NPCs on the NPC tab (campaign tick boxes, shared edits) and MythWeaver monsters. Run with:  npm run test:npclib
// Starts its own static server for public/ on a free port; uses the "Use without an account" mode.
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json" };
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
  const browser = await chromium.launch(), errs = [];
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  let answer = "https://example.com/hilda.png";
  p.on("dialog", d => d.type() === "prompt" ? d.accept(answer) : d.accept());
  await p.goto(URL + "#tracker");
  await p.waitForFunction(() => typeof renderNpcLib === "function" && $("#storeBadge").textContent !== "Connecting…", null, { timeout: 15000 });

  // NPC stat block: link, customize in the builder (class option), add to an encounter
  const ids = await p.evaluate(() => {
    const a = blankCampaign("Alpha"); a.sourceRules = undefined;
    a.npcs.push({ id: uid("n"), name: "Captain Vael", role: "Guard captain", attitude: "Friendly", notes: "" });
    a.encounters = [{ id: uid("e"), name: "Ambush", enemies: [], kind: "random" }];
    Store.save(a); return { a: a.id, e: a.encounters[0].id };
  });
  await p.goto(URL + "#npc"); await p.waitForTimeout(300);
  const row = () => p.locator(".npc-lib-row", { hasText: "Captain Vael" });
  await row().locator('[data-nl="open"]').click();
  check("profile has a Combat section", await row().locator(".npc-combat").count() === 1);
  await row().locator('select[data-nlf="stat"]').selectOption("Veteran"); await p.waitForTimeout(200);
  check("stat block is saved on the NPC", await p.evaluate(id => Store.get(id).npcs[0].stat, ids.a) === "Veteran");
  check("summary shows CR, AC and HP", /CR \d.*AC \d+.*HP/.test(await row().locator("[data-npcstatline]").innerText()));
  await row().locator('select[data-nlenc]').selectOption({ index: 1 }); await p.waitForTimeout(200);
  let en = await p.evaluate(id => Store.get(id).encounters[0].enemies.map(x => [x.name, x.stat, x.hp > 0]), ids.a);
  check("Add to encounter adds the NPC as a foe", en.length === 1 && en[0][0] === "Captain Vael" && en[0][1] === "Veteran" && en[0][2], JSON.stringify(en));
  check("the foe remembers its NPC", await p.evaluate(id => !!Store.get(id).encounters[0].enemies[0].npc, ids.a));
  // customize: builder opens with a copy, Gestalt card on, saving links back
  await row().locator('[data-nl="statedit"]').click(); await p.waitForTimeout(400);
  check("builder opens on a copy named after the NPC", await p.evaluate(() => location.hash === "#monsters" && MB.f.name === "Captain Vael" && !!MB.f.gestalt && !!MB.npcLink));
  await p.evaluate(() => { MB.f.cr = 4; mbFillForm(); });
  await p.evaluate(() => mbStore());
  const linked = await p.evaluate(id => ({ stat: Store.get(id).npcs[0].stat, lib: MB.lib.some(f => f.name === "Captain Vael" && f.cr === 4) }), ids.a);
  check("saving in the builder links the custom stat block to the NPC", linked.stat === "Captain Vael" && linked.lib, JSON.stringify(linked));
  await p.goto(URL + "#npc"); await p.waitForTimeout(300);
  await row().locator('[data-nl="open"]').click();
  check("button now says Edit stat block", /Edit stat block/.test(await row().locator('[data-nl="statedit"]').innerText()));
  await row().locator('select[data-nlenc]').selectOption({ index: 1 }); await p.waitForTimeout(200);
  await p.locator("#modalYes").click(); await p.waitForTimeout(200); /* it is already in this encounter, so it asks first */
  en = await p.evaluate(id => Store.get(id).encounters[0].enemies.map(x => [x.name, x.stat, x.cr]), ids.a);
  check("custom stat block joins the fight with its own CR", en.length === 2 && en[1][1] === "Captain Vael" && en[1][2] === 4, JSON.stringify(en));
  // spellcaster: a Mage stat block fills the Spellcasting card, which can be customized
  await p.evaluate(id => { const c = Store.get(id); c.npcs.push({ id: uid("n"), name: "Archmage Ione", role: "Court wizard", attitude: "Hostile", notes: "", stat: "Mage" }); Store.save(c); }, ids.a);
  await p.goto(URL + "#npc"); await p.waitForTimeout(300);
  await p.evaluate(() => { NL.selected = ""; renderNpcLib(); });
  const row2 = () => p.locator(".npc-lib-row", { hasText: "Archmage Ione" });
  await row2().locator('[data-nl="open"]').click();
  await row2().locator('[data-nl="statedit"]').click(); await p.waitForTimeout(400);
  const card = await p.evaluate(() => ({ on: !!MB.f.cast, cls: MB.f.cast && MB.f.cast.cls, lv: MB.f.cast && MB.f.cast.lv, fb: MB.f.cast && (MB.f.cast.picks[3] || []).includes("Fireball") }));
  check("a Mage copy starts as a 9th-level Wizard with Fireball", card.on && card.cls === "Wizard" && card.lv === 9 && card.fb, JSON.stringify(card));
  check("the card is on the page", await p.locator("#mbCaster [data-scpicks] .chip", { hasText: "Fireball" }).count() === 1);
  check("the Mage copy has one Spellcasting trait", await p.evaluate(() => MB.f.traits.filter(x => /spellcasting/i.test(x.n)).length) === 1);
  await p.locator('#mbCaster select[data-scadd="3"]').selectOption("Haste"); await p.waitForTimeout(100);
  let tr = await p.evaluate(() => MB.f.traits.find(x => x.cx)?.t || "");
  check("adding a spell rewrites the Spellcasting trait", /3rd level \(3 slots\):.*haste/.test(tr), tr);
  await p.locator('#mbCaster select[data-sc="lv"]').selectOption("5"); await p.waitForTimeout(100);
  tr = await p.evaluate(() => MB.f.traits.find(x => x.cx)?.t || "");
  check("a lower caster level gives fewer slots and no 5th level spells", /5th-level spellcaster/.test(tr) && !/5th level/.test(tr) && /3rd level \(2 slots\)/.test(tr), tr);
  await p.locator('#mbCaster select[data-sc="cls"]').selectOption("Cleric"); await p.waitForTimeout(100);
  tr = await p.evaluate(() => MB.f.traits.find(x => x.cx)?.t || "");
  check("a class change fills that class's spells", /cleric spells/.test(tr) && /Wisdom/.test(tr) && /spiritual weapon|guiding bolt|bless/i.test(tr), tr);
  await p.evaluate(() => { mbOpen(mbFromMonster(monByName(BS.data["2014"], "Mage"))); });
  await p.locator('#mbCaster [data-sc="on"]').check(); await p.waitForTimeout(100);
  check("ticking the card on a 2014 caster replaces its trait instead of doubling it", await p.evaluate(() => MB.f.traits.filter(x => /spellcasting/i.test(x.n)).length) === 1);
  await p.goto(URL + "#npc"); await p.waitForTimeout(300);
  await row().locator('[data-nl="open"]').click();
  await row().locator('[data-nl="done"]').click(); await p.waitForTimeout(200);
  check("the list shows a CR badge", /CR 4/.test(await row().locator(".ru-roster-meta").innerText()));
  check("no page errors", errs.length === 0, errs.join(" | "));
  await browser.close(); server.close(); process.exit(fails ? 1 : 0);
})();

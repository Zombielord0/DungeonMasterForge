// npm run test:item-qa3: the items QA 2026-12-20 follow-up. Gestalt heroes receive items from the Items tab, shops, hoards and Loot;
// custom items that cast a spell get charges and show the spell in the Spells box; custom weight and price; magic item weights;
// selling an item back; wrong-edition warning; the shop's own character picker and item details.
const assert = require("node:assert/strict");
const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");
const AB = ["str", "dex", "con", "int", "wis", "cha"];
function rec(id) {
  const track = (tid, cls, s) => ({ id: tid, classes: [{ classId: cls, level: 5, subclassId: `2024|phb-2024|${cls}|${s}` }] });
  return { id, name: id, ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: 5, race: "Dwarf", bg: "Sage", align: "True neutral",
    classTracks: [track("A", "Fighter", "Champion"), track("B", "Wizard", "Evoker")], gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
    gestaltBuild: { abilities: { method: "point-buy-32", base: { str: 15, dex: 14, con: 13, int: 15, wis: 10, cha: 8 }, bonus: { ...Object.fromEntries(AB.map(a => [a, 0])), int: 2, con: 1 } }, saves: ["con", "int"], skills: ["Athletics", "Perception", "Investigation"], hp: { method: "fixed" } } };
}
(async () => {
  const root = path.join(__dirname, "../../public");
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, "http://x"), f = path.join(root, u.pathname === "/" ? "index.html" : u.pathname);
    try { const b = await readFile(f); const t = { ".css": "text/css", ".js": "text/javascript", ".html": "text/html" }[path.extname(f)]; if (t) res.setHeader("Content-Type", t); res.end(b); } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    browser = await chromium.launch();
    const page = await browser.newPage(); const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`);
    await page.waitForFunction(() => typeof generateCharacter === "function" && typeof pcRecompute === "function");
    const g = rec("Aldric");
    const r = await page.evaluate(g => {
      itLoad();
      const out = {}, msgs = [], oldToast = window.toast; window.toast = m => msgs.push(String(m));
      const err = CharacterProgression.gestaltRecordError(g); if (err) return { err };
      PCS.roster = [g]; g.coins = { cp: 0, sp: 0, ep: 0, gp: 100, pp: 0 };
            const std = pcEnsure(generateCharacter({ ed: "2024", cls: "Fighter", level: 5, seed: "q5", race: "Human", bg: "Sage", method: "array", bonus: "fixed" })); std.id = "std1"; std.inv = []; std.kitMoved = true; PCS.roster.push(std);
      out.roster = itemRoster().map(c => c.id);
      renderItTargets(); const sel = { set value(v) { document.getElementById("itTarget").value = v; } }; out.targetOptions = [...document.querySelectorAll("#itTarget option")].map(o => o.value);
      /* Gestalt hero gets and buys items */
      sel.value = "Aldric";
      const rope = IT.data["2024"].find(x => x.kind === "gear" && x.n === "Rope");
      out.give = itGive(rope, true); out.buy = itBuy(rope, 2);
      out.gInv = g.inv.filter(i => i.n === "Rope").map(i => i.qty); out.gGp = g.coins.gp;
      /* hoard */
      const H = { tier: 0, ed: "2024", coins: { gp: 10 }, groups: [{ kind: "gem", name: "Ruby", qty: 2, each: 50 }], items: [IT.data["2024"].find(x => x.n === "Wand of Magic Missiles")] };
      const before = g.coins.gp; out.hoard = hoardGive(g, H); out.hoardGp = g.coins.gp - before; out.hoardInv = g.inv.some(i => i.n === "Ruby") && g.inv.some(i => i.n === "Wand of Magic Missiles");
      /* Loot dropdown lists the Gestalt hero */
      out.loot = lootGiveHTML({ party: [{ pcId: "Aldric" }] }, { id: "l1", item: "Rope" }).includes("Aldric");
      /* sell back */
      const row = g.inv.find(i => i.n === "Rope"); row.value = "1 gp"; const tot = c => c.coins.gp * 100 + c.coins.sp * 10 + c.coins.cp, gpBefore = tot(g); const qtyBefore = row.qty;
      out.sell = invSell(g, row); out.sellGp = [tot(g), gpBefore]; out.sellQty = [row.qty, qtyBefore]; out.sellNone = (() => { const t = { n: "x", qty: 1, id: "z" }; return invSell(g, t); })();
      /* custom item that casts a spell */
      const d = ciNew(); d.n = "Staff of Embers"; d.type = "Staff"; d.props = { spell: "Level 3" }; d.sub.spellName = "Fireball"; d.sub.spellUses = "7 charges, regains 1d6 + 1 at dawn"; d.w = "5"; d.price = "1234";
      const ev = ciEval(d), rc = ciRecord(d, ev);
      out.custom = { maxCharges: rc.maxCharges, costs: rc.spellChargeCosts, w: rc.w, gp: rc.gp, dc: rc.spellSaveDC };
      IT.custom.push(rc);
      const f = std; sel.value = "std1"; itGive(rc, true);
      f.inv[0].eq = true; f.inv[0].attuned = true; /* a staff of this rarity needs attunement */
      pcRecompute(f);
      out.spells = itemSpellsHTML(f).includes("Fireball") && /7 of 7 charges/.test(itemSpellsHTML(f));
      /* 1/day and few charges: the cost never exceeds the charges; a 1 cp item can't be sold */
      const one = ciNew(); one.type = "Wand"; one.props = { spell: "Level 3" }; one.sub.spellName = "Fireball"; one.sub.spellUses = "1/day";
      const r1 = ciRecord(one), few = ciNew(); few.type = "Wand"; few.props = { spell: "Level 5" }; few.sub.spellName = "Fireball"; few.sub.spellUses = "3 charges, regains all at dawn";
      const r3 = ciRecord(few); out.low = [!!itemChargeContract(r1), !!itemChargeContract(r3), r1.spellChargeCosts["Fireball (level 3)"]]; out.cheap = invSellGp({ value: "1 cp" });
      /* plain charges, no spell */
      const ch = ciNew(); ch.type = "Rod"; ch.props = { charges: true }; ch.sub.chargeName = "Cast light on the rod's tip"; ch.sub.spellUses = "3 charges, regains all at dawn";
      const rch = ciRecord(ch); out.charges = [rch.maxCharges, rch.chargeActions, !!itemChargeContract(rch), /3 charges/.test(rch.d)];
      /* Gestalt sell button and foe loot */
      out.gbSell = gestaltGearHTML(g).includes("data-gbsell");
      const camp = { id: "cq", name: "Q", loot: [], encounters: [], party: [] };
      /* a scroll or single-use item keeps no contract */
      const sc = ciNew(); sc.type = "Scroll"; sc.props = { spell: "Level 1" }; sc.sub.spellName = "Shield"; out.scroll = ciRecord(sc).maxCharges;
      IT.custom.pop();
      /* magic item weights */
      const w = n => { const x = IT.data["2024"].find(y => y.n === n && y.kind === "magic"); return x ? x.w : "missing " + n; };
      out.weights = [w("Handy Haversack"), w("Wand of Magic Missiles"), w("Staff of Fire"), w("Potion of Greater Healing")];
      /* detail window has the who and quantity controls */
      out.who = itDetail(rope, true).includes("data-itwho") && itDetail(rope, true).includes("data-itqty");
      /* shop has its own picker and item details */
      IT.shop = shopMake({ type: "general", size: 1, level: 3, ed: "2024", seed: "s1" }); IT.shopPlace = null; shopRender();
      out.shopWho = !!document.getElementById("shopWho") && document.querySelectorAll("[data-shopinfo]").length > 0;
      window.toast = oldToast; return out;
    }, g);
    assert.equal(r.err, undefined, "the Gestalt record is valid: " + r.err);
    assert.deepEqual(r.roster, ["Aldric", "std1"], "item flows list Gestalt heroes");
    assert.deepEqual(r.targetOptions, ["Aldric", "std1"], "Give items to lists the Gestalt hero");
    assert.equal(r.give, true); assert.equal(r.buy, true);
    assert.deepEqual(r.gInv, [3], "a Gestalt hero was given and bought rope");
    assert.ok(r.gGp < 100, "buying took coins from the Gestalt hero");
    assert.match(r.hoard, /Aldric took the coins, 1 magic item and 1 gem/);
    assert.equal(r.hoardGp, 10); assert.equal(r.hoardInv, true);
    assert.equal(r.loot, true, "Loot's Give to… lists the Gestalt hero");
    assert.equal(r.sell, true); assert.equal(r.sellGp[0] - r.sellGp[1], 50, "selling gives half the value (50 cp for 1 gp)"); assert.equal(r.sellQty[1] - r.sellQty[0], 1);
    assert.equal(r.sellNone, false, "an item without a price can't be sold");
    assert.deepEqual(r.custom.maxCharges, 7); assert.equal(r.custom.costs["Fireball (level 3)"], 3); assert.equal(r.custom.costs["Fireball (level 7)"], 7);
    assert.equal(r.custom.w, 5); assert.equal(r.custom.gp, 1234); assert.equal(r.custom.dc, 15);
    assert.equal(r.spells, true, "a custom spell item shows its spell and charges in the Spells box");
    assert.deepEqual(r.low, [true, true, 1], "1/day and few-charge spell items still get a working contract");
    assert.equal(r.cheap, null, "a 1 cp item has no sell price");
    assert.deepEqual(r.charges, [3, { "Cast light on the rod's tip": 1 }, true, true], "a custom item can have plain charges");
    assert.equal(r.gbSell, true, "the Gestalt inventory has a sell button");
    assert.equal(r.scroll, undefined, "scrolls have no charge contract");
    assert.deepEqual(r.weights, [5, 1, 4, 0.5], "magic item weights come from the text or the matching gear");
    assert.equal(r.who, true, "item windows choose who gets the item and how many");
    assert.equal(r.shopWho, true, "the shop has its own buyer picker and item details");
    assert.deepEqual(errors, []);
    console.log("item-qa3 ok");
  } finally { if (browser) await browser.close(); server.close(); }
})();

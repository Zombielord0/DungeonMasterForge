// npm run test:c7-items: the C7 QA pass fixes (2026-12-08): magic items on the character sheet. Items that set or raise
// ability scores, AC and spell bonuses from staffs, robes and wands, Elven Chain and Mithral, Sun Blade, extra damage
// lines, +N ammunition, fly speed, barding, and magic armor waiting for its base armor.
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

    await page.evaluate(z => { window.__zook = z; }, JSON.parse(require("node:fs").readFileSync(path.join(__dirname, "fixtures/companion-zook.json"), "utf8")));
    const r = await page.evaluate(() => {
      itLoad();
      const mk = (ed, cls, scores = {}, lv = 5) => {
        const c = pcEnsure(generateCharacter({ ed, cls, level: lv, seed: "c7", race: "Human", bg: "Sage", method: "array", bonus: "fixed" }));
        c.id = "c7" + Math.random().toString(36).slice(2); c.inv = []; c.kitMoved = true; c.scores = { ...c.scores, ...scores }; return c;
      };
      const give = (c, name, extra = {}) => {
        const x = IT.data[edOf(c)].find(y => y.n === name); if (!x) throw new Error("missing " + name);
        const i = { id: uid("i"), ref: x.id, itemRules: inventoryRulesSnapshot(x), n: x.n, qty: 1, w: x.w || 0, att: !!x.att, attuned: !!x.att, eq: true, ...extra };
        c.inv.push(i); return i;
      };
      const out = {};
      /* QA-2, IDEA-3: score items: the higher of the item's score and your own; Belt of Dwarvenkind adds 2 up to 20 */
      { const c = mk("2014", "Fighter", { str: 12, con: 14 }); give(c, "Belt of Fire Giant Strength"); give(c, "Amulet of Health"); const hp0 = c.hp; pcRecompute(c);
        out.belt14 = { str: c.mods.str, base: c.scores.str, con: c.mods.con, hpUp: c.hp - hp0, load: pcLoad(c).cap }; }
      { const c = mk("2014", "Fighter", { str: 20 }); give(c, "Gauntlets of Ogre Power"); pcRecompute(c); out.ogreLow = c.mods.str; }
      { const c = mk("2024", "Wizard", { str: 8, con: 18 }); give(c, "Belt of Giant Strength", { n: "Belt of Giant Strength (Cloud)" }); give(c, "Belt of Dwarvenkind"); pcRecompute(c);
        out.belt24 = { str: c.mods.str, con: c.mods.con }; }
      { const c = mk("2024", "Wizard", { dex: 14 }); give(c, "Ioun Stone", { variant: "Agility" }); pcRecompute(c); out.iounAgility = c.mods.dex; }
      { const c = mk("2024", "Wizard"); give(c, "Ioun Stone", { variant: "Protection" }); pcRecompute(c); out.iounProt = pcAC(c).src; }
      /* hit points follow a Constitution item on and off */
      { const c = mk("2014", "Fighter", { con: 10 }, 4); const i = give(c, "Amulet of Health"); pcRecompute(c); const on = c.hp; i.eq = false; pcRecompute(c); out.hpOnOff = [on, c.hp];
        i.eq = true; pcRecompute(c); pcLevelTo(c, 5); pcRecompute(c); out.hpAfterLevel = [c.hpItemAdj, (4 - mod(c.scores.con)) * 5]; }
      /* QA-3, QA-4, QA-5: staffs, robe and wands */
      for (const ed of ["2014", "2024"]) {
        const c = mk(ed, "Wizard", { dex: 14, int: 16 }); give(c, "Staff of Power"); pcRecompute(c); const A = pcAC(c), atk = c.attacks.find(a => a.name === "Staff of Power");
        out["power" + ed] = { ac: A.ac, magic: atk && atk.magic, spellAtk: c.spell.atk, base: c.prof + c.mods.int };
        const r = mk(ed, "Wizard", { dex: 14, int: 16 }); give(r, "Robe of the Archmagi"); pcRecompute(r);
        out["robe" + ed] = { ac: pcAC(r).ac, dc: r.spell.dc, atk: r.spell.atk, base: c.prof + c.mods.int };
        const w = mk(ed, "Wizard", { int: 16 }); give(w, ed === "2014" ? "Wand of the War Mage, +2" : "Wand of the War Mage +2"); pcRecompute(w); out["wand" + ed] = w.spell.atk - (w.prof + w.mods.int);
        const m = mk(ed, "Wizard", { int: 16 }); give(m, "Staff of the Magi"); pcRecompute(m); out["magi" + ed] = { atk: m.spell.atk - (m.prof + m.mods.int), weapon: (m.attacks.find(a => a.name === "Staff of the Magi") || {}).magic };
      }
      /* QA-6, QA-7: Elven Chain and Mithral */
      { const c = mk("2014", "Wizard"); give(c, "Elven Chain", { baseArmor: "Chain shirt" }); pcRecompute(c); const A = pcAC(c); out.elven = { untrained: A.untrained, warn: A.warn.join("|") }; }
      { const c = mk("2024", "Fighter", { str: 10 }); give(c, "Mithral Armor", { baseArmor: "Plate Armor" }); pcRecompute(c); const A = pcAC(c); out.mithral = { speedPen: A.speedPen, stealth: A.stealthDis, ac: A.ac }; }
      /* QA-8: magic armor with no base chosen asks for one */
      { const c = mk("2024", "Fighter"); give(c, "Armor +1"); pcRecompute(c); out.noBase = pcAC(c).warn.join("|"); }
      /* QA-9, IDEA-2: Sun Blade, extra damage lines */
      { const c = mk("2014", "Rogue", { dex: 18, str: 8 }); give(c, "Sun Blade"); pcRecompute(c); const a = c.attacks.find(x => x.name === "Sun Blade");
        out.sun = { ab: a.ab, type: a.type, extra: a.extra.join("|"), magic: a.magic }; }
      { const c = mk("2014", "Fighter"); give(c, "Frost Brand", { baseWeapon: "Longsword" }); const f = give(c, "Flame Tongue", { baseWeapon: "Shortsword" }); give(c, "Mace of Disruption"); pcRecompute(c);
        const x = n => (c.attacks.find(a => a.name === n) || { extra: [], tags: [] });
        out.extras = { frost: x("Frost Brand").extra.join("|"), flameOff: x("Flame Tongue").extra.join("|"), flameTag: x("Flame Tongue").tags.join("|"), mace: x("Mace of Disruption").extra.join("|") };
        f.lit = true; pcRecompute(c); out.extras.flameOn = x("Flame Tongue").extra.join("|"); }
      /* QA-15: +N ammunition makes its own attack row */
      { const c = mk("2014", "Fighter", { dex: 16 }); give(c, "Longbow"); give(c, "Ammunition, +2", { n: "Arrows, +2", eq: false, qty: 20 }); give(c, "Ammunition, +1", { n: "Bolts, +1", eq: false, qty: 10 }); pcRecompute(c);
        const plain = c.attacks.find(a => a.name === "Longbow"), magic = c.attacks.find(a => /Arrows, \+2/.test(a.name));
        out.ammo = { rows: c.attacks.filter(a => /Longbow/.test(a.name)).length, hit: magic && magic.hit - plain.hit, dmg: magic && magic.dmg, bolts: c.attacks.some(a => /Bolts/.test(a.name)) }; }
      /* IDEA-3: Winged Boots */
      { const c = mk("2014", "Rogue"); give(c, "Winged Boots"); pcRecompute(c); out.wings = pcSpeed(c).other.join("|"); const d = mk("2024", "Rogue"); give(d, "Winged Boots"); pcRecompute(d); out.wings24 = pcSpeed(d).other.join("|"); }
      /* QA-13: barding is a mount's armor, not yours */
      { const c = mk("2014", "Fighter", { dex: 10 }); give(c, "Barding: Plate"); pcRecompute(c); out.barding = pcAC(c).ac; }
      /* the score shows on the sheet with the item's value */
      { const c = mk("2014", "Fighter", { str: 12 }); give(c, "Belt of Hill Giant Strength"); PCS.roster.push(c); RC.id = c.id; renderRosterMain();
        out.shown = $(`#rosterMain [data-rs="str"]`).closest(".ab").textContent.replace(/\s+/g, " "); }
      /* QA-1: 2024 classes start with the SRD 5.2.1 kit (option A) and its gold, not the 2014 kit */
      out.kits = {};
      for (const cls of ["Cleric", "Fighter", "Wizard", "Ranger"]) {
        const c = pcEnsure(generateCharacter({ ed: "2024", cls, level: 1, seed: "kit" + cls, race: "Human", bg: "Sage", method: "array", bonus: "fixed" }));
        c.inv = []; c.kitMoved = false; c.coins = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }; c.startGold = generateCharacter({ ed: "2024", cls, level: 1, seed: "kit" + cls, race: "Human", bg: "Sage", method: "array", bonus: "fixed" }).startGold; c.goldAdded = false;
        pcInvUpgrade(c); pcRecompute(c);
        out.kits[cls] = { inv: c.inv.map(i => (+i.qty > 1 ? i.qty + " " : "") + i.n + (i.ref ? "" : "?")).join(", "), gp: c.coins.gp };
      }
      { const c = pcEnsure(generateCharacter({ ed: "2014", cls: "Cleric", level: 1, seed: "kit14", race: "Human", bg: "Acolyte" })); out.kit14 = c.kit.slice(0, 3).join(", "); }
      /* QA-12: a magic weapon or armor weighs what its base does */
      { const c = mk("2014", "Fighter"); give(c, "Armor, +1", { baseArmor: "Plate Armor" }); give(c, "Flame Tongue", { baseWeapon: "Greatsword", eq: false }); pcRecompute(c); out.weight = pcLoad(c).lb; }
      /* QA-14: the 2014 SRD +N shields, and IDEA-5: the base armor named on the AC line */
      { const c = mk("2014", "Fighter", { dex: 10 }); give(c, "Shield, +2"); give(c, "Armor, +1", { baseArmor: "Chain Mail" }); pcRecompute(c); const A = pcAC(c); out.shield = { ac: A.ac, src: A.src, id: c.inv[0].ref }; }
      /* QA-10: a Companion App magic weapon keeps its magic and its base */
      { const j = JSON.parse(JSON.stringify(window.__zook)); j.weapons = [...(j.weapons || []), { name: "Dagger of Venom", isEquipped: true, amount: 1 }, { name: "Flame Tongue", isEquipped: false, isAttuned: true, amount: 1 }];
        const d = compImport(j, "2014"), { c } = importBuild(d); const inv = n => c.inv.find(i => i.n === n) || {};
        out.imp = { venom: [inv("Dagger of Venom").ref ? itFind(inv("Dagger of Venom").ref).kind : "", inv("Dagger of Venom").baseWeapon, inv("Dagger of Venom").eq], flame: [inv("Flame Tongue").attuned, inv("Flame Tongue").eq], report: d.report.matched.filter(x => /Magic item: (Dagger of Venom|Flame Tongue)/.test(x)).length }; }
      /* QA-11: Give from the Tracker's loot never stacks a magic item onto another copy */
      { const c = pcEnsure(generateCharacter({ ed: "2014", cls: "Wizard", level: 3, seed: "loot", race: "Human", bg: "Sage" })); c.inv = []; PCS.roster.push(c);
        const camp = blankCampaign("C7 loot"); const wand = IT.data["2014"].find(x => x.n === "Wand of Magic Missiles"), rope = IT.data["2014"].find(x => x.n === "Rope, hempen (50 feet)" || /^Rope, hempen/.test(x.n));
        camp.loot = [{ id: "l1", item: wand.n, ref: wand.id }, { id: "l2", item: wand.n, ref: wand.id }, { id: "l3", item: rope.n, ref: rope.id }, { id: "l4", item: rope.n, ref: rope.id }];
        Store.save(camp); activeId = camp.id; addPCToCampaign(camp.id, c);
        for (const id of ["l1", "l2", "l3", "l4"]) { const sel = document.createElement("select"); sel.dataset.lootgive = id; sel.innerHTML = `<option value="${c.id}">x</option>`; document.body.append(sel); sel.value = c.id; sel.dispatchEvent(new Event("change", { bubbles: true })); sel.remove(); }
        const me = PCS.roster.find(x => x.id === c.id); out.loot = me.inv.map(i => i.n.split(" ")[0] + "×" + i.qty).join(","); }
      return out;
    });

    assert.deepEqual(r.belt14, { str: 7, base: 12, con: 4, hpUp: (4 - 2) * 5, load: 25 * 15 }, "2014 belt and amulet");
    assert.equal(r.ogreLow, 5, "Gauntlets never lower a higher Strength");
    assert.deepEqual(r.belt24, { str: 8, con: 5 }, "2024 belt variant from its name; Dwarvenkind +2 up to 20");
    assert.equal(r.iounAgility, 3, "2024 Ioun Stone of Agility from its chosen variant");
    assert.match(r.iounProt, /Ioun Stone \+1/, "2024 Ioun Stone of Protection from its chosen variant");
    assert.equal(r.hpOnOff[0] - r.hpOnOff[1], 4 * 4, "Amulet of Health HP comes and goes with the amulet");
    assert.equal(r.hpAfterLevel[0], r.hpAfterLevel[1], "the HP adjustment is rebuilt after a level change");
    for (const ed of ["2014", "2024"]) {
      assert.deepEqual(r["power" + ed], { ac: 10 + 2 + 2, magic: 2, spellAtk: r["power" + ed].base + 2, base: r["power" + ed].base }, ed + " Staff of Power");
      assert.deepEqual(r["robe" + ed], { ac: 15 + 2, dc: 8 + r["robe" + ed].base + 2, atk: r["robe" + ed].base + 2, base: r["robe" + ed].base }, ed + " Robe of the Archmagi");
      assert.equal(r["wand" + ed], 2, ed + " Wand of the War Mage +2");
      assert.deepEqual(r["magi" + ed], { atk: 2, weapon: 2 }, ed + " Staff of the Magi");
    }
    assert.deepEqual(r.elven, { untrained: false, warn: "" }, "Elven Chain counts as trained");
    assert.deepEqual(r.mithral, { speedPen: 0, stealth: false, ac: 18 }, "Mithral plate: no Strength need, no Stealth disadvantage");
    assert.match(r.noBase, /Armor \+1: choose its base armor in Item details/, "magic armor asks for its base armor");
    assert.deepEqual(r.sun, { ab: "dex", type: "radiant", extra: "1d8 radiant vs undead", magic: 2 }, "Sun Blade: finesse, radiant, +2");
    assert.deepEqual(r.extras, { frost: "1d6 cold", flameOff: "", flameTag: "Flame Tongue: ignite in Item details for +2d6 fire", mace: "2d6 radiant vs fiends and undead", flameOn: "2d6 fire" }, "extra damage lines");
    assert.deepEqual(r.ammo, { rows: 2, hit: 2, dmg: "1d8+5", bolts: false }, "+N arrows make their own Longbow row");
    assert.match(r.wings, /Fly 30 ft \(Winged Boots\)/, "2014 Winged Boots fly speed");
    assert.equal(r.wings24, "Fly 30 ft for 1 hour: Magic action and 1 charge (Winged Boots)", "2024 Winged Boots fly only on a charge");
    assert.equal(r.barding, 10, "barding gives the character no AC");
    assert.match(r.shown, /21 with Belt of Hill Giant Strength/, "the sheet shows the item's score");
    /* Item details: Flame Tongue's Ablaze switch and the Ioun Stone's kind */
    const ids = await page.evaluate(() => {
      itLoad();
      const c = pcEnsure(generateCharacter({ ed: "2024", cls: "Fighter", level: 5, seed: "c7ui", race: "Human", bg: "Soldier", method: "array", bonus: "fixed" }));
      c.kitMoved = true; c.inv = [];
      const add = (name, extra) => { const x = IT.data["2024"].find(y => y.n === name); const i = { id: uid("i"), ref: x.id, n: x.n, qty: 1, w: 0, att: !!x.att, attuned: true, eq: true, ...extra }; c.inv.push(i); return i.id; };
      const flame = add("Flame Tongue", { baseWeapon: "Longsword" }), stone = add("Ioun Stone", {});
      c.scores.dex = 14; PCS.roster.push(c); RC.id = c.id; pcRecompute(c); renderRosterTab();
      return { flame, stone };
    });
    const details = id => page.locator(`#sec-gear [data-item-details="${ids[id]}"]`);
    await details("flame").click();
    await page.locator("dialog[open] [data-item-lit]").check();
    await page.waitForFunction(() => /2d6 fire/.test(document.querySelector("#rcAtk").textContent));
    assert.equal(await page.locator("dialog[open] [data-item-lit]").isChecked(), true, "the window reopens with Ablaze ticked");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    assert.match(await page.locator("#rcAtk").textContent(), /Flame Tongue[^]*2d6 fire/);
    const dexBefore = await page.evaluate(() => rosterCur().mods.dex);
    await details("stone").click();
    await page.locator("dialog[open] [data-item-variant]").selectOption("Agility");
    await page.waitForFunction(() => rosterCur().inv.some(i => i.variant === "Agility"));
    assert.equal(await page.evaluate(() => rosterCur().mods.dex), dexBefore + 1, "Ioun Stone of Agility: DEX 14 to 16");
    assert.match(await page.locator('#rosterMain .ab').filter({has:page.locator('[data-rs="dex"]')}).textContent(), /16 with Ioun Stone/);
    const kitWant = { Cleric: ["Chain Shirt, Shield, Mace, Holy Symbol?, Priest's Pack", 7], Fighter: ["Chain Mail, Greatsword, Flail, 8 Javelin, Dungeoneer's Pack", 4],
      Wizard: ["2 Dagger, 2 Quarterstaff, 2 Robe, Spellbook, Scholar's Pack", 5], Ranger: ["Studded Leather Armor, Scimitar, Shortsword, Longbow, 20 Arrows, Quiver, Sprig of Mistletoe, Explorer's Pack", 7] };
    /* the Sage background adds its own gear after the class kit (a Quarterstaff and Robe stack with the Wizard's) and 8 gp */
    for (const [cls, [inv, gp]] of Object.entries(kitWant)) { assert.ok(r.kits[cls].inv.startsWith(inv), cls + ": " + r.kits[cls].inv); assert.equal(r.kits[cls].gp, gp + 8, cls + " gold"); }
    assert.equal(r.kit14, "Mace, Scale mail, Shield", "2014 kits unchanged");
    assert.equal(r.weight, 65 + 6, "+1 plate weighs 65 lb, a Flame Tongue greatsword 6 lb");
    assert.deepEqual(r.shield, { ac: 16 + 1 + 2 + 2, src: r.shield.src, id: "2014-srd14_shield-2" }, "2014 Shield, +2 with its stable id");
    assert.match(r.shield.src, /Armor, \+1 \(Chain Mail\) 17 \+ Shield, \+2 \+4/, "AC line names the base armor");
    assert.deepEqual(r.imp, { venom: ["magic", "Dagger", true], flame: [true, false], report: 2 }, "Companion App magic weapons");
    assert.equal(r.loot, "Wand×1,Wand×1,Rope,×2", "loot: two wands stay two rows; rope stacks");
    /* IDEA-1: spells an item casts show in the Spells box (even for a Fighter) and spend the item's charges */
    await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach(d => d.close()));
    const wand = await page.evaluate(() => {
      const x = IT.data["2014"].find(y => y.n === "Wand of Magic Missiles");
      const c = pcEnsure(generateCharacter({ ed: "2014", cls: "Fighter", level: 1, seed: "c7w", race: "Human", bg: "Sage", method: "array", bonus: "fixed" }));
      c.id = "c7wand"; c.inv = []; c.kitMoved = true;
      const i = { id: uid("i"), ref: x.id, itemRules: inventoryRulesSnapshot(x), n: x.n, qty: 1, w: 1, eq: true };
      const off = { ...i, id: uid("i"), eq: false };
      c.inv.push(i, off); itemChargeInitialize(i, x, 7); itemChargeInitialize(off, x, 7);
      PCS.roster.push(c); RC.id = c.id; pcRecompute(c); renderRosterTab();
      return { box: !!document.querySelector("#sec-spells .item-spells"), n: document.querySelectorAll("#sec-spells .item-spell").length, noSpell: !c.spell };
    });
    assert.deepEqual(wand, { box: true, n: 1, noSpell: true }, "a Fighter with an equipped wand gets a Spells box; the unequipped one isn't listed");
    const wandBox = page.locator("#sec-spells .item-spell");
    assert.match(await wandBox.textContent(), /Wand of Magic Missiles.*7 of 7 charges left.*Magic Missile/s);
    await wandBox.getByRole("button", { name: "Cast at level 3 · 3 charges" }).click();
    await page.waitForFunction(() => rosterCur().inv[0].itemCharge.left === 4);
    assert.match(await page.locator("#sec-spells .item-spell").textContent(), /4 of 7 charges left/);
    assert.equal(await page.locator("#sec-spells .item-spell").getByRole("button", { name: "Cast at level 7 · 7 charges" }).isDisabled(), true, "not enough charges for level 7");
    assert.equal(await page.evaluate(() => rosterCur().inv[1].itemCharge.left), 7, "the other wand keeps its charges");
    /* security review: a shared character's own item rules can't put markup in the save DC */
    const forged = await page.evaluate(() => {
      document.querySelectorAll("dialog[open]").forEach(d => d.close());
      const c = rosterCur();
      c.inv.push({ id: uid("i"), n: "Odd wand", qty: 1, eq: true, itemRules: { kind: "custom", maxCharges: 1, chargeRecharge: { at: "none", dice: 0, add: 0 }, spellChargeCosts: { Fireball: 1 }, spellSaveDC: "<b id=forgedDc>15</b>" } });
      renderRosterMain(); const box = [...document.querySelectorAll("#sec-spells .item-spell")].find(x => /Odd wand/.test(x.textContent));
      const out = { listed: !!box, markup: !!document.getElementById("forgedDc"), dcText: box ? /(?<!spell )save DC 15/.test(box.textContent) : null /* since the 2026-12-08 item QA the character's own DC shows instead */ };
      c.inv.pop(); renderRosterMain(); return out;
    });
    assert.deepEqual(forged, { listed: true, markup: false, dcText: false }, "a save DC that isn't a whole number is left out, never shown as markup");
    await page.locator("#sec-spells .item-spell [data-prep-spell-info]").click();
    await page.getByRole("dialog").filter({ hasText: "Viewing details" }).waitFor();

    assert.deepEqual(errors, []);
    console.log("c7-items: all checks passed");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

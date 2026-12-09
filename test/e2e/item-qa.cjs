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
      const mk = (ed, cls, extra = {}, lv = 5) => {
        const c = pcEnsure(generateCharacter({ ed, cls, level: lv, seed: "iq", race: extra.race || "Human", bg: "Sage", method: "array", bonus: "fixed" }));
        c.id = "iq" + Math.random().toString(36).slice(2); c.inv = []; c.kitMoved = true; Object.assign(c, extra); return c;
      };
      const find = (ed, name) => { const x = IT.data[ed].find(y => y.n === name && !y.src); if (!x) throw new Error("missing " + ed + " " + name); return x; };
      const give = (c, name, extra = {}) => {
        const x = find(edOf(c), name);
        const i = { id: uid("i"), ref: x.id, itemRules: inventoryRulesSnapshot(x), n: x.n, qty: 1, w: x.w || 0, att: !!x.att, attuned: !!x.att, eq: true, ...extra };
        c.inv.push(i); return i;
      };
      const issue = (c, name) => inventoryAttunementIssue(c, find(edOf(c), name));
      const out = {};
      /* QA-1 */
      { const c = mk("2024", "Wizard"); give(c, "Staff of the Magi"); out.magiSave = inventorySpellSaveAdvantageSources(c); }
      /* QA-2: SRD 5.1 passive effects, and conditional ones stay manual */
      { const c = mk("2014", "Wizard"); give(c, "Robe of the Archmagi"); give(c, "Rod of Alertness");
        out.p14 = { save: inventorySpellSaveAdvantageSources(c).length, init: inventoryInitiativeAdvantageSources(c).length, perc: inventorySkillAdvantageSources(c, "Perception", "wis").length }; }
      { const c = mk("2014", "Fighter"); give(c, "Ring of Fire Resistance"); give(c, "Cloak of the Bat"); give(c, "Ring of Air Elemental Command");
        out.r14 = { res: itemResistanceTypes(c), stealth: inventorySkillAdvantageSources(c, "Stealth", "dex").length }; }
      { const c = mk("2014", "Fighter"); give(c, "Belt of Dwarvenkind"); const d = mk("2014", "Fighter", { race: "Dwarf" }); give(d, "Belt of Dwarvenkind");
        out.belt = [itemResistanceTypes(c), itemResistanceTypes(d)]; }
      { const c = mk("2014", "Fighter"); give(c, "Boots of Elvenkind"); out.bootsNote = inventoryEffectsHTML(c).includes("Apply its other benefits");
        const d = mk("2014", "Wizard"); give(d, "Robe of the Archmagi"); out.robeNote = inventoryEffectsHTML(d).includes("Apply its other benefits"); }
      /* QA-3: 2024 class, spellcaster and Dwarf needs */
      { const f = mk("2024", "Fighter"), p = mk("2024", "Paladin"), d = mk("2024", "Fighter", { race: "Dwarf" });
        out.need24 = { avenger: [!!issue(f, "Holy Avenger"), !!issue(p, "Holy Avenger")], magi: !!issue(f, "Staff of the Magi"), wand: !!issue(f, "Wand of Fireballs"),
          talisman: [!!issue(f, "Talisman of Pure Good"), !!issue(p, "Talisman of Pure Good")], thrower: [!!issue(f, "Dwarven Thrower"), !!issue(d, "Dwarven Thrower")] };
        give(f, "Belt of Dwarvenkind"); out.need24.throwerBelt = issue(f, "Dwarven Thrower"); }
      /* QA-4 */
      { const a = find("2024", "Ammunition, +2"), ring = find("2024", "Ring of Spell Storing"), bracers = find("2014", "Bracers of Defense"), potion = IT.data["2024"].find(x => x.kind === "gear" && x.n === "Potion of Healing");
        out.words = { ammo: [a.type, a.r], ring: /1d6 − 1 levels/.test(ring.d), bracers: bracers.type, potion: itTypeLine(potion) }; }
      /* QA-5 */
      { const f = mk("2024", "Fighter"); const w = give(f, "Wand of Magic Missiles"); itemChargeStartFull(w, find("2024", "Wand of Magic Missiles"));
        out.fighterMissile = itemSpellsHTML(f);
        const g = mk("2024", "Fighter"); const fb = give(g, "Staff of Fire"); itemChargeStartFull(fb, find("2024", "Staff of Fire"));
        out.fighterFireball = itemSpellsHTML(g);
        const z = mk("2024", "Wizard"); const s = give(z, "Staff of Fire"); itemChargeStartFull(s, find("2024", "Staff of Fire")); out.wizardFireball = { html: itemSpellsHTML(z), dc: z.spell.dc }; }
      /* QA-6 */
      { const ok = a => !inventoryAttunementIssue(mk("2014", "Fighter", { align: a }), find("2014", "Talisman of Pure Good"));
        out.align = { good: ok("Good"), ng: ok("NG"), dash: ok("neutral-good"), evil: ok("Chaotic evil"), notGood: ok("not good"), blank: issue(mk("2014", "Fighter", { align: "" }), "Talisman of Pure Good") };
        const moon = IT.data["2014"].find(x => x.n === "Moonblade"), wave = IT.data["2014"].find(x => x.n === "Wave"), black = IT.data["2014"].find(x => x.n === "Blackrazor");
        const elf = mk("2014", "Fighter", { race: "Elf", align: "Neutral good" }), human = mk("2014", "Fighter", { align: "Neutral good" }), lawful = mk("2014", "Fighter", { align: "Lawful neutral" });
        out.unchecked = { moonElf: inventoryAttunementIssue(elf, moon), moonHuman: inventoryAttunementIssue(human, moon), black: inventoryAttunementIssue(lawful, black),
          blackOk: inventoryAttunementIssue(human, black), blackGood: inventoryAttunementIssue(mk("2014", "Fighter", { align: "Good" }), black), wave: inventoryAttunementIssue(human, wave), waveNote: inventoryAttunementNote(human, wave) }; }
      /* IDEA-3 and IDEA-1, IDEA-2 */
      { const c = mk("2014", "Wizard"); const n = give(c, "Necklace of Fireballs"), ring = give(c, "Ring of Spell Storing"), pearl = give(c, "Pearl of Power"), staff = give(c, "Staff of Fire");
        const ed = "2014", neckRef = find(ed, "Necklace of Fireballs"), ringRef = find(ed, "Ring of Spell Storing"), pearlRef = find(ed, "Pearl of Power"), staffRef = find(ed, "Staff of Fire");
        out.unsetBefore = itemChargeUnset(c).map(i => i.n);
        itemChargeStartFull(n, neckRef, () => 6); itemChargeStartFull(ring, ringRef, () => 1); itemChargeStartFull(staff, staffRef);
        out.starts = [n.itemCharge.left, ring.itemCharge.left, staff.itemCharge.left, itemChargeUnset(c).length];
        const k3 = itemChargeContract(neckRef).actions.findIndex(a => a.cost === 3), k9 = itemChargeContract(neckRef).actions.findIndex(a => a.cost === 9);
        const u3 = itemChargeUse(n, neckRef, k3, () => 10); const u9 = itemChargeUse(n, neckRef, k9, () => 10);
        itemChargeInitialize; itemChargeAdjust(n, neckRef, 6);
        const k6 = itemChargeContract(neckRef).actions.findIndex(a => a.cost === 6), last = itemChargeUse(n, neckRef, k6, () => 10);
        out.neck = { u3: u3 && u3.left, u9, last: last && last.destroyed, qty: n.qty };
        itemDailyInitialize(pearl, pearlRef, []); itemDailyUse(pearl, pearlRef, "regain");
        const ks = itemChargeContract(staffRef).actions.findIndex(a => a.cost === 1); itemChargeUse(staff, staffRef, ks, () => 10);
        out.dawnTargets = itemDawnTargets(c).map(i => i.n).sort();
        out.dawn = itemDawnAll(c, () => 6); out.after = { pearl: pearl.itemDaily.used.length, staff: staff.itemCharge.left, targets: itemDawnTargets(c).length };
        /* items from the Items tab start with charges */
        PCS.roster.push(c); const sel = document.getElementById("itTarget") || Object.assign(document.body.appendChild(document.createElement("select")), { id: "itTarget" });
        sel.innerHTML = `<option value="${c.id}">x</option>`; sel.value = c.id;
        itGive(find(ed, "Wand of Magic Missiles"), true); const wm = c.inv[c.inv.length - 1]; out.given = wm.itemCharge && wm.itemCharge.left; }
      return out;
    });

    assert.deepEqual(r.magiSave, ["Staff of the Magi"], "QA-1: 2024 Staff of the Magi gives advantage on saves against spells");
    assert.deepEqual(r.p14, { save: 1, init: 1, perc: 1 }, "QA-2: 2014 Robe of the Archmagi and Rod of Alertness");
    assert.deepEqual(r.r14, { res: ["fire"], stealth: 1 }, "QA-2: 2014 ring resistance and Cloak of the Bat; elemental command ring stays conditional");
    assert.deepEqual(r.belt, [["poison"], []], "QA-2: 2014 Belt of Dwarvenkind poison resistance for non-dwarves only");
    assert.equal(r.bootsNote, true, "QA-2: items the sheet can't read say to apply their benefits by hand");
    assert.equal(r.robeNote, false, "QA-2: no hand note on an item the sheet reads");
    assert.deepEqual(r.need24, { avenger: [true, false], magi: true, wand: true, talisman: [true, false], thrower: [true, false], throwerBelt: "" },
      "QA-3: SRD 5.2.1 attunement needs");
    assert.deepEqual(r.words, { ammo: ["Weapon (Any Ammunition)", "Rare"], ring: true, bracers: "Wondrous item, rare (requires attunement)", potion: "Adventuring Gear, common magic item" }, "QA-4: wording");
    assert.doesNotMatch(r.fighterMissile, /save DC|spell attack/, "QA-5: Magic Missile needs no DC or attack");
    assert.match(r.fighterFireball, /save DC 11 \(no spellcasting ability/, "QA-5: a non-caster uses 8 + proficiency (Staff of Fire uses your DC)");
    assert.match(r.wizardFireball.html, new RegExp(`your spell save DC ${r.wizardFireball.dc}`), "QA-5: a caster uses their own DC");
    assert.doesNotMatch(r.wizardFireball.html, /spell attack/, "QA-5: Fireball has no attack roll");
    assert.deepEqual(r.align, { good: true, ng: true, dash: true, evil: false, notGood: false, blank: "Requires a character of good alignment. Fill in the character's alignment first." }, "QA-6: alignments");
    assert.deepEqual(r.unchecked, { moonElf: "", moonHuman: "Requires an Elf or Half-Elf character.", black: "Requires a character who isn't lawful.", blackOk: "", blackGood: "Requires a character who isn't lawful. Give a full alignment, like Chaotic good.", wave: "",
      waveNote: "Ask your DM: Wave requires attunement by a worshiper of a sea god." }, "QA-6: Moonblade, Blackrazor, Wave");
    assert.deepEqual(r.unsetBefore, ["Necklace of Fireballs", "Ring of Spell Storing", "Staff of Fire"], "IDEA-2: items with untracked charges");
    assert.deepEqual(r.starts, [9, 0, 10, 0], "IDEA-2/3: necklace 1d6 + 3 beads, ring 1d6 - 1 levels, staff full");
    assert.deepEqual(r.neck, { u3: 6, u9: null, last: true, qty: 0 }, "IDEA-3: beads spent, too many refused, the necklace is gone with the last");
    assert.deepEqual(r.dawnTargets, ["Pearl of Power", "Staff of Fire"], "IDEA-1: the items a dawn would change");
    assert.equal(r.dawn.length, 2, "IDEA-1: both items recharge");
    assert.deepEqual(r.after, { pearl: 0, staff: 10, targets: 0 }, "IDEA-1: Pearl of Power back, staff full");
    assert.equal(r.given, 7, "IDEA-2: a wand given from the Items tab starts with its 7 charges");

    /* The sheet: attuned count in the heading, the over-limit warning, the dawn button and a lost attunement */
    await page.evaluate(() => {
      const c = pcEnsure(generateCharacter({ ed: "2014", cls: "Fighter", level: 5, seed: "iq2", race: "Human", bg: "Sage", method: "array", bonus: "fixed" }));
      c.id = "iqSheet"; c.inv = []; c.kitMoved = true; c.align = "Lawful good";
      for (const n of ["Ring of Protection", "Cloak of Protection", "Amulet of Health", "Periapt of Wound Closure", "Talisman of Pure Good"]) {
        const x = IT.data["2014"].find(y => y.n === n && !y.src); c.inv.push({ id: uid("i"), ref: x.id, n: x.n, qty: 1, att: true, attuned: true, eq: true });
      }
      c.align = "Chaotic evil"; PCS.roster.push(c); RC.id = c.id; renderRosterTab();
    });
    await page.waitForSelector("#rcAttuneHead", { state: "attached" });
    assert.equal(await page.textContent("#rcAttuneHead"), "Attuned 4 / 3", "IDEA-4: count beside the heading (Talisman unattuned)");
    assert.match(await page.textContent("#rcAttuneOver"), /Attuned to 4 items, but the limit is 3/, "IDEA-5: over the limit");
    assert.match(await page.textContent("#toast"), /No longer attuned: Talisman of Pure Good \(Requires a character of good alignment\)/, "IDEA-5: says why");
    assert.equal(errors.length, 0, errors.join("\n"));
    console.log("item-qa: all checks passed");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });

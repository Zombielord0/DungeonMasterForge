/* Wizard QA checks (2026-12-17), both rules editions, using the built Forge. Run after npm run build.
   Pass 1: slots, prepared limits, cantrips, subclass levels, Spell Mastery, Signature Spells, Arcane Ward, Portent,
   and the Transmuter's Shape-Shifter not borrowing the Changeling's appearance handler. */
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");

(async () => {
  const root = path.resolve(__dirname, "../../public");
  const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    try {
      const body = await readFile(file);
      if (types[path.extname(file)]) res.setHeader("Content-Type", types[path.extname(file)]);
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport:{width:1440,height:1000} });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, {waitUntil:"domcontentloaded"});
    await page.waitForFunction(() => typeof wizardBookStart === "function" && typeof rosterCur === "function");

    const slots = await page.evaluate(() => {
      const want = {1:"2",2:"3",3:"42",5:"432",6:"433",7:"4331",9:"43331",10:"43332",11:"433321",14:"4333211",15:"43332111",17:"433321111",18:"433331111",19:"433332111",20:"433332211"};
      const bad = [];
      for (const ed of ["2014","2024"]) for (const [lv, w] of Object.entries(want)) {
        const c = pcEnsure(generateCharacter({ seed:"S"+ed+lv, ed, cls:"Wizard", level:+lv, race:"Human", bg:"Sage" }));
        const got = pcResources(c).filter(r => /^slot/.test(r.key)).map(r => r.max).join("");
        if (got !== w) bad.push([ed, lv, got, w]);
        if (!pcResources(c).some(r => r.key === "arcrec")) bad.push([ed, lv, "no Arcane Recovery"]);
      }
      return bad;
    });
    assert.deepEqual(slots, []);
    console.log("PASS Wizard spell slots and Arcane Recovery at 15 levels, both editions");

    const limits = await page.evaluate(() => {
      const t2024 = [4,5,6,7,9,10,11,12,14,15,16,16,17,18,19,21,22,23,24,25];
      const bad = [];
      for (const ed of ["2014","2024"]) for (let lv = 1; lv <= 20; lv++) {
        const c = pcEnsure(generateCharacter({ seed:"L"+ed+lv, ed, cls:"Wizard", level:lv, race:"Human", bg:"Sage" }));
        const L = spellLimits(c), want = ed === "2014" ? Math.max(1, c.mods.int + lv) : t2024[lv - 1];
        const cant = lv >= 10 ? 5 : lv >= 4 ? 4 : 3;
        if (L.n !== want || L.cantrips !== cant) bad.push([ed, lv, L.n, want, L.cantrips, cant]);
      }
      return bad;
    });
    assert.deepEqual(limits, []);
    console.log("PASS Wizard prepared spells (INT + level in 2014, the table in 2024) and cantrips at every level");

    const sub = await page.evaluate(() => {
      const bad = [];
      for (const [ed, sub, first] of [["2014","School of Evocation",2],["2014","Bladesinging",2],["2024","Evoker",3],["2024","Bladesinger",3]]) {
        for (const lv of [first - 1, first, 6, 10, 14]) {
          const c = pcEnsure(generateCharacter({ seed:"X"+sub+lv, ed, cls:"Wizard", level:lv, race:"Human", bg:"Sage", subclass:sub }));
          const levels = [...new Set((c.feats || []).filter(f => f.sub).map(f => f.l))].sort((a, b) => a - b);
          const want = [first, 6, 10, 14].filter(l => l <= lv);
          if (JSON.stringify(levels) !== JSON.stringify(want)) bad.push([ed, sub, lv, levels, want]);
        }
      }
      return bad;
    });
    assert.deepEqual(sub, []);
    console.log("PASS Wizard subclass features arrive at levels 2 or 3, 6, 10 and 14");

    const mastery = await page.evaluate(() => {
      const out = {};
      for (const ed of ["2014","2024"]) {
        const c = pcEnsure(generateCharacter({ seed:"SM"+ed, ed, cls:"Wizard", level:20, race:"Human", bg:"Sage" }));
        const names = ["Magic Missile","Shield","Misty Step","Hold Person","Fireball","Counterspell","Haste","Mage Armor"];
        for (const n of names) { const s = spellOf(ed, n); c.prepared.push({ n:s.n, l:s.l, ed, catalogKey:spellCatalogKey(s) }); }
        wizardBookStart(c);
        for (const n of names) wizardBookAdd(c, spellCatalogKey(spellOf(ed, n)));
        const o = k => CHOICES[k].opts(c).map(x => x[0]);
        c.choices = { "Spell Mastery (1st level)":["Magic Missile"], "Spell Mastery (2nd level)":["Hold Person"], "Signature Spells":["Counterspell","Fireball"] };
        pcEnsure(c);
        const res = pcResources(c).filter(r => /wizardSpell/.test(r.key)).map(r => r.name + "|" + r.max + "|" + (r.rest || r.recharge));
        out[ed] = { res, first: o("Spell Mastery (1st level)"), second: o("Spell Mastery (2nd level)"), sig: o("Signature Spells"),
          grants: (c.prepared || []).filter(p => p.sources && p.sources.some(s => s.feature === "Spell Mastery" || s.feature === "Signature Spells")).map(p => p.n) };
      }
      return out;
    });
    for (const ed of ["2014","2024"]) {
      assert.deepEqual(mastery[ed].grants.sort(), ["Counterspell","Fireball","Hold Person","Magic Missile"], ed);
      assert(mastery[ed].res.some(r => /^Signature Spells · Fireball\|1\|short/.test(r)), ed + " Signature Spells: one free cast, short rest");
      assert(mastery[ed].res.some(r => /^Spell Mastery · Magic Missile/.test(r)), ed + " Spell Mastery grant");
      assert(!mastery[ed].first.includes("Fireball") && !mastery[ed].second.includes("Magic Missile"), ed + " choices are by spell level");
    }
    assert(!mastery["2024"].first.includes("Shield"), "2024 Spell Mastery needs an action casting time (Shield is a Reaction)");
    assert(mastery["2014"].first.includes("Shield"), "2014 Spell Mastery has no casting-time limit");
    console.log("PASS Spell Mastery and Signature Spells grants, both editions (level 18 and 20)");

    const ward = await page.evaluate(() => {
      const out = [];
      for (const [ed, sub] of [["2014","School of Abjuration"],["2024","Abjurer"]]) {
        const c = pcEnsure(generateCharacter({ seed:"W"+ed, ed, cls:"Wizard", level:10, race:"Human", bg:"Sage", subclass:sub }));
        const made = arcaneWardOnCast(c, spellOf(ed, "Shield"), "slot1", 1), max = arcaneWardMax(c);
        arcaneWardAbsorb(c, 7);
        const back = arcaneWardOnCast(c, spellOf(ed, "Counterspell"), "slot3", 3);
        out.push([ed, /created/.test(made), max === 20 + c.mods.int, arcaneWardHP(c) === Math.min(max, max - 7 + 6), /restored/.test(back)]);
        pcRest(c, "short"); const afterShort = arcaneWardExists(c);
        pcRest(c, "long"); out.push([ed, afterShort, !arcaneWardExists(c)]);
      }
      return out;
    });
    assert.deepEqual(ward, [["2014",true,true,true,true],["2014",true,true],["2024",true,true,true,true],["2024",true,true]]);
    console.log("PASS Arcane Ward: made on a levelled abjuration cast, absorbs, regains 2 x slot, gone after a long rest");

    const portent = await page.evaluate(() => {
      const out = [];
      for (const [ed, sub, first] of [["2014","School of Divination",2],["2024","Diviner",3]]) {
        out.push([ed, [first - 1, first, 13, 14].map(lv => portentCount(pcEnsure(generateCharacter({ seed:"P"+ed+lv, ed, cls:"Wizard", level:lv, race:"Human", bg:"Sage", subclass:sub }))))]);
      }
      return out;
    });
    assert.deepEqual(portent, [["2014",[0,2,2,3]],["2024",[0,2,2,3]]]);
    console.log("PASS Portent: two dice, three at level 14");

    const shifter = await page.evaluate(() => {
      const t = pcEnsure(generateCharacter({ seed:"T", ed:"2024", cls:"Wizard", level:14, race:"Human", bg:"Sage", subclass:"Transmuter" }));
      const a = pcAbilities(t).find(x => x.name === "Shape-Shifter");
      const before = actSpec(a);
      const changeling = actSpec({ name:"Shape-Shifter", src:"Changeling" });
      return { src: a && a.src, usesChangelingHandler: !!before && Array.isArray(before.choices) && before.choices.some(x => x[0] === "Small"), changelingKept: !!changeling && changeling.choices.some(x => x[0] === "Small") };
    });
    assert.equal(shifter.src, "Transmuter");
    assert.equal(shifter.usesChangelingHandler, false, "the Transmuter's Shape-Shifter must not offer Small/Medium appearance choices");
    assert.equal(shifter.changelingKept, true, "the Changeling's Shape-Shifter keeps its appearance handler");
    console.log("PASS 2024 Transmuter Shape-Shifter is not the Changeling's appearance change");

    const batch1 = await page.evaluate(() => {
      const out = {};
      for (const [ed, sub] of [["2014","Bladesinging"],["2024","Bladesinger"]]) {
        const c = pcEnsure(generateCharacter({ seed:"BS"+ed, ed, cls:"Wizard", level:6, race:"Human", bg:"Sage", subclass:sub }));
        pcInvUpgrade(c); c.inv = (c.inv || []).filter(i => !i.eq); pcRecompute(c);
        const ac0 = c.ac, sp0 = c.speed, left0 = resLeft(c, pcResources(c).find(r => r.key === "sub:bladesong"));
        const msg = actRun(c, "Bladesong");
        pcRecompute(c);
        out[ed] = { gain: c.ac - ac0, speed: c.speed - sp0, int: Math.max(1, c.mods.int), spent: left0 - resLeft(c, pcResources(c).find(r => r.key === "sub:bladesong")), msg };
        c.inv = [{ id:"s", n:"Shield", qty:1, eq:true }]; delete c.active.Bladesong; 
        out[ed].blocked = /shield/i.test(bladesongBlock(c));
        const wear = n => { const a = eqGear(ed, n); c.inv = [{ id:"w", n:a.n, ref:a.id, qty:1, eq:true }]; return bladesongBlock(c); };
        out[ed].light = wear("Studded Leather Armor"); out[ed].heavy = wear("Breastplate");
      }
      const w = pcEnsure(generateCharacter({ seed:"TW", ed:"2014", cls:"Wizard", level:6, race:"Human", bg:"Sage", subclass:"War Magic" }));
      const plain = pcEnsure(generateCharacter({ seed:"TW", ed:"2014", cls:"Wizard", level:6, race:"Human", bg:"Sage", subclass:"School of Evocation" }));
      pcInvUpgrade(w); pcRecompute(w); pcInvUpgrade(plain); pcRecompute(plain);
      out.init = [w.init - w.mods.dex - (w.mods.int), plain.init - plain.mods.dex];
      out.abil = pcAbilities(w).map(a => a.name);
      const sm = pcEnsure(generateCharacter({ seed:"PK", ed:"2024", cls:"Wizard", level:20, race:"Human", bg:"Sage" }));
      out.untracked = wizardSpellChoicesHTML(sm).includes("Track the spellbook above") ? 0 : 1;
      return out;
    });
    for (const ed of ["2014","2024"]) {
      assert.equal(batch1[ed].gain, batch1[ed].int, ed + " Bladesong adds INT to AC");
      assert.equal(batch1[ed].speed, 10, ed + " Bladesong adds 10 ft of speed");
      assert.equal(batch1[ed].spent, 1, ed + " Bladesong spends a use");
      assert.equal(batch1[ed].blocked, true, ed + " Bladesong is blocked by a shield");
      assert.equal(batch1[ed].light, "", ed + " Bladesong works in Light armor");
      assert.match(batch1[ed].heavy, /Medium or Heavy/, ed + " Bladesong is blocked by Medium armor");
    }
    assert.deepEqual(batch1.init, [0, 0], "Tactical Wit adds INT to initiative (War Magic) and nothing else does");
    assert(["Arcane Deflection","Tactical Wit","Power Surge"].every(n => batch1.abil.includes(n)), "War Magic abilities are listed");
    assert.equal(batch1.untracked, 0, "before the spellbook is tracked, the Spell Mastery and Signature pickers say to track it");
    console.log("PASS Batch 1: Bladesong effects, Tactical Wit, War Magic abilities, untracked-book pickers");

    await page.addStyleTag({ content: "#forgeWorkspaceStatus{display:none!important}" });
    const cast = async (ed, sub, lv, spell, usedBenign) => {
      await page.evaluate(([ed, sub, lv, spell]) => {
        const c = pcEnsure(generateCharacter({ seed:"CG"+spell, ed, cls:"Wizard", level:lv, race:"Human", bg:"Sage", subclass:sub, name:"I" }));
        const s = spellOf(ed, spell); c.prepared.push({ n:s.n, l:s.l, ed, catalogKey:spellCatalogKey(s) });
        PCS.roster = [c]; RC.id = c.id; pcPersist(); renderRosterTab();
      }, [ed, sub, lv, spell]);
      await page.evaluate(([ed, spell, used]) => { const c = rosterCur(); if (used) c.used = { [subAblKey("Benign Transposition")]: 1 }; castDialog(c, ed, spell); }, [ed, spell, usedBenign]);
      await page.locator("#actModal [data-castgo]").click();
      return page.evaluate(() => { const c = rosterCur(); return { fx: c.fx, used: c.used, text: document.body.innerText }; });
    };
    const mage = await cast("2024", "Evoker", 10, "Mage Armor");
    assert.equal(mage.fx && mage.fx.mageArmor, true, "casting Mage Armor switches its AC on");
    const benign = await cast("2014", "School of Conjuration", 8, "Misty Step", true);
    assert.equal(benign.used["sub:benign-transposition"], 0, "casting a conjuration spell recharges Benign Transposition");
    const fire = await cast("2014", "School of Evocation", 10, "Fireball");
    assert(/Sculpt Spells: choose up to 4/.test(fire.text) && /Empowered Evocation: add \+\d/.test(fire.text), "Evoker casts remind about Sculpt Spells and Empowered Evocation");
    console.log("PASS Batch 2: Mage Armor on cast, Benign Transposition recharge, Evoker cast reminders");

    const oc = async ed => {
      await page.evaluate(ed => {
        const c = pcEnsure(generateCharacter({ seed:"OC"+ed, ed, cls:"Wizard", level:14, race:"Human", bg:"Sage", subclass: ed === "2024" ? "Evoker" : "School of Evocation", name:"I" }));
        const s = spellOf(ed, "Fireball"); c.prepared.push({ n:s.n, l:s.l, ed, catalogKey:spellCatalogKey(s) });
        PCS.roster = [c]; RC.id = c.id; pcPersist(); renderRosterTab();
      }, ed);
      const out = [];
      for (let i = 0; i < 2; i++) {
        await page.evaluate(ed => castDialog(rosterCur(), ed, "Fireball"), ed);
        const label = await page.locator("#actModal label:has(#castOverchannel)").innerText();
        await page.locator("#castOverchannel").check();
        await page.locator("#actModal [data-castgo]").click();
        out.push({ label, text: await page.evaluate(() => document.body.innerText), n: await page.evaluate(() => rosterCur().overchannelUses) });
        await page.evaluate(() => document.querySelector("#actModal")?.classList.remove("open"));
      }
      return out;
    };
    for (const ed of ["2014", "2024"]) {
      const r = await oc(ed);
      assert(/first use/.test(r[0].label), ed + " Overchannel's first use shows no ill effect");
      assert(/Overchannel: this spell deals maximum damage\. First use/.test(r[0].text), ed + " first Overchannel cast note");
      assert(/Take 2d12 necrotic damage per spell level \(6d12 in all\)/.test(r[1].text) && r[1].n === 2, ed + " second Overchannel use: 2d12 per spell level (6d12 for a 3rd-level spell)");
    }
    const grim = await cast("2014", "School of Necromancy", 6, "Vampiric Touch");
    assert(/Grim Harvest: .*regain 9 hit points/.test(grim.text), "Necromancy casts remind about Grim Harvest (3 x level)");
    console.log("PASS Batch 3: Overchannel counting, Grim Harvest reminder");

    await page.evaluate(() => document.querySelector("#actModal")?.classList.remove("open"));
    await page.setViewportSize({ width:390, height:800 });
    await page.evaluate(() => { const c = pcEnsure(generateCharacter({ seed:"PH", ed:"2014", cls:"Wizard", level:5, race:"Human", bg:"Sage", name:"I" })); PCS.roster = [c]; RC.id = c.id; pcPersist(); renderRosterTab(); });
    await page.waitForSelector("#sheet-tab-spells");
    const phone = async tab => { await page.locator("#sheet-tab-" + tab).click(); return page.evaluate(() => { const q = document.querySelector(".mobile-sheet-quick"); const s = q.querySelector(".table-strip-status"); return { pos: getComputedStyle(q).position, status: getComputedStyle(s).display, h: Math.round(q.getBoundingClientRect().height) }; }); };
    const pPlay = await phone("play"), pSpells = await phone("spells");
    assert.equal(pPlay.pos, "sticky", "Play keeps the pinned vitals card");
    assert.equal(pSpells.pos, "static", "the Spells tab doesn't pin the vitals card over the spellbook");
    assert.equal(pSpells.status, "none", "the Spells tab's card drops its status and pin rows");
    console.log("PASS Phone: the vitals card no longer covers the Spells tab");

    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });

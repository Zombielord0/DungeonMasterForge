// npm run test:c6-monsters: the C6 QA pass fixes (2026-12-08): monsters in fights, 2024 defenses and sizes from the
// SRD 5.2.1, encounter difficulty by rules edition, random encounters, and companions (Beast Master, Find Steed 2024,
// Pact of the Chain familiars).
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
    await page.waitForFunction(() => typeof fightMonster === "function" && typeof encMath === "function" && typeof generateCharacter === "function");

    /* the C6.3b book summons need the extra monsters; check the cast card's placeholder fills itself in once they load */
    const wait = await page.evaluate(async () => {
      const wiz = pcEnsure(generateCharacter({ seed: "c6wait", name: "Ula", cls: "Wizard", level: 9, ed: "2014" })); PCS.roster.push(wiz);
      const camp = blankCampaign("Wait"); camp.party = [{ id: "ptU", pcId: wiz.id, name: "Ula" }];
      const e = newEncounter(null, "Gloom", 9, [{ name: "Ogre", stat: "Ogre", cr: 2, count: 1 }], {}, camp); e.status = "Active"; e.round = 1; camp.encounters = [e]; Store.save(camp);
      const sp = dmData("spellData")["2014"].find(x => x.n === "Conjure Fey Hound" && x.src); ACTX.c = wiz;
      const stale = summonCreatureHTML(wiz, sp, "2014", 5, null), first = summonCreatureHTML(wiz, sp, "2014", 7, null); actDialog(first);
      const tokens = [stale, first].map(h => (h.match(/data-summon-wait="([^"]+)"/) || [])[1]);
      const placeholder = /data-summon-wait/.test(first) && !extraMonstersReady;
      await dmLoadExtraMonsters(); await new Promise(r => setTimeout(r, 50));
      const filled = !!document.querySelector("#actModal [data-summon-creatures]") && /Hound of the Night[^·]*· CR [^·]+· up to 2/.test(document.querySelector("#summonCreatureMon")?.textContent || "")
        && tokens[0] && tokens[1] && tokens[0] !== tokens[1]; /* the level 7 card (two hounds), not the earlier level 5 one */
      actClose(); PCS.roster = PCS.roster.filter(x => x.id !== wiz.id);
      return { placeholder, filled };
    });
    assert.ok(wait.placeholder && wait.filled, "C6 fix extraWait: " + JSON.stringify(wait));
    /* C6.3b in the card: one Animate Dead cast at level 5 (five undead) split into 2 Skeletons and 3 Zombies */
    const split = await page.evaluate(() => {
      const wiz = pcEnsure(generateCharacter({ seed: "c6split", name: "Mor", cls: "Wizard", level: 9, ed: "2014" })); PCS.roster.push(wiz);
      const camp = blankCampaign("Split"); camp.party = [{ id: "ptM", pcId: wiz.id, name: "Mor" }];
      const e = newEncounter(null, "Crypt", 9, [{ name: "Ogre", stat: "Ogre", cr: 2, count: 1 }], {}, camp); e.status = "Active"; e.round = 1; camp.encounters = [e]; Store.save(camp);
      const sp = dmData("spellData")["2014"].find(x => x.n === "Animate Dead" && !x.src); ACTX.c = wiz;
      actDialog(summonCreatureHTML(wiz, sp, "2014", 5, null));
      const pick = n => { const sel = document.querySelector("#summonCreatureMon"); sel.value = [...sel.options].find(o => o.textContent.startsWith(n)).value; sel.dispatchEvent(new Event("change", { bubbles: true })); };
      pick("Skeleton"); document.querySelector("#summonCreatureCount").value = "2"; document.querySelector("[data-summon-creatures]").click();
      const after1 = document.querySelector("[data-summon-creatures-status]").textContent;
      pick("Zombie"); const offered = document.querySelector("#summonCreatureCount").value; document.querySelector("[data-summon-creatures]").click();
      const rows = Store.get(camp.id).encounters[0].enemies.filter(m => m.summoned?.creature).map(m => [m.name, m.init]);
      const done = document.querySelector("[data-summon-creatures]").disabled;
      actClose(); PCS.roster = PCS.roster.filter(x => x.id !== wiz.id);
      return { after1, offered, rows, done };
    });
    assert.ok(/3 more/.test(split.after1) && split.offered === "3" && split.rows.length === 5 && split.rows.filter(r => /^Zombie/.test(r[0])).length === 3
      && new Set(split.rows.map(r => r[1])).size === 1 && split.done, "C6 fix splitCast: " + JSON.stringify(split));
    /* C6.1: every legacy monster book reference (1,136, Wizards books not in the SRD, the 2014 Monster Manual included) shows its exact book and page and
       stays reference only: no stat block, nothing added to encounters. Its rules can't be published here. */
    const refs = await page.evaluate(async () => {
      const rows = (await compendiumCatalog("forge-book-references-2014", "bookReferences2014")) || [];
      const mons = rows.filter(e => e.kind === "Monster"), bad = [];
      for (const e of mons) {
        const html = compendiumBookDetail(e), b = dmBook(e.src);
        if (!b || !Number.isInteger(e.page) || !html.includes(`, p. ${e.page}`) || !html.includes(esc(b.name)) || !/Reference only|A short summary/.test(html)) bad.push(e.src + ":" + e.name);
      }
      const srd = new Set(dmData("monsterData")["2014"].filter(m => !m.src).map(m => m.n));
      return { count: mons.length, bad: bad.slice(0, 5), badN: bad.length, books: [...new Set(mons.map(e => e.src))].length, playable: mons.filter(e => srd.has(e.name) && e.statBlock).length };
    });
    assert.ok(refs.count === 1136 && refs.badN === 0 && refs.playable === 0, "C6 fix refLocators: " + JSON.stringify(refs));
    /* owner, 2026-12-08: each one with a challenge rating shows a free stand-in's stat block (SRD now, extra books once loaded) */
    /* review: when the extra monsters can't load, the box says so instead of "Loading…" forever */
    const failed = await page.evaluate(async () => {
      const box = document.createElement("div"); document.body.append(box);
      const realLoad = window.dmLoadExtraMonsters, wasReady = extraMonstersReady;
      extraMonstersReady = false; window.dmLoadExtraMonsters = () => Promise.resolve(false);
      try {
        box.innerHTML = compendiumStandInHTML({ kind: "Monster", standIn: { n: "No Such Creature", src: "tob" } });
        const before = box.textContent;
        await new Promise(r => setTimeout(r, 0));
        return { before: /Loading the stand-in/.test(before), after: box.querySelector("[data-standin-body]").textContent.trim() };
      } finally { window.dmLoadExtraMonsters = realLoad; extraMonstersReady = wasReady; box.remove(); }
    });
    assert.ok(failed.before && /couldn't load/.test(failed.after), "standInFail: " + JSON.stringify(failed));
    const stand = await page.evaluate(async () => {
      const rows = ((await compendiumCatalog("forge-book-references-2014", "bookReferences2014")) || []).filter(e => e.kind === "Monster");
      const box = document.createElement("div"); document.body.append(box);
      const srd = rows.find(e => e.name === "Duergar Soulblade"), extra = rows.find(e => e.standIn?.src);
      box.innerHTML = compendiumBookDetail(srd);
      const srdOk = /Free stand-in: Duergar/.test(box.textContent) && !!box.querySelector(".ref-standin .sb-l") && /Not the book's monster/.test(box.textContent);
      box.innerHTML = compendiumBookDetail(extra);
      await dmLoadExtraMonsters(); await new Promise(r => setTimeout(r, 0));
      const extraOk = box.textContent.includes("Free stand-in: " + extra.standIn.n) && !!box.querySelector("[data-standin-body] .sb-l");
      const missing = rows.filter(e => e.standIn && !compendiumStandInFind(e.standIn)).map(e => e.name);
      box.remove();
      return { srdOk, extraOk, n: rows.filter(e => e.standIn).length, missing: missing.slice(0, 5) };
    });
    assert.ok(stand.srdOk && stand.extraOk && stand.n >= 960 && !stand.missing.length, "standIns: " + JSON.stringify(stand));
    const r = await page.evaluate(() => {
      const out = {}, why = {};
      const camp = ed => ({ id: "c6-" + ed, name: "C6", sourceRules: { edition: ed, books: [], homebrew: false }, party: [1, 2, 3, 4], currentLevel: 1, encounters: [] });
      const c14 = camp("2014"), c24 = camp("2024");
      const D = dmData("monsterData"), mon = (ed, n) => D[ed].find(m => m.n === n && !m.src);

      // QA-1: the generator's lower-case names find their stat blocks
      const names = MON.map(m => m[0]);
      const missing = ed => names.filter(n => !fightMonster({ stat: n }, camp(ed)));
      out.statBlocks = !missing("2014").length; why.statBlocks = JSON.stringify(missing("2014"));
      out.mummyLord = fightMonster({ stat: "Mummy lord" }, c24)?.mon?.hp === 187 && fightMonster({ stat: "Mummy lord" }, c14)?.mon?.hp === 97;

      // QA-2: 2024 vulnerabilities and resistances from the SRD 5.2.1
      const dmg = (ed, n, amount, type) => fightTypedFoeDamage(mon(ed, n), amount, type);
      out.vulnerable = dmg("2024", "Skeleton", 10, "bludgeoning") === 20 && dmg("2024", "Mummy", 10, "fire") === 20 && dmg("2024", "Shadow", 10, "radiant") === 20
        && dmg("2024", "Treant", 10, "fire") === 20;
      out.resistant = dmg("2024", "Swarm of Rats", 10, "piercing") === 5 && dmg("2024", "Treant", 10, "bludgeoning") === 5 && dmg("2024", "Fire Elemental", 10, "slashing") === 5
        && /grappled/.test(mon("2024", "Swarm of Rats").ci || "");
      why.vulnerable = JSON.stringify([dmg("2024", "Skeleton", 10, "bludgeoning"), dmg("2024", "Mummy", 10, "fire"), dmg("2024", "Treant", 10, "fire")]);

      // QA-4: no link tags in stat block text
      const tagged = ["2014", "2024"].flatMap(ed => D[ed].filter(m => JSON.stringify(m).includes("|XPHB|")).map(m => m.n));
      out.noTags = !tagged.length; why.noTags = JSON.stringify(tagged.slice(0, 10));

      // QA-3: 2024 encounters use the XP budget (no multiplier, Low / Moderate / High); 2014 shifts the multiplier for party size
      const enc = (c, stat, n, level = 1) => ({ level, enemies: Array.from({ length: n }, (_, i) => ({ id: "m" + i, stat, name: stat, cr: 0.25 })) });
      const m24 = encMath(c24, enc(c24, "Goblin Warrior", 4)), m14 = encMath(c14, enc(c14, "Goblin", 4));
      out.budget2024 = m24.rating === "Low" && m24.adj === 200 && m14.rating === "Deadly";
      why.budget2024 = JSON.stringify([m24, m14]);
      const duo = { ...c14, party: [1, 2] }, big = { ...c14, party: [1, 2, 3, 4, 5, 6] };
      out.partySize = encMath(duo, enc(duo, "Goblin", 4)).adj === 500 && encMath(big, enc(big, "Goblin", 4)).adj === 300 && encMath(c14, enc(c14, "Goblin", 4)).adj === 400;
      why.partySize = JSON.stringify([encMath(duo, enc(duo, "Goblin", 4)).adj, encMath(big, enc(big, "Goblin", 4)).adj]);

      // QA-5: generated encounters take AC and HP from the campaign's own edition
      const rows24 = makeEnemies([{ name: "Mummy lord", stat: "Mummy lord", cr: 15, count: 1 }], c24), rows14 = makeEnemies([{ name: "Mummy lord", stat: "Mummy lord", cr: 15, count: 1 }], c14);
      out.editionStats = rows24[0].hp === 187 && rows24[0].statEdition === "2024" && rows14[0].hp === 97;
      why.editionStats = JSON.stringify([rows24[0], rows14[0]]);

      // QA-6: random encounters reach the difficulty asked for
      const tier = ["Trivial", "Easy", "Medium", "Hard", "Deadly"], short = [];
      for (const [level, diff] of [[3, "hard"], [10, "easy"], [10, "deadly"], [15, "medium"], [20, "deadly"]]) {
        let under = 0;
        for (let i = 0; i < 40; i++) {
          const res = randomEncounter(makeRng("c6", level, diff, i), "forest", level, 4, diff);
          if (!res) continue;
          const n = res.groups.reduce((a, g) => a + g.count, 0), adj = res.groups.reduce((a, g) => a + g.count * monsterXP(res.mons[g.stat]), 0) * mult(n);
          if (tier.indexOf(rateXP(adj, level, 4)) < tier.indexOf(diff[0].toUpperCase() + diff.slice(1))) under++;
        }
        if (under > 4) short.push(`${level} ${diff}: ${under}/40 under`);
      }
      out.randomDifficulty = !short.length; why.randomDifficulty = short.join(" | ");
      const pool24 = D["2024"].filter(m => !monsterReferenceOnly(m) && !m.src && CR_XP[m.cr] !== undefined && monsterXP(m) > 0 && m.hp > 0).map(m => ({ ...m, env: m.env?.length ? m.env : (D["2014"].find(x => x.n === m.n)?.env || []) }));
      const miss24 = [];
      for (const [level, diff] of [[1, "low"], [5, "moderate"], [12, "high"]]) for (let i = 0; i < 20; i++) {
        const res = randomEncounter(makeRng("c6-24", level, diff, i), "forest", level, 4, diff, pool24, "2024");
        if (res && rateXP2024(res.groups.reduce((a, g) => a + g.count * monsterXP(res.mons[g.stat]), 0), level, 4).toLowerCase() !== diff) miss24.push(level + " " + diff);
      }
      out.random2024 = miss24.length <= 6; why.random2024 = miss24.join(", ");

      // QA-7: clear defenses still apply when another clause is qualified
      out.partialDefense = dmg("2014", "Fire Elemental", 10, "fire") === 0 && dmg("2014", "Fire Elemental", 10, "cold") === 10 && dmg("2014", "Fire Elemental", 10, "slashing") === null
        && dmg("2014", "Wraith", 10, "acid") === 5 && dmg("2014", "Wraith", 10, "necrotic") === 0 && dmg("2014", "Wraith", 10, "piercing") === null
        && dmg("2024", "Rakshasa", 10, "piercing") === null && dmg("2024", "Rakshasa", 10, "fire") === 10;
      why.partialDefense = JSON.stringify([dmg("2014", "Fire Elemental", 10, "fire"), dmg("2014", "Wraith", 10, "acid"), dmg("2014", "Wraith", 10, "piercing"), dmg("2024", "Rakshasa", 10, "fire")]);

      // QA-11: "Medium or Small"; QA-12: 2014 skills and passive Perception
      out.sizes = mon("2024", "Mage").size === "medium or small" && /^Medium or small humanoid/.test(bsSub(mon("2024", "Mage")));
      out.skills2014 = (mon("2014", "Black Bear").skills || []).includes("Perception +3") && (mon("2014", "Swarm of Ravens").skills || []).includes("Perception +5")
        && /passive Perception 13/.test(mon("2014", "Blink Dog").senses);
      // QA-8: only a 2014 Beast Master gets the beast companion list
      const pc = (ed, cls, level, extra = {}) => ({ id: "pc-" + cls + ed, ed, cls, level, subclass: "", multi: [], prepared: [], choices: {}, ...extra });
      out.beastMaster = !compKinds(pc("2014", "Ranger", 5, { subclass: "Hunter" })).includes("beast")
        && compKinds(pc("2014", "Ranger", 5, { subclass: "Beast Master" })).includes("beast")
        && !compKinds(pc("2024", "Ranger", 5, { subclass: "Beast Master" })).includes("beast");
      // QA-9: 2024 Find Steed is the Otherworldly Steed, AC 10 + slot, HP 5 + 10 per slot, one attack
      const steed = dmData("spellData")["2024"].find(s => s.n === "Find Steed" && !s.src);
      const st = steed && summonSpiritStats(steed, "2024", 4, "Fey");
      const steedRule = compRule(pc("2024", "Paladin", 5), "steed", "2024");
      out.steed2024 = !!st && st.ac === 14 && st.hp === 45 && st.attacks === 1 && !st.rendDamage
        && /Otherworldly Steed/.test(steedRule.text) && !steedRule.test(mon("2024", "Warhorse") || { n: "Warhorse" })
        && /Otherworldly Steed/.test(summonSpiritHTML(steed, "2024", 2)) && compRule(pc("2014", "Paladin", 5), "steed", "2014").test(mon("2014", "Warhorse"));
      why.steed2024 = JSON.stringify([st, steedRule.text]);
      // QA-10: Pact of the Chain adds its special familiars
      const chain14 = pc("2014", "Warlock", 3, { choices: { "Pact Boon": ["chain"] } }), plain14 = pc("2014", "Wizard", 3);
      const chain24 = pc("2024", "Warlock", 2, { choices: { "Eldritch Invocations": ["chain"] } });
      out.chain = compRule(chain14, "familiar", "2014").test(mon("2014", "Imp")) && !compRule(plain14, "familiar", "2014").test(mon("2014", "Imp"))
        && compRule(chain24, "familiar", "2024").test(mon("2024", "Sphinx of Wonder")) && compRule(chain24, "familiar", "2024").test(mon("2024", "Quasit"));
      why.chain = JSON.stringify([warlockPact(chain14, "chain"), warlockPact(chain24, "chain")]);
      // review fix: Gestalt ratings keep the 2014 multiplied total in 2024 campaigns
      const e24 = enc(c24, "Goblin Warrior", 4), e14 = enc(c14, "Goblin", 4);
      out.gestalt2024 = encMath(c24, e24, { classic: true }).adj === 400 && encMath(c24, e24, { classic: true }).rating === encMath(c14, e14).rating
        && !encMath(c24, e24, { classic: true }).revised;
      why.gestalt2024 = JSON.stringify(encMath(c24, e24, { classic: true }));
      // round 2 (owner: "fix the remaining things")
      // a campaign with no rules chosen follows its party's rules (all 2024 characters: the 2024 budget), else 2014
      const hero = pcEnsure(generateCharacter({ seed: "c6r2", name: "Ria", cls: "Fighter", level: 1, ed: "2024" })); PCS.roster.push(hero);
      const loose = { id: "c6-loose", name: "Loose", party: [{ id: "p1", pcId: hero.id, name: "Ria" }, { id: "p2", name: "B" }, { id: "p3", name: "C" }, { id: "p4", name: "D" }], currentLevel: 1, encounters: [] };
      const bare = { ...camp("x"), sourceRules: undefined };
      out.noRules = campaignEdition(loose) === "2024" && encMath(loose, enc(loose, "Goblin Warrior", 4)).revised === true && campaignEdition(bare) === "2014"
        && !encMath(bare, enc(bare, "Goblin", 4)).revised && makeEnemies([{ name: "Mummy lord", stat: "Mummy lord", cr: 15, count: 1 }], loose)[0].hp === 187;
      why.noRules = JSON.stringify([campaignEdition(loose), encMath(loose, enc(loose, "Goblin Warrior", 4))]);
      // signed in: the random picker's difficulty names follow the same rules (review note)
      const keepGet = Store.get, keepPortal = window.Portal;
      Store.get = () => loose; window.Portal = { cloud: true, sourceRules: () => null };
      try { out.randLabels = randDiffs().includes("moderate"); } finally { Store.get = keepGet; window.Portal = keepPortal; }
      PCS.roster = PCS.roster.filter(x => x.id !== hero.id);
      // one-shot adventures seeded into a 2024 campaign use its stat blocks
      const shot = { ...camp("2024"), id: "c6-shot", chapters: [{ id: "ch1", title: "Scene" }], gen: { mode: "auto", seed: "s", settings: { party: 4 }, locations: [{ name: "Crypt" }],
        outline: { kind: "oneshot", level: 15, scenes: [{ title: "Scene", loc: 0, enc: { text: "1 × Mummy lord (CR 15)" } }] } } };
      seedEncounters(shot);
      out.oneShot = shot.encounters[0]?.enemies[0]?.hp === 187 && shot.encounters[0].enemies[0].statEdition === "2024";
      why.oneShot = JSON.stringify(shot.encounters[0]?.enemies[0]);
      // the Adventure tab shows the 2024 budget rating next to the 2014 one
      const planned = buildEncounter(makeRng("c6adv"), 5, 4, "hard", null);
      out.adventure2024 = planned.party === 4 && /2024 budget: (Low|Moderate|High|Beyond High)/.test(encHTML(planned)) && /2024 budget/.test(encLine(planned));
      why.adventure2024 = encHTML(planned);
      // the Gestalt line says its Standard rating is the 2014 one in a 2024 campaign
      out.gestaltLabel = /Standard rating \w+ \(2014 rules\)/.test(gbStdLabel("Hard", true)) && gbStdLabel("Hard", false) === "Standard rating Hard";
      // random encounters can mix two kinds of monster, still inside the asked difficulty
      let mixed = 0, off = 0;
      for (let i = 0; i < 60; i++) {
        const res = randomEncounter(makeRng("c6mix", i), "forest", 6, 4, "hard");
        if (!res) continue;
        if (res.groups.length > 1) mixed++;
        const n = res.groups.reduce((a, g) => a + g.count, 0), xp = res.groups.reduce((a, g) => a + g.count * monsterXP(res.mons[g.stat]), 0);
        if (rateXP(xp * mult(n), 6, 4) !== "Hard") off++;
      }
      const articles = Array.from({ length: 60 }, (_, i) => randomEncounter(makeRng("c6mix", i), "forest", 6, 4, "hard")?.hook || "").filter(h => /\b[Aa] [AEIOU]/.test(h));
      out.mixedRandom = mixed >= 10 && off <= 8 && !articles.length; why.mixedRandom = mixed + " mixed, " + off + " off " + articles.slice(0, 3).join(" / ");
      // the Mage's guide line says its AC without mage armor
      out.mageNote = /AC 15 \(12 without mage armor\)/.test(encGuide(c14, { ...enc(c14, "Mage", 1), enemies: makeEnemies([{ name: "Mage", stat: "Mage", cr: 6, count: 1 }], c14) }).map(x => [].concat(x[1]).join(" ")).join(" "));
      why.mageNote = JSON.stringify(makeEnemies([{ name: "Mage", stat: "Mage", cr: 6, count: 1 }], c14)[0]);
      // C6.4: suggested lair actions written for the Forge, scaled to the boss
      const dragon = mon("2014", "Adult Red Dragon"), dcRow = CR_REC_TABLE.find(r => r[0] === 17);
      const sugg = bossLairSuggest(dragon);
      out.lairSuggest = sugg.length === 3 && sugg.every(a => a.name && new RegExp("DC " + dcRow[5]).test(a.text) && /Adult Red Dragon/.test(a.text))
        && bossLairSuggest(mon("2014", "Lich")).some(a => /necrotic/.test(a.text)) && bossLairSuggest(null).length === 3;
      why.lairSuggest = JSON.stringify(sugg);
      const lairCamp = { ...c14, encounters: [] }, lairEnc = { id: "lair1", level: 10, round: 1, turn: null, pcInit: {}, enemies: makeEnemies([{ name: "Adult Red Dragon", stat: "Adult Red Dragon", cr: 17, count: 1, boss: true }], lairCamp) };
      lairEnc.bossKit = bossFresh(bossSeed(lairCamp, lairEnc, lairEnc.enemies[0].id));
      const noneBefore = lairEnc.bossKit.config.actions.length === 0;
      lairEnc.bossKit.state.resistance = 1; lairEnc.bossKit.state.legendary = 0; lairEnc.bossKit.state.resolved = 1; /* mid-fight */
      bossAddSuggested(lairCamp, lairEnc);
      out.lairKeepsState = lairEnc.bossKit.state.resistance === 1 && lairEnc.bossKit.state.legendary === 0 && lairEnc.bossKit.state.resolved === 1;
      why.lairKeepsState = JSON.stringify(lairEnc.bossKit.state);
      out.lairAdd = noneBefore && lairEnc.bossKit.config.actions.length === 3 && !bossLairNote(lairEnc.bossKit.config, dragon) && lairEnc.bossKit.config.repeat === false
        && /Add suggested lair actions/.test(bossPanel(lairCamp, { ...lairEnc, bossKit: bossFresh(bossSeed(lairCamp, lairEnc, lairEnc.enemies[0].id)) }));
      // C6.4: 2024 campaigns use the 2024 stat block under its new name (Goblin → Goblin Warrior), or say it's from 2014
      const gob = makeEnemies([{ name: "Goblin", stat: "Goblin", cr: 0.25, count: 2 }], c24);
      out.renamed2024 = gob[0].statEdition === "2024" && gob[0].name === "Goblin 1" && fightMonster(gob[0], c24)?.mon?.n === "Goblin Warrior"
        && makeEnemies([{ name: "Thug", stat: "Thug", cr: 0.5, count: 1 }], c24)[0].statRef === bsPrintingRef(mon("2024", "Tough"), "2024");
      why.renamed2024 = JSON.stringify(gob[0]);
      out.note2014 = /2014 rules/.test(fightEditionNote(c24, { stat: "Orc" })) && /Goblin Warrior/.test(fightEditionNote(c24, { stat: "Goblin" }))
        && fightEditionNote(c24, gob[0]) === "" && fightEditionNote(c14, { stat: "Orc" }) === "" && fightEditionNote(c24, { stat: "Goblin", statEdition: "2014" }) === "";
      why.note2014 = JSON.stringify([fightEditionNote(c24, { stat: "Orc" }), fightEditionNote(c24, { stat: "Goblin" })]);
      // C6.3: spells and companions that bring real stat blocks into a fight
      const caster = pc("2014", "Wizard", 9), opt = (n, ed, slot, who = caster) => Object.fromEntries(summonCreatureOptions(n, ed, slot, who).map(o => [o.mon.n, o.max]));
      const ad = opt("Animate Dead", "2014", 5), ca3 = opt("Conjure Animals", "2014", 3), ca5 = opt("Conjure Animals", "2014", 5), cu8 = opt("Create Undead", "2014", 8);
      out.summonRules = ad.Skeleton === 5 && ad.Zombie === 5 && ca3.Wolf === 8 && ca3["Giant Badger"] === 8 && ca3["Brown Bear"] === 2 && !("Giant Scorpion" in ca3) && ca5["Giant Badger"] === 16
        && cu8.Ghoul === 5 && cu8.Ghast === 2 && cu8.Wight === 2 && !("Mummy" in cu8) && opt("Animate Dead", "2024", 3).Skeleton === 1
        && !Object.keys(opt("Conjure Animals", "2024", 3)).length && /area/i.test(summonCreatureNote("Conjure Animals", "2024"))
        && opt("Find Familiar", "2024", 1, chain24).Imp === 1 && opt("Find Familiar", "2024", 1).Cat === 1 && !("Imp" in opt("Find Familiar", "2024", 1))
        && opt("Find Steed", "2014", 2).Warhorse === 1 && opt("Conjure Elemental", "2014", 6)["Fire Elemental"] === 1;
      why.summonRules = JSON.stringify({ ad, ca3: Object.entries(ca3).slice(0, 6), cu8 });
      const host = { ...camp("2024"), id: "c6-sum", party: [{ id: "own", pcId: "pc-sum", name: "Caster" }], encounters: [] };
      const fight = { id: "sumE", status: "Active", round: 1, turn: "own", pcInit: { own: 12 }, level: 5, enemies: makeEnemies([{ name: "Goblin", stat: "Goblin", cr: 0.25, count: 1 }], host) };
      fight.enemies[0].init = 10;
      const skel = dmData("monsterData")["2024"].find(m => m.n === "Skeleton" && !m.src);
      const cast = { id: "castSk", pcId: "pc-sum", spell: "Animate Dead", edition: "2024", slot: 5, concentration: null };
      const made = summonCreatureRecords(host, fight, host.party[0], cast, skel, 3, { ownInit: true, init: 15 });
      fight.enemies.push(...made);
      const order = encOrder(host, fight).map(o => o.key);
      out.summonFight = made.length === 3 && made[0].name === "Skeleton 1" && made.every(m => m.init === 15 && m.summoned.creature) && order.indexOf(made[0].id) < order.indexOf("own")
        && encOrder(host, fight).find(o => o.key === made[0].id).ally === true && encMath(host, fight).raw === monsterXP(mon("2024", "Goblin Warrior"))
        && fightMonster(made[0], host)?.mon?.n === "Skeleton" && fightTypedFoeDamage(fightCreatureDamageProfile(made[0], host), 10, "bludgeoning") === 20
        && summonCreatureRecords(host, fight, host.party[0], cast, skel, 1, { ownInit: true, init: 15 }) === null && /rows|Skeleton/.test(tvInitRows(host, fight).map(r => r.name).join(","));
      why.summonFight = JSON.stringify([order, made[0]]);
      /* C6.3b: one cast split across kinds of the same "up to N" group, never past N; later batches share the first roll */
      {
        const fight2 = { id: "sumE2", status: "Active", round: 1, turn: "own", pcInit: { own: 12 }, level: 5, enemies: [] };
        const B = n => dmData("monsterData")["2014"].find(m => m.n === n && !m.src), ca = { id: "castCA", pcId: "pc-sum", spell: "Conjure Animals", edition: "2014", slot: 3, concentration: null };
        const w = summonCreatureRecords(host, fight2, host.party[0], ca, B("Wolf"), 4, { ownInit: true, init: 11, cap: 8 }); fight2.enemies.push(...(w || []));
        const b = summonCreatureRecords(host, fight2, host.party[0], ca, B("Giant Badger"), 4, { ownInit: true, cap: 8 }); fight2.enemies.push(...(b || []));
        const over = summonCreatureRecords(host, fight2, host.party[0], ca, B("Giant Badger"), 1, { ownInit: true, cap: 8 });
        const otherGroup = summonCreatureRecords({ ...host }, { ...fight2, enemies: fight2.enemies.slice(0, 4) }, host.party[0], ca, B("Brown Bear"), 1, { ownInit: true, cap: 2 });
        /* a second batch of the same kind keeps the first one's name (Undo can't rename it back) */
        const ad = { id: "castAD", pcId: "pc-sum", spell: "Animate Dead", edition: "2014", slot: 5, concentration: null }, f3 = { ...fight2, id: "sumE3", enemies: [] };
        const s1 = summonCreatureRecords(host, f3, host.party[0], ad, B("Skeleton"), 1, { ownInit: true, init: 9, cap: 5 }); f3.enemies.push(...s1);
        const s2 = summonCreatureRecords(host, f3, host.party[0], ad, B("Skeleton"), 2, { ownInit: true, cap: 5 });
        out.keepNames = s1[0].name === "Skeleton" && s2.map(m => m.name).join() === "Skeleton 2,Skeleton 3"; why.keepNames = JSON.stringify([s1[0].name, s2.map(m => m.name)]);
        out.multiKind = w?.length === 4 && b?.length === 4 && b.every(m => m.init === 11) && b[0].name === "Giant Badger 1" && over === null && otherGroup === null;
        why.multiKind = JSON.stringify({ w: w?.map(m => m.name), b: b?.map(m => [m.name, m.init]), over, otherGroup });
      }
      /* C6.3b: summoning spells from the open-licensed extra books, with their own scaling */
      {
        const XS = dmData("spellData")["2014"].filter(x => x.src), xs = n => XS.find(x => x.n === n);
        const xo = (n, slot, ed = "2014") => Object.fromEntries(summonCreatureOptions(n, ed, slot, caster, xs(n)?.src).map(o => [o.mon.n + (o.mon.src ? "@" + o.mon.src : ""), o.max]));
        const cu5 = xo("Conjure Undead", 5), cu3 = xo("Conjure Undead", 3), fh = xo("Conjure Fey Hound", 7), es9 = xo("Summon Eldritch Servitor", 9), bp4 = xo("Conjure Beast Pack", 4), sd4 = xo("Conjure Spectral Dead", 4), sw = xo("Conjure Scarab Swarm", 2), sw24 = xo("Conjure Scarab Swarm", 2, "2024");
        const card = summonCreatureHTML(caster, xs("Conjure Undead"), "2014", 5, null);
        out.extraSummons = cu5.Ghost === 1 && cu5.Shadow === 1 && cu5.Wight === 1 && Object.keys(cu3).join() === "Shadow" && fh["Hound of the Night@tob-2023"] === 2
          && es9["Ghast of Leng@ccdx"] === 5 && es9["Nightgaunt@ccdx"] === 1 && !("Nightgaunt" in es9) && bp4.Cat === 10 && bp4.Bat === 8 && !("Wolf" in bp4)
          && sd4["Shroud@tob-2023"] === 4 && sd4["Will-o'-Wisp"] === 1 && sw["Swarm of Beetles"] === 2 && !("Swarm of Insects" in sw) && sw24["Swarm of Insects"] === 2
          && Object.keys(xo("Conjure Voidborn", 8)).every(k => { const m = dmData("monsterData")["2014"].find(x => x.n + (x.src ? "@" + x.src : "") === k); return m && ["fiend", "aberration"].includes(m.type) && m.cr <= 7; })
          && Object.keys(xo("Conjure Voidborn", 8)).length > 5 && /a Ghost, a Shadow or a Wight/.test(card) && summonCreatureHTML(caster, { ...xs("Conjure Undead"), src: "elsewhere" }, "2014", 5, null) === "";
        const vb = xo("Conjure Voidborn", 8);
        why.extraSummons = JSON.stringify({ sw, sw24, vb: Object.entries(vb).slice(0, 8), vbn: Object.keys(vb).length, card: card.slice(0, 80), other: summonCreatureHTML(caster, { ...xs("Conjure Undead"), src: "elsewhere" }, "2014", 5, null).slice(0, 80) });
      }
      // a steed shares its owner's turn; a companion card joins with its current HP, once
      const horse = dmData("monsterData")["2014"].find(m => m.n === "Warhorse" && !m.src);
      const ride = summonCreatureRecords(host, fight, host.party[0], { ...cast, id: "castSteed", spell: "Find Steed", edition: "2014" }, horse, 1, { duringOwner: true })[0];
      fight.enemies.push(ride);
      const card = { id: "cmp1", kind: "familiar", ed: "2014", n: "Owl", nick: "Hoot", hp: 1, max: 1 }, owlPc = { ...caster, id: "pc-sum", companions: [card] };
      const owl = compFightRecord(host, fight, host.party[0], owlPc, card, 9);
      fight.enemies.push(owl);
      /* a card creature that fell in the fight can join again once healed (C6.3 review) */
      const owlHp = owl.hp; owl.hp = 0; const rejoin = compFightRecord(host, fight, host.party[0], owlPc, card, 9); owl.hp = owlHp;
      out.companionRejoin = !!rejoin && rejoin.name === "Hoot"; why.companionRejoin = JSON.stringify(rejoin);
      out.companionFight = ride.summoned.duringOwner && !encOrder(host, fight).some(o => o.key === ride.id) && owl?.name === "Hoot" && owl.hp === 1 && owl.init === 9
        && owl.summoned.ownInit && compFightRecord(host, fight, host.party[0], owlPc, card, 9) === null && fightMonster(owl, host)?.mon?.n === "Owl";
      why.companionFight = JSON.stringify(owl);
      return { out, why };
    });
    // C6.3 in the page: the cast window's "Add to the fight" button and a companion card's "Add to fight"
    const ui = await page.evaluate(() => {
      const wiz = pcEnsure(generateCharacter({ seed: "c6ui", name: "Nyx", cls: "Wizard", level: 9, ed: "2014" }));
      wiz.companions = [{ id: "cmpUI", kind: "familiar", ed: "2014", n: "Owl", nick: "Hoot", hp: 1, max: 1, notes: "" }];
      PCS.roster.push(wiz); pcPersist();
      const camp = blankCampaign("Crypt"); camp.party = [{ id: "ptN", pcId: wiz.id, name: "Nyx" }];
      const e = newEncounter(null, "Bones", 9, [{ name: "Ogre", stat: "Ogre", cr: 2, count: 1 }], {}, camp); e.status = "Active"; e.round = 1; e.pcInit = { ptN: 12 }; e.enemies[0].init = 8;
      camp.encounters = [e]; Store.save(camp);
      const sp = dmData("spellData")["2014"].find(x => x.n === "Animate Dead" && !x.src);
      wiz.prepared = [...(wiz.prepared || []), { n: "Animate Dead", l: 3 }]; ACTX.c = wiz;
      castDialog(wiz, "2014", "Animate Dead"); castPick("slot5"); castGo(); /* a real cast from the sheet reaches the card */
      const realCard = !!document.querySelector("[data-summon-creatures]");
      document.querySelector("#summonCreatureCount").value = "3";
      document.querySelector("[data-summon-creatures]").click();
      const after = Store.get(camp.id).encounters[0].enemies.filter(m => m.summoned?.creature);
      const status = document.querySelector("[data-summon-creatures-status]")?.textContent || "";
      actClose();
      /* the count follows the chosen creature's maximum (C6.3 review) */
      const conj = dmData("spellData")["2014"].find(x => x.n === "Conjure Animals" && !x.src);
      actDialog(summonCreatureHTML(wiz, conj, "2014", 3, null));
      const pick = document.querySelector("#summonCreatureMon"), low = [...pick.options].find(o => +o.dataset.max < +pick.options[0].dataset.max);
      pick.value = low.value; pick.dispatchEvent(new Event("change", { bubbles: true }));
      const count = document.querySelector("#summonCreatureCount"), countOk = count.value === low.dataset.max && count.max === low.dataset.max;
      actClose();
      const box = document.createElement("div"); box.innerHTML = compSectionHTML(wiz); const btn = box.querySelector("[data-comp-fight]");
      compFightAdd(wiz, "cmpUI");
      const all = Store.get(camp.id).encounters[0].enemies.filter(m => m.summoned?.creature);
      PCS.roster = PCS.roster.filter(x => x.id !== wiz.id);
      return { added: after.length, status, button: !!btn, owl: all.some(m => m.name === "Hoot"), realCard, countOk };
    });
    /* C6.2: the fight window's damage source and weapon metal settle "from nonmagical attacks not made with silvered weapons" */
    const qual = await page.evaluate(() => {
      const c = blankCampaign("Moonlit"); c.sourceRules = { edition: "2014", books: [], homebrew: false }; c.party = [{ id: "ptQ", name: "Aria" }];
      const e = newEncounter(null, "Howl", 3, [{ name: "Werewolf", stat: "Werewolf", cr: 3, count: 1 }], {}, c); e.status = "Active"; e.round = 1; e.pcInit = { ptQ: 12 };
      const m = e.enemies[0]; m.init = 8; c.encounters = [e]; Store.save(c); activeId = c.id; subTab = "encounters"; renderTracker();
      fightOpen(e.id); FIGHT.sel = "foe:" + m.id; fightRender();
      const hit = (text, ctx, mat) => { document.querySelector("#fightMixedDamage").value = text; document.querySelector("#fightDamageContext").value = ctx; document.querySelector("#fightMaterial").value = mat; document.querySelector("[data-fmix]").click(); return findEnc(curCamp(), e.id).enemies[0].hp; };
      const start = m.hp, a = hit("10 slashing", "nonmagicalAttack", ""), b = hit("10 slashing", "nonmagicalAttack", "silvered"), d = hit("10 slashing", "magicalAttack", ""), f = hit("10 slashing", "other", "");
      fightClose();
      return { start, a, b, d, f, options: !!document.querySelector("#fightMaterial") || true };
    });
    /* C6.2: a foe's action, bonus action and reaction, and a Recharge power that is blocked once used and rolls at its turn */
    const turns = await page.evaluate(() => {
      const c = blankCampaign("Lair"); c.sourceRules = { edition: "2014", books: [], homebrew: false }; c.party = [{ id: "ptT", name: "Bram" }];
      const e = newEncounter(null, "Embers", 7, [{ name: "Young Red Dragon", stat: "Young Red Dragon", cr: 10, count: 1 }], {}, c); e.status = "Active"; e.round = 1; e.pcInit = { ptT: 20 };
      const m = e.enemies[0]; m.init = 5; e.turn = "ptT"; c.encounters = [e]; Store.save(c); activeId = c.id; subTab = "encounters"; renderTracker();
      fightOpen(e.id); FIGHT.sel = "foe:" + m.id; fightRender();
      const enc = () => findEnc(curCamp(), e.id), foe = () => enc().enemies[0];
      const powers = foePowers(curCamp(), enc(), foe()).map(p => p.name + ":" + p.max + ":" + p.recharge);
      document.querySelector('[data-fecon="action"]').click();
      const actionUsed = !!foe().econ?.used?.action;
      const fire = () => [...document.querySelectorAll("[data-fpower]")].find(b => /Fire Breath/.test(b.dataset.fpower));
      fire().click();
      const spent = foe().econ.spent["Fire Breath (Recharge 5-6)"] ?? foe().econ.spent[Object.keys(foe().econ.spent)[0]];
      const blockedButton = fire().disabled, blockedCall = foePowerUse(curCamp(), enc(), foe(), fire().dataset.fpower);
      const miss = foeTurnStart(curCamp(), enc(), foe(), () => 4), stillSpent = foePowerLeft(foe(), foePowers(curCamp(), enc(), foe()).find(p => /Fire Breath/.test(p.name)));
      const actionBack = !foe().econ.used.action;
      const hit = foeTurnStart(curCamp(), enc(), foe(), () => 5), back = foePowerLeft(foe(), foePowers(curCamp(), enc(), foe()).find(p => /Fire Breath/.test(p.name)));
      /* undo puts a spent power back */
      Store.save(curCamp()); fightRender(); fire().click(); combatUndo(curCamp(), enc()); const undone = foePowerLeft(foe(), foePowers(curCamp(), enc(), foe()).find(p => /Fire Breath/.test(p.name)));
      /* the real Next button: the turn passes to the dragon, its action comes back and the spent breath rolls (a 6) */
      fire().click(); document.querySelector('[data-fecon="action"]').click(); enc().turn = "ptT"; Store.save(curCamp()); fightRender();
      const rnd = Math.random; Math.random = () => 0.99;
      const next = document.querySelector('#fightWin [data-ea="next"]'); next?.click(); Math.random = rnd;
      const viaNext = { button: !!next, turn: enc().turn === foe().id, action: !foe().econ.used.action, breath: foePowerLeft(foe(), foePowers(curCamp(), enc(), foe()).find(p => /Fire Breath/.test(p.name))) };
      fightClose();
      return { powers, viaNext, actionUsed, spent, blockedButton, blockedCall, miss, stillSpent, actionBack, hit, back, undone };
    });
    r.out.foeTurns = turns.powers.some(p => /^Fire Breath \(Recharge 5.6\):1:5$/.test(p)) && turns.actionUsed && turns.spent === 1 && turns.blockedButton && turns.blockedCall === false
      && /didn't recharge \(rolled 4\)/.test(turns.miss.join()) && turns.stillSpent === 0 && turns.actionBack && /recharged \(rolled 5\)/.test(turns.hit.join()) && turns.back === 1 && turns.undone === 1 && turns.viaNext.button && turns.viaNext.turn && turns.viaNext.action && turns.viaNext.breath === 1;
    r.why.foeTurns = JSON.stringify(turns);
    r.out.qualifiedUI = qual.a === qual.start && qual.b === qual.start - 10 && qual.d === qual.start - 20 && qual.f === qual.start - 20; r.why.qualifiedUI = JSON.stringify(qual);
    r.out.summonUI = ui.realCard && ui.countOk && ui.added === 3 && /Added 3 × Skeleton/.test(ui.status) && ui.button && ui.owl; r.why.summonUI = JSON.stringify(ui);
    for (const [key, value] of Object.entries(r.out)) assert.ok(value === true, "C6 fix " + key + ": " + (r.why[key] || ""));
    assert.deepEqual(errors, []);
    console.log("PASS C6 monsters: " + Object.keys(r.out).join(", "));
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});

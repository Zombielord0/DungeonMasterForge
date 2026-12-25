// The open-licensed extra books (2026-11-20): Kobold Press monsters, spells and magic items, and Spells That Don't Suck,
// joined to the SRD lists (data/extra-*.json, dmData in src/app/01-core.js). Run with:  npm run test:extras
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
const data = n => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "data", n + ".json"), "utf8"));
const { legacySpells } = data("spell-grants");
const archiveSpells = data("supplemental-spell-batch");
const archiveMonsterIndex = data("supplemental-monsters/index");
const archiveMonsters = archiveMonsterIndex.shards.flatMap(name => data("supplemental-monsters/" + name.replace(/\.json$/, "")));
const archiveOptionBooks = data("supplemental-option-references").books;
const archiveItemBooks = data("archive-item-books");
const SRD = { sp: data("spells"), mon: data("monsters"), it: data("items") };
const X = { sp: data("extra-spells"), mon: data("extra-monsters"), it: data("extra-items"), opt: data("extra-options"), books: data("extra-books").books };

(async () => {
  // the data files themselves
  const lc = s => s.toLowerCase();
  const srdNames = (o, f) => new Set(["2014", "2024"].flatMap(ed => f(o[ed]).map(x => lc(x.n))));
  check("no extra spell duplicates a base spell in its edition", ["2014", "2024"].every(ed =>
    !X.sp.some(s => (!s.ed || s.ed === ed) && SRD.sp[ed].some(base => lc(base.n) === lc(s.n)))));
  check("open-book monster names do not duplicate the SRD",
    !X.mon.some(m => srdNames(Object.fromEntries(Object.entries(SRD.mon).map(([ed, monsters]) =>
      [ed, monsters.filter(x => !x.src)])), l => l).has(lc(m.n))));
  check("no extra magic item has an SRD item's name", !X.it.some(m => srdNames(SRD.it, l => l.mi).has(lc(m.n))));
  check("no name appears twice in an extras list", [X.sp, X.mon, X.it].every(L => new Set(L.map(x => lc(x.n))).size === L.length));
  check("every extra entry names a known book", [...X.sp, ...X.mon, ...X.it].every(x => X.books[x.src]));
  check("book metadata distinguishes licensed sources and reference summaries",
    Object.values(X.books).every(b => ["reference", "ogl-10a", "cc-by-40"].includes(b.lic)) &&
    ["phb-2014", "dmg-2014", "tce", "xge"].every(key => X.books[key]?.lic === "reference") &&
    [...X.sp, ...X.mon, ...X.it].every(x => ["ogl-10a", "cc-by-40"].includes(X.books[x.src]?.lic)));
  check("every extra monster has a habitat", X.mon.every(m => (m.env || []).length));
  check("no extra monster lives everywhere", X.mon.every(m => m.env.length <= 8), JSON.stringify(X.mon.filter(m => m.env.length > 8).map(m => m.n).slice(0, 5)));
  check("extra magic items have fixed keys", X.it.every(m => /^[a-z0-9-]+_[a-z0-9-]+$/.test(m.k)) && new Set(X.it.map(m => m.k)).size === X.it.length);
  check("no HTML tags in the extras' text", ![X.sp, X.mon, X.it].some(L => L.some(x => /<\/?[a-z][^>]*>/i.test(JSON.stringify(x)))));
  check("every book link is https", Object.values(X.books).every(b => !b.url || /^https:\/\//.test(b.url)));
  // species, subclasses, feats and backgrounds (homebrew-shaped)
  const kinds = {}; X.opt.forEach(x => kinds[x.kind] = (kinds[x.kind] || 0) + 1);
  check("options: species, subclasses, feats and backgrounds", kinds.species >= 10 && kinds.subclass >= 90 && kinds.feat >= 10 && kinds.background >= 20, JSON.stringify(kinds));
  check("options: each is marked as a book entry with a known book", X.opt.every(x => x.book === true && X.books[x.src] && /^(book|reference)-/.test(x.id)));
  check("options: ids are unique", new Set(X.opt.map(x => x.id)).size === X.opt.length);
  check("options: subclass feature names are unique within each level", X.opt.filter(x => x.kind === "subclass")
    .every(x => new Set(x.features.map(f => f.l + "|" + f.n)).size === x.features.length));
  check("options: both Artificers and eight Warcraft classes have book entries",
    X.opt.filter(x => x.kind === "class" && x.src === "wow" && x.ed === "2024").length === 8 &&
    X.opt.some(x => x.kind === "class" && x.name === "Artificer" && x.ed === "2024" && x.src === "efota") &&
    X.opt.some(x => x.kind === "class" && x.name === "Artificer" && x.ed === "2014" && x.src === "tce") &&
    !X.opt.some(x => /^book-bfrd/.test(x.id)));
  check("lots of each kind", X.sp.length > 800 && X.mon.length > 1500 && X.it.length > 1000, `${X.sp.length} spells, ${X.mon.length} monsters, ${X.it.length} items`);

  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const URL = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const errs = [];
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  p.setDefaultTimeout(8000);
  await p.goto(URL + "#spells"); await p.waitForFunction(() => typeof spLoad === "function" && $("#storeBadge").textContent !== "Connecting…", null, { timeout: 15000 });

  // ---- spells ----
  const sp = await p.evaluate(() => {
    spLoad();
    const ex = ed => SP.data[ed].filter(s => s.src && dmBook(s.src).lic !== "reference");
    const a = SP.data["2014"].find(s => s.n === "Abhorrent Apparition"), b = SP.data["2024"].find(s => s.n === "Abhorrent Apparition");
    return { c5: SP.data["2014"].filter(s => /^c5:spell:/.test(s.recoveryId || "")).length, refs14: SP.data["2014"].filter(s => s.ref).length, refs24: SP.data["2024"].filter(s => s.ref).length, n14: SP.data["2014"].length, n24: SP.data["2024"].length, x14: ex("2014").length, x24: ex("2024").length,
      prefix: Object.fromEntries(["2014", "2024"].map(ed => [ed, SP.data[ed].map(s => s.n)])),
      archive: Object.fromEntries(["2014", "2024"].map(ed => [ed, SP.data[ed].map(s => [s.n, s.src, s.page, s.ref || false])])),
      a: a && { id: a.id, t: a.t, src: a.src, save: a.save }, b: b && { t: b.t },
      sameObj: a === b, books: [...$("#spBook").options].map(o => o.value) };
  });
  const spellExtras = ed => X.sp.filter(s => !s.ed || s.ed === ed);
  check("spells: open-book bonus spells appear in their supported editions", sp.x14 === spellExtras("2014").length && sp.x24 === spellExtras("2024").length, JSON.stringify(sp));
  /* plus the book reference spells the build adds (2026-11-23), which are 2014-only */
  const archiveCount = ed => archiveSpells.filter(s => s.ed === ed).length;
  check("spells: both SRD spell lists keep all existing positions",
    ["2014","2024"].every(ed => SRD.sp[ed].every((s, i) => sp.prefix[ed][i] === s.n)));
  check("spells: total includes exactly the legacy extras, promoted book spells and this archive",
    sp.n14 === SRD.sp["2014"].length + legacySpells.length + spellExtras("2014").length + sp.refs14 + sp.c5 + archiveCount("2014") &&
    sp.refs24 === 0, JSON.stringify([sp.n14, sp.refs14, sp.refs24, sp.c5, archiveCount("2014")]));
  check("spells: each archived printing exists once at its exact page in its own edition",
    archiveSpells.every(s => ["2014", "2024"].every(ed => {
      const rows = sp.archive[ed].filter(([name, src]) => name === s.n && src === s.src);
      return ed === s.ed ? rows.length === 1 && rows[0][2] === s.page && !rows[0][3] : rows.length === 0;
    })));
  check("spells: each edition has its own copy", sp.a && sp.b && !sp.sameObj);
  check("spells: 2014 and 2024 wording for casting time", sp.a.t === "1 action" && sp.b.t === "Action", JSON.stringify([sp.a, sp.b]));
  check("spells: saving throw is read", sp.a.save === "Wisdom", sp.a.save);
  check("spells: Book filter lists SRD and Deep Magic", sp.books.includes("srd") && sp.books.includes("deepm"), sp.books.join());
  await p.click("#spFiltersBtn").catch(() => { });
  await p.selectOption("#spBook", "deepm"); await p.waitForTimeout(300);
  const spList = await p.evaluate(() => ({ shown: spFiltered().length, all: spFiltered().every(s => s.src === "deepm"), badge: $("#spFiltersBtn").textContent }));
  check("spells: Book filter shows only that book", spList.all && spList.shown === spellExtras("2024").filter(s => s.src === "deepm").length, JSON.stringify(spList));
  await p.selectOption("#spBook", "srd"); await p.waitForTimeout(300);
  check("spells: Official rules shows only SRD spells", await p.evaluate(() => spFiltered().every(s => !s.src) && spFiltered().length === SP.data[SP.ed].filter(s => !s.src && !s.pend).length));
  await p.selectOption("#spBook", ""); await p.fill("#spQ", "abhorrent apparition"); await p.waitForTimeout(400);
  await p.click("#spList [data-sp=toggle]"); await p.waitForTimeout(150);
  const det = await p.evaluate(() => ({ tag: ($("#spList .compendium-entry small") || {}).textContent, line: ($("#characterReference[open] .book-line") || {}).textContent || "", href: ($("#characterReference[open] .book-line a") || {}).href }));
  check("spells: the row shows its book", /Deep Magic for 5th Edition/.test(det.tag), JSON.stringify(det));
  check("spells: the details name the book and link the credits", /Deep Magic for 5th Edition/.test(det.line) && /credits\.html$/.test(det.href || ""), JSON.stringify(det));
  await p.fill("#spQ", "alter weather"); await p.waitForTimeout(400);
  await p.click("#spList [data-sp=toggle]"); await p.waitForTimeout(150);
  const aw = await p.evaluate(() => ({ tables: $$("#characterReference[open] .sp-table").length, raw: /<t[dr]>|<em>/.test($("#characterReference[open] .sp-detail").textContent) }));
  check("spells: a book's tables show as tables", aw.tables >= 3 && !aw.raw, JSON.stringify(aw));
  await p.click("#spReset");
  check("spells: Clear filters clears Book", await p.evaluate(() => $("#spBook").value === ""));
  const pool = await p.evaluate(() => { const c = pcEnsure(generateCharacter({ seed: "XW", name: "W", cls: "Wizard", level: 9, ed: "2014" })), L = pcSpellPool(c, "2014"); return { n: L.length, x: L.filter(s => s.src).length }; });
  check("spells: a wizard's spell choices include the extra books", pool.x > 100, JSON.stringify(pool));

  const artSpellRefs = await p.evaluate(() => {
    const origEdition=SP.ed, origClass=$("#spClass").value;
    SP.ed="2014"; $("#spClass").value="Artificer";
    const names=["Booming Blade","Green-Flame Blade","Lightning Lure","Sword Burst","Tasha's Caustic Brew","Intellect Fortress","Summon Construct"];
    const selected=spFiltered().filter(s=>names.includes(s.n)&&s.src==="tce");
    const char=pcEnsure(generateCharacter({seed:"ART-REF-BOUNDARY", cls:"Artificer", level:20, race:"Human", ed:"2014"}));
    const pool=pcSpellPool(char,"2014");
    const result={
      wanted:names.length, listed:new Set(selected.map(s=>s.n)).size,
      /* C5 (2026-12-07): the Tasha's printings have full rules now, so a 2014 Artificer can prepare each one */
      allComplete:selected.every(s=>!spellRulesIncomplete(s)&&s.ed==="2014"&&/^c5:spell:2014:tce:/.test(s.recoveryId||"")),
      playable:names.every(n=>pool.some(s=>s.src==="tce"&&s.n===n)),
      /* the Sword Coast printings of the cantrips got their own full rules in C5 batch 4, so any that list must be complete */
      olderPrinting:spFiltered().filter(s=>s.src==="scag"&&names.includes(s.n)).every(s=>!spellRulesIncomplete(s)&&/^c5:spell:2014:scag:/.test(s.recoveryId||"")),
      materials:spDetail(selected.find(s=>s.n==="Booming Blade"),{edition:"2014"}).includes("1 sp"),
      appearsRevised:SP.data["2024"].some(s=>s.src==="tce"&&names.includes(s.n)),
    };
    SP.ed=origEdition; $("#spClass").value=origClass; return result;
  });
  check("spells: the exact Tasha Artificer spells are searchable, edition-isolated, have full rules and a 2014 Artificer can prepare them",
    artSpellRefs.listed===artSpellRefs.wanted&&artSpellRefs.allComplete&&artSpellRefs.playable&&artSpellRefs.olderPrinting&&artSpellRefs.materials&&!artSpellRefs.appearsRevised,
    JSON.stringify(artSpellRefs));

  const classRefBoundary = await p.evaluate(() => {
    const origEdition=SP.ed, origClass=$("#spClass").value;
    const wanted=new Map([["Frostbite","xge"],["Thunderclap","xge"],["Catapult","xge"],["Catnap","xge"],["Thorn Whip","phb-2014"],["Elemental Weapon","phb-2014"],["Create Bonfire","xge"],["Magic Stone","xge"],["Snare","xge"],["Pyrotechnics","xge"],["Skywrite","xge"],["Flame Arrows","xge"],["Tiny Servant","xge"],["Elemental Bane","xge"],["Skill Empowerment","xge"],["Transmute Rock","xge"]]);
    const exact=s=>wanted.has(s.n)&&wanted.get(s.n)===s.src&&s.ed==="2014";
    SP.ed="2014"; $("#spClass").value="Artificer";
    const chosen=spFiltered().filter(exact);
    const char=pcEnsure(generateCharacter({seed:"XGE-PHB-ART-REF",cls:"Artificer",level:20,race:"Human",ed:"2014"}));
    const result={
      listed:[...new Set(chosen.map(s=>s.n))].sort(),
      /* C5 (2026-12-07): the Player's Handbook and Xanathar's printings all have full rules now, so a 2014 Artificer can prepare each one */
      allComplete:chosen.length===16&&chosen.every(s=>!spellRulesIncomplete(s)&&/^c5:spell:2014:/.test(s.recoveryId||"")),
      playable:[...new Set(pcSpellPool(char,"2014").filter(exact).map(s=>s.n))].sort(),
      revisedLeaks:SP.data["2024"].filter(exact).map(s=>s.n),
      revisedThorn:SP.data["2024"].some(s=>s.n==="Thorn Whip"&&!spellRulesIncomplete(s)),
      catnapMaterial:chosen.some(s=>s.n==="Catnap"&&/^A pinch of sand\.?$/.test(s.m)),
    };
    SP.ed=origEdition; $("#spClass").value=origClass; return result;
  });
  check("spells: the exact Xanathar's and Player's Handbook Artificer spells have full rules, are listed, and a 2014 Artificer can prepare them",
    classRefBoundary.listed.length===16&&classRefBoundary.allComplete&&JSON.stringify(classRefBoundary.playable)===JSON.stringify(classRefBoundary.listed)&&!classRefBoundary.revisedLeaks.length&&classRefBoundary.revisedThorn&&classRefBoundary.catnapMaterial,
    JSON.stringify(classRefBoundary));

  // ---- species, subclasses, feats and backgrounds ----
  check("Tome of Heroes Hunt Domain omits the protected setting name from the live catalog", await p.evaluate(() => { const hunt = hbBook("subclass").find(x => x.id === "book-toh_hunt-domain"); return hunt?.desc.includes("forested lands") && !/\bMidgard\b/i.test(hunt.desc); }));
  const op = await p.evaluate(X_OPT => {
    const out = {};
    out.races14 = raceList("2014").includes("Catfolk"); out.races24 = raceList("2024").includes("Catfolk");
    out.src = PC_RACES["2014"].Catfolk && PC_RACES["2014"].Catfolk.src;
    const r14 = raceInfo("2014", "Catfolk", "Malkin"), r24 = raceInfo("2024", "Catfolk", "Malkin");
    out.asi14 = JSON.stringify(r14.asi); out.asi24 = JSON.stringify(r24.asi); out.speed = r14.speed; out.skills = r14.skills;
    const c = pcEnsure(generateCharacter({ seed: "BK1", name: "Kit", race: "Catfolk", sub: "Malkin", cls: "Warlock", subclass: "Ancient Dragons", level: 6, ed: "2014" }));
    out.char = { race: c.race, sub: c.sub, subclass: c.subclass, feats: (c.feats || []).map(f => f.f), prof: c.skills || c.prof };
    out.mien = featDesc("Draconic Mien", c).slice(0, 40);
    out.spellList = featDesc("Expanded Spell List (Ancient Dragons)", c).length > 50;
    out.subs = subclassList("2014", "Warlock").filter(x => x[3]).length; out.subs24 = subclassList("2024", "Wizard").some(x => x[0] === "Abjurationist");
    out.subs14Abj = subclassList("2014", "Wizard").some(x => x[0] === "Abjurationist");
    out.randomRace = out.randomSub = 0;
    for (let i = 0; i < 300; i++) { const g = generateCharacter({ seed: "RND" + i, name: "R", level: 5, ed: i % 2 ? "2014" : "2024" }); if (PC_RACES[g.ed || "2014"][g.race] && PC_RACES[g.ed || "2014"][g.race].src) out.randomRace++; if (subclassList(g.ed || "2014", g.cls).some(x => x[0] === g.subclass && x[3])) out.randomSub++; if (HB_BG[g.bg]) out.randomRace++; }
    const F = featList("2014").find(x => x[0] === "Diehard"), F24 = featList("2024").find(x => x[0] === "Diehard");
    out.feat = F && { ab: F[1], req: F[2], hb: F[5], src: F[6] }; out.feat24 = !!F24;
    out.bg = bgList("2014").includes("Court Servant") && bgList("2024").includes("Court Servant");
    out.bgSkills = (bgInfo("2014", "Court Servant") || {}).sk;
    const d = pcEnsure(generateCharacter({ seed: "BK2", name: "Dar", race: "Darakhul", sub: "Drow Heritage", cls: "Fighter", level: 3, ed: "2014" }));
    out.darakhulRes = JSON.stringify(hbEffects("2014", "Darakhul", "Drow Heritage", d.bg, "Fighter", null, 3, []).filter(e => e.t === "res"));
    out.hbTab = hbOf("species").length + hbOf("subclass").length + hbOf("feat").length + hbOf("background").length;
    // a trait several book species share shows the character's own species' text
    const trait = (sp, n) => { const x = X_OPT.find(y => y.kind === "species" && y.name === sp); return x.traits.find(t => t.n === n).d; };
    const cat = pcEnsure(generateCharacter({ seed: "BK3", name: "Cat", race: "Catfolk", cls: "Fighter", level: 1, ed: "2014" }));
    const als = pcEnsure(generateCharacter({ seed: "BK4", name: "Als", race: "Alseid", cls: "Fighter", level: 1, ed: "2014" }));
    out.dvCat = featDesc("Darkvision", cat) === trait("Catfolk", "Darkvision"); out.dvAls = featDesc("Darkvision", als) === trait("Alseid", "Darkvision");
    // a campaign's homebrew feature keeps its own text when a book feature has the same name
    const keep0 = HB.list; hbSet([{ id: "hbF", kind: "subclass", name: "Our Path", cls: "Barbarian", ed: "both", desc: "", features: [{ l: 3, n: "Draconic Mien", d: "Our own text.", fx: [] }] }]);
    out.ownText = HB_DESC["Draconic Mien"]; hbSet(keep0);
    // a campaign's own homebrew of the same name wins over the book's
    const keep = HB.list; hbSet([{ id: "hbX", kind: "species", name: "Catfolk", ed: "both", desc: "Ours", speed: 50, traits: [], subs: [] }]);
    out.override = PC_RACES["2014"].Catfolk.speed; hbSet(keep); out.back = PC_RACES["2014"].Catfolk.speed;
    return out;
  }, X.opt);
  check("species: a shared trait name shows the character's own species' text", op.dvCat && op.dvAls, JSON.stringify([op.dvCat, op.dvAls]));
  check("a campaign's homebrew feature keeps its text when a book feature has its name", op.ownText === "Our own text.", op.ownText);
  check("species: book species are offered in both editions", op.races14 && op.races24 && op.src === "toh", JSON.stringify(op));
  check("species: 2014 ability bonuses include the subrace's; 2024 has none", op.asi14 === JSON.stringify({ dex: 2, int: 1 }) && op.asi24 === "{}", op.asi14 + " " + op.asi24);
  check("species: skills from traits", ["Perception", "Stealth"].every(k => op.skills.includes(k)), JSON.stringify(op.skills));
  check("species: a character can be made with one", op.char.race === "Catfolk" && op.char.sub === "Malkin", JSON.stringify(op.char));
  check("species: trait resistances reach the sheet", /necrotic/.test(op.darakhulRes), op.darakhulRes);
  check("subclasses: book subclasses join the class's list", op.subs >= 8 && op.subs24 && !op.subs14Abj, JSON.stringify([op.subs, op.subs24, op.subs14Abj]));
  check("subclasses: a character gets the features by level, with their text", op.char.subclass === "Ancient Dragons" && op.char.feats.includes("Draconic Mien") && !op.char.feats.includes("Ascended Blessing") && op.mien.length > 20 && op.spellList, JSON.stringify(op.char.feats));
  check("random characters never pick a book species, subclass or background", op.randomRace === 0 && op.randomSub === 0, JSON.stringify([op.randomRace, op.randomSub]));
  check("feats: book feats are listed with their book, not as homebrew", op.feat && op.feat.src === "toh" && op.feat.hb === false && op.feat.req === "con13" && op.feat.ab === "con" && op.feat24, JSON.stringify(op.feat));
  check("backgrounds: book backgrounds are offered with their skills", op.bg && JSON.stringify(op.bgSkills || []).includes("History"), JSON.stringify(op.bgSkills));
  check("the Homebrew tab doesn't list book entries", op.hbTab === 0, String(op.hbTab));
  check("a campaign's own homebrew of the same name wins", op.override === 50 && op.back === 30, JSON.stringify([op.override, op.back]));

  // ---- monsters ----
  await p.goto(URL + "#monsters"); await p.waitForTimeout(400);
  await p.evaluate(() => { const r = $('input[name="monMode"][value="srd"]'); if (r) { r.checked = true; r.dispatchEvent(new Event("change", { bubbles: true })); } });
  await p.waitForFunction(() => extraMonstersReady && $("#bsBook").options.length > 1).catch(err => {
    throw new Error([...errs, err.message].join("\n"), { cause: err });
  });
  const mon = await p.evaluate(() => {
    bsLoad();
    const f = BS.data["2014"].find(m => m.src === "tob2");
    return { n14: BS.data["2014"].length, n24: BS.data["2024"].length, first: bsFind("2014-0").n, first24: bsFind("2024-0").n,
      books: [...$("#bsBook").options].map(o => o.value), tob2: f && f.n, envs: [...$("#bsEnv").options].length };
  });
  const archiveMonCount = ed => archiveMonsters.filter(m => m.ed === ed).length;
  check("monsters: open-book extras join both editions, and archive monsters join only their printing edition",
    mon.n14 === SRD.mon["2014"].length + X.mon.length + archiveMonCount("2014") &&
    mon.n24 === SRD.mon["2024"].length + X.mon.length + archiveMonCount("2024"), JSON.stringify(mon));
  check("monsters: the SRD monsters keep their ids", mon.first === SRD.mon["2014"][0].n && mon.first24 === SRD.mon["2024"][0].n);
  check("monsters: Book filter lists the Tomes of Beasts", ["tob-2023", "tob2", "tob3", "ccdx", "bfrd", "srd"].every(b => mon.books.includes(b)), mon.books.join());
  await p.selectOption("#bsBook", "tob3"); await p.waitForTimeout(400);
  /* the list draws its rows as they come into view, so the groups' own lists are counted, not the drawn rows */
  const mf = await p.evaluate(() => ({ n: bsFiltered().length, all: bsFiltered().every(m => m.src === "tob3"), rows: BS.groups.flat().length, tags: $$("#bsList .tag.book").length }));
  check("monsters: Book filter shows only that book", mf.all && mf.n === X.mon.filter(m => m.src === "tob3").length && mf.rows === mf.n, JSON.stringify(mf));
  const tob3 = X.mon.find(m => m.src === "tob3").n;
  await p.fill("#bsQ", tob3); await p.waitForTimeout(400);
  await p.locator("#bsList .sp-head[data-bs=toggle]").first().click(); await p.waitForTimeout(200);
  const sb = await p.evaluate(() => ({ name: ($("#bsList .sb-name") || {}).textContent, line: ($("#bsList .book-line") || {}).textContent || "" }));
  check("monsters: an extra monster's stat block opens with its book", !!sb.name && /Tome of Beasts 3/.test(sb.line), JSON.stringify(sb));
  await p.click("#bsReset"); await p.waitForTimeout(200);
  check("monsters: Clear filters clears Book", await p.evaluate(() => $("#bsBook").value === ""));

  // ---- random encounters use them ----
  const rnd = await p.evaluate(() => {
    RAND_MON = null; const L = randMonsters(), per = {};
    RAND_ENVS.forEach(([k]) => per[k] = L.filter(m => m.env.includes(k)).length);
    let extra = 0, n = 0;
    RAND_ENVS.forEach(([k]) => { for (let i = 0; i < 20; i++) { const r = randomEncounter(makeRng("t", k, i), k, 1 + (i % 15), 4, "medium"); if (r) { n++; if ((randMonster(r.groups[0].stat) || {}).src) extra++; } } });
    return { total: L.length, x: L.filter(m => m.src).length, per, extra, n };
  });
  check("random encounters: the extra monsters can be rolled", rnd.x > 1500 && rnd.extra > rnd.n / 3, JSON.stringify({ x: rnd.x, extra: rnd.extra, n: rnd.n }));
  check("random encounters: every place has at least 25 monsters", Object.values(rnd.per).every(v => v >= 25), JSON.stringify(rnd.per));

  // ---- items ----
  await p.goto(URL + "#items"); await p.waitForTimeout(400);
  const it = await p.evaluate(() => {
    itLoad();
    const a = itFind("2014-vom_aberrant-agreement"), b = itFind("2024-vom_aberrant-agreement");
    return { a: a && { n: a.n, src: a.src, r: a.r, c: a.c }, b: b && b.n, m0: itFind("2014-m0").n, books: [...$("#itBook").options].map(o => o.value),
      hoard: (() => { let x = 0, n = 0; for (let i = 0; i < 100; i++) hoardRoll(2, "S" + i, "2024").items.forEach(y => { n++; if (y.src || /vom_/.test(y.ref || y.id || "")) x++; }); return { x, n }; })(),
      shop: (() => { let x = 0, n = 0; for (let i = 0; i < 30; i++) { const S = shopMake({ type: "magic", size: "city", level: 8, seed: "S" + i, ed: "2014" }); (S.stock || S.items || []).forEach(y => { n++; const r = itFind(y.ref || y.id || ""); if (r && r.src) x++; }); } return { x, n }; })() };
  });
  check("items: Vault of Magic items have fixed ids in both editions", it.a && it.a.n === "Aberrant Agreement" && it.a.src === "vom" && it.b === "Aberrant Agreement", JSON.stringify(it.a));
  check("items: the SRD items keep their ids", it.m0 === SRD.it["2014"].mi[0].n);
  check("items: extra items are priced by rarity", /gp/.test(it.a.c), it.a.c);
  check("items: Book filter lists Vault of Magic", it.books.includes("vom") && it.books.includes("srd"), it.books.join());
  check("hoards: can hold Vault of Magic items", it.hoard.x > 0 && it.hoard.x < it.hoard.n, JSON.stringify(it.hoard));
  check("shops: magic shops can stock Vault of Magic items", it.shop.x > 0, JSON.stringify(it.shop));
  // a shop made from a seed before the extra books keeps its name, keeper, manner, gear and prices; only magic items can change
  const old = await p.evaluate(() => {
    const S = shopMake({ type: "magic", size: "city", level: 12, seed: "OLD1", ed: "2014" }), srd = IT.data["2014"].filter(x => !x.src);
    const keep = IT.data["2014"]; IT.data["2014"] = srd; const T = shopMake({ type: "magic", size: "city", level: 12, seed: "OLD1", ed: "2014" }); IT.data["2014"] = keep;
    const sig = x => [x.name, x.keeper, x.mood, x.stock.filter(y => y.kind === "gear").map(y => y.id + ":" + y.gp + ":" + y.qty).join()].join("|");
    return { same: sig(S) === sig(T), n: S.stock.filter(y => y.kind === "magic").length === T.stock.filter(y => y.kind === "magic").length, a: sig(S).slice(0, 120), b: sig(T).slice(0, 120) };
  });
  check("shops: an old seed keeps its name, keeper, manner, gear and prices", old.same && old.n, JSON.stringify(old));
  await p.click("#itFiltersBtn").catch(() => { });
  await p.selectOption("#itBook", "vom"); await p.waitForTimeout(300);
  const itf = await p.evaluate(() => ({ n: itFiltered().length, all: itFiltered().every(x => x.src === "vom"), badge: $("#itFiltersBtn").textContent }));
  check("items: Book filter shows only that book", itf.all && itf.n === X.it.length, JSON.stringify(itf));
  check("items: the filter count includes Book", /1 on/.test(itf.badge), itf.badge);

  // ---- credits page ----
  await p.goto(URL + "credits.html");
  const cr = await p.evaluate(() => ({ items: [...document.querySelectorAll("li")].map(li=>li.textContent.trim()), text: document.body.textContent }));
  const expectedNotices = [...new Set(Object.values({...archiveItemBooks,...archiveOptionBooks,...X.books}).map(b=>b.lic==="reference"
    ? b.name+" by "+b.by+". Entry details"
    : b.name+" "+(b.authors ? "by "+b.authors+" · " : "")+b.by+(b.year ? ", "+b.year : "")+". "))];
  const missing = expectedNotices.filter(n=>cr.items.filter(i=>i.startsWith(n)).length!==1);
  check("credits: every distinct source notice is listed exactly once",
    cr.items.length === expectedNotices.length && !missing.length, JSON.stringify({listed:cr.items.length,expected:expectedNotices.length,missing}));
  check("credits: the OGL and its copyright notices are there", /OPEN GAME LICENSE|Open Game License/.test(cr.text) && /15\. COPYRIGHT NOTICE/.test(cr.text) && /Tome of Beasts 2\. Copyright 2020/.test(cr.text));
  check("credits: Tome of Heroes subclass rules are expressly designated, not the whole book", /Tome of Heroes also includes the displayed open-licensed subclass rules/.test(cr.text) && /Publisher-reserved material[\s\S]*outside this designation/.test(cr.text) && /Tome of Heroes\. Copyright 2022 Open Design LLC/.test(cr.text));
  check("credits: Creative Commons books are credited", /Black Flag SRD[\s\S]*Creative Commons Attribution 4\.0/.test(cr.text) && /Spells That Don't Suck/.test(cr.text));

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

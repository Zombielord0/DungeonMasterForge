// C5 (issue #34): book spells promoted from a short summary to full rules in the Forge's own words, with book and page.
// Run with:  npm run test:c5-spells   (offline mode, its own static server for public/)
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "data", "recovered-content.json"), "utf8"));
/* each book's name as the Forge shows it */
const BOOK = { "phb-2014": "Player.s Handbook \\(2014\\)", xge: "Xanathar(?:.|&#39;)s Guide to Everything", tce: "Tasha(?:.|&#39;)s Cauldron of Everything", ftd: "Fizban(?:.|&#39;)s Treasury of Dragons", scc: "Strixhaven: A Curriculum of Chaos", scag: "Sword Coast Adventurer(?:.|&#39;)s Guide", "phb-2024": "Player(?:.|&#39;)s Handbook \\(2024\\)", ggr: "Guildmasters(?:.|&#39;) Guide to Ravnica", hof: "Heroes of Faer(?:û|&#251;|u)n", au: "Arcana Unleashed", efota: "Eberron: Forge of the Artificer" };
const promoted = manifest.entries.filter(e => e.kind === "Spell" && /^c5:spell:/.test(e.stableId)).map(e => ({ n: e.name, src: e.src, ed: e.ed, page: e.payload.page, l: e.payload.l, c: e.payload.c, re: BOOK[e.src] }));

(async () => {
  check("C5 promotes the twelve 2014 Player's Handbook spells, the 93 Xanathar's Guide spells 20 Tasha's Cauldron spells, the Fizban's (7), Strixhaven (5) and Sword Coast (4) spells, Encode Thoughts (Ravnica, every casting class by the owner's choice), and the summary-only 2024 spells: Player's Handbook 27, Heroes of Faerûn 19, Arcana Unleashed 33, Forge of the Artificer 1", promoted.filter(x => x.src === "phb-2014").length === 12 && promoted.filter(x => x.src === "xge").length === 93 && promoted.filter(x => x.src === "tce").length === 20 && promoted.filter(x => x.src === "ftd").length === 7 && promoted.filter(x => x.src === "scc").length === 5 && promoted.filter(x => x.src === "scag").length === 4 && promoted.filter(x => x.src === "phb-2024").length === 27 && promoted.filter(x => x.src === "ggr").length === 1 && promoted.filter(x => x.src === "hof").length === 19 && promoted.filter(x => x.src === "au").length === 33 && promoted.filter(x => x.src === "efota").length === 1, String(promoted.length));
  check("every promoted book has its name pattern here", promoted.every(x => BOOK[x.src]));
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const URL = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block", reducedMotion: "reduce" });
  await ctx.addInitScript(() => { localStorage.setItem("dmforge.offline", "1"); localStorage.setItem("dmforge.newsSeen", "9999"); });
  const errs = [], p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL + "#roster"); await p.waitForTimeout(500);

  const rows = await p.evaluate(list => { spLoad(); return list.map(x => {
    const hits = SP.data[x.ed].filter(s => s.n === x.n && s.src === x.src);
    const s = hits[0] || {};
    return { n: x.n, hits: hits.length, complete: hits.length === 1 && !spellRulesIncomplete(s), recovery: /^c5:spell:/.test(s.recoveryId || ""),
      page: s.page === x.page, level: s.l === x.l, classes: JSON.stringify((s.c || []).filter(k => k !== "Artificer")) === JSON.stringify(x.c.filter(k => k !== "Artificer")), /* spLoad adds the Artificer list by name */
      line: bookLine(s), src: x.src, other: (SP.data[x.ed === "2014" ? "2024" : "2014"] || []).some(o => o.n === x.n && o.src === x.src && o.recoveryId) };
  }); }, promoted);
  const bad = k => rows.filter(r => !r[k]).map(r => r.n);
  check("each promoted printing is one playable row in its own edition", !bad("complete").length && rows.every(r => r.hits === 1), JSON.stringify(bad("complete")));
  check("each keeps its C5 recovery ID, book page, level and printed class list", ["recovery", "page", "level", "classes"].every(k => !bad(k).length), JSON.stringify(rows.filter(r => !(r.recovery && r.page && r.level && r.classes))));
  check("the source line names the book and page and says full rules, not a summary",
    rows.every(r => new RegExp(BOOK[r.src]).test(r.line) && /p\. \d+/.test(r.line) && /Full rules in the Forge's own words/.test(r.line) && !/Rules summary/.test(r.line)), JSON.stringify(rows.filter(r => !(new RegExp(BOOK[r.src]).test(r.line) && /Full rules in the Forge's own words/.test(r.line))).map(r => r.line).slice(0, 2)));
  check("no promoted 2014 printing leaks into the 2024 list as a playable row", rows.every(r => !r.other));

  const druid = await p.evaluate(() => {
    const c = pcEnsure(generateCharacter({ seed: "C5-DRUID", name: "Moss", cls: "Druid", level: 15, ed: "2014" }));
    const pool = pcSpellPool(c, "2014");
    const thorn = pool.find(s => s.n === "Thorn Whip" && s.src === "phb-2014"), tsunami = pool.find(s => s.n === "Tsunami" && s.src === "phb-2014");
    const wrong = pool.filter(s => s.src === "phb-2014" && ["Arcane Gate", "Telepathy", "Power Word Heal", "Circle of Power"].includes(s.n)).map(s => s.n);
    c.prepared = [{ n: thorn.n, l: thorn.l, ed: "2014", catalogKey: spellCatalogKey(thorn) }];
    PCS.roster.push(c); pcPersist();
    return { thorn: !!thorn, tsunami: !!tsunami, wrong, blocked: spellCastBlocked(c, thorn, "2014"), key: c.prepared[0].catalogKey, id: c.id };
  });
  check("a 2014 Druid can choose Thorn Whip and Tsunami", druid.thorn && druid.tsunami, JSON.stringify(druid));
  check("a 2014 Druid isn't offered other classes' spells from the pilot", !druid.wrong.length, JSON.stringify(druid.wrong));
  check("a prepared Thorn Whip can be cast", druid.blocked === false);

  await p.reload(); await p.waitForTimeout(500);
  const after = await p.evaluate(({ id, key }) => { const c = PCS.roster.find(x => x.id === id); const sp = c && spellByCatalogKey("2014", key); return { found: !!sp, src: sp?.src, blocked: sp ? spellCastBlocked(c, sp, "2014") : null }; }, druid);
  check("after a reload, the saved Thorn Whip still points at the Player's Handbook printing and casts", after.found && after.src === "phb-2014" && after.blocked === false, JSON.stringify(after));

  const wiz = await p.evaluate(() => {
    const c = pcEnsure(generateCharacter({ seed: "C5-WIZ", name: "Ilse", cls: "Wizard", level: 17, ed: "2014" }));
    const pool = pcSpellPool(c, "2014").filter(s => s.src === "phb-2014").map(s => s.n);
    return ["Arcane Gate", "Blade Ward", "Cloud of Daggers", "Feign Death", "Phantasmal Force", "Telepathy"].filter(n => !pool.includes(n));
  });
  check("a 2014 Wizard can choose the pilot's wizard spells", !wiz.length, JSON.stringify(wiz));
  /* the 2024 Player's Handbook spells were summaries in data/spells.json; now a 2024 Paladin can prepare and cast them */
  const pal = await p.evaluate(() => {
    const c = pcEnsure(generateCharacter({ seed: "C5-PAL", name: "Bren", cls: "Paladin", level: 9, ed: "2024" }));
    const pool = pcSpellPool(c, "2024"), ws = pool.find(s => s.n === "Wrathful Smite" && s.src === "phb-2024");
    const missing = ["Wrathful Smite", "Compelled Duel", "Blinding Smite", "Crusader's Mantle", "Aura of Vitality"].filter(n => !pool.some(s => s.n === n && s.src === "phb-2024"));
    if (ws) c.prepared = [{ n: ws.n, l: ws.l, ed: "2024", catalogKey: spellCatalogKey(ws) }];
    return { missing, blocked: ws ? spellCastBlocked(c, ws, "2024") : null };
  });
  check("a 2024 Paladin can choose and cast the 2024 Player's Handbook smites and auras", !pal.missing.length && pal.blocked === false, JSON.stringify(pal));

  /* C5 rules (2026-12-08): every condition has its full rules in each rule set, in the Compendium and on the sheet */
  const conds = await p.evaluate(async () => {
    const out = {};
    for (const ed of ["2014", "2024"]) {
      const { rows } = await compendiumMatches({ ed, type: "Other rules" });
      const names = rows.filter(r => r.group === "Rules glossary" && / \[Condition\]$/.test(r.name)).map(r => r.name);
      const c = pcEnsure(generateCharacter({ seed: "C5-COND-" + ed, cls: "Fighter", level: 3, ed }));
      c.conds = { grappled: true, invisible: true }; c.exh = 1;
      out[ed] = { names: names.length, missing: CONDS.map(([k]) => k).concat("exhaustion").filter(k => !conditionRule(ed, k)), sheet: rcStatusHTML(c) };
    }
    return out;
  });
  check("all 15 conditions are in the Compendium's rules glossary for both rule sets", conds["2014"].names === 15 && conds["2024"].names === 15, JSON.stringify([conds["2014"].names, conds["2024"].names]));
  check("the sheet has full rules for every condition the bar offers, in both rule sets", !conds["2014"].missing.length && !conds["2024"].missing.length, JSON.stringify([conds["2014"].missing, conds["2024"].missing]));
  check("a 2014 sheet shows the SRD 5.1 rules for an active condition and exhaustion",
    /can&#39;t benefit from any bonus to its speed|can't benefit from any bonus to its speed/.test(conds["2014"].sheet) && /SRD 5\.1, Appendix PH-A/.test(conds["2014"].sheet) && /Exhaustion is measured in six levels/.test(conds["2014"].sheet));
  check("a 2024 sheet shows the 2024 rules instead (Grappled: disadvantage against others; dragged by the grappler)",
    /tack rolls against any target other than the grappler/.test(conds["2024"].sheet.replace(/-\n/g, "")) && /SRD 5\.2\.1 rules glossary/.test(conds["2024"].sheet) && !/bonus to its speed/.test(conds["2024"].sheet));

  const links = await p.evaluate(() => { spLoad();
    const ws = SP.data["2024"].find(s => s.n === "Wrathful Smite" && s.src === "phb-2024"), hp = SP.data["2014"].find(s => s.n === "Hold Person" && !s.src), fb = SP.data["2014"].find(s => s.n === "Fireball" && !s.src);
    return { ws: spDetail(ws, { edition: "2024" }), hp: spDetail(hp, { edition: "2014" }), fb: spDetail(fb, { edition: "2014" }) }; });
  check("a spell's Rules link the conditions it names to their full rules in its own rule set",
    /Conditions named here \(2024 rules\)/.test(links.ws) && /<summary>Frightened<\/summary>/.test(links.ws) && /SRD 5\.2\.1 rules glossary/.test(links.ws) &&
    /<summary>Paralyzed<\/summary>/.test(links.hp) && /SRD 5\.1, Appendix PH-A/.test(links.hp) && !/Conditions named here/.test(links.fb));

  /* the 2014 rules glossary beyond the conditions (C5, 2026-12-08): SRD 5.1's rules chapters, one entry per heading, with section and pages */
  const gl = await p.evaluate(async () => {
    const { rows } = await compendiumMatches({ query: "Opportunity Attacks", ed: "2014", type: "Other rules" });
    const row = rows.find(r => r.name === "Opportunity Attacks" && r.group === "Rules glossary");
    if (!row) return null;
    row.open(document.body); const d = document.querySelector("dialog[open]"), html = d ? d.innerHTML : ""; document.querySelectorAll("dialog[open]").forEach(x => x.close());
    const dash = (await compendiumMatches({ query: "Dash", ed: "2014", type: "Other rules" })).rows.some(r => r.name === "Dash [Action]");
    const in2024 = (await compendiumMatches({ query: "Opportunity Attacks", ed: "2024", type: "Other rules" })).rows.map(r => r.name);
    return { html, dash, in2024 };
  });
  check("the 2014 Compendium has SRD 5.1's rules as glossary entries with their section and pages, separate from the 2024 glossary",
    !!gl && /SRD 5\.1 · 2014 rules · pp\. 94–96 · Full rules \(Combat: Making an Attack\)/.test(gl.html) && /use your reaction to make one melee attack against the provoking creature/.test(gl.html) &&
    gl.dash && gl.in2024.includes("Opportunity Attacks") && !/provoking creature/.test(JSON.stringify(gl.in2024)), JSON.stringify(gl && { dash: gl.dash, in2024: gl.in2024, head: gl.html.slice(0, 200) }));

  /* rule links from class, subclass and feat text (C5, 2026-12-08) */
  const more = await p.evaluate(async () => {
    const html = d => d ? d.innerHTML : "";
    const close = () => document.querySelectorAll("dialog[open]").forEach(d => d.close());
    const { rows } = await compendiumMatches({ query: "Grappler", ed: "2024", type: "Feat" });
    rows.find(r => r.name === "Grappler").open(document.body);
    const feat = html(document.querySelector("dialog[open]")); close();
    openProgression("2014", "class", "Monk", "", document.body);
    const monk = html(document.querySelector("dialog[open]")); close();
    openProgression("2014", "class", "Wizard", "", document.body);
    const wiz = html(document.querySelector("dialog[open]")); close();
    const full = Object.keys(FEAT_FULL).find(f => /\bfrightened\b/i.test(FEAT_FULL[f]));
    const li = featLi(full, "", { ed: "2014", rules: "2014", feats: [], traits: [] });
    return { feat, monk, wiz, full, li };
  });
  check("a feat's Rules link the conditions it names (2024 Grappler → Grappled)",
    /Conditions named here \(2024 rules\)/.test(more.feat) && /<summary>Grappled<\/summary>/.test(more.feat), more.feat.slice(0, 300));
  check("a class progression links the conditions its features name (2014 Monk → Stunned), and a class naming none has no list",
    /Conditions named here \(2014 rules\)/.test(more.monk) && /<summary>Stunned<\/summary>/.test(more.monk) && /SRD 5\.1, Appendix PH-A/.test(more.monk) && !/Conditions named here/.test(more.wiz));
  check("a sheet feature's full description links the conditions it names", !!more.full && /cond-links/.test(more.li) && /<summary>Frightened<\/summary>/.test(more.li), more.full);

  /* prerequisites (C5, 2026-12-08): every 2024 General feat says it needs level 4, which the Feats tab and level up already enforce */
  const req = await p.evaluate(() => {
    const t = (ed, n) => featReqText(featList(ed).find(F => F[0] === n && !F[6]));
    return { chef: t("2024", "Chef"), grappler: t("2024", "Grappler"), war: t("2024", "War Caster"), war14: t("2014", "War Caster"), alert: t("2024", "Alert"),
      missing: featList("2024").filter(F => F[4] === "g" && !F[5] && !/^Level 4\b/.test(featReqText(F)) && !/Ravenloft/.test(featReqText(F))).map(F => F[0]) };
  });
  check("2024 General feats list Level 4 with the rest of their prerequisite; Origin feats and 2014 feats don't",
    req.chef === "Level 4" && req.grappler === "Level 4 · STR 13+ or DEX 13+" && req.war === "Level 4 · Spellcasting or Pact Magic" && req.war14 === "Spellcasting" && req.alert === "" && !req.missing.length, JSON.stringify(req));

  /* the owner's two-tab rule: the full Rules with book and page, and an Overview (what it does or looks like, in plain words). For spells, Rules opens first (owner, 2026-12-07) */
  const tabs = await p.evaluate(async list => {
    const out = [];
    for (const x of list) {
      const { rows } = await compendiumMatches({ query: x.n, ed: x.ed, type: "Spell" });
      const row = rows.find(r => r.name === x.n && new RegExp(x.re).test(r.source) && r.group !== "Book reference");
      if (!row) { out.push({ n: x.n, row: false }); continue; }
      row.open(document.body);
      const d = document.querySelector("#characterReference"), t = [...d.querySelectorAll('[role="tab"]')];
      const panels = t.map(b => document.getElementById(b.getAttribute("aria-controls")));
      out.push({ n: x.n, re: x.re, row: true, labels: t.map(b => b.textContent), rulesOpen: t[0]?.getAttribute("aria-selected") === "true" && t[1]?.getAttribute("aria-selected") === "false" && !panels[0]?.hidden && !!panels[1]?.hidden,
        overview: panels[1]?.textContent || "", rules: panels[0]?.textContent || "", refs: rows.filter(r => r.name === x.n && r.group === "Book reference" && new RegExp(x.re).test(r.source)).length });
      d.close();
    }
    return out;
  }, promoted);
  const tabBad = tabs.filter(t => !t.row || JSON.stringify(t.labels) !== '["Rules","Overview"]' || !t.rulesOpen || t.overview.length < 60 || /\d+d\d+/.test(t.overview) ||
    !new RegExp(t.re + ", p\\. \\d+").test(t.overview) || !/Full rules in the Forge's own words/.test(t.rules) || t.refs);
  check("each opens in the Compendium on its Rules tab (full rules, book and page), with Overview as the second tab (no duplicate book-reference row)", !tabBad.length, JSON.stringify(tabBad).slice(0, 600));

  /* an Overview says what this spell does in plain words; it must not borrow other spells as examples (review, 2026-12-07) */
  const borrowed = await p.evaluate(list => { spLoad();
    const names = [...new Set(["2014", "2024"].flatMap(ed => SP.data[ed].map(s => s.n)))].filter(n => n.length >= 7);
    return list.flatMap(x => { const o = c5SpellBookOverview(x.ed, SP.data[x.ed].find(s => s.n === x.n && s.src === x.src)) || {};
      const text = [o.intro, o.detail, o.context].join(" ").toLowerCase();
      return names.filter(n => !x.n.includes(n) && new RegExp("\\b" + n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(text)).map(n => x.n + " mentions " + n); }); }, promoted);
  check("no Overview names another spell", !borrowed.length, JSON.stringify(borrowed));
  /* nor give advice or invent uses (review, 2026-12-07): it says what the spell looks like or does */
  const advice = await p.evaluate(list => list.flatMap(x => { const o = c5SpellBookOverview(x.ed, SP.data[x.ed].find(s => s.n === x.n && s.src === x.src)) || {};
    const m = [o.intro, o.detail, o.context].join(" ").match(/\b(handy|works best|pairs well|best saved|especially|for when|useful|good for|ideal|great for|is best|a good|tactic\w*|try to|should)\b/gi);
    return m ? [x.n + ": " + m.join(", ")] : []; }), promoted);
  check("no Overview gives advice or tactics", !advice.length, JSON.stringify(advice));

  /* QA 2026-12-09: the 2014 glossary's pipe tables are real tables, and "prone to error" isn't the Prone condition */
  const tb = await p.evaluate(() => { const ex = srdTextHTML(conditionRule("2014", "exhaustion").text), d = document.createElement("div"); d.innerHTML = ex;
    const th = [...d.querySelectorAll("th")].map(x => x.textContent), rows = d.querySelectorAll("tbody tr").length;
    return { th, rows, pipes: d.textContent.includes("|"), links: (conditionLinksHTML("2014", "They are prone to error.").match(/<summary>/g) || []).length, real: (conditionLinksHTML("2014", "The target falls prone.").match(/<summary>/g) || []).length }; });
  check("the Exhaustion table is a real table with six rows and no pipes", tb.th.join() === "Level,Effect" && tb.rows === 6 && !tb.pipes, JSON.stringify(tb));
  check("\"prone to error\" doesn't link the Prone condition, \"falls prone\" does", tb.links === 0 && tb.real === 1, JSON.stringify(tb));
  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll C5 spell checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

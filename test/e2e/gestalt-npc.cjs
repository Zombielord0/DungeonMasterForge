// Gestalt NPCs and villains (Phase 14, PDF §15): the monster builder's Gestalt card, class abilities on a stat block,
// shared pools, the recommended CR, legendary and lair options, boss phases in Run It, and monster files.
// Run with:  npm run test:gestalt-npc
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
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
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block", acceptDownloads: true });
    await ctx.addInitScript(() => { localStorage.setItem("dmforge.offline", "1"); window.__toasts = []; });
    const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto(URL + "#monsters"); await p.waitForFunction(() => typeof gnApply === "function" && typeof mbCompile === "function");
    await p.evaluate(() => { const t = window.toast; window.toast = m => { window.__toasts.push(String(m)); return t(m); }; });
    await p.click('label.opt:has(input[name="monMode"][value="build"])'); await p.waitForTimeout(300);
    const sb = () => p.evaluate(() => document.querySelector("#mbPreview").textContent);

    // a plain monster of its own first: a CR 5 humanoid with a Claw attack the template must never touch
    await p.fill("#mbName", "Night Knife");
    await p.evaluate(() => { MB.f.cr = 5; MB.f.scores = [10, 18, 14, 12, 14, 10]; MB.f.hdN = 12; MB.f.hdD = 8; MB.f.actions = [{ n: "Claw", t: "Melee Attack Roll: +7, reach 5 ft. Hit: 11 (2d6 + 4) slashing damage." }]; mbFillForm(); });

    // 14.1 the optional card
    check("14.1 the builder has an optional Gestalt villain card, off by default", await p.evaluate(() => !!document.querySelector('#mbGestalt [data-gn="on"]') && !document.querySelector('#mbGestalt [data-gn="a"]') && !MB.f.gestalt));
    await p.check('#mbGestalt [data-gn="on"]');
    check("…ticking it shows two class choices, a class level and the pool choice", await p.evaluate(() => ["a", "b", "lv", "pool"].every(k => document.querySelector(`#mbGestalt [data-gn="${k}"]`))));

    // 14.2 two class inspirations: never the same class twice
    await p.selectOption('#mbGestalt [data-gn="a"]', "Rogue");
    const bOpts = await p.evaluate(() => [...document.querySelectorAll('#mbGestalt [data-gn="b"] option')].map(o => o.value));
    check("14.2 Class B can't be the class already picked for A", !bOpts.includes("Rogue") && bOpts.includes("Monk"), bOpts.join());
    await p.selectOption('#mbGestalt [data-gn="b"]', "Monk");
    await p.selectOption('#mbGestalt [data-gn="lv"]', "7");
    const offer = await p.evaluate(() => [...document.querySelectorAll("#mbGestalt [data-gnpick]")].map(x => x.dataset.gnpick));
    check("14.3 the abilities on offer are both classes' at level 7, Extra Attack and Evasion once each", ["Rogue:sneak", "Rogue:cunning", "Rogue:dodge", "Monk:flurry", "Monk:stun", "Monk:deflect", "any:multiattack", "any:evasion", "Rogue:slip", "Monk:ripple"].every(x => offer.includes(x)) && offer.filter(x => /evasion/.test(x)).length === 1 && !offer.includes("Wizard:bolt"), offer.join());

    // 14.3 add some to the stat block; numbers from this creature's scores and PB (+3 at CR 5)
    const cr0 = await p.evaluate(() => crOffense(mbCompile(MB.f)).round);
    for (const id of ["Rogue:sneak", "Rogue:cunning", "Monk:stun", "any:multiattack", "any:evasion", "Rogue:slip", "Rogue:smoke", "any:resist"]) await p.check(`#mbGestalt [data-gnpick="${id}"]`);
    await p.click("#mbGestalt [data-gnapply]"); await p.waitForTimeout(400);
    let f = await p.evaluate(() => MB.f);
    const find = (k, re) => f[k].find(x => re.test(x.n));
    check("14.3 Sneak Attack (level 7: 4d6) is a trait", /extra 14 \(4d6\) damage/.test(find("traits", /^Sneak Attack/)?.t || ""), JSON.stringify(find("traits", /^Sneak/)));
    check("…Stunning Strike's DC is 8 + PB 3 + Wisdom 2 = 13, with its uses (7/Day)", /DC 13 Constitution/.test(find("traits", /^Stunning Strike \(7\/Day\)/)?.t || ""), JSON.stringify(find("traits", /^Stunning/)));
    check("…Cunning Action is a bonus action; Multiattack (Monk 5: two attacks) an action", !!find("bonus", /^Cunning Action/) && /two weapon attacks/.test(find("actions", /^Multiattack/)?.t || ""));
    check("14.4 the monster's own Claw is still first and unchanged", f.actions[0].n === "Claw" && !f.actions[0].gx && /11 \(2d6 \+ 4\)/.test(f.actions[0].t));
    check("14.7 a legendary option (Slip Away), a lair action and Legendary Resistance (3/Day)", !!find("legend", /^Slip Away/) && !!find("lair", /^Smoke and Mirrors/) && !!find("traits", /^Legendary Resistance \(3\/Day\)/));
    const text = await sb();
    check("…the stat block preview shows them and the Gestalt line", /Gestalt\s*Rogue 7 \/ Monk 7/.test(text) && /Sneak Attack/.test(text) && /Legendary Actions/.test(text), text.slice(0, 300));

    // 14.6 CR from the final stat block: Sneak Attack's 14 a round counts
    const cr1 = await p.evaluate(() => crOffense(mbCompile(MB.f)).round);
    check("14.6 the recommended CR counts the class abilities' extra damage (+14 a round)", cr1 - cr0 >= 14, `${cr0} → ${cr1}`);

    // 14.4 an edited ability keeps the DM's words when the numbers are refreshed; an unticked one goes
    await p.evaluate(() => { const x = MB.f.traits.find(x => x.gx === "Rogue:sneak"); x.t = "My own Sneak Attack words."; });
    await p.selectOption('#mbGestalt [data-gn="lv"]', "9");
    await p.uncheck('#mbGestalt [data-gnpick="Rogue:cunning"]');
    await p.click("#mbGestalt [data-gnapply]"); await p.waitForTimeout(300);
    f = await p.evaluate(() => MB.f);
    check("14.4 the edited Sneak Attack keeps its words; Stunning Strike refreshes to level 9 (9/Day)", find("traits", /^Sneak Attack/)?.t === "My own Sneak Attack words." && !!find("traits", /^Stunning Strike \(9\/Day\)/));
    check("…unticked Cunning Action is gone; the Claw stays", !find("bonus", /^Cunning Action/) && f.actions.some(x => x.n === "Claw"));

    // 14.5 one shared pool: the larger of the two classes' daily totals (§4.6 by analogy)
    await p.selectOption('#mbGestalt [data-gn="pool"]', "shared");
    await p.click("#mbGestalt [data-gnapply]"); await p.waitForTimeout(300);
    f = await p.evaluate(() => MB.f);
    check("14.5 shared pool: Stunning Strike draws on the Gestalt Reserve (9/Day: Monk 9, Rogue 0)", !!find("traits", /^Stunning Strike \(Gestalt Reserve\)/) && !!find("traits", /^Gestalt Reserve \(9\/Day\)/), f.traits.map(x => x.n).join(" | "));
    check("…Legendary Resistance keeps its own 3/Day", !!find("traits", /^Legendary Resistance \(3\/Day\)/));

    // 14.8 a second phase at half hit points
    const hp = await p.evaluate(() => mbCompile(MB.f).hp);
    await p.click("#mbGestalt [data-gnphase]"); await p.waitForTimeout(300);
    f = await p.evaluate(() => MB.f);
    check("14.8 Add a second phase: Monk unleashed at half hit points, in Boss phases", f.phases.length === 1 && f.phases[0].hp === Math.floor(hp / 2) && /Monk/.test(f.phases[0].n) && await p.evaluate(() => document.querySelectorAll('[data-mblist="phases"] .mb-li').length === 1), JSON.stringify(f.phases));
    await p.click('[data-mbadd="phases"]'); await p.fill('[data-mbli="phases|1|n"]', "Last stand"); await p.fill('[data-mbli="phases|1|hp"]', "10"); await p.fill('[data-mbli="phases|1|t"]', "It fights to the death."); await p.waitForTimeout(400);
    check("…a phase added by hand, and both show in the stat block", /Boss Phases/.test(await sb()) && /Last stand \(at 10 hit points\)/.test(await sb()));

    // 14.9 Run It: an encounter with this monster seeds its phases into the Boss & lair kit, and they open by hit points
    const run = await p.evaluate(() => {
      const c = { id: "c-test", name: "Test", bestiary: [], encounters: [] }, entry = addCampaignCreature(c, mbCompile(MB.f), "custom");
      const e = { id: "e1", enemies: [{ id: "m1", stat: entry.name, hp: 60, max: 60 }], round: 1 };
      const kit = bossSeed(c, e, "m1"); e.bossKit = bossFresh(kit);
      const m = e.enemies[0], out = { phases: kit.phases.map(x => x.name + "@" + x.hp), legend: kit.legendaryActions.map(x => x.name) };
      m.hp = Math.floor(entry.statBlock.hp / 2); bossPhase(e); out.half = e.bossKit.state.phases.slice();
      m.hp = 9; bossPhase(e); out.low = e.bossKit.state.phases.slice();
      out.panel = /Boss phases/.test(bossPanel(c, e)) && /Triggered/.test(bossPanel(c, e));
      return out;
    });
    check("14.9 Run It's boss kit gets the monster's phases and its legendary actions", run.phases.length === 2 && run.legend.some(n => /Slip Away/.test(n)), JSON.stringify(run));
    check("…at half hit points the second phase opens, at 9 the last stand too; the panel shows them", run.half.length === 1 && run.low.length === 2 && run.panel, JSON.stringify(run));

    // 14.10 a monster file: save, then open again as a new monster in My monsters
    await p.evaluate(() => mbStore());
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#mbFileSave")]);
    const file = path.join(os.tmpdir(), "gn-" + Date.now() + ".monster.json"); await dl.saveAs(file);
    const D = JSON.parse(fs.readFileSync(file, "utf8"));
    check("14.10 ⬇ Save as file writes a Forge monster file with the Gestalt card and phases", D.app === "dmforge-monster" && D.monster.gestalt.a === "Rogue" && D.monster.phases.length === 2, dl.suggestedFilename());
    const before = await p.evaluate(() => MB.lib.length);
    await p.setInputFiles("#mbFileIn", file); await p.waitForTimeout(500);
    const back = await p.evaluate(() => ({ n: MB.lib.length, top: MB.lib[0], cur: MB.f.id }));
    check("…Open a monster file adds it to My monsters as a new monster, everything kept", back.n === before + 1 && back.top.id !== D.monster.id && back.cur === back.top.id && back.top.gestalt.lv === 9 && back.top.phases.length === 2 && back.top.traits.some(x => x.t === "My own Sneak Attack words."), JSON.stringify(back.top).slice(0, 200));
    fs.unlinkSync(file);

    // files are checked: wrong app, a bad boss kit, junk fields, and text that stays text
    const bad = await p.evaluate(() => [
      monFileRead({ app: "other", monster: {} }).error,
      monFileRead({ app: "dmforge-monster", v: 1, monster: { name: "X", bossKit: { objects: [{ id: "bad id!" }] } } }).error,
      monFileRead({ app: "dmforge-monster", v: 1, monster: { name: "" } }).error,
    ]);
    check("…a file from elsewhere, one with a broken boss kit and one without a name are refused", bad.every(x => typeof x === "string" && x.length > 5), JSON.stringify(bad));
    const odd = await p.evaluate(() => { const r = monFileRead({ app: "dmforge-monster", v: 1, monster: { id: "mm-steal", name: "<img src=x onerror=alert(1)>", cr: 99, size: "colossal", type: "dragon", scores: [1, 2, 3], traits: [{ n: 5, t: { x: 1 } }, "junk"], gestalt: { a: "Rogue", b: "Rogue", lv: 3 }, phases: [{ n: "P", hp: -5 }] } });
      return { id: r.f.id, cr: r.f.cr, size: r.f.size, scores: r.f.scores.length, traits: r.f.traits, gestalt: r.f.gestalt, hp: r.f.phases[0].hp, html: bsSbHTML(mbCompile(r.f), "custom") }; });
    check("…its id is never kept, numbers are clamped, junk is dropped, the same class twice isn't a Gestalt card", odd.id !== "mm-steal" && odd.cr === 30 && odd.size === "medium" && odd.scores === 6 && JSON.stringify(odd.traits) === JSON.stringify([{ n: "", t: "" }]) && !odd.gestalt && odd.hp === 1, JSON.stringify({ ...odd, html: "" }));
    check("…a name with markup shows as text in the stat block", !/<img/.test(odd.html) && /&lt;img/.test(odd.html));

    // code review: Edit a copy of a stat block with phases (e.g. a campaign's copy) keeps them as phases
    const copied = await p.evaluate(() => { const m = mbCompile(MB.f); delete m.key; const f = mbFromMonster(m); return { phases: f.phases, lair: f.lair.map(x => x.n) }; });
    check("Edit a copy keeps the boss phases with their hit points, and the lair actions as they were", JSON.stringify(copied.phases.map(x => [x.n, +x.hp])) === JSON.stringify([["Monk unleashed", Math.floor(hp / 2)], ["Last stand", 10]]) && copied.lair.includes("Smoke and Mirrors"), JSON.stringify(copied));
    // code review: a monster with its own Multiattack and Evasion isn't offered a second one
    const dup = await p.evaluate(() => { const f = JSON.parse(JSON.stringify(MB.f)); gnClear(f); f.actions.push({ n: "Multiattack", t: "It makes three Claw attacks." }); f.traits.push({ n: "Evasion", t: "Its own." }); f.gestalt = { a: "Rogue", b: "Monk", lv: 9, pool: "separate", picks: [] }; return gnAbilities(f.gestalt, f).map(a => a.id); });
    check("…a monster with its own Multiattack and Evasion isn't offered the card's", !dup.includes("any:multiattack") && !dup.includes("any:evasion") && dup.includes("Rogue:sneak"), dup.join());

    // turning the card off removes what it added and nothing else
    await p.uncheck('#mbGestalt [data-gn="on"]'); await p.waitForTimeout(300);
    f = await p.evaluate(() => MB.f);
    check("turning the card off removes its abilities and its phase, and keeps the Claw and the hand-made phase", !f.gestalt && ["traits", "actions", "bonus", "reacts", "legend", "lair"].every(k => f[k].every(x => !x.gx)) && f.actions.some(x => x.n === "Claw") && f.phases.length === 1 && f.phases[0].n === "Last stand", JSON.stringify(f.phases));

    // §15's example villains start the card
    await p.check('#mbGestalt [data-gn="on"]');
    await p.selectOption('#mbGestalt [data-gn="example"]', "Death Revenant");
    check("§15's examples: Death Revenant picks Fighter and Wizard", await p.evaluate(() => MB.f.gestalt.a === "Fighter" && MB.f.gestalt.b === "Wizard"));
    check("no page errors", errs.length === 0, errs.join(" | "));
  } finally { await browser.close(); server.close(); }
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

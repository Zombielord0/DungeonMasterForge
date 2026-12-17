// Fixes from the browser QA pass of 2026-11-23. Run with:  npm run test:qabrowser
// Shop wording, lone monsters in random encounters, the Compendium's icon, phone layout of the Forge form
// and the bottom bar, and the Characters tab coming back to the open character after a refresh.
// (A new DM's campaign appearing in the Tracker is checked in setup-screen.cjs, which needs sign-in.)
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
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
  const mk = async opts => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block", ...opts });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); return p;
  };
  try {
    const p = await mk();
    await p.goto(URL); await p.waitForFunction(() => typeof shopMake === "function" && typeof randomEncounter === "function");

    // 1. shop wording: "…run by X, who is <manner>." reads right for every manner
    const shop = await p.evaluate(() => SHOP_MOODS.map((m, i) => `run by Brom, who is ${shopMake({ type: "general", size: "town", level: 3, seed: "Q" + i, ed: "2024", moodIx: i }).mood}.`));
    check("every shopkeeper's manner reads right after 'who is'", shop.every(t => !/who is (haggles|is |has )/.test(t)), shop.join(" / "));

    // 2. a lone monster never gets a group's hook
    const lone = await p.evaluate(() => {
      const bad = [], seen = { lone: 0, group: 0 };
      for (const env of RAND_ENVS.map(e => e[0])) for (let lv = 1; lv <= 8; lv++) for (let k = 0; k < 6; k++) {
        const e = randomEncounter(makeRng("qa", env, lv, k), env, lv, 1 + (k % 4), ["easy", "medium", "hard"][k % 3]); if (!e) continue;
        if (e.groups.reduce((a, g) => a + g.count, 0) === 1) { seen.lone++; /* two kinds of monster make a group (C6 round 2) */ if (/themselves|with one keeping|their lair|they lost/.test(e.hook)) bad.push(e.hook); } else seen.group++;
      }
      return { bad, seen, same: RAND_HOOKS.length === RAND_HOOKS_ONE.length };
    });
    check("lone monsters get hooks for one creature", lone.seen.lone > 20 && !lone.bad.length, JSON.stringify(lone.seen) + " " + lone.bad.slice(0, 3).join(" / "));
    check("groups still get the group hooks, one for one", lone.seen.group > 20 && lone.same);

    // 3. every header tab has an icon (the Compendium had none)
    await p.goto(URL + "#compendium"); await p.waitForTimeout(300);
    const noIcon = await p.evaluate(() => [...document.querySelectorAll("#fside nav a[data-view]")].filter(a => !getComputedStyle(a).getPropertyValue("--ic").trim()).map(a => a.dataset.view));
    check("every tab in the side menu has its own icon", !noIcon.length && await p.evaluate(() => document.querySelectorAll("#fside nav a[data-view]").length > 10), noIcon.join());
    // Empty-state artwork is shared with the header, and legacy icon URLs must not serve the Forge crest.
    const brand = await p.evaluate(async () => {
      const logo = new URL(document.querySelector(".ru-brand img").src).pathname;
      const heads = [...document.querySelectorAll(".empty h2")].filter(h => getComputedStyle(h, "::before").backgroundImage !== "none");
      const wrong = heads.filter(h => !getComputedStyle(h, "::before").backgroundImage.includes(logo)).map(h => h.textContent);
      const sameImage = async (a, b) => {
        const [x, y] = await Promise.all([a, b].map(async url => {
          const r = await fetch(url);
          if (!r.ok || !r.headers.get("content-type")?.startsWith("image/")) throw Error("Missing brand art: " + url);
          return new Uint8Array(await r.arrayBuffer());
        }));
        return x.length === y.length && x.every((v, i) => v === y[i]);
      };
      const aliases = { "icon-192.png":"ru-app-192.png", "icon-512.png":"ru-app-512.png", "apple-touch-icon.png":"ru-apple-180.png", "maskable-512.png":"ru-maskable-512.png" };
      const stale = [];
      for (const [old, current] of Object.entries(aliases)) if (!await sameImage("/icons/" + old, "/icons/" + current)) stale.push(old);
      if (!await sameImage("/icons/emblem.webp", logo)) stale.push("emblem.webp");
      const sw = await fetch("/sw.js").then(r => r.text());
      return { logo, count: heads.length, wrong, stale, offline: sw.includes(JSON.stringify(logo)) };
    });
    check("empty states use the same Realms Unbound logo as the header", brand.count > 1 && !brand.wrong.length, JSON.stringify(brand));
    check("legacy icon URLs serve new artwork and the wordmark is cached offline", !brand.stale.length && brand.offline, JSON.stringify(brand));

    // 4. the Characters tab comes back to the character that was open
    await p.goto(URL + "#roster"); await p.waitForFunction(() => typeof keepPC === "function");
    const ids = await p.evaluate(() => { for (const s of ["QA1", "QA2"]) { currentPC = pcEnsure(generateCharacter({ seed: s, name: "Hero " + s, ed: "2024", level: 3 })); keepPC(); } return PCS.roster.map(c => c.id); });
    const second = ids.find(id => id !== ids[0]);
    await p.click(`#rosterList [data-rc="${second}"]`); await p.waitForTimeout(800);
    await p.reload(); await p.waitForSelector("#rosterList .camp-item.on");
    check("after a refresh the same character is open", await p.getAttribute("#rosterList .camp-item.on", "data-rc") === second);

    // QA pass 2 (2026-11-24). Fresh page: the Wild Shape list grows by itself once the extra books load
    await p.reload(); await p.waitForFunction(() => typeof wildBeasts === "function");
    const ws = await p.evaluate(async () => {
      const d = pcEnsure(generateCharacter({ seed: "QAWS", name: "Fern", cls: "Druid", level: 8, ed: "2014" }));
      const before = wildBeasts(d).length;
      await new Promise(r => { const t = setInterval(() => { if (extraMonstersReady) { clearInterval(t); r(); } }, 50); setTimeout(() => { clearInterval(t); r(); }, 15000); });
      const after = wildBeasts(d).length;
      const bear = wildBeasts(d).find(m => m.n === "Bear, Black" && m.src === "bfrd");
      return { before, after, bear: bear ? beastForm(bear.id).attacks.map(a => a.name + " " + a.hit + " " + a.die) : null,
        noAttacks: wildBeasts(d).filter(m => m.src && (m.actions || []).some(a => /Weapon Attack/.test(a[1])) && !beastForm(m.id).attacks.length).map(m => m.n) };
    });
    check("QA2: the Wild Shape list adds the extra books' beasts without opening the Monster Manual", ws.after > ws.before && ws.before > 0, JSON.stringify([ws.before, ws.after]));
    check("QA2: Black Flag beasts have their attacks in Wild Shape", JSON.stringify(ws.bear) === JSON.stringify(["Bite 4 1d6", "Claws 4 1d4"]) && !ws.noAttacks.length, JSON.stringify(ws));
    // the extra books' monsters: attacks for all but the Boomer (it has none in the book), and damage lines that only name damage
    const mon = await p.evaluate(() => {
      const L = dmData("monsterData")["2014"].filter(m => m.src), by = n => L.find(m => m.n === n) || {};
      const CONDS = /^(blinded|charmed|deafened|exhaustion|frightened|grappled|incapacitated|invisible|paralyzed|petrified|poisoned|prone|restrained|stunned|unconscious)$/i;
      const bad = L.filter(m => ["res", "imm", "vul"].some(k => String(m[k] || "").split(";").some(seg => !/\(conditions?\)/.test(seg) && seg.split(",").some(t => CONDS.test(t.trim())))) || /Condition Immunities/.test(m.imm || "") || /,\S/.test(m.lang || ""));
      const hag = by("Ambush Hag");
      return { noActs: L.filter(m => !(m.actions || []).length).map(m => m.n), akanka: (by("Akanka").actions || []).map(a => a[0]), bad: bad.map(m => m.n).slice(0, 5),
        hag: [hag.res, hag.imm, hag.ci, hag.lang], ape: by("Ape, Giant").res };
    });
    check("QA2: Tome of Beasts 3 monsters have their Actions", mon.noActs.join() === "Boomer" && mon.akanka.includes("Bite"), JSON.stringify(mon.noActs.slice(0, 5)) + " " + mon.akanka);
    check("QA2: damage lines name only damage; conditions and traits are labelled", !mon.bad.length && JSON.stringify(mon.hag) === JSON.stringify(["see Fey Resilience", "poison", "poisoned", "Common, Sylvan"]) && mon.ape === "stunned (condition)", JSON.stringify(mon));
    // Unarmored Defense from a second class
    const ac = await p.evaluate(() => [["Fighter", "Barbarian", "con"], ["Ranger", "Monk", "wis"], ["Monk", "Barbarian", "con"]].map(([a, b, ab]) => {
      const c = pcEnsure(generateCharacter({ seed: "QAAC", name: "Ace", cls: a, level: 3, ed: "2014", subclass: "none", multi: [{ cls: b, lv: 3 }] }));
      pcInvUpgrade(c); c.inv.forEach(i => { if (i.eq && eqArmorOf(i, "2014")) i.eq = false; }); pcRecompute(c);
      const want = Math.max(10 + c.mods.dex + c.mods[ab], a === "Monk" ? 10 + c.mods.dex + c.mods.wis : 0);
      return [a + "/" + b, pcAC(c).ac, want];
    }));
    check("QA2: Unarmored Defense counts from a second class (Barbarian or Monk)", ac.every(([, got, want]) => got === want), JSON.stringify(ac));

    // QA pass 3 (2026-11-24)
    // QA-1: rolled enemy initiative adds the monster's own bonus (Air Elemental, Dex 20: +5)
    await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof newEncounter === "function");
    await p.click("#newCamp"); await p.waitForTimeout(200);
    const init = await p.evaluate(() => {
      const c = curCamp(); c.encounters = c.encounters || [];
      c.encounters.push(newEncounter(null, "QA fight", 5, [{ name: "Air Elemental", stat: "Air Elemental", cr: 5, count: 1, boss: false }]));
      Store.save(c); subTab = "encounters"; renderTracker(); window.__rnd = Math.random; Math.random = () => 0; return c.encounters[c.encounters.length - 1].id;
    });
    await p.click(`[data-ea="roll"][data-eid="${init}"]`); await p.waitForTimeout(200);
    const rolled = await p.evaluate(id => { Math.random = window.__rnd; return curCamp().encounters.find(e => e.id === id).enemies.map(m => +m.init); }, init);
    check("QA3: rolled enemy initiative adds the monster's Dexterity (Air Elemental 1 + 5)", rolled.join() === "6", rolled.join());
    // QA-2, QA-3: companions for a multiclass Druid or Ranger, and Circle of the Moon limits
    const comp = await p.evaluate(() => {
      const fd = pcEnsure(generateCharacter({ seed: "QAC1", name: "Mix", cls: "Fighter", level: 5, ed: "2014", multi: [{ cls: "Druid", lv: 4 }, { cls: "Ranger", lv: 3 }] }));
      fd.multi.find(r => r.cls === "Ranger").subclass = "Beast Master"; /* only a 2014 Beast Master gets the beast list (C6 QA-8) */
      const moon = pcEnsure(generateCharacter({ seed: "QAC2", name: "Moon", cls: "Druid", level: 2, ed: "2014", subclass: "Circle of the Moon" }));
      const r = compRule(moon, "wild", "2014");
      return { kinds: compKinds(fd), moonText: r.text, moonCR1: r.test({ type: "beast", cr: 1, speed: "40 ft." }), moonLimit: wildShapeLimit(moon).cr };
    });
    check("QA3: a multiclass Druid and Ranger get Companions & Wild Shape", comp.kinds.includes("wild") && comp.kinds.includes("beast"), JSON.stringify(comp.kinds));
    check("QA3: Circle of the Moon's beast limit matches the Wild Shape picker (CR 1 at level 2)", comp.moonCR1 && comp.moonLimit === 1 && /CR 1 or lower/.test(comp.moonText), comp.moonText);
    // QA-4: the Feats tab judges general feats by the character's total level
    await p.evaluate(() => { const c = pcEnsure(generateCharacter({ seed: "QAF", name: "Split", cls: "Fighter", level: 2, ed: "2024", multi: [{ cls: "Wizard", lv: 6 }] })); PCS.roster.push(c); pcPersist(); FT.target = c.id; FT.ed = "2024"; FT.q = "War Caster"; FT.grp = ""; });
    await p.goto(URL + "#feats"); await p.waitForSelector("#ftList .ft-card");
    const feat = await p.evaluate(() => ({ list: document.querySelector("#ftList").innerText, picker: (document.querySelector("#ftTarget option:checked") || {}).textContent || "" }));
    check("QA3: a level 8 multiclass character can take a general feat on the Feats tab", !/Requires level 4/.test(feat.list) && /Lv 8/.test(feat.picker), feat.picker + " | " + feat.list.slice(0, 160).replace(/\s+/g, " "));
    // QA-5: the monster builder ignores nonsense hit points
    const built = await p.evaluate(() => {
      const f = { ...mbBlank(), name: "Bad Numbers", hp: "-5", hdN: "5", hdD: "8" };
      f.scores = [10, 10, 14, 10, 10, 10]; const m = mbCompile(f, "qa");
      return [m.hp, m.hd];
    }).catch(e => ["error", String(e).slice(0, 80)]);
    check("QA3: the monster builder uses the average when hit points are 0 or less", built[0] === 32 && built[1] === "5d8+10", JSON.stringify(built));
    // QA-6: reference printings keep their attacks visible in the compendium but cannot become playable forms.
    const forms = await p.evaluate(() => {
      bsLoad();
      const resolve = (name, source, page) => {
        const monster = BS.data["2024"].find(m => m.n === name && (m.src || "") === source && (m.page ?? null) === page);
        if (!monster) return null;
        const form = beastForm(bsPrintingRef(monster, "2024"));
        return { actions: monster.actions, reference: monsterReferenceOnly(monster), attacks: form?.attacks ?? null };
      };
      return [resolve("Pandarian Dragon Turtle", "wow", 104), resolve("Swarm of Infesting Insects", "rthw", 271), resolve("Wolf", "", null)];
    });
    check("QA3: book-reference beasts show source attacks but stay out of playable forms",
      forms[0]?.reference === true && forms[0].attacks === null && forms[0].actions.some(([name, text]) => name === "Bite" && /1d8/.test(text)) &&
      forms[1]?.reference === true && forms[1].attacks === null && forms[1].actions.some(([name, text]) => name === "Infestation" && /4d4/.test(text)),
      JSON.stringify(forms.slice(0, 2)));
    check("QA3: a complete SRD beast still resolves its exact form and attack",
      forms[2]?.reference === false && forms[2].attacks?.some(attack => attack.name === "Bite" && attack.hit === 4 && attack.die === "1d6"),
      JSON.stringify(forms[2]));
    // shop prices under 1 gp show exact silver and copper
    const gp = await p.evaluate(() => [fmtGp(0.85), fmtGp(0.5), fmtGp(0.05), fmtGp(2)]);
    check("QA3: prices under 1 gp show exact silver and copper", gp.join("|") === "8 sp 5 cp|5 sp|5 cp|2 gp", gp.join("|"));

    // Ideas 4 and 5 (2026-11-24). Map tokens with the same name are numbered
    await p.goto(URL + "#map"); await p.waitForFunction(() => typeof renderMap === "function");
    await p.evaluate(() => { $("#mapSeed").value = "TOK1"; renderMap(); HOST.tokens = []; });
    await p.evaluate(() => { for (const n of ["Goblin", "Goblin", "Goblin", "Orc"]) tokAdd(n, "foe"); }); /* what the Add button does; its box only works with the TV on */
    const tokNames = await p.evaluate(() => HOST.tokens.map(t => t.name).join());
    check("IDEA: map tokens with the same name are numbered", tokNames === "Goblin 1,Goblin 2,Goblin 3,Orc", tokNames);
    // group initiative: one roll per kind of monster; re-rolling mid-fight asks first
    await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof newEncounter === "function");
    const gid = await p.evaluate(() => {
      const c = curCamp(); c.encounters = c.encounters || [];
      c.encounters.push(newEncounter(null, "Group fight", 3, [{ name: "Goblin", stat: "Goblin", cr: 0.25, count: 3, boss: false }, { name: "Wolf", stat: "Wolf", cr: 0.25, count: 2, boss: false }]));
      Store.save(c); subTab = "encounters"; openEncs.add(c.encounters[c.encounters.length - 1].id); renderTracker(); return c.encounters[c.encounters.length - 1].id;
    });
    await p.check(`[data-ef="groupInit"][data-eid="${gid}"]`);
    await p.click(`[data-ea="roll"][data-eid="${gid}"]`); await p.waitForTimeout(200);
    const grp = await p.evaluate(id => { const e = curCamp().encounters.find(x => x.id === id); const by = {}; e.enemies.forEach(m => (by[m.stat] = by[m.stat] || new Set()).add(m.init)); return { group: e.groupInit, sizes: Object.values(by).map(x => x.size), round: e.round }; }, gid);
    check("IDEA: Group by monster gives each kind of monster one initiative", grp.group === true && grp.sizes.every(n => n === 1) && grp.sizes.length === 2, JSON.stringify(grp));
    await p.evaluate(id => { const c = curCamp(), e = c.encounters.find(x => x.id === id); e.round = 3; Store.save(c); renderTracker(); }, gid);
    await p.click(`[data-ea="roll"][data-eid="${gid}"]`); await p.waitForSelector("#modal.open");
    await p.click("#modalNo"); await p.waitForTimeout(150);
    const kept = await p.evaluate(id => curCamp().encounters.find(x => x.id === id).round, gid);
    await p.click(`[data-ea="roll"][data-eid="${gid}"]`); await p.waitForSelector("#modal.open"); await p.click("#modalYes"); await p.waitForTimeout(200);
    const again = await p.evaluate(id => curCamp().encounters.find(x => x.id === id).round, gid);
    check("IDEA: re-rolling mid-fight asks first; No keeps the round, Re-roll starts at round 1", kept === 3 && again === 1, JSON.stringify([kept, again]));
    const boss = await p.evaluate(id => { const c = curCamp(), e = c.encounters.find(x => x.id === id); e.enemies[0].boss = true; e.enemies[0].name = "Grak"; Store.save(c); renderTracker(); return e.enemies[0].id; }, gid);
    await p.evaluate(id => { const c = curCamp(), e = c.encounters.find(x => x.id === id); e.round = 1; Store.save(c); renderTracker(); window.__rnd2 = Math.random; let i = 0; Math.random = () => [0.05, 0.95][i++ % 2]; }, gid);
    await p.click(`[data-ea="roll"][data-eid="${gid}"]`); await p.waitForTimeout(150);
    const bossAlone = await p.evaluate(([id, bid]) => { const e = curCamp().encounters.find(x => x.id === id); Math.random = window.__rnd2; const gob = e.enemies.filter(m => m.stat === "Goblin" && !m.boss).map(m => m.init); return { same: new Set(gob).size === 1, n: gob.length, gob: gob[0], boss: e.enemies.find(m => m.id === bid).init }; }, [gid, boss]);
    check("IDEA: a boss rolls its own initiative in Group by monster", bossAlone.same && bossAlone.n === 2 && bossAlone.boss !== bossAlone.gob, JSON.stringify(bossAlone));
    // a numbered token still shows its monster's Bloodied/Down state on the TV
    const tokState = await p.evaluate(() => {
      const c = curCamp(), e = newEncounter(null, "Lone", 1, [{ name: "Goblin", stat: "Goblin", cr: 0.25, count: 1, boss: false }]); e.enemies[0].hp = 0; c.encounters.push(e); Store.save(c);
      HOST.enc = { cid: c.id, eid: e.id }; HOST.tokens = []; tokAdd("Goblin", "foe"); tokAdd("Goblin", "foe");
      const v = tokenView().map(t => t.name + ":" + t.state); HOST.enc = null; HOST.tokens = []; return v;
    });
    check("IDEA: numbered tokens keep their monster's Bloodied/Down state on the TV", tokState.join() === "Goblin 1:Down,Goblin 2:Down", tokState.join());

    // Request (2026-11-29): move inventory items up and down with arrows
    await p.goto(URL + "#roster"); await p.waitForFunction(() => typeof renderRosterMain === "function");
    await p.evaluate(() => { const c = generateCharacter({ seed: "inv-order", cls: "Fighter", level: 1, ed: "2024" }); pcEnsure(c); c.inv = ["Rope", "Torch", "Lantern"].map((n, i) => ({ id: "io" + i, n, qty: 1, w: 0 })); PCS.roster.push(c); RC.id = c.id; pcPersist(); renderRosterMain(); });
    const order = () => p.evaluate(() => rosterCur().inv.map(i => i.n).join(","));
    await p.click('#rosterMain [data-rmove="up"][data-iid="io2"]');
    const o1 = await order();
    await p.click('#rosterMain [data-rmove="down"][data-iid="io0"]');
    const o2 = await order();
    const ends = await p.evaluate(() => { const c = rosterCur(); return [document.querySelector(`#rosterMain [data-rmove="up"][data-iid="${c.inv[0].id}"]`).disabled, document.querySelector(`#rosterMain [data-rmove="down"][data-iid="${c.inv[c.inv.length - 1].id}"]`).disabled]; });
    const invKept = await p.evaluate(() => JSON.parse(localStorage.getItem("dmforge.pcs.v1")).roster.find(x => x.id === rosterCur().id).inv.map(i => i.n).join(","));
    check("REQ: ↑ and ↓ move inventory items, the ends can't move further, and the order is saved", o1.startsWith("Rope,Lantern,Torch,") && o2.startsWith("Lantern,Rope,Torch,") && ends.join() === "true,true" && invKept === o2, JSON.stringify([o1, o2, ends, invKept]));
    {
      const ph = await mk({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true });
      await ph.goto(URL + "#roster"); await ph.waitForFunction(() => typeof renderRosterMain === "function");
      const labels = await ph.evaluate(() => { const c = generateCharacter({ seed: "inv-lab", cls: "Fighter", level: 1, ed: "2024" }); pcEnsure(c); PCS.roster.push(c); RC.id = c.id; renderRosterMain();
        return [...document.querySelector("#rosterMain .rc-inv tbody tr").children].map(td => getComputedStyle(td, "::before").content.replace(/"/g, "")); });
      check("REQ: on phones the inventory boxes carry their own labels, not the fight table's", labels.slice(0, 5).join() === "Qty,Item,Notes,Equip,Attuned" && !labels.includes("AC") && !labels.includes("HP"), JSON.stringify(labels));
      await ph.context().close();
    }

    // Request (2026-11-29): Eldritch Invocations, the missing ones and a section of their own
    await p.goto(URL + "#roster"); await p.waitForFunction(() => typeof renderRosterMain === "function");
    const inv = await p.evaluate(() => {
      const make = (ed, lv, boon) => { const c = generateCharacter({ seed: "invoc" + ed + lv, cls: "Warlock", level: lv, ed }); pcEnsure(c); if (boon) c.choices = { ...(c.choices || {}), "Pact Boon": [boon] }; return c; };
      const names = c => CHOICES["Eldritch Invocations"].opts(c).map(o => o[1]);
      const a = make("2014", 9, "tome"), b = make("2024", 2), d = make("2014", 9, "chain");
      const A = names(a), B = names(b), D = names(d);
      PCS.roster.push(a); RC.id = a.id; renderRosterMain();
      const sec = document.querySelector("#sec-invocations");
      return { book: A.some(n => n.startsWith("Book of Ancient Secrets")), minions: A.some(n => n.startsWith("Minions of Chaos")), voiceTome: A.some(n => n.startsWith("Voice of the Chain Master")),
        voiceChain: D.some(n => n.startsWith("Voice of the Chain Master")), bookChain: D.some(n => n.startsWith("Book of Ancient Secrets")), lessons: B.some(n => n.startsWith("Lessons of the First Ones")),
        sec: !!sec, picker: !!(sec && sec.querySelector('[data-choice="Eldritch Invocations"]')), count: sec ? (sec.querySelector(".inv-count") || {}).textContent : "",
        later: sec ? (sec.querySelector(".inv-later") || {}).textContent || "" : "", dupInFeatures: document.querySelectorAll('#sec-features [data-choice="Eldritch Invocations"]').length,
        jump: !!document.querySelector('#sheetJump [data-jump="invocations"]') };
    });
    check("REQ: the missing 2014 invocations are offered with their pacts (Book of Ancient Secrets, Minions of Chaos, Voice of the Chain Master)", inv.book && inv.minions && !inv.voiceTome && inv.voiceChain && !inv.bookChain, JSON.stringify(inv));
    check("REQ: 2024 warlocks can take Lessons of the First Ones", inv.lessons, JSON.stringify(inv));
    check("REQ: invocations have their own section with a count and the picker, not a second picker in Features", inv.sec && inv.picker && /0\s*\/\s*5/.test(inv.count) && inv.dupInFeatures === 0 && inv.jump, JSON.stringify(inv));
    check("REQ: invocations the character can't take yet are listed with the reason", /Voice of the Chain Master[^]*Pact of the Chain/.test(inv.later), inv.later.slice(0, 300));

    // Request (2026-11-29): prepared spells broken down by where they come from (a Wizard 7 / Warlock 3 showed one lump total)
    await p.goto(URL + "#roster"); await p.waitForFunction(() => typeof renderRosterMain === "function");
    const brk = await p.evaluate(() => {
      const c = generateCharacter({ seed: "mc-wiz", cls: "Wizard", level: 7, ed: "2024", race: "Tiefling", multi: [{ cls: "Warlock", lv: 3 }] }); pcEnsure(c); syncGrantedSpells(c);
      c.prepared = [...["Magic Missile", "Shield", "Fireball", "Detect Magic"].map(n => ({ n, l: spellOf("2024", n).l, ed: "2024" })), { n: "Hex", l: 1, ed: "2024" }, { n: "Witch Bolt", l: 1, ed: "2024" }, ...(c.prepared || []).filter(p => p.src)];
      PCS.roster.push(c); RC.id = c.id; renderRosterMain();
      const rows = [...document.querySelectorAll("#rcPrepared .prep-break .prep-src")].map(r => r.textContent.replace(/\s+/g, " ").trim());
      return { rows, parts: spellLimits(c).parts.map(p => [p.cls, p.n]) };
    });
    const wiz = brk.rows.find(r => r.startsWith("Wizard")) || "", wl = brk.rows.find(r => r.startsWith("Warlock")) || "";
    /* Hex is only on the Warlock list; Witch Bolt is on both, so it counts for the class with room left (Wizard) */
    check("REQ: prepared spells show a line per class with its own limit, and Hex counts for Warlock", /Spells prepared 5 \/ 11/.test(wiz) && /Spells prepared 1 \/ 4/.test(wl) && brk.rows.some(r => /^All classes.*6 \/ 15/.test(r)) && brk.rows.some(r => /^Species · Tiefling.*Always prepared (\d+) \/ \1/.test(r)), JSON.stringify(brk));

    // Request (2026-11-29): move the sheet's boxes (each person's own layout) and the entries in its lists (saved on the character)
    await p.goto(URL + "#roster"); await p.waitForFunction(() => typeof renderRosterMain === "function");
    await p.evaluate(() => { localStorage.removeItem("dmforge.sheetLayout.v1"); const c = generateCharacter({ seed: "reorder", cls: "Cleric", level: 5, ed: "2024" }); pcEnsure(c); c.prepared = [{ n: "Bless", l: 1, ed: "2024" }, { n: "Cure Wounds", l: 1, ed: "2024" }, { n: "Shield of Faith", l: 1, ed: "2024" }]; PCS.roster.push(c); RC.id = c.id; pcPersist(); renderRosterMain(); });
    const boxes = () => p.evaluate(() => [...document.querySelectorAll("#rosterMain .sheet-boxes > [data-box]")].map(x => x.dataset.box));
    const b0 = await boxes();
    await p.click('#rosterMain [data-box-k="abilities"][data-boxmove="up"]');
    const b1 = await boxes(), ai = b0.indexOf("abilities");
    const movedUp = b1.indexOf("abilities") === ai - 1;
    await p.reload(); await p.waitForFunction(() => typeof renderRosterMain === "function"); await p.waitForTimeout(400);
    const b2 = await boxes();
    /* drag and drop: the browser's own drag events, as a mouse drag sends them */
    const dragBox = (from, to) => p.evaluate(([from, to]) => {
      const grip = document.querySelector(`#rosterMain [data-boxgrip="${from}"]`), target = document.querySelector(`#rosterMain [data-box="${to}"]`), dt = new DataTransfer(), r = target.getBoundingClientRect();
      grip.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt }));
      target.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 20, clientY: r.top + 2 }));
      target.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 20, clientY: r.top + 2 }));
      grip.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: dt }));
    }, [from, to]);
    await dragBox("notes", "skills");
    const b3 = await boxes();
    await p.click("#rosterMain [data-boxreset]");
    const b4 = await boxes();
    check("REQ: boxes move with ↑ ↓, stay moved after a reload, can be dragged, and Reset puts them back", movedUp && JSON.stringify(b2) === JSON.stringify(b1) && b3.indexOf("notes") === b3.indexOf("skills") - 1 && JSON.stringify(b4) === JSON.stringify(b0), JSON.stringify({ b0, b1, b2, b3, b4 }));
    const half = await p.evaluate(() => ["skills", "attacks", "features", "equipped items"].every(k => document.querySelector(`#rosterMain [data-box="${k}"]`)?.classList.contains("box-half")));
    check("REQ: boxes that sat side by side stay half width", half);
    // entries in lists
    const listOrder = (list) => p.evaluate(list => [...document.querySelectorAll(`#rosterMain [data-orow="${list}"]`)].map(x => x.dataset.okey), list);
    const lists = {};
    for (const list of ["abilities", "features", "attacks"]) {
      const before = await listOrder(list); if (before.length < 2) { lists[list] = "too few"; continue; }
      await p.click(`#rosterMain [data-olist="${list}"][data-omove="down"][data-okey="${before[0]}"]`);
      const after = await listOrder(list);
      lists[list] = after[0] === before[1] && after[1] === before[0];
    }
    const lv1 = () => p.evaluate(() => [...document.querySelectorAll('#rosterMain [data-oscope="spells-1"] [data-orow="spells"]')].map(x => x.dataset.okey));
    const sp0 = await lv1();
    await p.click(`#rosterMain [data-olist="spells"][data-omove="down"][data-okey="${sp0[0]}"]`);
    const sp1 = await lv1();
    lists.spells = sp1[0] === sp0[1] && sp1[1] === sp0[0];
    const f0 = await listOrder("features");
    await p.evaluate(([a, b]) => {
      const grip = document.querySelector(`#rosterMain [data-odrag="features"][data-okey="${CSS.escape(a)}"]`), target = document.querySelector(`#rosterMain [data-orow="features"][data-okey="${CSS.escape(b)}"]`), dt = new DataTransfer(), r = target.getBoundingClientRect();
      grip.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt }));
      for (const t of ["dragover", "drop"]) target.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 20, clientY: r.bottom - 2 }));
      grip.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: dt }));
    }, [f0[0], f0[2]]);
    const f1 = await listOrder("features");
    lists.featureDrag = f1.indexOf(f0[0]) === 2 && f1[0] === f0[1];
    const keptOrder = await p.evaluate(() => { const c = rosterCur(); pcLevelTo(c, 6); renderRosterMain(); return { order: !!(c.order && c.order.abilities && c.order.features && c.order.spells), first: document.querySelector('#rosterMain [data-orow="features"]').dataset.okey === c.order.features[0] }; });
    check("REQ: ↑ ↓ move abilities, features, attacks and prepared spells, saved on the character and kept after a level-up", Object.values(lists).every(v => v === true || v === "too few") && lists.abilities === true && lists.features === true && lists.spells === true && lists.featureDrag === true && keptOrder.order && keptOrder.first, JSON.stringify({ lists, keptOrder }));
    /* a plain feature (no full text to open) keeps its name, tag and description in one block, not side-by-side columns (owner, 2026-12-01) */
    const plainRow = await p.evaluate(() => {
      const li = [...document.querySelectorAll('#rosterMain #sec-features li[data-orow="features"]')].find(x => !x.classList.contains("ft-li") && x.querySelector(".ft-desc"));
      if (!li) return { none: true };
      const b = li.querySelector("b").getBoundingClientRect(), d = li.querySelector(".ft-desc").getBoundingClientRect();
      return { below: d.top >= b.bottom - 1, sameLeft: Math.abs(d.left - b.left) < 2 };
    });
    check("FIX: a feature without full text reads as one block (description under its name)", plainRow.below && plainRow.sameLeft, JSON.stringify(plainRow));
    await p.evaluate(() => localStorage.removeItem("dmforge.sheetLayout.v1"));

    /* issue #34, item 1 (2026-12-02): every built-in class's level 1–20 progression row has a description, in both rule sets */
    const blankRows = await p.evaluate(() => { const out = []; for (const ed of ["2014", "2024"]) for (const cls of builtInClasses()) progressionRows(ed, "class", cls).forEach((r, i) => r.forEach(([t, d]) => { if (!String(d || "").trim()) out.push(`${ed} ${cls} ${i + 1} ${t}`); })); return out; });
    check("FIX: every class progression row (both rule sets) has a description", blankRows.length === 0, blankRows.slice(0, 12).join("; ") + (blankRows.length > 12 ? ` … ${blankRows.length} in all` : ""));

    /* issue #34, item 5 (2026-12-02; full audit: tools/audit-compendium-rows.cjs): reference-only items are labelled in the Compendium like monsters */
    const itemLabels = await p.evaluate(async () => { itLoad(); const out = {}; for (const ed of ["2014", "2024"]) { const { rows } = await compendiumMatches({ query: "", ed, type: "Item" }); const inc = new Set(IT.data[ed].filter(itemRulesIncomplete).map(i => i.n)); out[ed] = { incomplete: inc.size, unlabeled: rows.filter(r => r.group !== "Book reference" && inc.has(r.name) && !/Reference only/.test(r.group || "")).length, completeLabelled: rows.filter(r => !inc.has(r.name) && /Reference only/.test(r.group || "")).length }; } return out; });
    const spellLabels = await p.evaluate(async () => { spLoad();
      /* C5 (2026-12-08) gave every 2024 summary its full rules, so a stand-in summary row keeps a labelled case to check */
      if (!SP.data["2024"].some(s => s.rulesSummary)) { const L = SP.data["2024"], g = L.find(s => s.n === "Wardaway" && s.src === "hof"), x = { ...g, n: "Forge Test Summary", rulesSummary: true }; for (const k of ["id", "hay", "hayD", "aliases", "catalogKey", "recoveryId"]) delete x[k]; spPrep(x, "2024", L.length); L.push(x); }
      const out = {}; for (const ed of ["2014", "2024"]) { const { rows } = await compendiumMatches({ query: "", ed, type: "Spell" }); const key = (n, src) => n + "|" + (src ? dmBook(src).name : ""); const inc = new Set(SP.data[ed].filter(s => !s.pend && !s.ref && spellRulesIncomplete(s)).map(s => key(s.n, s.src))); const mine = rows.filter(r => r.group !== "Book reference"), k = r => r.name + "|" + (/^SRD|^Homebrew$/.test(r.source) ? "" : r.source); out[ed] = { incomplete: inc.size, unlabeled: mine.filter(r => inc.has(k(r)) && !/Reference only/.test(r.group || "")).length, completeLabelled: mine.filter(r => !inc.has(k(r)) && /Reference only/.test(r.group || "")).length }; } return out; });
    check("FIX: reference-only spells say \"Reference only\" in the Compendium, complete ones don't", Object.values(spellLabels).every(x => x.unlabeled === 0 && x.completeLabelled === 0) && spellLabels["2024"].incomplete > 0, JSON.stringify(spellLabels));
    check("FIX: reference-only magic items say \"Reference only\" in the Compendium, complete ones don't", Object.values(itemLabels).every(x => x.unlabeled === 0 && x.completeLabelled === 0) && itemLabels["2024"].incomplete > 0, JSON.stringify(itemLabels));

    // UI review (2026-11-24), laptop: Saved / Backup / bell share the title's row; Skip to content; Next turn leads a fight
    await p.goto(URL + "#generate"); await p.reload(); await p.waitForFunction(() => typeof route === "function"); await p.waitForTimeout(800);
    const hdr = await p.evaluate(() => { const mid = r => (r.top + r.bottom) / 2, b = document.querySelector("#storeBadge").getBoundingClientRect(), t = document.querySelector(".ru-brand").getBoundingClientRect(); return { level: Math.round(Math.abs(mid(b) - mid(t))) }; });
    check("UI: on laptops, Saved / Backup / the bell sit beside the title (the tabs are in the side menu)", hdr.level < 30, JSON.stringify(hdr));
    await p.keyboard.press("Tab"); /* the first Tab on a fresh page */
    const skip = await p.evaluate(() => document.activeElement && document.activeElement.id);
    await p.keyboard.press("Enter");
    const skipped = await p.evaluate(() => document.activeElement && document.activeElement.matches("section.view.active"));
    check("UI: the first Tab reaches Skip to content, and it jumps to the page", skip === "skipLink" && skipped, JSON.stringify([skip, skipped]));
    await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof newEncounter === "function"); await p.waitForTimeout(300);
    if (!(await p.evaluate(() => !!curCamp()))) { await p.click("#newCamp"); await p.waitForTimeout(200); } /* after the reload no campaign may be open */
    const ctl = await p.evaluate(() => { const c = curCamp(); const e = newEncounter(null, "Ctl", 3, [{ name: "Goblin", stat: "Goblin", cr: 0.25, count: 2, boss: false }]); e.enemies.forEach((m, i) => m.init = 10 - i); e.status = "Active"; e.round = 1; e.turn = e.enemies[0].id; c.encounters.push(e); Store.save(c); subTab = "encounters"; renderTracker();
      const card = document.getElementById("enc-" + e.id); return { next: card.querySelector('[data-ea="next"]').classList.contains("primary"), roll: card.querySelector('[data-ea="roll"]').classList.contains("primary"), more: !!card.querySelector('.enc-more [data-ea="saveTemplate"]'), bar: document.querySelector("#fightBar").offsetHeight }; });
    check("UI: during a fight Next turn is the gold button; setup buttons fold under More; no fight bar on laptops", ctl.next && !ctl.roll && ctl.more && ctl.bar === 0, JSON.stringify(ctl));
    await p.context().close();

    // 5. phones: the Forge form stays inside its card, and the bottom bar keeps whole words
    for (const width of [320, 390]) {
      const ph = await mk({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true });
      await ph.goto(URL + "#roster"); await ph.waitForFunction(() => typeof mobileNavSync === "function");
      await ph.evaluate(() => { const f = document.querySelector("#forgeBox"); if (f && !f.open) f.open = true; });
      await ph.waitForTimeout(200);
      const form = await ph.evaluate(() => {
        const edge = document.querySelector("#pcSide").getBoundingClientRect().right;
        return { out: ["#pcRace", "#pcClass", "#pcBg", "[data-progression=class]", "[data-progression=background]"].filter(s => document.querySelector(s).getBoundingClientRect().right > edge + 0.5), wide: document.documentElement.scrollWidth > innerWidth };
      });
      check(`${width} px: the Forge form fits its card`, !form.out.length && !form.wide, JSON.stringify(form));
      const nav = await ph.evaluate(() => {
        document.body.classList.add("portal-dm"); // the DM's shortcuts include Compendium, the longest word
        mobileNavSync("roster");
        return [...document.querySelectorAll("#mobileNav a, #mobileNav .btn")].filter(a => a.getClientRects().length).map(a => { const r = document.createRange(); r.selectNodeContents(a); return { t: a.textContent.trim(), lines: new Set([...r.getClientRects()].map(x => Math.round(x.top))).size, over: a.scrollWidth > a.clientWidth }; });
      });
      if (width === 390) {
        // UI review, phones: the sheet comes first; buttons are 44 px; the campaign comes before the list; the fight bar
        await ph.evaluate(() => { const c = pcEnsure(generateCharacter({ seed: "UIP", name: "Pip", cls: "Fighter", level: 2, ed: "2024" })); PCS.roster.push(c); pcPersist(); });
        await ph.goto(URL + "#tracker"); await ph.waitForTimeout(150); await ph.goto(URL + "#roster"); await ph.waitForSelector("#rosterMain .card", { state: "attached" }); await ph.waitForTimeout(200);
        const sheet = await ph.evaluate(() => ({ listOpen: document.querySelector("#rosterBox").open, small: [...document.querySelectorAll("#rosterMain .btn.sm")].filter(b => b.offsetHeight && b.offsetHeight < 44).length }));
        check("UI phone: with a character open the list folds, and sheet buttons are at least 44 px tall", !sheet.listOpen && !sheet.small, JSON.stringify(sheet));
        await ph.goto(URL + "#tracker"); await ph.waitForFunction(() => typeof newEncounter === "function");
        if (!(await ph.evaluate(() => !!curCamp()))) await ph.click("#newCamp");
        const fb = await ph.evaluate(() => { const c = curCamp(); const e = newEncounter(null, "Bar fight", 3, [{ name: "Goblin", stat: "Goblin", cr: 0.25, count: 2, boss: false }]); e.enemies.forEach((m, i) => m.init = 12 - i); e.status = "Active"; e.round = 2; e.turn = e.enemies[0].id; c.encounters = [e]; Store.save(c); subTab = "overview"; renderTracker();
          const bar = document.querySelector("#fightBar"), main = document.querySelector("#campMain").getBoundingClientRect(), side = document.querySelector("#view-tracker .side").getBoundingClientRect();
          return { id: e.id, shown: !bar.hidden && bar.offsetHeight > 0, text: bar.textContent.replace(/\s+/g, " ").trim(), campFirst: main.top < side.top }; });
        check("UI phone: the open campaign comes before the campaign list", fb.campFirst);
        check("UI phone: a fight under way shows the fight bar with the round and whose turn it is", fb.shown && /Round 2/.test(fb.text) && /Goblin 1/.test(fb.text) && /next Goblin 2/.test(fb.text), fb.text);
        await ph.click("[data-fight-next]"); await ph.waitForTimeout(250);
        const moved = await ph.evaluate(id => { const e = curCamp().encounters.find(x => x.id === id); return { turn: e.enemies.findIndex(m => m.id === e.turn), bar: document.querySelector("#fightBar").textContent.replace(/\s+/g, " ") }; }, fb.id);
        check("UI phone: the fight bar's Next turn moves to the next creature", moved.turn === 1 && /Goblin 2/.test(moved.bar), JSON.stringify(moved));
        await ph.goto(URL + "#roster"); await ph.waitForTimeout(200);
        const barGone = await ph.evaluate(() => document.querySelector("#fightBar").hidden);
        await ph.getByRole("button", { name: "Realms Unbound tools menu" }).tap();
        await ph.locator("#fside").getByRole("link", { name: "Compendium" }).tap();
        await ph.click('#mobileNavLinks a[href="#tracker"]'); await ph.waitForTimeout(400);
        const inView = await ph.evaluate(() => { const r = document.querySelector("#view-tracker .encard.live"); if (!r) return "none"; const b = r.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; });
        check("UI phone: the fight bar hides on other tabs, and the Encounter shortcut jumps to the fight", barGone && inView === true, JSON.stringify([barGone, inView]));
        // two Active encounters: the bar and its jump follow the one with a turn under way
        const two = await ph.evaluate(() => { const c = curCamp(); const a = newEncounter(null, "Planned ambush", 3, [{ name: "Wolf", stat: "Wolf", cr: 0.25, count: 1, boss: false }]); a.status = "Active";
          const e = newEncounter(null, "Real fight", 3, [{ name: "Orc", stat: "Orc", cr: 0.5, count: 2, boss: false }]); e.enemies.forEach((m, i) => m.init = 9 - i); e.status = "Active"; e.round = 1; e.turn = e.enemies[0].id;
          c.encounters = [a, e]; Store.save(c); subTab = "overview"; renderTracker(); return e.id; });
        await ph.click("[data-fight-next]"); await ph.waitForTimeout(250);
        const stay = await ph.evaluate(id => ({ sub: subTab, turn: (e => e.enemies.findIndex(m => m.id === e.turn))(curCamp().encounters.find(x => x.id === id)) }), two);
        check("UI phone: Next turn on the bar works from another section without switching to it", stay.sub === "overview" && stay.turn === 1, JSON.stringify(stay));
        await ph.click("[data-fight-go]"); await ph.waitForTimeout(250);
        const jumped = await ph.evaluate(id => { const r = document.getElementById("enc-" + id).getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }, two);
        check("UI phone: with two Active encounters, the bar jumps to the fight it shows", jumped);
        await ph.evaluate(() => { const c = curCamp(); c.encounters = []; Store.save(c); });
        await ph.goto(URL + "#roster");
        await ph.getByRole("button", { name: "Switch character" }).tap();
        check("UI phone: the switcher opens the saved character list", await ph.locator("#rosterList").isVisible());
        await ph.evaluate(() => { location.hash = "#tracker"; });
        await ph.waitForSelector("#view-tracker.active");
        await ph.evaluate(() => { location.hash = "#roster"; });
        await ph.getByRole("button", { name: "Switch character" }).tap();
        check("UI phone: the saved list is reachable after returning to the sheet", await ph.locator("#rosterList").isVisible());
      }
      // QA-7: the Tracker's encounter boxes are labelled, and the campaign name gets its own line
      await ph.goto(URL + "#tracker"); await ph.waitForFunction(() => typeof newEncounter === "function");
      await ph.click("#newCamp"); await ph.waitForTimeout(200);
      const trk = await ph.evaluate(() => {
        const c = curCamp(); c.name = "A Rather Long Campaign Name For Phones"; c.encounters = [newEncounter(null, "Fight", 3, [{ name: "Goblin", stat: "Goblin", cr: 0.25, count: 1, boss: false }])];
        Store.save(c); subTab = "encounters"; renderTracker();
        const td = [...document.querySelectorAll(".foes:not(.pg-table) tbody tr:first-child td")].map(x => getComputedStyle(x, "::before").content);
        const title = document.querySelector("#campNameHeading"), nameRow = title.parentElement;
        const t = nameRow.getBoundingClientRect(), b = document.querySelector("#exportCamp").getBoundingClientRect();
        return { labels: td.slice(1, 6), titleWide: t.width > innerWidth * 0.6 && title.scrollWidth <= title.clientWidth + 1, below: b.top >= t.bottom - 1 };
      });
      check(`${width} px: Tracker encounter boxes are labelled; the campaign name has room`, trk.labels.join() === '"AC","HP","Damage / heal","Init","Conditions"' && trk.titleWide && trk.below, JSON.stringify(trk));
      await ph.getByRole("button", { name: "Rename", exact: true }).click();
      const nameInput = ph.getByRole("textbox", { name: "Campaign name" });
      const activeName = await nameInput.evaluate(el => document.activeElement === el);
      await nameInput.fill("Renamed from phone");
      await nameInput.press("Enter");
      check(`${width} px: campaign name is editable with Rename and returns to a heading`,
        activeName && !(await nameInput.isVisible()) &&
        await ph.getByRole("heading", { name: "Renamed from phone" }).isVisible() &&
        await ph.evaluate(() => Store.get(curCamp().id).name === "Renamed from phone"));
      await ph.goto(URL + "#roster"); await ph.waitForFunction(() => typeof mobileNavSync === "function");
      check(`${width} px: bottom bar words aren't split or cut off`, nav.some(n => n.t === "Compendium") && nav.every(n => n.lines === 1 && !n.over), JSON.stringify(nav));
      await ph.context().close();
    }
    check("no page errors", !errs.length, errs.join(" | "));
  } catch (e) { console.error(e); fails++; }
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll QA fix checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

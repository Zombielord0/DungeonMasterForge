// Gestalt Phase 15: Forge character files (export, import, round trip), Import as Gestalt, and converting to Gestalt.
// Run with:  npm run test:gestalt-transfer
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
const until = async (p, fn, arg, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(fn, arg)) return true; await p.waitForTimeout(100); } return false; };
(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const errs = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gb-transfer-"));
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block", acceptDownloads: true });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL + "#roster");
  await p.waitForFunction(() => typeof pcFileMake === "function" && typeof gestaltSheetHTML === "function", null, { timeout: 15000 });
  // a Fighter / Blood Hunter 5 with homebrew, resources in use, and a Standard Fighter 5
  await p.evaluate(() => {
    spLoad();
    hbSet([...HB.list,
      { id: "hb-bh", kind: "class", name: "Blood Hunter", ed: "both", desc: "Hunts monsters.", hd: 10, pri: ["dex"], saves: ["dex", "int"], skills: { n: 3, any: true, from: [] },
        armor: ["light"], weapons: "Simple, Martial", tools: "", kit: "", wpn: { n: "Longsword", d: "1d8", ab: "str" }, cast: "pact", castAb: "int", subName: "Order", subLv: 3,
        features: [{ l: 1, n: "Hunter's Bane", d: "Advantage on tracking." }] },
      { id: "hb-bhs", kind: "subclass", name: "Order of the Lycan", ed: "both", cls: "Blood Hunter", desc: "Werewolf hunters.", features: [{ l: 3, n: "Heightened Senses", d: "Keen." }] },
      { id: "hb-ft", kind: "feat", name: "Keen Hunter", ed: "both", desc: "A keen eye.", fx: [] }]);
    const r = { id: "pc-vex", name: "Vex", ed: "2024", ruleset: "gestalt", rulesVersion: GP.GESTALT_RULES_VERSION, gestaltVariant: "heroic", characterLevel: 5,
      race: "Human", bg: "Soldier", align: "True neutral",
      classTracks: [{ id: "A", classes: [{ classId: "Fighter", level: 5, subclassId: gbSubclassId("Fighter", "Champion") }] },
        { id: "B", classes: [{ classId: "Blood Hunter", level: 5, subclassId: gbSubclassId("Blood Hunter", "Order of the Lycan") }] }],
      gestaltClasses: gbRecordDefs(["Fighter", "Blood Hunter"]),
      gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "manual", startingEquipmentTrack: "A" },
      gestaltBuild: { abilities: { method: "manual", base: { str: 15, dex: 14, con: 14, int: 13, wis: 10, cha: 8 }, bonus: { str: 2, dex: 1, con: 0, int: 0, wis: 0, cha: 0 } },
        saves: ["str", "con", "dex", "int"], skills: ["Perception", "Survival", "Athletics", "Insight"], hp: { method: "fixed" }, feats: [{ level: 4, slot: 0, feat: "Keen Hunter", abilities: { str: 1 } }] },
      hpCur: 31, hpTemp: 4, gestaltUsed: { hd: 2 }, conc: { spell: "Hex" }, notes: "Hunts by night." };
    const std = generateCharacter({ seed: "s1", name: "Mira", cls: "Fighter", level: 5, ed: "2024" }); pcEnsure(std);
    PCS.roster = [r, std]; pcPersist(); RC.id = r.id; renderRosterTab();
  });
  check("the Gestalt record used for the file is valid", await p.evaluate(() => GP.gestaltRecordError(PCS.roster[0]) === ""), await p.evaluate(() => GP.gestaltRecordError(PCS.roster[0])));
  const F = await p.evaluate(() => pcFileMake(PCS.roster[0]));
  check("15.1 the file is a Forge character file", F.app === "dmforge-character" && F.v === 1 && F.ruleset === "gestalt" && F.character.id === "pc-vex");
  check("15.2 both tracks and their subclasses", JSON.stringify(F.gestalt.tracks.map(t => [t.track, t.classId, t.level, t.subclass])) === JSON.stringify([["A", "Fighter", 5, "Champion"], ["B", "Blood Hunter", 5, "Order of the Lycan"]]), JSON.stringify(F.gestalt.tracks));
  check("15.3 ruleset, variant and rules version", F.gestalt.variant === "heroic" && F.gestalt.rulesVersion === 1 && F.gestalt.characterLevel === 5);
  check("15.4 feature choices and spellcasting sources (the homebrew Pact caster, by INT)", F.character.gestaltBuild.feats[0].feat === "Keen Hunter" && F.gestalt.spellSources.some(s => s.classId === "Blood Hunter" && s.ability === "int"), JSON.stringify(F.gestalt.spellSources));
  check("15.5 current resources: hit points, uses, Concentration", F.gestalt.resources.hpCur === 31 && F.gestalt.resources.hpTemp === 4 && F.gestalt.resources.used.hd === 2 && F.gestalt.resources.concentration.spell === "Hex");
  check("…and the homebrew it uses (class, subclass, feat)", ["Blood Hunter", "Order of the Lycan", "Keen Hunter"].every(n => F.homebrew.some(x => x.name === n)) && F.homebrew.length === 3, F.homebrew.map(x => x.name).join());

  // ⬇ Save as file, then Import character on a device without the homebrew
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#rosterMain [data-pcfile]")]);
  const file = path.join(tmp, dl.suggestedFilename()); await dl.saveAs(file);
  check("⬇ Save as file downloads Vex.forgechar.json", dl.suggestedFilename() === "Vex.forgechar.json" && JSON.parse(fs.readFileSync(file, "utf8")).character.name === "Vex");
  await p.evaluate(() => { hbSet(HB.list.filter(x => !["hb-bh", "hb-bhs", "hb-ft"].includes(x.id))); });
  await p.click("#impCharBtn"); await p.setInputFiles("#impCharFile", file);
  await until(p, () => !document.querySelector("#impCharGo").disabled);
  const sum = await p.evaluate(() => document.querySelector("#impCharOut").textContent);
  check("15.6 the import window reads it: Gestalt, level 5, both tracks", /Gestalt \(Heroic\), character level 5: Fighter 5 \(Champion\) and Blood Hunter 5 \(Order of the Lycan\)/.test(sum), sum);
  check("…and lists the homebrew it brings", /Class: Blood Hunter/.test(sum) && /Subclass: Order of the Lycan/.test(sum) && /Feat: Keen Hunter/.test(sum), sum);
  await p.click("#impCharGo");
  await until(p, () => PCS.roster.length === 3);
  const R = await p.evaluate(() => {
    const a = PCS.roster.find(x => x.id === "pc-vex"), b = PCS.roster.find(x => x.name === "Vex" && x.id !== "pc-vex");
    const strip = x => { const { id, importedFrom, ...rest } = JSON.parse(JSON.stringify(x)); return rest; };
    return { same: JSON.stringify(strip(a)) === JSON.stringify(strip(b)), diff: [...new Set([...Object.keys(strip(a)), ...Object.keys(strip(b))])].filter(k => JSON.stringify(strip(a)[k]) !== JSON.stringify(strip(b)[k])), id: b && b.id, err: b ? GP.gestaltRecordError(b) : "none", hb: ["Blood Hunter", "Order of the Lycan", "Keen Hunter"].every(n => HB.list.some(x => x.name === n)), from: b?.importedFrom?.app };
  });
  check("15.14 the round trip keeps everything but the id", R.same && R.err === "" && R.id !== "pc-vex" && R.from === "Forge character file", JSON.stringify(R.diff) + R.err);
  check("…and the homebrew is back on this device", R.hb);
  const sheetB = await p.evaluate(() => { const b = PCS.roster.find(x => x.name === "Vex" && x.id !== "pc-vex"); const d = document.createElement("div"); d.innerHTML = gestaltSheetHTML(b); return d.textContent; });
  check("…its sheet renders with the homebrew class's features", /Hunter.s Bane/.test(sheetB), sheetB.slice(0, 300));
  await p.locator("#ruSheetSummary[data-ru-gestalt]:not([hidden])").waitFor();
  check("an imported Gestalt build gets the matching overview and both tracks", await p.locator("#ruSheetSummary").evaluate(el=>
    /Fighter \/ Blood Hunter/.test(el.textContent) && el.querySelector('[data-kind=hp] strong').textContent.startsWith("31 /")));

  // 15.10 and 15.8: a file whose levels disagree is refused; a class name in another letter case is resolved
  const read = (j) => p.evaluate(j => { const D = pcFileRead(j); return D.error || D.c.classTracks.map(t => t.classes[0].classId).join(); }, j);
  const bad = JSON.parse(fs.readFileSync(file, "utf8")); bad.gestalt.characterLevel = 10; bad.gestalt.tracks.forEach(t => t.level = 10);
  check("15.10 a file whose levels disagree isn't imported", /levels in this file disagree/.test(await read(bad)));
  const lower = JSON.parse(fs.readFileSync(file, "utf8")); lower.character.classTracks[0].classes[0].classId = "fighter";
  check("15.8 a core class name in another letter case is resolved", await read(lower) === "Fighter,Blood Hunter");
  const broken = JSON.parse(fs.readFileSync(file, "utf8")); broken.character.characterLevel = 6;
  check("…a record that doesn't check out is refused with the reason", /doesn't check out: .*level/i.test(await read(broken)), await read(broken));
  const swap = JSON.parse(fs.readFileSync(file, "utf8")); swap.ruleset = "standard";
  check("…and so is a file whose ruleset doesn't match its character", /ruleset doesn't match/.test(await read(swap)));
  check("a Standard character's file round-trips too", await p.evaluate(() => { const s = PCS.roster.find(x => x.name === "Mira"), D = pcFileRead(JSON.parse(JSON.stringify(pcFileMake(s)))); return !D.error && D.c.cls === "Fighter" && D.c.level === 5 && D.c.id !== s.id && JSON.stringify(D.c.scores) === JSON.stringify(s.scores) && pcFileMake(s).standard.characterLevel === 5; }));

  // 15.7, 15.9: a 2024 file from another app with Fighter 3 / Wizard 3
  const pair = await p.evaluate(() => {
    const c = generateCharacter({ seed: "p1", name: "Duo", cls: "Fighter", level: 3, ed: "2024" }); pcEnsure(c); c.multi = [{ cls: "Wizard", lv: 3 }];
    const html = pcGestaltPairHTML(c), solo = pcGestaltPairHTML(generateCharacter({ seed: "p2", name: "Solo", cls: "Fighter", level: 3, ed: "2024" }));
    return { html, solo, P: pcGestaltPair(c) };
  });
  check("15.9 a two-class file at the same level says both readings: multiclass level 6 or Gestalt level 3", /character level 6/.test(pair.html) && /character level 3/.test(pair.html) && /impAsGestalt/.test(pair.html), pair.html);
  check("…a one-class file doesn't", pair.solo === "");
  await p.evaluate(() => { const c = generateCharacter({ seed: "p1", name: "Duo", cls: "Fighter", level: 3, ed: "2024" }); pcEnsure(c); c.multi = [{ cls: "Wizard", lv: 3 }]; gbConvertStart(c, { pair: true, file: true }); });
  const pb = await p.evaluate(() => ({ level: CB.level, A: CB.cls, B: CB.clsB, gestalt: CB.gestalt, note: gbConvertNote() }));
  check("15.7 Import as Gestalt opens the Gestalt builder: Fighter and Wizard, character level 3", pb.gestalt && pb.level === 3 && pb.A === "Fighter" && pb.B === "Wizard" && /file you imported stays/.test(pb.note), JSON.stringify(pb));

  // 15.11, 15.12: convert Mira (Standard Fighter 5) from her sheet
  await p.evaluate(() => { CB.on = false; CB.convertFrom = null; RC.id = PCS.roster.find(x => x.name === "Mira").id; pcShow("sheet"); renderRosterTab(); });
  await p.click("#rosterMain [data-pcconvert]");
  const cv = await p.evaluate(() => ({ level: CB.level, A: CB.cls, B: CB.clsB, gestalt: CB.gestalt, scores: CB.gManual, note: document.querySelector("[data-gbconvert]")?.textContent || gbConvertNote() }));
  check("15.11 Convert to Gestalt opens the builder filled in: Fighter, character level 5, her base scores", cv.gestalt && cv.level === 5 && cv.A === "Fighter" && cv.B === "" && cv.scores && Object.values(cv.scores).every(v => v >= 3 && v <= 20), JSON.stringify(cv));
  check("15.12 the builder says the original stays as a backup, with a Save as file button", /stays as it is, as a backup/.test(cv.note) && await p.evaluate(() => /data-gbbackup/.test(gbConvertNote())), cv.note);
  const [bk] = await Promise.all([p.waitForEvent("download"), p.evaluate(() => { const d = document.createElement("div"); d.innerHTML = gbConvertNote(); document.body.append(d); d.querySelector("[data-gbbackup]").click(); d.remove(); })]);
  check("…which downloads her file", bk.suggestedFilename() === "Mira.forgechar.json");
  const made = await p.evaluate(async () => {
    const mira = PCS.roster.find(x => x.name === "Mira"), before = JSON.stringify(mira);
    CB.gManual = { ...CB.gManual, int: 14 }; CB.clsB = "Wizard"; CB.subA = "Champion"; CB.subB = "Evoker"; CB.gSaves = ["con", "int"]; CB.equip = "A";
    const need = gbNeed(); CB.skills = new Set(["Athletics", "Arcana", "History", "Insight", "Investigation", "Perception", "Survival", "Medicine"].slice(0, need));
    gbExpPrune(); const exp = gbExpNeed(); CB.gExp = {}; const P = [...gbProficient()]; for (const [k, n] of Object.entries(exp)) CB.gExp[k] = P.filter(s => GP.expertiseAllowed(k, s) && !Object.values(CB.gExp).flat().includes(s)).slice(0, n);
    const issues = gbIssues(); if (issues.length) return { issues };
    await gbCreate();
    const g = currentPC; return { issues, gestalt: CharacterProgression.isGestalt(g), from: g?.gestaltConvertedFrom, level: g?.characterLevel, kept: JSON.stringify(PCS.roster.find(x => x.id === mira.id)) === before, newId: g && g.id !== mira.id, cleared: !CB.convertFrom };
  });
  check("15.11 finishing makes a new Gestalt Fighter / Wizard 5 that remembers where it came from", made.gestalt && made.level === 5 && made.from?.name === "Mira" && /Fighter 5/.test(made.from?.was || "") && made.newId, JSON.stringify(made));
  check("…the Standard original is unchanged", made.kept);
  check("…and the builder forgets the conversion", made.cleared);
  check("the converted character's sheet says where it came from", await p.evaluate(() => /Converted from Mira/.test(gestaltSheetHTML(currentPC))));

  // 15.13 a player in a shared campaign: the conversion is the player's own; the DM's rules apply if it joins the party
  const camp = await p.evaluate(() => {
    const real = window.Portal, mira = PCS.roster.find(x => x.name === "Mira"), out = {};
    window.Portal = { cloud: true, isDM: () => false, gestaltRules: () => ({ mode: "standard" }) };
    out.std = gbConvertStart(mira);
    window.Portal = { cloud: true, isDM: () => false, gestaltRules: () => ({ mode: "mixed", approval: true }) };
    out.mixed = gbConvertStart(mira); out.note = gbConvertNote();
    CB.on = false; CB.convertFrom = null; window.Portal = real; return out;
  });
  check("15.13 in a Standard-only campaign a player can still convert, for their own character (owner, 2026-12-02)", camp.std === true);
  check("…and the note says the DM's rules and approval apply if it joins the party", camp.mixed === true && /DM's Gestalt rules and approval apply if you add it to the party/.test(camp.note));
  check("the DM sees a converted character marked in the Gestalt rules", await p.evaluate(() => { const g = currentPC; PCS.roster.push(g); const c = blankCampaign("Conv"); c.party = [{ id: "x", pcId: g.id, name: g.name }]; Store.save(c); const html = campaignGestaltHTML(c); PCS.roster.pop(); return /converted from Mira/.test(html); }));
  // code review: a conversion that's cancelled doesn't follow into Change build on another Gestalt character
  await p.evaluate(() => { const mira = PCS.roster.find(x => x.name === "Mira"); RC.id = mira.id; pcShow("sheet"); renderRosterTab(); gbConvertStart(mira); });
  await p.click("[data-cbquit]");
  const leak = await p.evaluate(() => { const vex = PCS.roster.find(x => x.id === "pc-vex"); gbEdit(vex); const out = { note: gbConvertNote(), from: gbRecord().gestaltConvertedFrom || null }; CB.on = false; CB.editId = null; return out; });
  check("a cancelled conversion leaves no note or origin on Change build of another character", leak.note === "" && leak.from === null, JSON.stringify(leak));
  // security review: a file can't carry a damaged edition, or overwrite the campaign's homebrew by reusing its id
  const sec = await p.evaluate(() => {
    const s = PCS.roster.find(x => x.name === "Mira"), f = JSON.parse(JSON.stringify(pcFileMake(s)));
    f.character.ed = "</select><b data-pwn>x</b>";
    const D = pcFileRead(f);
    const mine = HB.list.find(x => x.kind === "class" && x.name === "Blood Hunter") || HB.list[0];
    const g = JSON.parse(JSON.stringify(pcFileMake(s)));
    g.homebrew = [{ ...JSON.parse(JSON.stringify(mine)), name: mine.name + "\u200b", desc: "replaced", pend: true, book: true, from: ["x"], rejected: true }];
    const H = pcFileRead(g), x = H.homebrew[0] || {};
    return { ed: D.c?.ed, mineId: mine.id, newId: x.id, flags: ["pend", "book", "from", "rejected"].filter(k => k in x) };
  });
  check("security review: a damaged edition in a file becomes 2014", sec.ed === "2014", String(sec.ed));
  check("security review: a file's homebrew gets new ids and loses status flags, so it can't overwrite the campaign's", sec.newId && sec.newId !== sec.mineId && sec.flags.length === 0, JSON.stringify(sec));
  check("no page errors", errs.length === 0, errs.join(" | "));
  await browser.close(); server.close(); fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

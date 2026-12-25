// The page's code, styling and built-in data load from fingerprinted files in public/assets/. Run with:  npm run test:assets
// Checks: the files match src/ and data/, each tab can read the data, the monster list is read once and shared,
// a second visit downloads only the page itself, and the app still works with no connection.
// Starts its own static server for public/ that sends the same cache headers as netlify.toml.
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public"), DATA = path.join(__dirname, "..", "..", "data");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".webmanifest": "application/manifest+json" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const hits = {};
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  hits[u.pathname] = (hits[u.pathname] || 0) + 1;
  fs.readFile(f, (e, b) => {
    if (e) { res.writeHead(404); return res.end(); }
    const h = { "content-type": TYPES[path.extname(f)] || "application/octet-stream" };
    if (u.pathname.startsWith("/assets/")) h["cache-control"] = "public, max-age=31536000, immutable";
    if (u.pathname === "/sw.js") h["cache-control"] = "no-cache";
    res.writeHead(200, h); res.end(b);
  });
});

(async () => {
  // the files are up to date with data/*.json
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const files = [...html.matchAll(/(?:src|href)="(\/assets\/[\w.]+)"/g)].map(m => m[1]);
  check("the page names six fingerprinted files (data, code, styling and the entry loader)", files.length === 6 && files.some(f=>/^\/assets\/entry\./.test(f)), files.join(", "));
  const extraMonsters = html.match(/name="forge-extra-monsters" content="([^"]+)"/)?.[1];
  check("the extra monster catalog is lazy", !!extraMonsters && !files.includes(extraMonsters) && !sw.includes(extraMonsters));
  const { legacySpells } = JSON.parse(fs.readFileSync(path.join(DATA, "spell-grants.json"), "utf8"));
  const archiveItemRows = JSON.parse(fs.readFileSync(path.join(DATA, "archive-item-index.json"), "utf8"))
    .flatMap(member => JSON.parse(fs.readFileSync(path.join(DATA, member), "utf8")));
  for (const [name, key] of [["spells", "spellData"], ["monsters", "monsterData"], ["items", "itemData"]]) {
    const f = files.find(x => x.startsWith(`/assets/${name}.`)), js = f && fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), "utf8") : "";
    const w = {}; try { new Function("window", js)(w); } catch { }
    const expected = JSON.parse(fs.readFileSync(path.join(DATA, name + ".json"), "utf8"));
    // Independently assert the documented, legacy-only metadata corrections in the emitted catalog.
    if (name === "spells") {
      const corrections = {"Mass Cure Wounds": {s:"Evocation"}, "Mass Heal": {s:"Evocation"}, "Revivify": {s:"Necromancy"}, "Plant Growth": {t:"1 action or 8 hours"}};
      expected["2014"] = expected["2014"].map(s => !s.src && Object.hasOwn(corrections, s.n) ? {...s, ...corrections[s.n]} : s);
      expected["2014"].push(...legacySpells);
    }
    if (name === "items") {
      const corrections = {"Staff of Swarming Insects": {r:"Rare",rk:2}, "Staff of the Python": {r:"Uncommon",rk:1}};
      const srdResistancePages = {"Boots of the Winterlands":212,"Brooch of Shielding":212,"Cloak of Arachnida":214,"Frost Brand":223,"Ring of Warmth":238,"Staff of Fire":243,"Staff of Frost":243,
        "Black Dragon Scale Mail":219,"Blue Dragon Scale Mail":219,"Brass Dragon Scale Mail":219,"Bronze Dragon Scale Mail":219,"Copper Dragon Scale Mail":219,"Gold Dragon Scale Mail":219,"Green Dragon Scale Mail":219,"Red Dragon Scale Mail":219,"Silver Dragon Scale Mail":219,"White Dragon Scale Mail":219};
      const srdPassiveItems = new Set(["Cloak of the Bat", "Holy Avenger", "Mantle of Spell Resistance", "Robe of the Archmagi",
        "Rod of Alertness", "Spellguard Shield", "Staff of the Magi",
        ...["Acid","Cold","Fire","Force","Lightning","Necrotic","Poison","Psychic","Radiant","Thunder"].map(type => `Ring of ${type} Resistance`)]);
      expected["2014"].mi = expected["2014"].mi.map(s => {
        if (s.src) return s;
        const typed = s.type?.includes("Wondous") ? {...s, type:s.type.replace(/\bWondous\b/g,"Wondrous")} : s;
        const sourcePage = srdResistancePages[s.n];
        const sourced = sourcePage ? {...typed,rulesSource:"SRD 5.1",rulesSourcePage:sourcePage} :
          srdPassiveItems.has(s.n) ? {...typed,rulesSource:"SRD 5.1"} : typed;
        if (!Object.hasOwn(corrections, s.n)) return sourced;
        const c = corrections[s.n]; return {...sourced,...c,type:sourced.type.replace(/^Staff, very rare\b/i,"Staff, "+c.r.toLowerCase())};
      });
      /* C7: SRD 5.1's Shield, +1/+2/+3, missing from the archive, added at build time with stable keys */
      for (const [n, r, rk] of [[1, "Uncommon", 1], [2, "Rare", 2], [3, "Very Rare", 3]])
        expected["2014"].mi.push({k:`srd14_shield-${n}`,n:`Shield, +${n}`,cat:"Armor",type:`Armor (shield), ${r.toLowerCase()}`,r,rk,att:"",cons:false,base:true,
          rulesSource:"SRD 5.1",d:`While holding this shield, you have a +${n} bonus to AC. This bonus is in addition to the shield's normal bonus to AC.`});
    }
    if(name==="items"){
      // Independently verify the legacy fix above; apply the documented revised normalization
      // before exact asset comparison. Each normalizer has separate rule-table and identity tests.
      const {correctRevisedItemVariants}=await import("../../tools/ref-srd-2024-item-variants.mjs");
      const {correctRevisedItemTables}=await import("../../tools/ref-srd-2024-item-tables.mjs");
      const {correctRevisedItemFamilies}=await import("../../tools/ref-srd-2024-item-families.mjs");
      const {correctRevisedItemEquipment}=await import("../../tools/ref-srd-2024-item-equipment.mjs");
      const corrected=correctRevisedItemEquipment(correctRevisedItemFamilies(correctRevisedItemTables(correctRevisedItemVariants(expected))));
      const revised=corrected["2024"].mi, original=expected["2024"].mi;
      check("revised item corrections preserve every source and catalog position",
        JSON.stringify(revised.map(x=>[x.n,x.src,x.page]))===JSON.stringify(original.map(x=>[x.n,x.src,x.page])) &&
        corrected["2014"]===expected["2014"] && corrected["2024"].eq===expected["2024"].eq);
      check("revised item recovery counts and independent scroll/ring rules",
        original.filter(x=>x.d.includes("See the sourcebook")).length===350 &&
        revised.filter(x=>x.d.includes("See the sourcebook")).length===225 &&
        revised.find(x=>x.n==="Spell Scroll (Cantrip)").scrollSaveDC===13 &&
        revised.find(x=>x.n==="Ring of Elemental Command (Air)").spellChargeCosts["Feather Fall"]===0);
      expected["2024"]=corrected["2024"];
    }
    const {validateRecoveryManifest,applyRecoveredCoreSpells,applyRecoveredCoreItems,applyRecoveredCoreMonsters}=await import("../../tools/recovered-content.mjs");
    const approved=validateRecoveryManifest(JSON.parse(fs.readFileSync(path.join(DATA,"recovered-content.json"),"utf8")),JSON.parse(fs.readFileSync(path.join(DATA,"extra-books.json"),"utf8")).books);
    const {addSrdWandChargeContracts,addSrdWandFearChargeContracts,addSrdAccessoryChargeContracts,addSrdLuckBladeChargeContracts,addSrdStaffRodChargeContracts,addSrdWearableChargeContracts,addSrdSimpleChargeContracts,addSrdBindingWandContracts,addSrdFiniteChargeContracts,addSrdCubicGateChargeContracts,addSrdCubeForceChargeContracts,addSrdScarabProtectionChargeContracts,addSrdRingOfShootingStarsChargeContracts,addSrdGemOfBrightnessChargeContracts,addSrdTrackedPoolContracts}=await import("../../tools/ref-srd-item-charges.mjs");
    const {annotateMonsterContent}=await import("../../tools/monster-content-metadata.mjs");
    const sourceBooks=JSON.parse(fs.readFileSync(path.join(DATA,"extra-books.json"),"utf8")).books;
    const chargedItems=name==="items"?addSrdWandChargeContracts(expected):expected;
    const fearItems=name==="items"?addSrdWandFearChargeContracts(chargedItems):expected;
    const accessoryItems=name==="items"?addSrdAccessoryChargeContracts(fearItems):expected;
    const luckItems=name==="items"?addSrdLuckBladeChargeContracts(accessoryItems):expected;
    const staffItems=name==="items"?addSrdStaffRodChargeContracts(luckItems):expected;
    const wearableItems=name==="items"?addSrdWearableChargeContracts(staffItems):expected;
    const simpleChargeItems=name==="items"?addSrdSimpleChargeContracts(wearableItems):expected;
    const bindingItems=name==="items"?addSrdBindingWandContracts(simpleChargeItems):expected;
    const finiteItems=name==="items"?addSrdFiniteChargeContracts(bindingItems):expected;
    const gateItems=name==="items"?addSrdCubicGateChargeContracts(finiteItems):expected;
    const cubeItems=name==="items"?addSrdCubeForceChargeContracts(gateItems):expected;
    const scarabItems=name==="items"?addSrdScarabProtectionChargeContracts(cubeItems):expected;
    const correctedItems=name==="items"?addSrdRingOfShootingStarsChargeContracts(scarabItems):expected;
    const gemItems=name==="items"?addSrdGemOfBrightnessChargeContracts(correctedItems):expected;
    const trackedItems=name==="items"?addSrdTrackedPoolContracts(gemItems):expected;
    let reviewed=name==="spells"?applyRecoveredCoreSpells(expected,approved):name==="items"?applyRecoveredCoreItems(trackedItems,approved):name==="monsters"?applyRecoveredCoreMonsters(expected,approved):expected;
    if(name==="monsters"){
      const {enrichSrdMonsters}=await import("../../tools/srd-monster-descriptions.mjs");
      const {restoreRevisedSrdAttacks}=await import("../../tools/srd-attack-recovery.mjs");
      const {restoreRevisedSrdBossRules}=await import("../../tools/srd-boss-rule-recovery.mjs");
      const {restoreRevisedSrdCastingQualifiers}=await import("../../tools/srd-spellcasting-qualifiers.mjs");
      const {restoreRevisedSrdResourceHeadings}=await import("../../tools/srd-resource-headings.mjs");
      const {addRevisedSrdMonsterGear}=await import("../../tools/srd-monster-gear.mjs");
      const {anchorLegacySrdMonsters}=await import("../../tools/srd-legacy-monster-anchors.mjs");
      const {anchorRevisedSrdMonsterNumericTables}=await import("../../tools/srd-revised-monster-numeric-anchors.mjs");
      const {describeSrdBeasts}=await import("../../tools/srd-beast-descriptions.mjs");
      const {describeSrdFiendsAndUndead}=await import("../../tools/srd-fiend-undead-descriptions.mjs");
      const {describeSrdWorldCreatures}=await import("../../tools/srd-world-descriptions.mjs");
      const {describeSrdHumanoids}=await import("../../tools/srd-humanoid-descriptions.mjs");
      const {describeSrdFeyGiantDragonMonstrosities}=await import("../../tools/srd-fey-giant-dragon-descriptions.mjs");
      const {describeBookMonsters}=await import("../../tools/book-monster-descriptions.mjs");
      // Independent rule, edition, and reference-only assertions live in the focused unit tests.
      // Compare the built bytes with the documented overlays, not the untransformed input.
      const identity = catalog => JSON.stringify(["2014","2024"].map(ed=>catalog[ed].map(m=>[m.n,m.src,m.page])));
      const preserved = identity(reviewed);
      reviewed=describeBookMonsters(describeSrdHumanoids(describeSrdFeyGiantDragonMonstrosities(describeSrdWorldCreatures(describeSrdFiendsAndUndead(describeSrdBeasts(enrichSrdMonsters(reviewed)))))));
      reviewed=restoreRevisedSrdAttacks(reviewed);
      reviewed=restoreRevisedSrdBossRules(reviewed);
      reviewed=restoreRevisedSrdCastingQualifiers(reviewed);
      reviewed=restoreRevisedSrdResourceHeadings(reviewed);
      reviewed=addRevisedSrdMonsterGear(reviewed);
      reviewed=anchorRevisedSrdMonsterNumericTables(anchorLegacySrdMonsters(reviewed));
      check("monster description overlays preserve exact edition and printing identities",identity(reviewed)===preserved);
      for(const ed of ["2014","2024"])reviewed[ed]=annotateMonsterContent(reviewed[ed],ed,sourceBooks);
    }
    /* 2026-12-17: the pages of data/extra-pages.json "core" */
    {const {joinCorePages}=await import("../../tools/extra-pages.mjs");reviewed=joinCorePages(reviewed,JSON.parse(fs.readFileSync(path.join(DATA,"extra-pages.json"),"utf8")),name);}
    if (name === "items") for (const ed of ["2014", "2024"]) {
      const additions = archiveItemRows.filter(r => r.kind === "gear" && r.ed === ed).map(({kind,...row}) => row);
      check(ed + " core gear contains only the expected archive additions",
        additions.length === (ed === "2014" ? 120 : 174) &&
        additions.every(row => row.src && row.page > 0 && row.gp === null && row.w === null));
      reviewed[ed].eq = [...reviewed[ed].eq, ...additions];
    }
    const same = w.DMDATA && JSON.stringify(JSON.parse(w.DMDATA[key])) === JSON.stringify(reviewed);
    check(`${name}: public${f} matches source data with documented edition corrections and grants`, !!same);
    check(`${name}: the file name's fingerprint matches its contents`, !!f && f.includes("." + crypto.createHash("sha256").update(js).digest("hex").slice(0, 10) + "."));
    check(`${name}: the service worker keeps it for offline use`, !!f && sw.includes(`"${f}"`));
  }
  if (extraMonsters) {
    const scope={};
    const extraJs=fs.readFileSync(path.join(ROOT,extraMonsters),"utf8");
    new Function("window",extraJs)(scope);
    const actual=JSON.parse(scope.DMDATA.monsterExtra);
    const {applySupplementalMonsterErrata}=await import("../../tools/supplemental-monster-errata.mjs");
    const {addBlackFlagPrintedStats}=await import("../../tools/supplemental-monster-descriptions.mjs");
    const original=addBlackFlagPrintedStats(applySupplementalMonsterErrata(JSON.parse(fs.readFileSync(path.join(DATA,"extra-monsters.json"),"utf8"))));
    const printings=rs=>rs.filter(r=>r.src==="bfrd").map(({desc,...r})=>r);
    check("Black Flag catalog preserves exact printing identities and mechanics",
      JSON.stringify(printings(actual))===JSON.stringify(printings(original)));
    check("Black Flag original descriptions are emitted on all 97 shared printings",
      actual.filter(r=>r.src==="bfrd"&&r.desc?.trim()).length===97 &&
      /cliff-climbing hag/.test(actual.find(r=>r.src==="bfrd"&&r.n==="Ambush Hag")?.desc||""));
    const hinn=actual.find(r=>r.src==="bfrd"&&r.n==="Hinn");
    check("Black Flag preserves native printed modifiers and the compatibility values",
      hinn?.scores[2]===32 && hinn?.bfrdPrintedStats?.modifiers[2]===11 && hinn?.bfrdPrintedStats?.flatHp===true &&
      actual.filter(r=>r.src==="bfrd"&&r.bfrdPrintedStats?.modifiers.length===6).length===97);
    const legacyTome = rs => rs.filter(r=>r.src==="tob").map(({desc,...r})=>r);
    check("Tome of Beasts 2016 descriptions retain all shared printings and stats",
      JSON.stringify(legacyTome(actual))===JSON.stringify(legacyTome(original)) &&
      actual.filter(r=>r.src==="tob"&&r.desc?.trim()).length===55 &&
      /ice-burrowing elemental/.test(actual.find(r=>r.src==="tob"&&r.n==="Adult Rime Worm")?.desc||""));
    const revisedTome = rs => rs.filter(r=>r.src==="tob-2023").map(({desc,...r})=>r);
    check("all 408 Tome of Beasts 2023 descriptions preserve their printings and stats",
      JSON.stringify(revisedTome(actual))===JSON.stringify(revisedTome(original)) &&
      actual.filter(r=>r.src==="tob-2023"&&r.desc?.trim()).length===408 &&
      /tell when it has heard a lie/.test(actual.find(r=>r.src==="tob-2023"&&r.n==="Suturefly")?.desc||"") &&
      /scroll is a better warning/.test(actual.find(r=>r.src==="tob-2023"&&r.n==="Ink Devil")?.desc||""));
    const tome2 = rs => rs.filter(r=>r.src==="tob2").map(({desc,...r})=>r);
    check("all 383 Tome of Beasts 2 descriptions retain shared identities and source-corrected stat blocks",
      JSON.stringify(tome2(actual))===JSON.stringify(tome2(original)) &&
      actual.filter(r=>r.src==="tob2"&&r.desc?.trim()).length===383 &&
      /spores are visible/.test(actual.find(r=>r.src==="tob2"&&r.n==="Ophio Fungus")?.desc||"") &&
      /greeting in every shape/.test(actual.find(r=>r.src==="tob2"&&r.n==="Huli Jing")?.desc||""));
    const codex = rs => rs.filter(r=>r.src==="ccdx").map(({desc,...r})=>r);
    check("all 356 Creature Codex descriptions retain shared identities and source-corrected stat blocks",
      JSON.stringify(codex(actual))===JSON.stringify(codex(original)) &&
      actual.filter(r=>r.src==="ccdx"&&r.desc?.trim()).length===356 &&
      /A cocoon in a crypt/.test(actual.find(r=>r.src==="ccdx"&&r.n==="Crypt Spider")?.desc||"") &&
      /A sharp corner/.test(actual.find(r=>r.src==="ccdx"&&r.n==="Hound of Tindalos")?.desc||"") &&
      /A red patch of fog/.test(actual.find(r=>r.src==="ccdx"&&r.n==="Crimson Mist")?.desc||""));
    check("published supplement errata preserves full descriptions while updating runtime stats",
      actual.some(r=>r.src==="ccdx"&&r.n==="Manastorm Golem"&&r.hp===91&&r.hd==="14d8+28"&&r.desc?.trim()) &&
      actual.some(r=>r.src==="tob2"&&r.n==="Shadow Giant"&&r.hp===209&&r.hd==="22d12+66"&&r.desc?.trim()) &&
      actual.some(r=>r.src==="ccdx"&&r.n==="Thread-Bound Constrictor Snake"&&r.actions?.some(a=>a[0]==="Bite"&&a[1].includes("reach 10 ft."))));
    const tome3 = rs => rs.filter(r=>r.src==="tob3").map(({desc,...r})=>r);
    check("all 396 Tome of Beasts 3 descriptions retain shared printing identities",
      JSON.stringify(tome3(actual))===JSON.stringify(tome3(original)) &&
      actual.filter(r=>r.src==="tob3"&&r.desc?.trim()).length===396 &&
      actual.some(r=>r.src==="tob3"&&r.n==="Doom Creeper"&&/ominous appearance of the rose/.test(r.desc||"")));
    check("Tome of Beasts 3 errata restores Spread Blight in the action list",
      actual.some(r=>r.src==="tob3"&&r.n==="Nullicorn"&&r.actions.some(a=>a[0]==="Spread Blight (Recharge 5–6)")&&
        !r.actions.some(a=>a[0]==="Ripple of darkness")));


  }
  const SRC = path.join(__dirname, "..", "..", "src");
  const appJs = files.find(x => /^\/assets\/app\.\w+\.js$/.test(x)), appCss = files.find(x => /^\/assets\/app\.\w+\.css$/.test(x));
  const js = appJs ? fs.readFileSync(path.join(ROOT, appJs), "utf8") : "", css = appCss ? fs.readFileSync(path.join(ROOT, appCss), "utf8") : "";
  const srcFiles = fs.readdirSync(path.join(SRC, "app")).filter(f => f.endsWith(".js")).sort();
  let pos = 0, inOrder = true;
  for (const f of srcFiles) { const i = js.indexOf("/*! ======== src/app/" + f + " ======== */", pos); if (i < 0) inOrder = false; else pos = i; }
  check(`app code: has every src/app file, in order (${srcFiles.length} files)`, !!js && inOrder);
  // background pictures: src/backdrop/corridor-<name>.webp -> /assets/backdrop-<name>.<fingerprint>.webp, named in the styling
  const pics = fs.readdirSync(path.join(SRC, "backdrop")).filter(f => f.endsWith(".webp"));
  const built = fs.readdirSync(path.join(ROOT, "assets")).filter(f => /^backdrop-[\w-]+\.\w+\.webp$/.test(f));
  check("there is a wide background picture", pics.includes("corridor-wide.webp"), pics.join(", "));
  let srcCss = fs.readFileSync(path.join(SRC, "app.css"), "utf8") + "\n" + fs.readFileSync(path.join(SRC, "theme-ru.css"), "utf8");
  for (const f of pics) {
    const name = "backdrop-" + f.replace(/^corridor-/, "").replace(/\.webp$/, ""), b = built.find(x => x.startsWith(name + "."));
    const bytes = fs.readFileSync(path.join(SRC, "backdrop", f)), out = b ? fs.readFileSync(path.join(ROOT, "assets", b)) : Buffer.alloc(0);
    check(`${name}: built from src/backdrop/${f}, fingerprint matches its bytes`, !!b && out.equals(bytes) && b.includes("." + crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 10) + "."), b || "missing");
    if (b) srcCss = srcCss.split(`/assets/${name}.webp`).join(`/assets/${b}`);
  }
  const themeFiles = fs.readdirSync(path.join(SRC, "theme"));
  const portraitIds = themeFiles.filter(f => /^portrait-[a-z0-9-]+-(male|female)\.webp$/.test(f)).sort()
    .map(f => f.slice(9,-5));
  srcCss += portraitIds.map(id => '.ru-painted-portrait[data-species-portrait="'+id+'"]{--ru-portrait-art:url("/assets/ru-portrait-'+id+'.webp")}').join("\n");
  check("default portraits have both variants and are not precached", portraitIds.length > 0 &&
    portraitIds.every(id => portraitIds.includes(id.endsWith("-female") ? id.replace(/-female$/, "-male") : id.replace(/-male$/, "-female"))) &&
    !/ru-portrait-[a-z0-9.-]+\.webp/.test(sw));
  for (const f of themeFiles) { /* the Realms Unbound pictures, /assets/ru-<name>.<ext> */
    const ext = path.extname(f), name = "ru-" + path.basename(f, ext), b = fs.readdirSync(path.join(ROOT, "assets")).find(x => x.startsWith(name + ".") && x.endsWith(ext));
    check(`${name}: built from src/theme/${f}, fingerprint matches its bytes`, !!b && fs.readFileSync(path.join(ROOT, "assets", b)).equals(fs.readFileSync(path.join(SRC, "theme", f))), b || "missing");
    if (b) srcCss = srcCss.split(`/assets/${name}${ext}`).join(`/assets/${b}`);
  }
  check("app styling: matches src/app.css and src/theme-ru.css, with the pictures' built names", !!css && css === require("esbuild").transformSync(srcCss, { loader: "css", minify: true }).code);
  check("app styling: every picture it names is fingerprinted", !!css && !/\/assets\/backdrop-[\w-]+\.webp/.test(css));
  const installWebp = [...sw.matchAll(/"([^"]+\.webp)"/g)].map(([,url]) => url);
  check("only the offline wordmark is preloaded; room artwork stays on demand",
    installWebp.length === 1 && /^\/assets\/ru-wordmark\.[a-z0-9]+\.webp$/.test(installWebp[0])
      && fs.existsSync(path.join(ROOT, installWebp[0])), installWebp.join(", "));
  const picUrl = built.find(x => x.startsWith("backdrop-wide.")) ? "/assets/" + built.find(x => x.startsWith("backdrop-wide.")) : "";
  for (const f of [appJs, appCss]) {
    const t = f ? fs.readFileSync(path.join(ROOT, f), "utf8") : "";
    check(`${f}: fingerprint matches its contents and the service worker keeps it`, !!f && f.includes("." + crypto.createHash("sha256").update(t).digest("hex").slice(0, 10) + ".") && sw.includes(`"${f}"`));
  }

  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const errs = [];
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL); await p.waitForFunction(() => typeof generateCharacter === "function");

  // every reader works and the monster list is shared
  const r = await p.evaluate(() => {
    const raw = !!window.DMDATA.spellData && !!window.DMDATA.monsterData && !!window.DMDATA.itemData;
    spLoad(); bsLoad(); itLoad();
    const rand = randMonsters(), idx = mwMonsterIndex([]);
    return {
      raw, spells: SP.data["2014"].length + SP.data["2024"].length, monsters: BS.data["2014"].length + BS.data["2024"].length,
      items: IT.data["2014"].length + IT.data["2024"].length, rand: rand.length, idx: idx.length,
      shared: rand[0] === BS.data["2014"].find(m => m.n === rand[0].n), dropped: !window.DMDATA.spellData && !window.DMDATA.monsterData && !window.DMDATA.itemData,
    };
  });
  const handbook = await p.evaluate(() => ({
    spells: SP.data["2014"].filter(x => x.src === "phb-2014").length,
    items: IT.data["2014"].filter(x => x.src === "dmg-2014").length,
    revised: [...SP.data["2024"], ...IT.data["2024"]].some(x => /^(phb|dmg)-2014$/.test(x.src || "")),
    death: subclassList("2014", "Cleric").some(([n]) => n === "Death Domain") &&
      progressionRows("2014", "subclass", "Cleric", "Death Domain")[1].some(([n]) => n.includes("Touch of Death")),
    oath: subclassList("2014", "Paladin").some(([n]) => n === "Oathbreaker") &&
      subclassList("2024", "Paladin").some(([n]) => n === "Oathbreaker") && subclassEntry("2024","Paladin","Oathbreaker")?.compatibility === true && subclassEntry("2024","Paladin","Oathbreaker")?.ed === "2014",
    credit: bookLine(IT.data["2014"].find(x => x.n === "Sending Stones"))
  }));
  check("2014 handbook spells and items stay in their edition", handbook.spells === 28 + legacySpells.length + 29 && handbook.items === 20 && !handbook.revised, JSON.stringify(handbook));
  check("2014 DMG subclasses show in the builder and progression", handbook.death && handbook.oath);
  check("handbook summaries show printed page attribution", /p. 199.*Rules summary/.test(handbook.credit));
  check("the styling is applied (served as text/css)", await p.evaluate(() => [...document.styleSheets].some(s => /\/assets\/app\.\w+\.css$/.test(s.href || "") && s.cssRules.length > 100) && getComputedStyle(document.body).fontFamily.includes("Crimson")));
  check("the page is in standards mode", await p.evaluate(() => document.compatMode === "CSS1Compat"));
  check("the data is there before the app starts", r.raw);
  check("spells, monsters and items all load", r.spells > 600 && r.monsters > 600 && r.items > 600, JSON.stringify(r));
  check("random encounters and imports use the same monster list as the Monster Manual", r.shared && r.rand > 100 && r.idx > 300, JSON.stringify(r));
  check("the text copies are dropped once read", r.dropped);
  await p.goto(URL + "#spells"); await p.waitForFunction(() => document.querySelectorAll("#view-spells .sp-row, #view-spells [data-sp], #spList > *").length > 5, null, { timeout: 10000 }).then(() => check("Spells tab lists spells", true), () => check("Spells tab lists spells", false));

  // a second visit doesn't download the data again
  await p.evaluate(() => navigator.serviceWorker.ready);
  check("the first visit does not download the extra monster catalog", !hits[extraMonsters]);
  await p.reload(); await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  for (const k of Object.keys(hits)) delete hits[k];
  await p.reload(); await p.waitForFunction(() => typeof generateCharacter === "function");
  check("a second visit doesn't download the code, styling or data", files.every(f => !hits[f]), JSON.stringify(hits));
  check("…but does fetch the page fresh, so updates show", hits["/"] >= 1, JSON.stringify(hits));

  check("the extra catalog has stayed off the startup path", !hits[extraMonsters]);
  await p.goto(URL + "#compendium");
  const results = p.locator("#compendiumResults");
  const query = p.locator("#compendiumQuery");
  const count = p.locator("#compendiumCount");
  await results.getByRole("button").first().waitFor();
  const firstPage = await results.getByRole("button").allTextContents();
  check("the Compendium lists its first page before typing", firstPage.length === 60
    && await query.inputValue() === "" && /^Showing 1–60 of /.test(await count.textContent()));
  await p.getByRole("button", { name: "Next page" }).click();
  check("Compendium can browse beyond the first page", /^Showing 61–120 of /.test(await count.textContent())
    && (await results.getByRole("button").allTextContents())[0] !== firstPage[0]);
  await p.getByRole("button", { name: "Previous page" }).click();
  check("returning to the first page restores its entries", (await results.getByRole("button").allTextContents())[0] === firstPage[0]);
  await p.locator("#compendiumType").selectOption("Spell");
  await results.getByRole("button").first().waitFor();
  check("type filters work before typing", (await results.locator("small").allTextContents()).every(label => label.startsWith("Spell")));
  await p.getByRole("button", { name: "Next page" }).click();
  await query.fill("fireb");
  await results.getByRole("button", { name: /Fireball.*Spell/ }).first().waitFor();
  check("a partial name searches all pages and resets pagination", /^Showing 1–/.test(await count.textContent()));
  await p.locator("#compendiumType").selectOption("");
  await query.fill("Fireball");
  await results.getByRole("button", { name: /Fireball.*Spell/ }).first().click();
  const fireballDialog = p.locator("#characterReference[open]");
  const fireballOverview = fireballDialog.getByRole("tab", { name: "Overview", exact: true });
  /* spells open on Rules, with Overview as the second tab (owner, 2026-12-07) */
  const fireballTabs = await fireballDialog.getByRole("tab").allTextContents();
  check("compendium opens spell details on the Rules tab first", JSON.stringify(fireballTabs) === '["Rules","Overview"]' &&
    await fireballDialog.getByRole("tab", { name: "Rules", exact: true }).getAttribute("aria-selected") === "true" &&
    await fireballDialog.getByText("Casting time").isVisible(), JSON.stringify(fireballTabs));
  await fireballOverview.click();
  check("Fireball's sourced Overview is the second tab",
    await fireballOverview.getAttribute("aria-selected") === "true" &&
    await fireballDialog.getByRole("tabpanel").getByRole("link", { name: "2024 Basic Rules: Fireball" }).isVisible());
  const monsterIndex = html.match(/name="forge-monster-index" content="([^"]+)"/)?.[1];
  const legacyReferences = html.match(/name="forge-book-references-2014" content="([^"]+)"/)?.[1];
  check("an all-types spell search uses the small monster index", !!hits[monsterIndex] && !hits[extraMonsters]);
  check("a revised-edition search does not fetch 2014 references", !hits[legacyReferences]);
  await p.locator("#characterReference").getByRole("button", { name: "Close" }).click();
  await p.locator("#compendiumType").selectOption("Other rules");
  await query.fill("exhaustion");
  await results.getByRole("button", { name: /Exhaustion.*Rules glossary/ }).first().click();
  const glossaryDialog=p.locator("#characterReference");
  check("revised glossary definition displays actual conditions and source attribution",
    /SRD 5\.2\.1/.test(await glossaryDialog.innerText()) &&
    /2 times your Exhaustion level/.test((await glossaryDialog.innerText()).replace(/\s+/g," ")) &&
    /5 times your Exhaustion level/.test((await glossaryDialog.innerText()).replace(/\s+/g," ")));
  await glossaryDialog.getByRole("button", {name:"Close"}).click();
  const glossaryAudit=await p.evaluate(async()=>({
    revised:(await compendiumMatches({ed:"2024",type:"Other rules"})).rows.filter(x=>x.group==="Rules glossary").length,
    legacy:(await compendiumMatches({ed:"2014",type:"Other rules"})).rows.filter(x=>x.group==="Rules glossary").length
  }));
  /* C5 (2026-12-08): the 2014 rules list the 15 SRD 5.1 conditions and the 98 headings of its rules chapters in the glossary */
  check("the 155 revised glossary definitions browse in 2024, and the 15 SRD 5.1 conditions plus 98 SRD 5.1 rules entries in 2014",glossaryAudit.revised===155&&glossaryAudit.legacy===113,JSON.stringify(glossaryAudit));
  /* 2026-12-17: the Forge's own book spells, magic items and monsters with no recorded page get it from data/extra-pages.json "core" */
  const corePages=await p.evaluate(async()=>{const out=[];for(const [type,n] of [["Spell","Mind Sliver"],["Item","Enspelled Armor"],["Monster","Felhound"]]){
    const row=(await compendiumMatches({ed:"2024",type,query:n})).rows.find(x=>x.name===n);const b=document.createElement("button");document.body.append(b);
    const d=await row.open(b);out.push(/Source:[^·]*, p\. \d+/.exec(d.textContent.replace(/\s+/g," "))?.[0]||"none");d.close();b.remove();}return out;});
  check("book spells, magic items and monsters that had no page show it",/Player's Handbook \(2024\).*p\. 298$/.test(corePages[0])&&/p\. 258$/.test(corePages[1])&&/World of Warcraft.*p\. 228$/.test(corePages[2]),JSON.stringify(corePages));
  await p.locator("#compendiumType").selectOption("");
  await query.fill("Fireball");
  await p.locator("#compendiumEdition").selectOption("2014");
  await results.getByRole("button", { name: /Fireball.*2014/ }).first().waitFor();
  check("compendium respects the edition filter", !/2024/.test(await results.innerText()) && !!hits[legacyReferences]);
  await query.clear();
  await results.getByRole("button").first().waitFor();
  check("clearing the search restores the selected edition's catalog", /^Showing 1–60 of /.test(await count.textContent())
    && (await results.locator("small").allTextContents()).every(label => label.includes("2014")));

  await query.fill("abi dalz");
  await results.getByRole("button", { name: /Abi-Dalzim/ }).first().click();
  /* Abi-Dalzim's Horrid Wilting has full rules since C5 (2026-12-07) */
  check("punctuation-insensitive search opens the source-specific spell", /Xanathar.s Guide to Everything/.test(await p.locator("#characterReference").innerText()) && /Full rules in the Forge's own words/.test(await p.locator("#characterReference").innerText()));
  await p.locator("#characterReference").getByRole("button", { name: "Close" }).click();
  /* a feat book reference shows the book's full rules (2026-12-07), which replace its short summary from 2026-11-26 */
  await query.fill("squat nimbleness");
  await results.getByRole("button", { name: /Squat Nimbleness.*Book reference/ }).first().click();
  const featRef = p.locator("#characterReference");
  await featRef.getByRole("tab", { name: "Rules" }).click();
  check("a book reference feat shows the book's full rules", await featRef.getByText(/the book's full rules/).isVisible()
    && /uncommonly nimble/.test(await featRef.innerText()) && !/Needs: dwarf or a Small species/.test(await featRef.innerText())
    && /p\. 75/.test(await featRef.innerText()));
  await featRef.getByRole("button", { name: "Close" }).click();
  /* an "Other rules" entry that two books share takes the summary keyed to its own book */
  await query.fill("enhanced defense");
  await results.getByRole("button", { name: /Enhanced Defense.*Book reference/ }).first().click();
  check("an Other rules reference shows its summary", /Artificer infusion for armor or a shield/.test(await featRef.innerText()));
  await featRef.getByRole("button", { name: "Close" }).click();
  /* Dungeon Master's Guide items (2026-11-26): free-rules text when the SRD has the item, else a summary */
  await query.fill("ioun stone agility");
  await results.getByRole("button", { name: /Ioun Stone, Agility.*Book reference/ }).first().click();
  check("a book item the free rules have shows their full text", /called Ioun Stone of Agility there/.test(await featRef.innerText())
    && /Dexterity score increases by 2/.test(await featRef.innerText()));
  await featRef.getByRole("button", { name: "Close" }).click();
  await query.fill("driftglobe");
  await results.getByRole("button", { name: /Driftglobe.*Book reference/ }).first().click();
  check("a book item only in its book shows its summary", /A short summary/.test(await featRef.innerText()) && /follow you/.test(await featRef.innerText()));
  await featRef.getByRole("button", { name: "Close" }).click();
  await query.fill("bead of nourishment");
  await results.getByRole("button", { name: /Bead of Nourishment.*Book reference/ }).first().click();
  check("a magic item from another book shows its summary", /feeds you for a day/.test(await featRef.innerText()));
  await featRef.getByRole("button", { name: "Close" }).click();
  await query.fill("way of shadow");
  await results.getByRole("button", { name: /Way of Shadow.*Book reference/ }).first().click();
  /* since 2026-12-07 a subclass reference opens on its Overview (the book's opening); its summary is on the Rules tab */
  check("a book subclass opens on its Overview", /Level 3: Way of Shadow/.test(await featRef.innerText()));
  await featRef.getByRole("tab", { name: "Rules", exact: true }).click();
  /* since 2026-12-07 (step 3) the Rules tab has the book's full text in place of the summary */
  check("a book subclass shows the book's full text", /Shadow Step \(6th level\) · You gain the ability to step from one shadow into another/.test(await featRef.innerText()));
  await featRef.getByRole("button", { name: "Close" }).click();
  await query.fill("silvered weapon");
  await results.getByRole("button", { name: /Silvered Weapon.*Book reference/ }).first().click();
  check("everyday book items say Rarity none, not unknown", /Rarity · none/.test(await featRef.innerText()));
  await featRef.getByRole("button", { name: "Close" }).click();
  await p.locator("#compendiumQuery").fill("Test campaign spell");
  await p.evaluate(() => hbSet([{ id: "compendium-test", kind: "spell", name: "Test campaign spell", desc: "A campaign spell.", ed: "2014" }]));
  await results.getByRole("button", { name: /Test campaign spell/ }).waitFor();
  check("compendium updates when campaign homebrew arrives", /Homebrew/.test(await results.innerText()));
  await p.evaluate(() => hbSet([]));
  await p.waitForFunction(() => $("#compendiumCount").textContent === "0 matches");
  check("compendium drops removed campaign homebrew", !/Test campaign spell/.test(await results.innerText()));
  await p.locator("#compendiumType").selectOption("Monster");
  await query.fill("tome bea 3");
  const monster = results.getByRole("button", { name: /Tome of Beasts 3/ }).first();
  await monster.waitFor();
  check("search lists extra monsters before loading their stat blocks", !hits[extraMonsters]);
  await monster.click();
  await p.locator("#characterReference[open]").waitFor();
  check("opening an extra monster loads the full catalog once", hits[extraMonsters] === 1);
  await p.locator("#characterReference").getByRole("button", { name: "Close" }).click();
  await p.waitForFunction(url => caches.match(url).then(Boolean), extraMonsters);

  if (picUrl) await p.evaluate(u => fetch(u).then(r => r.blob()), picUrl);
  await p.waitForTimeout(300);
  // with no connection the app still has its data
  await ctx.setOffline(true);
  await p.goto(URL + "#spells").catch(() => {});
  const off = await p.waitForFunction(() => typeof spLoad === "function", null, { timeout: 10000 }).then(() => p.evaluate(() => { spLoad(); bsLoad(); itLoad(); return SP.data["2024"].length > 100 && BS.data["2024"].length > 100 && IT.data["2024"].length > 100; })).catch(e => String(e));
  check("offline: spells, monsters and items still load", off === true, String(off));
  await p.reload().catch(() => {});
  const cachedExtra = await p.evaluate(() => dmLoadExtraMonsters());
  check("offline: the previously opened extra catalog still loads", cachedExtra === true);
  const pic = picUrl ? await p.evaluate(u => fetch(u).then(r => r.ok && r.headers.get("content-type") === "image/webp").catch(e => String(e)), picUrl) : "no picture";
  check("offline: the background picture comes from the saved copy", pic === true, String(pic));
  await ctx.setOffline(false);

  check("no page errors", errs.length === 0, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll data file checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

/* Paladin oath features beyond the four core oaths (2026-12-17). Run after npm run build. */
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");

(async () => {
  const root = path.resolve(__dirname, "../../public");
  const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
  const server = http.createServer(async (req, res) => {
    const p = new URL(req.url, "http://x").pathname;
    const f = path.resolve(root, "." + (p === "/" ? "/index.html" : p));
    if (!f.startsWith(root + path.sep)) return res.writeHead(403).end();
    try { const b = await readFile(f); if (types[path.extname(f)]) res.setHeader("Content-Type", types[path.extname(f)]); res.end(b); } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport:{ width:1440, height:1000 } });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, { waitUntil:"domcontentloaded" });
    await page.waitForFunction(() => typeof generateCharacter === "function" && typeof paladinPassiveFx === "function");

    const r = await page.evaluate(() => {
      const out = { missing: [], useErr: [], hate: {}, init: {}, genie: "", act: {}, restores: {} };
      const mk = (ed, sub, lv = 20) => { const c = pcEnsure(generateCharacter({ seed:"PO"+ed+sub+lv, ed, cls:"Paladin", level:lv, race:"Human", bg:"Soldier", subclass:sub })); pcInvUpgrade(c); pcRecompute(c); return c; };
      for (const ed of ["2014", "2024"]) for (const [sub] of subclassList(ed, "Paladin")) {
        const c = mk(ed, sub), names = pcAbilities(c).map(a => a.name);
        for (const row of subclassFeatureRows(ed, "Paladin", sub)) {
          if (/Spells|Tenets|Printed|Restriction|^Channel Divinity$/.test(row.n)) continue;
          if (!names.includes(row.n)) out.missing.push(ed + " " + sub + ": " + row.n);
        }
        for (const a of pcAbilities(c)) {
          const S = ACT[a.name]; if (!S) continue;
          try {
            const ch = typeof S.choices === "function" ? S.choices(c) : S.choices || [];
            for (const [k] of (ch.length ? ch : [[null]])) { if (S.kind === "toggle" || S.kind === "persist") { if (S.fx) S.fx(c, k); } else if (S.use) { const m = S.use(c, k, 5); if (m == null) out.useErr.push(ed + " " + sub + " " + a.name + " empty"); } }
          } catch (e) { out.useErr.push(ed + " " + sub + " " + a.name + " " + e.message); }
        }
      }
      const hate = mk("2014", "Oathbreaker", 10); pcRecompute(hate);
      out.hate = { dmg: pcAttacks(hate).filter(a => a.iid && a.melee).map(a => a.dmg + "|" + a.tags.join(",")), cha: Math.max(1, hate.mods.cha) };
      const w = mk("2024", "Oath of the Watchers", 7), w6 = mk("2024", "Oath of the Watchers", 6);
      out.init = { with: w.init - w.mods.dex, without: w6.init - w6.mods.dex, prof: w.prof };
      const g = mk("2024", "Oath of the Noble Genies", 5); out.genie = JSON.stringify(pcFx(g).acUnarm) + " " + (10 + g.mods.dex + g.mods.cha);
      const ic = mk("2014", "Oath of Conquest"); ic.active = { "Invincible Conqueror": true }; out.act.res = [...pcFx(ic).res].length;
      const fire = mk("2014", "Oath of the Elements"); fire.active = { "Elemental Strike.": "fire" }; out.act.strike = pcAttacks(fire).filter(a => a.iid && a.melee).map(a => (a.extra || []).join("|")).join("~");
      for (const [ed, sub] of [["2024", "Oath of the Ancients"], ["2024", "Oath of Vengeance"], ["2024", "Oath of Glory"], ["2014", "Oath of Glory"], ["2024", "Oath of the Noble Genies"]]) out.restores[ed + sub] = pcAbilities(mk(ed, sub)).map(a => a.name).filter(n => /^Restore /.test(n)).join(",");
      const res = mk("2024", "Oath of the Crown"); out.def = Object.fromEntries(defList(res));
      return out;
    });
    assert.deepEqual(r.missing, [], "every oath feature shows in the Abilities box: " + r.missing.join("; "));
    assert.deepEqual(r.useErr, []);
    assert.ok(r.hate.dmg.every(d => d.includes("Aura of Hate +" + r.hate.cha)), JSON.stringify(r.hate));
    assert.equal(r.init.with - r.init.without, r.init.prof, "Aura of the Sentinel adds proficiency to initiative");
    assert.ok(r.genie.includes("Genie's Splendor") && r.genie.includes(String(r.genie.split(" ").pop())), r.genie);
    assert.ok(r.act.res >= 12, "Invincible Conqueror resists all damage");
    assert.ok(/ fire \(Elemental Strike\)/.test(r.act.strike), r.act.strike);
    assert.ok(/Restore Elder Champion/.test(r.restores["2024Oath of the Ancients"]) && /Restore Avenging Angel/.test(r.restores["2024Oath of Vengeance"]) && /Restore Living Legend/.test(r.restores["2024Oath of Glory"]) && /Restore Living Legend/.test(r.restores["2014Oath of Glory"]) && /Restore Noble Scion/.test(r.restores["2024Oath of the Noble Genies"]), JSON.stringify(r.restores));
    assert.deepEqual(r.def["Advantage on"], ["saves vs paralysis", "saves vs stunning"]);
    assert.deepEqual(errors, []);
    console.log("PASS paladin-oaths");
  } finally { await browser?.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

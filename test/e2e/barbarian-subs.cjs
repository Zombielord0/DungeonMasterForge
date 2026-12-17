/* Barbarian subclass features (2026-12-17): Relentless Rage, Storm Aura, Wild Surge, Form of the Beast, totems, dragon aspects, rage resistances. */
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");
(async () => {
  const root = path.resolve(__dirname, "../../public");
  const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
  const server = http.createServer(async (req, res) => {
    const p = new URL(req.url, "http://x").pathname, f = path.resolve(root, "." + (p === "/" ? "/index.html" : p));
    if (!f.startsWith(root + path.sep)) return res.writeHead(403).end();
    try { const b = await readFile(f); if (types[path.extname(f)]) res.setHeader("Content-Type", types[path.extname(f)]); res.end(b); } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport:{width:1440,height:1000} });
    page.setDefaultTimeout(20000);
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, { waitUntil:"domcontentloaded" });
    await page.waitForFunction(() => typeof rosterCur === "function" && typeof generateCharacter === "function");
    const r = await page.evaluate(() => {
      const mk = (ed, lv, sub) => { const c = pcEnsure(generateCharacter({ ed, cls:"Barbarian", level:lv, seed:"bs", race:"Human", bg:"Soldier", method:"array", bonus:"fixed", subclass:sub })); c.id = "bs" + Math.random().toString(36).slice(2); PCS.roster.push(c); RC.id = c.id; renderRosterMain(); return c; };
      const out = {};
      const a = mk("2014", 11, "none"); actRun(a, "Rage");
      out.rr1 = a.relentlessUses || 0; actRun(a, "Relentless Rage"); out.rr2 = a.relentlessUses || 0;
      pcRest(a, "short"); out.rrReset = a.relentlessUses || 0;
      const s = mk("2014", 14, "Path of the Storm Herald"); s.active = { "Storm Aura":"sea" }; actRun(s, "Rage"); pcRecompute(s);
      const fx = pcFx(s); out.stormRes = [...fx.res].join(","); out.stormSwim = s.swim || fx.swim || 0;
      const t = mk("2014", 14, "Path of the Totem Warrior"); t.active = { "Totem Spirit":"elk" }; actRun(t, "Rage"); pcRecompute(t); out.elk = t.speed;
      const b = mk("2014", 5, "Path of the Beast"); b.active = { "Form of the Beast":"claws" }; actRun(b, "Rage"); pcRecompute(b);
      out.claws = b.attacks.some(x => /Claws/.test(x.name));
      const h = mk("2014", 12, "Path of the Dragon"); h.active = { "Aspect of the Dragon":"hide", "Totem Dragon":"fire" }; actRun(h, "Rage"); pcRecompute(h);
      out.dragonRes = [...pcFx(h).res].join(",");
      const f = mk("2014", 5, "Path of Wild Magic"); actRun(f, "Rage");
      out.surge = typeof actRun(f, "Wild Surge");
      const e = mk("2014", 12, "Path of the Elements"); actRun(e, "Rage"); pcRecompute(e);
      out.elem = [...pcFx(e).res].join(",");
      const z = mk("2014", 6, "Path of the Zealot"); actRun(z, "Rage"); pcRecompute(z);
      out.fury = z.attacks.some(x => /1d6\+3 radiant/.test(x.dmg + " " + (x.extra || "")));
      const hf = mk("2014", 6, "Path of Hellfire"); actRun(hf, "Rage"); pcRecompute(hf);
      out.hell = hf.attacks.some(x => /1d6 fire/.test(x.dmg + " " + (x.extra || "")));
      const bk = mk("2014", 14, "Path of the Berserker"); out.retal = String(actRun(bk, "Retaliation"));
      const sg = mk("2024", 9, "Path of the Spiritual Guardian"); out.sg = pcAbilities(sg).map(x => x.name).join("|");
      return out;
    });
    assert.equal(r.rr1, 0); assert.equal(r.rr2, 1); assert.equal(r.rrReset, 0, "rest resets Relentless Rage DC");
    assert.match(r.stormRes, /lightning/); assert.ok(r.stormSwim >= 30, "Sea storm soul swim");
    assert.equal(r.elk, 55, "Elk +15 ft");
    assert.ok(r.claws, "Form of the Beast claws");
    assert.match(r.dragonRes, /fire/);
    assert.equal(r.surge, "string");
    assert.match(r.elem, /fire/);
    assert.ok(r.fury, "Divine Fury extra damage on attacks"); assert.ok(r.hell, "Hellish Aspect extra damage");
    assert.match(r.retal, /Retaliation/);
    console.log(JSON.stringify({fury:r.fury,hell:r.hell,retal:r.retal,sg:r.sg}));
    assert.deepEqual(errors, []);
    console.log("PASS Barbarian subclass features");
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

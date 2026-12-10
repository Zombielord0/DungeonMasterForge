// TV extras: initiative and handouts on the player screen. Run with:  npm run test:tv
const http = require("http"), fs = require("fs"), path = require("path");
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

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const errs = [];
  const waiting = await ctx.newPage();
  await waiting.goto(URL+"player.html");
  await waiting.locator("#wait img").evaluate(img => img.decode());
  check("the waiting player screen uses Realms Unbound branding", await waiting.title() === "Player Screen · Realms Unbound" && await waiting.getByAltText("Realms Unbound").isVisible());
  await waiting.close();
  const dm = await ctx.newPage(); dm.on("pageerror", e => errs.push("dm: " + e.message));
  await dm.goto(URL + "#tracker"); await dm.waitForFunction(() => typeof hostStart === "function");
  await dm.click("#newCamp"); await dm.waitForTimeout(300);
  const eid = await dm.evaluate(() => {
    const c = curCamp(); const e = newEncounter(null, "Goblin ambush", 3, [{ name: "Goblin", stat: "Goblin", cr: monCR("Goblin"), count: 3, boss: false }]);
    c.encounters = c.encounters || []; c.encounters.push(e); subTab = "encounters"; Store.save(c); renderTracker(); return e.id;
  });
  const obs = await ctx.newPage(); await obs.goto(URL + "observer-404");
  await obs.evaluate(() => { window.__msgs = []; new BroadcastChannel("dmforge.map").onmessage = e => window.__msgs.push(e.data); });

  // ---------- what the TV may know about a fight ----------
  const rows = await dm.evaluate(id => {
    const c = curCamp(), e = findEnc(c, id); e.enemies.forEach((m, i) => m.init = 20 - i); e.round = 2; e.turn = e.enemies[0].id;
    e.enemies[0].hp = Math.floor(e.enemies[0].max / 2); e.enemies[1].hp = 0;
    return tvInitRows(c, e);
  }, eid);
  check("TV turn order lists everyone with initiative", rows.length === 3);
  check("TV turn order marks whose turn it is", rows[0].cur === true && rows.filter(r => r.cur).length === 1);
  check("a monster at half HP shows as Bloodied", rows[0].state === "Bloodied");
  check("a monster at 0 HP shows as Down", rows[1].state === "Down");
  check("an unhurt monster shows no state", rows[2].state === "");
  check("TV rows carry no HP numbers", rows.every(r => Object.keys(r).sort().join() === "cur,foe,name,state"));

  // ---------- show the fight on the TV ----------
  await dm.evaluate(() => renderTracker());
  const tvBtn = `[data-ea="tv"][data-eid="${eid}"]`;
  const [tv] = await Promise.all([ctx.waitForEvent("page"), dm.click(tvBtn)]);
  tv.on("pageerror", e => errs.push("tv: " + e.message));
  await tv.waitForSelector("#tv");
  const frames = () => tv.evaluate(() => window.tvFrames || 0);
  const waitFrame = async (n, ms = 8000) => tv.waitForFunction(n => (window.tvFrames || 0) > n, n, { timeout: ms }).then(() => true, () => false);
  await dm.bringToFront();
  check("Show on TV starts the player screen and sends the fight", await waitFrame(0));
  check("the wordmark does not cover a shared map or fight", await tv.locator("#wait").isHidden());
  check("the encounter is marked as on the TV", await dm.evaluate(id => HOST.enc && HOST.enc.eid === id, eid));
  await dm.waitForTimeout(200);
  check("the button now offers to take it off the TV", /Off TV/.test(await dm.textContent(tvBtn)));
  let n = await frames(); await dm.click(`[data-ea="next"][data-eid="${eid}"]`);
  check("Next turn updates the TV", await waitFrame(n));
  n = await frames(); await dm.click(tvBtn);
  check("Off TV sends a picture without the fight", await waitFrame(n) && await dm.evaluate(() => !HOST.enc));

  // ---------- stale outgoing frames cannot overtake requested pictures ----------
  await dm.evaluate(() => {
    const proto = HTMLCanvasElement.prototype, realBlob = proto.toBlob;
    proto.toBlob = function(callback, ...args) {
      proto.toBlob = realBlob;
      return realBlob.call(this, blob => { window.__releaseOldTvFrame = () => callback(blob); }, ...args);
    };
    hostSend();
  });
  await dm.waitForFunction(() => typeof window.__releaseOldTvFrame === "function");

  // ---------- handouts ----------
  await dm.goto(URL + "#map"); await dm.waitForFunction(() => typeof hostStart === "function"); await dm.evaluate(() => mapMode("run")); /* the Player Screen is in Run (2026-11-25) */
  await dm.evaluate(() => renderMap());
  // switching tabs doesn't reload the page, so the player screen is still being hosted
  check("hosting carries on when moving to the map tab", await dm.evaluate(() => HOST.on)); await dm.bringToFront();
  const png = Buffer.from(await dm.evaluate(() => { const c = document.createElement("canvas"); c.width = 400; c.height = 800; const g = c.getContext("2d"); g.fillStyle = "#3a6"; g.fillRect(0, 0, 400, 800); return c.toDataURL("image/png").split(",")[1]; }), "base64");
  n = await frames(); await dm.setInputFiles("#handoutFile", { name: "forge-handout.png", mimeType: "image/png", buffer: png });
  check("a picture handout goes to the TV", await waitFrame(n));
  const portrait = await tv.waitForFunction(() => {
    const rect = window.tvRect;
    return rect && Math.abs(rect.w / rect.h - 0.5) < 0.02;
  }, null, { timeout: 5000, polling: 50 }).then(() => true, () => false);
  const ar = await tv.evaluate(() => window.tvRect.w / window.tvRect.h);
  check("the TV shows the picture's own shape", portrait, ar);
  check("a superseded map frame is not sent over the handout", await dm.evaluate(() => {
    const ch = HOST.ch, post = ch.postMessage;
    let staleSent = false;
    ch.postMessage = function(...args) { staleSent = true; return post.apply(this, args); };
    try { window.__releaseOldTvFrame(); }
    finally { ch.postMessage = post; delete window.__releaseOldTvFrame; }
    return !staleSent;
  }));
  check("the DM sees that a handout is showing", await dm.evaluate(() => HOST.show === "handout") && await dm.isVisible("#handoutBack"));
  n = await frames(); await dm.click("#handoutBack");
  check("Back to map returns the TV to the map", await waitFrame(n) && await dm.evaluate(() => HOST.show === "map"));
  await dm.fill("#handoutText", "To whoever finds this: the vault key lies beneath the third statue."); await dm.fill("#handoutTitle", "A torn letter");
  n = await frames(); await dm.click("#handoutTextShow");
  check("a written handout goes to the TV", await waitFrame(n) && await dm.evaluate(() => HOST.show === "handout"));
  n = await frames(); await dm.click("#handoutBack"); await waitFrame(n);

  // Force the older picture to finish bitmap decoding after a newer portrait.
  await tv.evaluate(() => {
    const bitmap = window.createImageBitmap;
    window.createImageBitmap = async (...args) => {
      const decoded = await bitmap.apply(window, args);
      if (decoded.width === 401 && decoded.height === 203) {
        await new Promise(release => { window.__releaseOldTvBitmap = release; });
        window.createImageBitmap = bitmap;
      }
      return decoded;
    };
  });
  const sendTestImage = (w, h) => dm.evaluate(async ([w, h]) => {
    const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    HOST.ch.postMessage({ t:"frame", blob });
  }, [w,h]);
  await sendTestImage(401,203);
  await tv.waitForFunction(() => typeof window.__releaseOldTvBitmap === "function");
  n = await frames();
  await sendTestImage(333,666); await waitFrame(n);
  const newFrame = await tv.evaluate(() => {
    const before = window.tvFrames;
    window.__releaseOldTvBitmap(); delete window.__releaseOldTvBitmap;
    return new Promise(resolve => setTimeout(() => {
      const r = window.tvRect;
      resolve(window.tvFrames === before && !!r && Math.abs(r.w / r.h - .5) < .02);
    }, 0));
  });
  check("late bitmap decoding cannot replace a newer portrait", newFrame);

  check("TV still only receives pictures, pings and bye", await obs.evaluate(() => window.__msgs.length > 0 && window.__msgs.every(m => Object.keys(m).every(k => ["t", "blob", "x", "y"].includes(k)) && ["frame", "ping", "bye"].includes(m.t))));
  // ---------- the owner's bug (2026-11-25): after the TV window is closed, Show on TV opens it again ----------
  {
    for (const pg of ctx.pages()) if (/player\.html/.test(pg.url())) await pg.close();
    await dm.bringToFront(); await dm.waitForTimeout(300);
    await dm.evaluate(() => { location.hash = "tracker"; HOST.enc = null; subTab = "encounters"; renderTracker(); }); await dm.waitForTimeout(300);
    const tvBtn = `[data-ea="tv"][data-eid="${eid}"]`;
    const pop = ctx.waitForEvent("page", { timeout: 4000 }).catch(() => null);
    await dm.click(tvBtn);
    check("Show on TV opens the TV window again after it was closed", !!(await pop));
    for (const pg of ctx.pages()) if (/player\.html/.test(pg.url())) await pg.close();
    /* the button resets itself to Show on TV within 2 s of the window closing (2026-11-25), so wait for that, then show again */
    await dm.bringToFront(); await dm.waitForFunction(id => /Show on TV/.test(document.querySelector(`[data-ea="tv"][data-eid="${id}"]`)?.textContent || ""), eid, { timeout: 5000 }).catch(() => {});
    const pop2 = ctx.waitForEvent("page", { timeout: 4000 }).catch(() => null);
    await dm.click(tvBtn); /* Show on TV once more */
    check("…and again after the TV window was closed a second time", !!(await pop2));
    for (const pg of ctx.pages()) if (/player\.html/.test(pg.url())) await pg.close();
    await dm.bringToFront(); await dm.evaluate(() => { location.hash = "map"; mapMode("run"); }); await dm.waitForTimeout(400);
    const pop3 = ctx.waitForEvent("page", { timeout: 4000 }).catch(() => null);
    await dm.click("#hostStart");
    check("Host for players opens the window again (instead of switching off) when it was closed", !!(await pop3) && await dm.evaluate(() => HOST.on));
  }
  // ---------- owner (2026-11-25): the TV's turn order shows conditions; closing the TV resets every TV button ----------
  {
    const r = await dm.evaluate(id => {
      const c = curCamp(), e = findEnc(c, id);
      fightAddCond(c, e, fightWho(c, e, "foe:" + e.enemies[2].id), { k: "prone", ends: "removed" }); Store.save(c);
      const tv = tvInitRows(c, e, { conds: true }), ph = tvInitRows(c, e);
      return { tv: tv.find(x => x.name === e.enemies[2].name), phone: ph.find(x => x.name === e.enemies[2].name), label: tvChipLabel(tv.find(x => x.name === e.enemies[2].name)) };
    }, eid);
    check("the TV's turn order lists a creature's conditions", r.tv && (r.tv.conds || []).includes("Prone") && /Prone/.test(r.label), JSON.stringify(r));
    check("players' phones still get no conditions", r.phone && !("conds" in r.phone), JSON.stringify(r.phone));
    for (const pg of ctx.pages()) if (/player\.html/.test(pg.url())) await pg.close(); /* the TV left open by the check above */
    await dm.bringToFront(); await dm.waitForTimeout(2600);
    await dm.evaluate(() => { location.hash = "tracker"; HOST.enc = null; subTab = "encounters"; renderTracker(); }); await dm.waitForTimeout(300);
    const pop = ctx.waitForEvent("page", { timeout: 4000 }).catch(() => null);
    await dm.click(`[data-ea="tv"][data-eid="${eid}"]`); const tvp = await pop; await dm.waitForTimeout(300);
    check("(set-up) the button says Off TV while the TV is open", /Off TV/.test(await dm.textContent(`[data-ea="tv"][data-eid="${eid}"]`)));
    if (tvp) await tvp.close(); await dm.bringToFront(); await dm.waitForTimeout(2600);
    check("closing the TV window resets the button to Show on TV", /Show on TV/.test(await dm.textContent(`[data-ea="tv"][data-eid="${eid}"]`)) && await dm.evaluate(() => !HOST.enc && !HOST.atlas && HOST.show !== "handout"));
  }
  check("no page errors", errs.length === 0, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll TV checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

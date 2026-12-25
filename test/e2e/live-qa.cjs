// The Live table's fixes from the 2026-12-14 QA pass (docs/features/live-table.md). Run with:  npm run test:live-qa
//   node test/e2e/live-qa.cjs fog close     only those parts (fog, close, alias, labels, phone, banner)
// The DM hosts on a laptop page; Pia joins from a laptop page and Pip from an iPhone-size page. Port 8879.
const { spawn } = require("child_process"), path = require("path");
const { chromium, devices } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8879, URL = `http://localhost:${PORT}/`;
const ONLY = process.argv.slice(2), part = n => !ONLY.length || ONLY.includes(n);
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
/* in every page: the mean of the brightest channel over a box of a picture (a Blob, an ImageBitmap or a canvas) */
const PX_HELPER = () => {
  window.__mean = async (src, x, y, w, h) => {
    const bmp = src instanceof Blob ? await createImageBitmap(src) : src;
    const cv = document.createElement("canvas"); cv.width = bmp.width; cv.height = bmp.height;
    const g = cv.getContext("2d"); g.drawImage(bmp, 0, 0);
    x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y)); w = Math.max(1, Math.min(cv.width - x, Math.round(w ?? cv.width))); h = Math.max(1, Math.min(cv.height - y, Math.round(h ?? cv.height)));
    const px = g.getImageData(x, y, w, h).data; let s = 0;
    for (let i = 0; i < px.length; i += 4) s += Math.max(px[i], px[i + 1], px[i + 2]);
    return s / (px.length / 4);
  };
};
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-live-qa.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-live-qa.js", String(PORT)], { cwd: ROOT });
  await new Promise((res, rej) => { srv.stdout.on("data", d => { if (/running/.test(String(d))) res(); }); srv.on("exit", c => rej(new Error("server exited " + c))); setTimeout(() => rej(new Error("server didn't start")), 20000); });
  const browser = await chromium.launch(), errs = [];
  const log = async () => (await (await fetch(URL + "__apilog")).json());
  try {
    const mkCtx = async phone => { const c = await browser.newContext(phone ? { ...devices["iPhone 13"], serviceWorkers: "block" } : { viewport: { width: 1280, height: 900 }, serviceWorkers: "block" }); await c.addInitScript(PX_HELPER); return c; };
    const watch = (p, tag) => p.on("pageerror", e => errs.push(tag + ": " + e.message));
    const ready = p => p.waitForFunction(() => typeof renderTracker === "function" && window.Portal);
    const signUp = async (p, name, email) => {
      await p.goto(URL); await ready(p); await p.click("#ruHomeSignIn"); await p.waitForSelector("#gate.open");
      await p.click("text=New here? Create an account");
      await p.fill("#gName", name); await p.fill("#gEmail", email); await p.fill("#gPass", "password123");
      await p.click("#gateForm button[type=submit]");
    };
    const dmCtx = await mkCtx(), dm = await dmCtx.newPage(); watch(dm, "dm");
    await signUp(dm, "Kit", "kit@example.com"); await dm.waitForSelector("#dmForm");
    await dm.fill("#dCamp", "Velmor"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
    const code = await dm.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0].code);
    const join = async (phone, name) => {
      const ctx = await mkCtx(phone), p = await ctx.newPage(); watch(p, name);
      await signUp(p, name, name.toLowerCase() + "@example.com"); await p.waitForSelector("#jCode");
      await p.fill("#jCode", code); await p.fill("#jName", name); await p.click("#joinForm button[type=submit]"); await p.click('#partyPick [data-pick="later"]');
      await p.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 });
      return { ctx, p, id: await p.evaluate(async () => (await (await fetch("/api/me")).json()).user.id) };
    };
    const pia = await join(false, "Pia");
    await dm.waitForTimeout(1500);
    /* the DM opens a generated map in Run mode with Pia's hero on it; fog: "none" hides everything */
    const openMap = seed => dm.evaluate(([seed, piaId]) => {
      Portal.ownerOf = id => ({ pcPia: piaId })[id] || null;
      const c = Store.get(Portal.linkedTrackerId());
      c.party = [{ id: "pa", name: "Pia", pcId: "pcPia" }]; Store.save(c); renderCampList();
      location.hash = "map"; $("#mapSeed").value = seed; renderMap(); selectMapCampaign(c.id); mapMode("run");
      hostLoad(currentMap); HOST.tokens = []; tokAdd("Pia", "pc", null, { partyId: "pa" }); HOST.fog.fill(0); tokChanged();
      const d = currentMap;
      return { W: d.W, H: d.H, ppg: liveMapPpg(d), cs: CS, rooms: d.rooms.map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h })) };
    }, [seed, pia.id]);
    const goLive = async () => { await dm.click("#liveGo"); await dm.waitForFunction(() => LIVE.role === "dm" && !$("#liveEnd").hidden, null, { timeout: 10000 }); };
    const setFog = rooms => dm.evaluate(rooms => {
      const d = currentMap; HOST.fog.fill(rooms === "all" ? 1 : 0);
      if (Array.isArray(rooms)) for (const i of rooms) { const r = d.rooms[i]; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) HOST.fog[y * d.W + x] = 1; }
      tokChanged();
    }, rooms);
    /* the mean brightness of a room's inside on the picture the player has now (a quarter square in from its edges) */
    const roomMean = (p, r) => p.evaluate(r => { const k = LIVEV.scene.map.ppg, m = k / 4; return __mean(LIVEV.mapImg, r.x * k + m, r.y * k + m, r.w * k - 2 * m, r.h * k - 2 * m); }, r);
    /* waits for the player's next map picture after a fog change that reveals (or hides) room i */
    const nextPic = async (p, mark) => {
      /* stage 5A: the picture is one canvas that patches are drawn onto, so "next" is its counter going up */
      await p.waitForFunction(m => LIVEV.mapImg && LIVEV.mapVer !== window[m], mark, { timeout: 15000 }).catch(() => { });
      await p.waitForTimeout(300);
    };

    // ---- 1. QA-1, QA-2, QA-3: the fog mask on the live map picture
    if (part("fog")) {
      const m = await openMap("LQA1");
      /* a Roll20 export before any live session: the reference picture */
      const exportMean = () => dm.evaluate(async () => {
        const keep = window.saveFile; let got = null; window.saveFile = (name, b) => { got = b; };
        try { $("#mapExportRoll20").click(); const t0 = Date.now(); while (!got && Date.now() - t0 < 10000) await new Promise(r => setTimeout(r, 50)); }
        finally { window.saveFile = keep; }
        return got ? __mean(got, 0, 0) : -1;
      });
      const exp0 = await exportMean();
      await goLive();
      const joined = await pia.p.evaluate(() => liveJoin());
      await pia.p.waitForFunction(() => LIVEV.scene && LIVEV.mapImg, null, { timeout: 20000 }).catch(() => { });
      check("fog: the test map is a normal generated map, sent at more than 1 pixel a square with a canvas scale that isn't 1", joined === true && m.ppg > 1 && m.ppg / m.cs !== 1 && m.rooms.length >= 3, JSON.stringify({ joined, ppg: m.ppg, cs: m.cs, rooms: m.rooms.length }));
      // b. a fresh, all-fogged map: revealing room 1, then room 2, shows them in the player's picture
      await pia.p.evaluate(() => { window.__img0 = LIVEV.mapVer; });
      await setFog([0]);
      await nextPic(pia.p, "__img0");
      const b1 = await roomMean(pia.p, m.rooms[0]);
      await pia.p.evaluate(() => { window.__img1 = LIVEV.mapVer; });
      await setFog([0, 1]);
      await nextPic(pia.p, "__img1");
      const b2 = await roomMean(pia.p, m.rooms[1]), b2a = await roomMean(pia.p, m.rooms[0]);
      check("fog: after the DM reveals room 1 on a fogged map the player's picture shows it, and a further reveal shows that room too", b1 > 40 && b2 > 40 && b2a > 40, JSON.stringify({ room1: b1, room2: b2, room1Again: b2a }));
      // c. the Roll20 export, once the live table has masked the fog on this map, is the same picture as before the session
      const exp1 = await exportMean();
      check("fog: the Roll20 export after the live table masked the fog isn't blacked out (same as before going live)", exp0 > 30 && Math.abs(exp1 - exp0) < 2, JSON.stringify({ before: exp0, after: exp1, ppg: m.ppg }));
      // a. everything revealed except one room: that room is black in the picture the player receives, the others aren't
      const hid = m.rooms.length - 1, shown = m.rooms.map((_, i) => i).filter(i => i !== hid);
      await pia.p.evaluate(() => { window.__img2 = LIVEV.mapVer; });
      /* a fresh cached base, so this check stands on its own (QA-1) rather than on the black left by the one above (QA-2) */
      await dm.evaluate(hid => { const d = currentMap, r = d.rooms[hid]; d._base = null; HOST.fog.fill(1); for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) HOST.fog[y * d.W + x] = 0; tokChanged(); }, hid);
      await nextPic(pia.p, "__img2");
      const aHid = await roomMean(pia.p, m.rooms[hid]), aShown = await roomMean(pia.p, m.rooms[shown[0]]), aShown2 = await roomMean(pia.p, m.rooms[shown[1]]);
      check("fog: a hidden room is black in the player's picture and revealed rooms are not", aHid <= 8 && aShown > 40 && aShown2 > 40, JSON.stringify({ hidden: aHid, shown: aShown, shown2: aShown2 }));
      await dm.evaluate(() => liveHostStop()); await dm.evaluate(() => liveUi());
      await pia.p.evaluate(() => liveLeave());
    }

    let pip = null;
    const getPip = async () => pip || (pip = await join(true, "Pip"));
    /* a live table on a revealed map, and two free floor squares side by side in a room away from Pia's hero */
    const tableUp = async () => {
      if (await dm.evaluate(() => LIVE.role === "dm" && currentMap && currentMap.params.seed === "LQA3")) return;
      if (await dm.evaluate(() => LIVE.role === "dm")) await dm.evaluate(() => liveHostStop());
      await openMap("LQA3"); await setFog("all"); await goLive();
    };
    const pair = (ids, names, kind) => dm.evaluate(([ids, names, kind]) => {
      const d = currentMap, c = curCampForMap();
      HOST.tokens = HOST.tokens.filter(t => t.kind === "pc");
      const occ = (x, y) => HOST.tokens.some(t => t.x === x && t.y === y), fl = (x, y) => x >= 0 && y >= 0 && x < d.W && y < d.H && d.grid[y * d.W + x] > 0;
      let at = null;
      for (const r of d.rooms) { for (let y = r.y; y < r.y + r.h && !at; y++) for (let x = r.x; x < r.x + r.w - 1 && !at; x++) if (fl(x, y) && fl(x + 1, y) && !occ(x, y) && !occ(x + 1, y) && !HOST.tokens.some(t => Math.abs(t.x - x) < 4 && Math.abs(t.y - y) < 4)) at = [x, y]; if (at) break; }
      ids.forEach((id, i) => HOST.tokens.push({ id, name: names[i], kind, x: at[0] + i, y: at[1], campaignId: c.id }));
      tokChanged(); return at;
    }, [ids, names, kind]);
    /* a player page on the table view, connected, with these tokens in its scene and drawn */
    const atTable = async (p, ids) => {
      await p.evaluate(() => { if (location.hash !== "#live") location.hash = "live"; });
      await p.waitForFunction(ids => document.querySelector("#view-live.active") && LIVE.peers.get("dm")?.state === "open" && LIVEV.scene && LIVEV.mapImg && ids.every(id => LIVEV.scene.tokens.some(t => t.id === id)), ids, { timeout: 40000 }).catch(() => { });
      await p.evaluate(() => { LIVEV.fitted = ""; liveDraw(); }); await p.waitForTimeout(200);
    };

    // ---- 6. the "Join the table" button looks like the app's main button, not a greyed-out one
    if (part("banner")) {
      const p = (await getPip()).p;
      await tableUp();
      const up = await p.waitForSelector("#liveBanner button", { timeout: 15000 }).then(() => true).catch(() => false);
      /* the button's main colour (the commonest in a picture of it) against its text colour, and a plain disabled button beside it */
      await p.evaluate(() => { const b = document.createElement("button"); b.id = "__ref"; b.type = "button"; b.disabled = true; b.textContent = "Join the table"; document.getElementById("liveBanner").appendChild(b); });
      const look = async sel => {
        const shot = (await p.locator(sel).screenshot()).toString("base64");
        return p.evaluate(async ([sel, b64]) => {
          const bmp = await createImageBitmap(await (await fetch("data:image/png;base64," + b64)).blob());
          const cv = document.createElement("canvas"); cv.width = bmp.width; cv.height = bmp.height; const g = cv.getContext("2d"); g.drawImage(bmp, 0, 0);
          const px = g.getImageData(0, 0, cv.width, cv.height).data, bins = new Map();
          for (let i = 0; i < px.length; i += 4) { const k = (px[i] >> 4) + "," + (px[i + 1] >> 4) + "," + (px[i + 2] >> 4); const e = bins.get(k) || { n: 0, r: 0, g: 0, b: 0 }; e.n++; e.r += px[i]; e.g += px[i + 1]; e.b += px[i + 2]; bins.set(k, e); }
          const top = [...bins.values()].sort((a, b) => b.n - a.n)[0], bg = [top.r / top.n, top.g / top.n, top.b / top.n];
          const fg = getComputedStyle(document.querySelector(sel)).color.match(/[\d.]+/g).slice(0, 3).map(Number);
          const L = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
          const a = L(bg), b = L(fg);
          return { bg: bg.map(Math.round), fg, ratio: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
        }, [sel, shot]);
      };
      const btn = await look("#liveBanner button:not(#__ref)"), ref = await look("#__ref");
      await p.evaluate(() => document.getElementById("__ref").remove());
      const diff = btn.bg.reduce((s, v, i) => s + Math.abs(v - ref.bg[i]), 0);
      check("banner: Join the table looks like a main button (not the disabled grey) with text contrast of at least 4.5:1", up && btn.ratio >= 4.5 && diff > 60, JSON.stringify({ up, btn, ref, diff }));
    }

    // ---- 3. an aliased token doesn't show its kind on the player's table
    if (part("alias")) {
      await tableUp();
      await pair(["al1", "al2"], ["Duke Veyra the Vampire", "Secret Spy"], "foe");
      await dm.evaluate(() => { HOST.tokens.find(t => t.id === "al1").alias = ""; HOST.tokens.find(t => t.id === "al2").alias = "Hooded figure"; tokChanged(); });
      await atTable(pia.p, ["al1", "al2"]);
      await pia.p.waitForFunction(() => LIVEV.scene.tokens.some(t => t.id === "al2" && t.name === "Hooded figure"), null, { timeout: 5000 }).catch(() => { });
      await pia.p.evaluate(() => liveDraw());
      const seen = await pia.p.evaluate(() => {
        const out = {}; for (const id of ["al1", "al2"]) { const t = LIVEV.scene.tokens.find(t => t.id === id); out[id] = t && { name: t.name, kind: t.kind }; }
        const p = liveTokenPx("al1"), cv = document.querySelector("#liveCanvas"), r = cv.getBoundingClientRect(), k = cv.width / r.width;
        out.px = Array.from(cv.getContext("2d").getImageData(Math.round((p.x - r.left) * k), Math.round((p.y - r.top) * k), 1, 1).data.slice(0, 3));
        return out;
      });
      const dmKinds = await dm.evaluate(() => HOST.tokens.filter(t => t.id === "al1" || t.id === "al2").map(t => t.kind));
      const [R, G, B] = seen.px, grey = Math.max(R, G, B) - Math.min(R, G, B) < 24;
      check("alias: aliased foes reach the player with no foe kind and are drawn a neutral grey; the DM still has them as foes", seen.al1 && seen.al1.kind !== "foe" && seen.al2 && seen.al2.kind !== "foe" && seen.al1.kind === seen.al2.kind && grey && dmKinds.join() === "foe,foe", JSON.stringify({ seen, dmKinds }));
    }

    // ---- 4. names of tokens side by side don't overlap
    if (part("labels")) {
      await tableUp();
      await pair(["lb1", "lb2"], ["Grimgor the Goblin", "Gruk the Goblin Shaman"], "foe");
      await atTable(pia.p, ["lb1", "lb2"]);
      const boxes = await pia.p.evaluate(() => {
        if (!LIVEV.showNames) document.querySelector("#liveNames").click();
        /* where each name is written on the canvas, taken from the drawing itself */
        const rec = [], o = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { if (this.canvas.id === "liveCanvas") rec.push({ t: String(t), x, y, w: this.measureText(t).width, align: this.textAlign }); return o.apply(this, arguments); };
        try { liveDraw(); } finally { CanvasRenderingContext2D.prototype.fillText = o; }
        const box = n => { const c = rec.find(r => r.t === n); return c && { x: c.x - c.w / 2 - 2, y: c.y - 13, w: c.w + 4, h: 17 }; };
        const sq = LIVEV.scene.map.ppg * LIVEV.zoom;
        return { a: box("Grimgor the Goblin"), b: box("Gruk the Goblin Shaman"), sq };
      });
      const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      check("labels: with Names on, the names of two tokens side by side are both written and their boxes don't intersect", boxes.a && boxes.b && !hit(boxes.a, boxes.b), JSON.stringify(boxes));
    }

    // ---- 5. tokens side by side on a phone stay apart
    if (part("phone")) {
      const p = (await getPip()).p;
      await tableUp();
      await pair(["ph1", "ph2"], ["Bandit", "Bandit Captain"], "npc");
      await atTable(p, ["ph1", "ph2"]);
      const g = await p.evaluate(() => { const a = liveTokenPx("ph1"), b = liveTokenPx("ph2"); return { a, b, d: Math.hypot(a.x - b.x, a.y - b.y), sq: LIVEV.scene.map.ppg * LIVEV.zoom, phone: livePhone() }; });
      const overlap = Math.max(0, g.a.r + g.b.r - g.d), share = overlap / (2 * Math.min(g.a.r, g.b.r));
      check("phone: on an iPhone-size page with the map fitted, two tokens on squares side by side overlap by less than 10%", g.phone && g.sq < 44 && share < .1 && g.a.r >= 2, JSON.stringify({ ...g, overlap, share }));
      /* tap and hold still picks the right token */
      const cdp = await p.context().newCDPSession(p);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: g.b.x, y: g.b.y, id: 1 }] });
      await p.waitForTimeout(700);
      const held = await p.evaluate(() => LIVEV.hover);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      check("phone: tap and hold on one of the two shows that token's name", held === "ph2", JSON.stringify({ held }));
    }

    // ---- 2. QA-4: the table closes when the DM's hosting tab goes away without pressing End (last: it reloads the DM's page)
    if (part("joinfail")) {
      /* QA 2026-12-19: a join that can't connect (free STUN only: phone data, strict routers) used to say "The DM isn't live yet." */
      if (await dm.evaluate(() => LIVE.role === "dm")) await dm.evaluate(() => liveHostStop());
      await openMap("LQA3"); await setFog("all"); await goLive();
      await pia.p.evaluate(() => { LIVE.auto = false; liveLeave(); LIVE.why = null; location.hash = "home"; });
      await pia.p.waitForFunction(() => !LIVE.joining, null, { timeout: 40000 });
      await pia.p.route("**/live/answer", r => r.request().method() === "GET" ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sdp: "v=0\r\nnot a real answer" }) }) : r.continue());
      const ok = await pia.p.evaluate(() => liveJoin());
      const shown = await pia.p.evaluate(() => { liveOverlay(); return { text: document.querySelector("#livePausedText").textContent, retry: !document.querySelector("#liveRetry").hidden, hidden: document.querySelector("#livePaused").hidden }; });
      check("joinfail: a join that can't connect says so and offers Retry (not 'The DM isn't live yet')", ok === false && !shown.hidden && /couldn.t connect/i.test(shown.text) && shown.retry, JSON.stringify(shown));
      await pia.p.unroute("**/live/answer");
      await dm.evaluate(() => liveHostStop());
    }

    if (part("close")) {
      const pip = await getPip();
      await pip.p.evaluate(() => { LIVE.auto = false; liveLeave(); location.hash = "home"; });
      if (await dm.evaluate(() => LIVE.role === "dm")) await dm.evaluate(() => liveHostStop());
      await openMap("LQA2"); await setFog("all"); await goLive();
      const liveOnServer = p => p.evaluate(async () => (await (await fetch("/api/campaigns/" + Portal.campId() + "/live")).json()));
      /* Pia sits on the table view; Pip is elsewhere and sees the "The DM is live" banner */
      await pia.p.evaluate(() => { location.hash = "live"; });
      await pia.p.waitForFunction(() => LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open" && document.querySelector("#livePaused").hidden, null, { timeout: 40000 }).catch(() => { });
      const bannerUp = await pip.p.waitForSelector("#liveBanner", { timeout: 15000 }).then(() => true).catch(() => false);
      const on0 = await liveOnServer(pia.p);
      check("close: the player is at the table and the other player sees the banner", bannerUp && on0.on === true && await pia.p.evaluate(() => LIVE.peers.get("dm")?.state === "open"), JSON.stringify(on0));
      const t0 = Date.now();
      /* stage 5A: a reload within 3 minutes would go live again by itself (test:live5a). This check is about a table whose tab
         went away, so the tab's resume snapshot is dropped as the page goes, as if the tab had been closed and opened later */
      await dm.evaluate(() => window.addEventListener("pagehide", () => liveResumeClear()));
      await dm.reload(); await ready(dm);
      const told = await pia.p.waitForFunction(() => { const o = document.querySelector("#livePaused"); return o && !o.hidden && /has closed/.test(o.textContent) && !document.getElementById("liveBanner"); }, null, { timeout: 12000 }).then(() => true).catch(() => false);
      const tTold = Date.now() - t0;
      const gone = await pip.p.waitForFunction(() => !document.getElementById("liveBanner"), null, { timeout: 12000 }).then(() => true).catch(() => false);
      const tGone = Date.now() - t0;
      const on1 = await liveOnServer(pia.p);
      const piaText = await pia.p.evaluate(() => document.querySelector("#livePausedText").textContent);
      check("close: when the DM's page reloads, the server says off and within a few seconds the players are told the table has closed", told && gone && on1.on === false && tTold < 12000, JSON.stringify({ told, gone, on: on1.on, tTold, tGone, piaText }));
      /* a player who presses Join now hears at once rather than after 30 s */
      const tj = Date.now(), again = await pia.p.evaluate(() => liveJoin()), tJoin = Date.now() - tj;
      check("close: joining a closed table answers at once", again === false && tJoin < 5000 && /has closed/.test(await pia.p.evaluate(() => (liveOverlay(), document.querySelector("#livePausedText").textContent))), JSON.stringify({ again, tJoin }));
      // the DM's screen shows that the table stopped when the server no longer has it (here: ended from another of the DM's tabs)
      await dm.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
      await dm.waitForTimeout(1000);
      await openMap("LQA2"); await setFog("all"); await goLive();
      await dm.evaluate(async () => { const sid = LIVE.sid; await fetch("/api/campaigns/" + Portal.campId() + "/live?sid=" + encodeURIComponent(sid), { method: "DELETE" }); await liveBeat(); });
      const dmSees = await dm.evaluate(() => ({ role: LIVE.role, go: !$("#liveGo").hidden, end: !$("#liveEnd").hidden }));
      check("close: the DM's page shows the table stopped when the server says it's off", dmSees.role === null && dmSees.go && !dmSees.end, JSON.stringify(dmSees));
      // a takeover: the old tab going away doesn't end the new tab's table
      await goLive();
      const dm2 = await dmCtx.newPage(); watch(dm2, "dm2");
      await dm2.goto(URL); await ready(dm2); await dm2.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
      await dm2.evaluate(() => { const c = Store.get(Portal.linkedTrackerId()); location.hash = "map"; $("#mapSeed").value = "LQA2"; renderMap(); selectMapCampaign(c.id); mapMode("run"); });
      const sid2 = await dm2.evaluate(async () => { await liveHostStart(); return LIVE.sid; });
      const oldStill = await dm.evaluate(() => LIVE.role === "dm" && !!LIVE.sid);
      const tk = Date.now();
      await dm.goto("about:blank"); /* the old tab's pagehide, before it noticed the takeover */
      await dm2.waitForTimeout(2000);
      const del = (await log()).filter(x => x.at >= tk && x.m === "DELETE" && /\/live$/.test(x.p));
      const on2 = await liveOnServer(dm2);
      check("close: an old tab's pagehide doesn't end a table another tab has taken over", oldStill && del.length >= 1 && on2.on === true && on2.sid === sid2, JSON.stringify({ oldStill, deletes: del.length, on2, sid2 }));
      await dm2.evaluate(() => liveHostStop());
    }

    check("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
  } catch (e) { console.log("FAIL crashed -> " + (e.stack || e)); fails++; }
  await browser.close(); srv.kill();
  console.log(fails ? `\n${fails} FAILED` : "\nAll live QA checks passed");
  process.exit(fails ? 1 : 0);
})();

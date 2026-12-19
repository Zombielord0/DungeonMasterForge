// The Live table, stage 2 (docs/superpowers/specs/2026-12-14-live-table-stage2-design.md). Run with:  npm run test:live2
// The DM hosts Velmor; Pia and Rex join by code and connect. Each task of stage 2 adds its block of checks below.
// Builds the portal with the stand-in sign-in and starts the local copy on port 8885.
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8885, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
/* a player asks the DM to move a token */
const mv = (p, id, x, y, map) => p.evaluate(([id, x, y, map]) => liveSend("dm", { t: "move", map, id, x, y }), [id, x, y, map]);
/* record what a page is sent: scenes, refusals, pings, map headers and pictures */
const hook = p => p.evaluate(() => { window.nScene = 0; window.nopes = []; window.pings = []; window.maps = []; window.blobs2 = [];
  liveOn("scene", m => { window.scene = m; window.nScene++; }); liveOn("nope", m => nopes.push(m)); liveOn("ping", m => pings.push(m)); liveOn("map", m => maps.push(m)); liveOn("blob", m => blobs2.push(m.id)); });
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-live2.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-live2.js", String(PORT)], { cwd: ROOT });
  await new Promise((res, rej) => { srv.stdout.on("data", d => { if (/running/.test(String(d))) res(); }); srv.on("exit", c => rej(new Error("server exited " + c))); setTimeout(() => rej(new Error("server didn't start")), 20000); });
  const browser = await chromium.launch(), errs = [];
  try {
    const mkCtx = () => browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
    const watch = (p, tag) => p.on("pageerror", e => errs.push(tag + ": " + e.message));
    const ready = p => p.waitForFunction(() => typeof renderTracker === "function" && window.Portal);
    const signUp = async (p, name, email) => {
      await p.goto(URL); await ready(p); await p.click("#ruHomeSignIn"); await p.waitForSelector("#gate.open");
      await p.click("text=New here? Create an account");
      await p.fill("#gName", name); await p.fill("#gEmail", email); await p.fill("#gPass", "password123");
      await p.click("#gateForm button[type=submit]");
    };
    const join = async (name, email, code) => {
      const ctx = await mkCtx(), p = await ctx.newPage(); watch(p, name.toLowerCase());
      await signUp(p, name, email); await p.waitForSelector("#jCode");
      await p.fill("#jCode", code); await p.fill("#jName", name); await p.click("#joinForm button[type=submit]"); await p.click('#partyPick [data-pick="later"]');
      await p.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 });
      const id = await p.evaluate(async () => (await (await fetch("/api/me")).json()).user.id);
      return { p, id };
    };
    const dmCtx = await mkCtx(), dm = await dmCtx.newPage(); watch(dm, "dm");
    await signUp(dm, "Kit", "kit@example.com"); await dm.waitForSelector("#dmForm");
    await dm.fill("#dCamp", "Velmor"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
    const code = await dm.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0].code);
    const { p: pl, id: piaId } = await join("Pia", "pia@example.com", code);
    const { p: rex, id: rexId } = await join("Rex", "rex@example.com", code);
    await dm.waitForTimeout(2000);

    // ---- the DM hosts: a map in Run mode with Pia's and Rex's tokens, all revealed, then Go live
    const setup = async (seed, fresh) => dm.evaluate(([a, b, s, fresh]) => {
      Portal.ownerOf = id => ({ pcPia: a, pcRex: b })[id] || null;
      const c = Store.get(Portal.linkedTrackerId());
      if (!c) throw new Error("Linked campaign tracker missing");
      if (fresh) { c.party = [{ id: "pa", name: "Pia", pcId: "pcPia" }, { id: "pr", name: "Rex", pcId: "pcRex" }]; Store.save(c); }
      renderCampList();
      location.hash = "map"; $("#mapSeed").value = s; renderMap(); selectMapCampaign(c.id); mapMode("run");
      if (fresh) { tokAdd("Pia", "pc", null, { partyId: "pa" }); tokAdd("Rex", "pc", null, { partyId: "pr" }); HOST.fog.fill(1); tokChanged(); }
      return { vis: !$("#liveBox").hidden, n: HOST.tokens.length };
    }, [piaId, rexId, seed, fresh]);
    await setup("LIV2", true);
    await dm.click("#liveGo");
    await dm.waitForFunction(() => LIVE.role === "dm" && !$("#liveEnd").hidden, null, { timeout: 10000 }).catch(() => { });
    await hook(pl); await hook(rex);
    const jr = await Promise.all([pl.evaluate(() => liveJoin()), rex.evaluate(() => liveJoin())]);
    await pl.waitForFunction(() => window.nScene > 0, null, { timeout: 20000 }).catch(() => { });
    await rex.waitForFunction(() => window.nScene > 0, null, { timeout: 20000 }).catch(() => { });
    check("set-up: both players join the DM's table", jr[0] === true && jr[1] === true, JSON.stringify(jr));
    const settle = () => dm.waitForTimeout(800);
    const sq = await dm.evaluate(() => {
      const d = currentMap, W = d.W, t1 = HOST.tokens.find(t => t.name === "Pia");
      const occ = (x, y) => HOST.tokens.some(t => t.x === x && t.y === y), fl = (x, y) => x >= 0 && y >= 0 && x < W && y < d.H && d.grid[y * W + x] > 0;
      let free = null; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = t1.x + dx, y = t1.y + dy; if (fl(x, y) && !occ(x, y)) { free = [x, y]; break; } }
      return { pia: [t1.id, t1.x, t1.y], free, map: liveMapId(d) };
    });
    await settle();

    // ======== Task 1: guard the channel (rate limits, sizes, DM-only types) ========
    {
      // a burst of 40 moves, alternating between Pia's square and a free one next to it
      await dm.evaluate(() => { window.accepted = 0; const orig = liveOnMove; window.liveOnMove = function (uid, m) { const r = orig(uid, m); if (r) window.accepted++; return r; }; });
      const n0 = await pl.evaluate(() => nopes.length);
      await pl.evaluate(([id, a, b, map]) => { for (let i = 0; i < 40; i++) { const [x, y] = i % 2 ? b : a; liveSend("dm", { t: "move", map, id, x, y }); } }, [sq.pia[0], sq.free, [sq.pia[1], sq.pia[2]], sq.map]);
      await dm.waitForTimeout(2000);
      const burst = { accepted: await dm.evaluate(() => window.accepted), nopes: await pl.evaluate(n => nopes.length - n, n0) };
      check("a burst of 40 moves is cut to the move limit", burst.accepted >= 1 && burst.accepted <= 9 && burst.nopes <= 2, JSON.stringify(burst));

      // ten hellos at once: the DM resends the scene for at most the burst
      await dm.evaluate(id => { window.hellos = 0; const del = LIVE_SENT.delete; LIVE_SENT.delete = function (k) { if (k === id) window.hellos++; return del.call(this, k); }; }, piaId);
      await pl.evaluate(() => { for (let i = 0; i < 10; i++) liveSend("dm", { t: "hello" }); });
      await dm.waitForTimeout(1000);
      const hellos = await dm.evaluate(() => window.hellos);
      check("hello is rate-limited", hellos >= 1 && hellos <= 3, String(hellos));

      // an oversized message never reaches a handler; a small one after it does
      await dm.evaluate(() => { window.echoes = []; liveOn("echo", m => echoes.push(m.pad ? m.pad.length : 0)); });
      await pl.evaluate(() => liveSend("dm", { t: "echo", pad: "x".repeat(3000) }));
      await dm.waitForTimeout(300);
      await pl.evaluate(() => liveSend("dm", { t: "echo", pad: "ok" }));
      await dm.waitForFunction(() => echoes.includes(2), null, { timeout: 3000 }).catch(() => { });
      const ech = await dm.evaluate(() => echoes.slice());
      check("a player's oversized message is dropped", JSON.stringify(ech) === "[2]", JSON.stringify(ech));

      // the DM's own message types, sent by a player
      const dmOnly = ["scene", "nope", "pulse", "removed", "bubble", "rulers"];
      await dm.evaluate(ts => { LIVEV.scene = null; window.dmGot = []; window.echoes = []; for (const t of ts) liveOn(t, () => dmGot.push(t)); }, dmOnly);
      await pl.evaluate(ts => {
        for (const t of ts) liveSend("dm", t === "scene" ? { t, map: { id: "fake", name: "", W: 1, H: 1, ppg: 10 }, fog: "", tokens: [], locked: false } : { t, p: {}, id: "x", why: "blocked" });
        liveSend("dm", { t: "echo", pad: "end" });
      }, dmOnly);
      await dm.waitForFunction(() => echoes.includes(3), null, { timeout: 3000 }).catch(() => { });
      const forged = await dm.evaluate(() => ({ got: dmGot.slice(), scene: LIVEV.scene === null, echoed: echoes.includes(3) }));
      check("a player can't send the DM's own message types", forged.echoed && forged.got.length === 0 && forged.scene, JSON.stringify(forged));

      // a player's picture headers (and the chunks after them) never start a picture on the DM's page
      await dm.evaluate(() => { window.dmBlobs = []; liveOn("blob", m => dmBlobs.push(m.id)); });
      await pl.evaluate(() => { const dc = LIVE.peers.get("dm").dc; for (let i = 0; i < 5; i++) { dc.send(JSON.stringify({ t: "pic", id: "flood" + i, n: 9, i: 0, last: false, type: "image/png" })); dc.send(new ArrayBuffer(1000)); } liveSend("dm", { t: "echo", pad: "pics" }); });
      await dm.waitForFunction(() => echoes.includes(4), null, { timeout: 3000 }).catch(() => { });
      const pics = await dm.evaluate(() => ({ blobs: LIVE.blobs.size, dropped: LIVE.dropped.size, fired: dmBlobs.length, echoed: echoes.includes(4) }));
      check("a player's picture headers make no picture on the DM's page", pics.echoed && pics.blobs === 0 && pics.dropped === 0 && pics.fired === 0, JSON.stringify(pics));

      // the players' handlers do nothing on the DM's page
      const ignored = await dm.evaluate(() => { LIVEV.scene = null; liveFire("scene", { t: "scene", map: { id: "fake", name: "", W: 1, H: 1, ppg: 10 }, fog: "", tokens: [], locked: false }, "x"); const ok = LIVEV.scene === null; LIVEV.scene = null; return ok; });
      check("player-side handlers ignore DM pages", ignored);

      // a ping still goes round
      await rex.evaluate(() => { window.pings = []; });
      await pl.evaluate(() => liveSend("dm", { t: "ping", x: 0.25, y: 0.5 }));
      await rex.waitForFunction(() => pings.length > 0, null, { timeout: 3000 }).catch(() => { });
      const pg = await rex.evaluate(() => pings[0]);
      check("pings still reach everyone", pg && pg.by === "Pia" && pg.x === 0.25, JSON.stringify(pg));
      await settle();
    }

    // ======== Task 2: hidden tokens ========
    {
      // foe "Lurker" on a revealed floor square next to Pia's token
      const lk = await dm.evaluate(() => {
        const d = currentMap, W = d.W, pia = HOST.tokens.find(t => t.name === "Pia");
        const occ = (x, y) => HOST.tokens.some(t => t.x === x && t.y === y), fl = (x, y) => x >= 0 && y >= 0 && x < W && y < d.H && d.grid[y * W + x] > 0;
        let at = null; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = pia.x + dx, y = pia.y + dy; if (fl(x, y) && !occ(x, y)) { at = [x, y]; break; } }
        /* the DM-view pixel at that square before Lurker stands there: the floor */
        const px = () => { const cv = $("#mapCanvas"), k = cv.width / (W * CS); return [...cv.getContext("2d").getImageData(Math.round((at[0] * CS + CS / 2) * k), Math.round((at[1] * CS + CS / 2 - 5 + TOP) * k), 1, 1).data].slice(0, 3); };
        drawMapDM(); const floor = px();
        HOST.tokens.push({ id: "tLurker", name: "Lurker", kind: "foe", x: at[0], y: at[1], campaignId: curCampForMap().id }); tokChanged();
        return { at, floor, pia: [pia.id, pia.x, pia.y] };
      });
      await settle();
      /* a pixel inside a token's disc (above its letters) in a player picture drawn at scale 2 */
      const pxAt = (fn, at) => dm.evaluate(([fn, at]) => { const cv = window[fn](); return [...cv.getContext("2d").getImageData((at[0] * CS + CS / 2) * 2, (at[1] * CS + CS / 2 - 5 + TOP) * 2, 1, 1).data].slice(0, 3); }, [fn, at]);
      const dmPx = at => dm.evaluate(at => { drawMapDM(); const cv = $("#mapCanvas"), k = cv.width / (currentMap.W * CS); return [...cv.getContext("2d").getImageData(Math.round((at[0] * CS + CS / 2) * k), Math.round((at[1] * CS + CS / 2 - 5 + TOP) * k), 1, 1).data].slice(0, 3); }, at);
      const foeRgb = [0x9b, 0x2f, 0x2f], near = (a, b, n = 40) => !!a && a.every((v, i) => Math.abs(v - b[i]) <= n);
      const shown = { tv: await pxAt("hostFrameCanvas", lk.at), pd: await dm.evaluate(() => typeof ruDungeonCanvas === "function").then(ok => ok ? pxAt("ruDungeonCanvas", lk.at) : null), dmv: await dmPx(lk.at) };
      const sawLurker = await pl.evaluate(() => (window.scene?.tokens || []).some(t => t.name === "Lurker"));

      // the switch: every chip has one; clicking Lurker's hides it
      await pl.evaluate(() => { window.__liveLog = []; LIVE.peers.get("dm").dc.addEventListener("message", e => { if (typeof e.data === "string") window.__liveLog.push(e.data); }); });
      const sw = await dm.evaluate(() => {
        const chips = document.querySelectorAll("#tokList .tok-chip"), all = [...chips].every(c => c.querySelector("[data-tokhide]"));
        const b = document.querySelector('#tokList [data-tokhide="tLurker"]'); if (b) b.click();
        const after = document.querySelector('#tokList [data-tokhide="tLurker"]');
        return { n: chips.length, all, hidden: HOST.tokens.find(t => t.id === "tLurker").hidden === true, pressed: after && after.getAttribute("aria-pressed") };
      });
      check("the token list has a Hidden from players switch", sw.n >= 3 && sw.all && sw.hidden && sw.pressed === "true", JSON.stringify(sw));
      await settle();

      // Pia's scene loses Lurker; nothing after the hide names it; her move onto its square is accepted
      await dm.waitForTimeout(1500); /* the move limit refills after Task 1's burst */
      await mv(pl, lk.pia[0], lk.at[0], lk.at[1], sq.map);
      await settle();
      const hid = await pl.evaluate(() => ({ lurker: (window.scene?.tokens || []).some(t => t.name === "Lurker" || t.id === "tLurker"), log: window.__liveLog.filter(s => /Lurker/.test(s)).length, n: window.__liveLog.length }));
      const piaAt = await dm.evaluate(id => { const t = HOST.tokens.find(x => x.id === id); return [t.x, t.y]; }, lk.pia[0]);
      check("a hidden token is never received and doesn't block moves", sawLurker && !hid.lurker && hid.log === 0 && hid.n > 0 && piaAt[0] === lk.at[0] && piaAt[1] === lk.at[1], JSON.stringify({ sawLurker, hid, piaAt, at: lk.at }));
      // Pia's token goes back where it was, off Lurker's square
      await dm.evaluate(([id, x, y]) => { const t = HOST.tokens.find(o => o.id === id); t.x = x; t.y = y; tokChanged(); }, lk.pia);
      await settle();

      const hiddenPx = { tv: await pxAt("hostFrameCanvas", lk.at), pd: shown.pd ? await pxAt("ruDungeonCanvas", lk.at) : null, dmv: await dmPx(lk.at) };
      check("the TV picture leaves hidden tokens out", near(shown.tv, foeRgb) && !near(hiddenPx.tv, foeRgb), JSON.stringify({ shown: shown.tv, hidden: hiddenPx.tv }));
      check("the Player Display leaves hidden tokens out", near(shown.pd, foeRgb) && !near(hiddenPx.pd, foeRgb), JSON.stringify({ shown: shown.pd, hidden: hiddenPx.pd }));
      check("the DM still sees a hidden token, faded", near(shown.dmv, foeRgb) && !near(hiddenPx.dmv, foeRgb) && !near(hiddenPx.dmv, lk.floor, 12), JSON.stringify({ floor: lk.floor, shown: shown.dmv, hidden: hiddenPx.dmv }));

      // saved with the map's fog and tokens, in backups, and on re-opening the map
      await dm.evaluate(() => tokChanged()); await dm.waitForTimeout(700);
      const saved = await dm.evaluate(() => {
        const k = (fogStoreRead()[HOST.key] || {}).k || [], st = k.find(t => t.id === "tLurker");
        const bk = String(backupData()["dmforge.fog.v1"] || "");
        HOST.key = null; hostLoad(currentMap);
        const re = HOST.tokens.find(t => t.id === "tLurker");
        return { stored: !!st && st.hidden === true, backup: bk.includes('"hidden":true'), reopened: !!re && re.hidden === true };
      });
      check("hidden is saved with the map and in backups", saved.stored && saved.backup && saved.reopened, JSON.stringify(saved));

      // a hidden hero is sent only to its own player (owner, 2026-12-16; stage 2 first hid it from them too)
      await dm.evaluate(id => { const t = HOST.tokens.find(o => o.id === id); t.hidden = true; tokChanged(); }, lk.pia[0]);
      await settle();
      const heroGone = { pia: await pl.evaluate(id => (window.scene?.tokens || []).some(t => t.id === id), lk.pia[0]), rex: await rex.evaluate(id => (window.scene?.tokens || []).some(t => t.id === id), lk.pia[0]) };
      check("a hidden hero is sent to its owner and to nobody else", heroGone.pia && !heroGone.rex, JSON.stringify(heroGone));
      await dm.evaluate(id => { const t = HOST.tokens.find(o => o.id === id); delete t.hidden; tokChanged(); }, lk.pia[0]);

      // revealing Lurker sends it again
      await dm.evaluate(() => document.querySelector('#tokList [data-tokhide="tLurker"]')?.click());
      await pl.waitForFunction(() => (window.scene?.tokens || []).some(t => t.id === "tLurker"), null, { timeout: 3000 }).catch(() => { });
      const back = await pl.evaluate(() => (window.scene?.tokens || []).some(t => t.id === "tLurker"));
      const unp = await dm.evaluate(() => ({ hidden: !!HOST.tokens.find(t => t.id === "tLurker").hidden, pressed: document.querySelector('#tokList [data-tokhide="tLurker"]')?.getAttribute("aria-pressed") }));
      check("revealing it sends it again", back && !unp.hidden && unp.pressed === "false", JSON.stringify({ back, unp }));
      await settle();
    }

    // ======== Task 4: who's connected, Remove, and notices ========
    {
      const rows = () => dm.evaluate(() => [...document.querySelectorAll("#livePlayers li")].map(li => li.textContent));
      await dm.waitForFunction(() => document.querySelectorAll("#livePlayers li").length === 2, null, { timeout: 3000 }).catch(() => { });
      const r0 = await rows();
      const xss = await dm.evaluate(id => {
        const p = LIVE.peers.get(id), was = p && p.name; if (p) p.name = "<img src=x onerror=window.__x=1>"; liveUi();
        const li = [...document.querySelectorAll("#livePlayers li")], out = { text: li.some(l => l.textContent.includes("<img src=x")), img: !!document.querySelector("#livePlayers img"), x: typeof window.__x };
        if (p) p.name = was; liveUi(); return out;
      }, rexId);
      check("the live box lists each player and their state", r0.length === 2 && r0.some(t => /Pia/.test(t) && /connected/.test(t)) && r0.some(t => /Rex/.test(t) && /connected/.test(t)) && xss.text && !xss.img && xss.x === "undefined", JSON.stringify({ r0, xss }));

      // Remove Pia: she is told, dropped, and the server refuses her; Rex stays
      const offers = []; pl.on("response", r => { if (/\/live\/offer$/.test(r.url()) && r.request().method() === "PUT") offers.push(r.status()); });
      await dm.evaluate(() => { window.toasts = []; const t = window.toast; window.toast = m => { toasts.push(String(m)); return t(m); }; window.confirmBox = () => Promise.resolve(true); });
      /* everything Pia receives, in order; after "removed" nothing more may come */
      /* Pia's page acts on "removed" only after 1.3 s, as a modified page could ignore it: what the DM sends meanwhile still arrives */
      await pl.evaluate(() => { const hs = window.__hs = LIVE.handlers.removed.slice(); LIVE.handlers.removed = [(m, u) => setTimeout(() => hs.forEach(f => f(m, u)), 1300)]; });
      await pl.evaluate(() => { window.__rx = []; LIVE.peers.get("dm").dc.addEventListener("message", e => { let t = "binary"; if (typeof e.data === "string") { try { t = JSON.parse(e.data).t; } catch { t = "?"; } } window.__rx.push(t); }); });
      /* just before the block request, start a full resync for Pia with newly revealed fog (it is in flight when the wait begins);
         once she is being removed, ring a pulse, a ping and another scene change */
      await dm.evaluate(([pia, rexId]) => {
        const api = Portal.api;
        Portal.api = async (path, o) => {
          if (/\/live\/block$/.test(path) && o && o.body && o.body.on) {
            Portal.api = api;
            LIVE_SENT.delete(pia); HOST.fog[HOST.fog.indexOf(0) >= 0 ? HOST.fog.indexOf(0) : 0] = 1; HOST.fog[0] = HOST.fog[0] ? 0 : 1; liveRefresh();
            await new Promise(r => setTimeout(r, 80));
          }
          return api(path, o);
        };
        const t0 = Date.now(), tick = () => {
          const p = LIVE.peers.get(pia);
          if (p && p.state === "removing") {
            liveOnDmPulse({ live: 1 }); liveOnPing(rexId, { x: 0.5, y: 0.5 });
            const t = HOST.tokens.find(o => o.name === "Rex"); t.facing = (t.facing || 0) + 1; tokChanged(); liveRefresh();
          } else if (Date.now() - t0 < 5000) setTimeout(tick, 5);
        };
        tick();
      }, [piaId, rexId]);
      await dm.evaluate(id => document.querySelector(`#livePlayers [data-live-remove="${CSS.escape(id)}"]`)?.click(), piaId);
      await pl.waitForFunction(() => $("#livePausedText").textContent === "The DM removed you from this table.", null, { timeout: 3000 }).catch(() => { });
      await dm.waitForTimeout(1500);
      const rx = await pl.evaluate(() => window.__rx.slice());
      const after = rx.slice(rx.indexOf("removed") + 1);
      await pl.evaluate(() => { LIVE.handlers.removed = window.__hs; }); /* her own handler back (the delayed one has run) */
      check("nothing but removed reaches a player once Remove starts", rx.includes("removed") && after.length === 0, JSON.stringify({ rx: rx.slice(-12), after }));
      const piaSide = await pl.evaluate(() => ({ text: $("#livePausedText").textContent, retry: $("#liveRetry").hidden, why: LIVE.why, auto: LIVE.auto }));
      const dmSide = await dm.evaluate(id => ({ has: LIVE.peers.has(id), row: [...document.querySelectorAll("#livePlayers li")].find(l => /Pia/.test(l.textContent))?.textContent || "", unblock: !!document.querySelector(`#livePlayers [data-live-unblock="${CSS.escape(id)}"]`), left: toasts.filter(t => /Pia/.test(t)) }), piaId);
      const again = await pl.evaluate(() => liveJoin());
      const rexOk = { rex: await rex.evaluate(() => LIVE.peers.get("dm")?.state === "open"), dm: await dm.evaluate(id => LIVE.peers.get(id)?.state === "open", rexId) };
      check("Remove drops the player and the server refuses them",
        piaSide.text === "The DM removed you from this table." && piaSide.retry && !dmSide.has && /removed/.test(dmSide.row) && dmSide.unblock && dmSide.left.length === 0 &&
        again === false && (offers.length === 0 || offers.every(s => s === 403)) && rexOk.rex && rexOk.dm, JSON.stringify({ piaSide, dmSide, again, offers, rexOk }));

      // her change-counter checks show no banner and don't join
      await pl.evaluate(() => liveOnPulse());
      const quiet = await pl.evaluate(() => ({ banner: !!document.getElementById("liveBanner"), joining: LIVE.joining, text: $("#livePausedText").textContent }));
      check("a removed player gets no banner and no auto-join", !quiet.banner && !quiet.joining && quiet.text === "The DM removed you from this table.", JSON.stringify(quiet));

      // End (no "left" notices), then Go live: Pia's banner comes back and joining works
      await dm.evaluate(() => { toasts.length = 0; });
      await dm.click("#liveEnd"); await dm.waitForFunction(() => LIVE.role === null, null, { timeout: 5000 }).catch(() => { });
      const endToasts = await dm.evaluate(() => toasts.slice());
      await dm.click("#liveGo"); await dm.waitForFunction(() => LIVE.role === "dm" && !$("#liveEnd").hidden, null, { timeout: 10000 }).catch(() => { });
      await pl.evaluate(() => liveOnPulse());
      const banner = await pl.evaluate(() => !!document.getElementById("liveBanner"));
      await pl.evaluate(() => document.querySelector("#liveBanner button")?.click());
      await pl.waitForFunction(() => LIVE.peers.get("dm")?.state === "open", null, { timeout: 20000 }).catch(() => { });
      const piaBack = await pl.evaluate(() => LIVE.peers.get("dm")?.state === "open");
      check("a removed player can't come back until the next Go live", banner && piaBack && !endToasts.some(t => /left the table/.test(t)), JSON.stringify({ banner, piaBack, endToasts }));
      await rex.waitForFunction(() => LIVE.peers.get("dm")?.state === "open", null, { timeout: 20000 }).catch(() => { });
      if (!await rex.evaluate(() => LIVE.peers.get("dm")?.state === "open")) await rex.evaluate(() => liveJoin());
      await pl.evaluate(() => { location.hash = ""; });
      await settle();

      // Let back in, within the session
      await dm.evaluate(id => document.querySelector(`#livePlayers [data-live-remove="${CSS.escape(id)}"]`)?.click(), rexId);
      await rex.waitForFunction(() => LIVE.why === "removed", null, { timeout: 3000 }).catch(() => { });
      const wasOut = await rex.evaluate(() => LIVE.why === "removed" && LIVE.peers.get("dm")?.state !== "open");
      await dm.waitForFunction(id => !!document.querySelector(`#livePlayers [data-live-unblock="${CSS.escape(id)}"]`), rexId, { timeout: 3000 }).catch(() => { });
      await dm.evaluate(id => document.querySelector(`#livePlayers [data-live-unblock="${CSS.escape(id)}"]`)?.click(), rexId);
      await dm.waitForFunction(id => !LIVE_REMOVED.has(id), rexId, { timeout: 3000 }).catch(() => { });
      const letIn = await rex.evaluate(() => liveJoin());
      check("Let back in works within the session", wasOut && letIn === true, JSON.stringify({ wasOut, letIn }));
      await settle();

      // the DM hears when Rex leaves and when he comes back
      await rex.evaluate(() => { LIVE.auto = false; liveLeave(); });
      await dm.waitForFunction(() => $("#toast").textContent === "Rex left the table", null, { timeout: 3000 }).catch(() => { });
      const leftT = await dm.evaluate(() => $("#toast").textContent);
      await rex.evaluate(() => liveJoin());
      await dm.waitForFunction(() => $("#toast").textContent === "Rex is back at the table", null, { timeout: 5000 }).catch(() => { });
      const backT = await dm.evaluate(() => $("#toast").textContent);
      check("the DM is told when a player leaves and comes back", leftT === "Rex left the table" && backT === "Rex is back at the table", JSON.stringify({ leftT, backT }));
      await settle();

      // on a phone the buttons are big enough to tap
      const phCtx = await browser.newContext({ storageState: await dmCtx.storageState(), viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
      const ph = await phCtx.newPage(); watch(ph, "phone");
      await ph.goto(URL); await ready(ph);
      await ph.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 }).catch(() => { });
      await ph.evaluate(() => { location.hash = "map"; });
      await ph.waitForFunction(() => document.querySelector("#view-map.active"), null, { timeout: 5000 }).catch(() => { });
      const boxes = await ph.evaluate(() => {
        $("#mapSeed").value = "LIV2"; renderMap(); selectMapCampaign(Portal.linkedTrackerId()); mapMode("run");
        LIVE_PLAYER_NAMES.set("u-pia", "Pia"); LIVE_REMOVED.set("u-rex", "Rex"); liveUi();
        return [...document.querySelectorAll("#livePlayers button")].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
      }).catch(e => String(e));
      await phCtx.close();
      check("Remove buttons are big enough on a phone", Array.isArray(boxes) && boxes.length === 2 && boxes.every(([w, h]) => w >= 44 && h >= 44), JSON.stringify(boxes));
    }

    // ======== Task 5: steadier connections, "The DM left, waiting…", and the bounded rejoin ========
    {
      const apiLog = async () => (await (await fetch(URL + "__apilog")).json());
      const liveGets = (rows, uid, from, to = Infinity) => rows.filter(x => x.u === uid && x.m === "GET" && /\/live$/.test(x.p) && x.at >= from && x.at <= to).length;
      const open = (p) => p.evaluate(() => LIVE.peers.get("dm")?.state === "open");
      const reconnect = async p => { if (!await open(p)) await p.evaluate(() => liveJoin()); await p.waitForFunction(() => LIVE.peers.get("dm")?.state === "open", null, { timeout: 20000 }).catch(() => { }); };
      await reconnect(pl); await reconnect(rex);
      await pl.evaluate(() => { location.hash = "live"; });
      await pl.waitForFunction(() => document.querySelector("#view-live.active"), null, { timeout: 5000 }).catch(() => { });
      await settle();
      /* every text the DM's toast shows from now on */
      await dm.evaluate(() => { window.toastSeen = []; const el = $("#toast"); window.__tobs = new MutationObserver(() => toastSeen.push(el.textContent)); __tobs.observe(el, { childList: true, characterData: true, subtree: true }); });
      const piaRow = () => dm.evaluate(() => [...document.querySelectorAll("#livePlayers li")].find(l => /Pia/.test(l.textContent))?.querySelector(".live-state")?.textContent || "");

      // a short blip on the DM's side: Pia stays, her row says reconnecting…, no notice
      const p0 = await dm.evaluate(id => { window.__pia = LIVE.peers.get(id); typeof livePeerState === "function" && livePeerState(id, __pia, "disconnected"); return !!__pia; }, piaId);
      await dm.waitForTimeout(3000);
      const mid = { has: await dm.evaluate(id => LIVE.peers.get(id) === window.__pia, piaId), row: await piaRow() };
      await dm.evaluate(id => typeof livePeerState === "function" && livePeerState(id, window.__pia, "connected"), piaId);
      await dm.waitForTimeout(9000);
      const end = { has: await dm.evaluate(id => LIVE.peers.get(id) === window.__pia, piaId), row: await piaRow(), toasts: await dm.evaluate(() => toastSeen.slice()) };
      check("a short blip is ridden out (the DM's side)", p0 && mid.has && mid.row === "reconnecting…" && end.has && end.row === "connected" && !end.toasts.some(t => /left the table/.test(t)), JSON.stringify({ mid, end }));

      // the same on Pia's side: no cover over the map, only the top bar says reconnecting…
      await pl.evaluate(() => { window.__dmp = LIVE.peers.get("dm"); typeof livePeerState === "function" && livePeerState("dm", __dmp, "disconnected"); });
      await pl.waitForTimeout(3000);
      const pmid = await pl.evaluate(() => ({ same: LIVE.peers.get("dm") === window.__dmp, cover: !$("#livePaused").hidden, bar: $("#liveConn") && !$("#liveConn").hidden ? $("#liveConn").textContent : "" }));
      await pl.evaluate(() => typeof livePeerState === "function" && livePeerState("dm", window.__dmp, "connected"));
      await pl.waitForTimeout(9000);
      const pend = await pl.evaluate(() => ({ same: LIVE.peers.get("dm") === window.__dmp, open: window.__dmp.state === "open", cover: !$("#livePaused").hidden, bar: $("#liveConn") ? !$("#liveConn").hidden : null, rejoin: !!LIVE.rejoin }));
      check("a short blip is ridden out (the player's side)", pmid.same && !pmid.cover && pmid.bar === "reconnecting…" && pend.same && pend.open && !pend.cover && pend.bar === false && !pend.rejoin, JSON.stringify({ pmid, pend }));

      // a disconnect that lasts: dropped once the 8 s are up, with a notice
      await dm.evaluate(() => { toastSeen.length = 0; });
      await dm.evaluate(id => { window.__pia = LIVE.peers.get(id); typeof livePeerState === "function" && livePeerState(id, __pia, "disconnected"); }, piaId);
      await dm.waitForTimeout(6000);
      const at6 = await dm.evaluate(id => LIVE.peers.get(id) === window.__pia, piaId);
      await dm.waitForTimeout(4000);
      const at10 = await dm.evaluate(id => ({ gone: LIVE.peers.get(id) !== window.__pia, toasts: toastSeen.slice() }), piaId);
      check("a lasting disconnect drops after the grace period", at6 && at10.gone && at10.toasts.includes("Pia left the table"), JSON.stringify({ at6, at10 }));
      await pl.waitForFunction(() => LIVE.peers.get("dm")?.state === "open", null, { timeout: 25000 }).catch(() => { });
      await reconnect(pl); await settle();

      // the DM's side drops Pia: she sees "The DM left, waiting…" and comes back by herself, with at most 4 table checks
      const tDrop = Date.now();
      await dm.evaluate(id => liveDrop(id, LIVE.peers.get(id)), piaId);
      const waiting = await pl.waitForFunction(() => !$("#livePaused").hidden && $("#livePausedText").textContent === "The DM left, waiting…", null, { timeout: 2000, polling: 50 }).then(() => true).catch(() => false);
      const retryShown = await pl.evaluate(() => !$("#liveRetry").hidden);
      const backIn = await pl.waitForFunction(() => LIVE.peers.get("dm")?.state === "open" && $("#livePaused").hidden, null, { timeout: 15000 }).then(() => true).catch(() => false);
      const tBack = Date.now();
      await pl.waitForTimeout(10000);
      const rows = await apiLog();
      const gets = { during: liveGets(rows, piaId, tDrop, tBack), after: liveGets(rows, piaId, tBack + 500, tBack + 10000), rejoin: await pl.evaluate(() => !!LIVE.rejoin) };
      check("the player sees The DM left, waiting… and rejoins by itself", waiting && retryShown && backIn && gets.during <= 4 && gets.after === 0 && !gets.rejoin, JSON.stringify({ waiting, retryShown, backIn, secs: (tBack - tDrop) / 1000, gets }));

      // the player's own leave never starts a rejoin
      await pl.click("#liveLeave");
      await pl.evaluate(() => liveLeave());
      const quietLeave = [];
      for (let i = 0; i < 5; i++) { await pl.waitForTimeout(1000); quietLeave.push(await pl.evaluate(() => !!LIVE.rejoin || LIVE.joining || LIVE.peers.has("dm"))); }
      check("leaving on purpose doesn't rejoin", quietLeave.every(x => !x), JSON.stringify(quietLeave));
      await pl.evaluate(() => { location.hash = "live"; });
      await pl.waitForFunction(() => LIVE.peers.get("dm")?.state === "open", null, { timeout: 20000 }).catch(() => { });
      await reconnect(pl); await settle();

      // End: Pia is told the table has closed, and her retries stop
      await dm.click("#liveEnd");
      const tEnd = Date.now();
      const closedTold = await pl.waitForFunction(() => !$("#livePaused").hidden && $("#livePausedText").textContent.startsWith("The DM's table has closed"), null, { timeout: 6000 }).then(() => true).catch(() => false);
      await pl.waitForTimeout(30000);
      const after = { gets: liveGets(await apiLog(), piaId, tEnd), rejoin: await pl.evaluate(() => !!LIVE.rejoin), text: await pl.evaluate(() => $("#livePausedText").textContent) };
      check("a closed table stops the retries", closedTold && after.gets <= 2 && !after.rejoin && /You'll rejoin when the DM goes live again/.test(after.text), JSON.stringify({ closedTold, after }));
      // the player's own Leave while a rejoin's try is in flight ends the schedule for good
      const midLeave = await pl.evaluate(async () => {
        const real = window.liveJoin, sleep = ms => new Promise(r => setTimeout(r, ms));
        window.__joins = 0;
        window.liveJoin = async () => { __joins++; LIVE.joining = true; await sleep(1500); LIVE.joining = false; return false; };
        try {
          liveRejoinStop(); LIVE.auto = true; LIVE.why = "dropped"; liveRejoin();
          await sleep(2300); const inFlight = LIVE.joining && __joins === 1;
          liveLeave();
          await sleep(1500); const afterTry = !!LIVE.rejoin;
          await sleep(6000);
          return { inFlight, afterTry, later: !!LIVE.rejoin, joins: __joins };
        } finally { window.liveJoin = real; liveRejoinStop(); LIVE.auto = false; }
      });
      check("Leave during a rejoin's try stops the rejoin", midLeave.inFlight && !midLeave.afterTry && !midLeave.later && midLeave.joins === 1, JSON.stringify(midLeave));

      await dm.evaluate(() => window.__tobs && __tobs.disconnect());
    }

    // ======== Task 6: the shared rules (feet, spell-area squares, marker names), on an offline page ========
    {
      const octx = await mkCtx(); await octx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
      const op = await octx.newPage(); watch(op, "offline");
      await op.goto(URL); await op.waitForFunction(() => typeof renderTracker === "function");
      const R = await op.evaluate(() => {
        const has = typeof liveFeetSq === "function" && typeof liveAreaCells === "function" && typeof liveAreaOk === "function" && typeof liveAreaSnap === "function" && typeof liveMarkName === "function";
        if (!has) return { has };
        const n = (a, W = 40, H = 40) => liveAreaCells(a, W, H), P = Math.PI;
        const cube = n({ shape: "cube", x: 10, y: 10, size: 15, dir: P / 4 }), cube2 = n({ shape: "cube", x: 10, y: 10, size: 15, dir: -3 * P / 4 });
        const cone = n({ shape: "cone", x: 10, y: 10, size: 15, dir: 0 });
        const l0 = n({ shape: "line", x: 10, y: 10, size: 60, dir: 0 }), l1 = n({ shape: "line", x: 10, y: 10, size: 60, dir: P / 2 });
        const big = liveAreaCells({ shape: "sphere", x: 0, y: 0, size: 120 }, 10, 10);
        const good = [{ shape: "sphere", x: 10, y: 10, size: 20, dir: 0 }, { shape: "cube", x: 10, y: 10, size: 15, dir: P / 4 }, { shape: "cone", x: 10, y: 10.5, size: 15, dir: 0 }, { shape: "line", x: 10, y: 10, size: 60, dir: 0, width: 10 }];
        const bad = [{ shape: "hex" }, { size: 7 }, { size: 0 }, { shape: "cone", size: 125 }, { shape: "line", size: 305 }, { shape: "line", size: 60, width: 35 }, { dir: NaN }, { x: 10.3 }, { shape: "sphere", x: 10.5 }, { x: -1 }, { x: 41 }]
          .map(o => Object.assign({ shape: "cone", x: 10, y: 10, size: 15, dir: 0 }, o));
        return { has,
          feet: [liveFeetSq(0, 0, 3, 0), liveFeetSq(0, 0, 3, 3), liveFeetSq(2, 5, 0, 1)],
          sph: [n({ shape: "sphere", x: 10, y: 10, size: 20 }).length, n({ shape: "sphere", x: 10, y: 10, size: 10 }).length],
          cube: [cube.length, cube[0], cube2.length, cube2.every(i => i % 40 <= 9 && Math.floor(i / 40) <= 9)],
          cone: [cone.join(), n({ shape: "cone", x: 10, y: 10.5, size: 15, dir: 0 }).length, n({ shape: "cone", x: 10, y: 10, size: 15, dir: P / 4 }).length],
          line: [l0.length, l0.every(i => Math.floor(i / 40) === 10), l1.length, l1.every(i => i % 40 === 9),
            n({ shape: "line", x: 10, y: 10, size: 60, dir: 0, width: 10 }).length, n({ shape: "line", x: 10, y: 10, size: 30, dir: P / 4 }).length],
          clip: [big.length, big.every(i => i < 100)],
          good: good.map(a => liveAreaOk(a, 40, 40)), bad: bad.map(a => liveAreaOk(a, 40, 40)),
          snap: [liveAreaSnap("sphere", 10.4, 9.7), liveAreaSnap("cone", 10.1, 10.45)],
          names: [liveMarkName("prone"), liveMarkName("conc"), liveMarkName("exhaustion", 2)] };
      });
      const J = JSON.stringify;
      check("feet use 5 ft a square, diagonals 5 ft", R.has && J(R.feet) === "[15,15,20]", J(R.feet));
      check("area squares follow the centre rule", R.has && J(R.sph) === "[52,12]" && R.cube[0] === 9 && R.cube[1] === 410 && R.cube[2] === 9 && R.cube[3]
        && R.cone[0] === [9 * 40 + 11, 9 * 40 + 12, 10 * 40 + 11, 10 * 40 + 12].join() && R.cone[1] === 5 && R.cone[2] === 6
        && R.line[0] === 12 && R.line[1] && R.line[2] === 12 && R.line[3] && R.line[4] === 24 && R.line[5] === 4, J(R));
      check("areas stay on the map", R.has && R.clip[0] > 0 && R.clip[1], J(R.clip));
      check("bad areas are refused", R.has && R.good.every(x => x === true) && R.bad.every(x => x === false), J({ good: R.good, bad: R.bad }));
      check("origins snap", R.has && J(R.snap) === J([{ x: 10, y: 10 }, { x: 10, y: 10.5 }]), J(R.snap));
      check("marker names", R.has && J(R.names) === J(["Prone", "Concentrating", "Exhaustion 2"]), J(R.names));
      const fz = await op.evaluate(() => {
        const W = 40, H = 40, E = 1e-9;
        const brute = a => { const out = [], s = a.size / 5, w = (a.width || 5) / 5, co = Math.cos(a.dir), si = Math.sin(a.dir);
          for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const cx = i + .5 - a.x, cy = j + .5 - a.y, t = cx * co + cy * si, q = -cx * si + cy * co; let ok = false;
            if (a.shape === "sphere") ok = Math.hypot(cx, cy) <= s + E;
            else if (a.shape === "cube") { const sx = co >= -E ? 1 : -1, sy = si >= -E ? 1 : -1, u = cx * sx, v = cy * sy; ok = u >= -E && u <= s + E && v >= -E && v <= s + E; }
            else if (a.shape === "cone") ok = t > E && Math.hypot(cx, cy) <= s + E && Math.abs(q) <= t / 2 + E;
            else ok = t > E && t <= s + E && (Math.abs(q) < w / 2 - E || (Math.abs(Math.abs(q) - w / 2) <= E && q > 0));
            if (ok) out.push(j * W + i); } return out; };
        let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
        const bad = [], cases = [{ shape: "line", x: 10, y: 10, size: 5, dir: 0, width: 30 }];
        for (let k = 0; k < 60; k++) { const shape = LIVE_AREA_SHAPES[k % 4], pt = shape === "sphere" || shape === "cube";
          cases.push({ shape, x: pt ? 5 + Math.floor(rnd() * 30) : 5 + Math.floor(rnd() * 60) / 2, y: pt ? 5 + Math.floor(rnd() * 30) : 5 + Math.floor(rnd() * 60) / 2,
            size: 5 * (1 + Math.floor(rnd() * (shape === "line" ? 20 : 12))), dir: (rnd() - .5) * 12, width: shape === "line" ? 5 * (1 + Math.floor(rnd() * 6)) : undefined }); }
        for (const a of cases) if (liveAreaCells(a, W, H).join() !== brute(a).join()) bad.push(JSON.stringify(a));
        return { n: cases.length, bad: bad.slice(0, 3),
          widthOnLine: liveAreaOk({ shape: "cone", x: 10, y: 10, size: 15, dir: 0, width: 10 }, 40, 40) === false,
          badWH: [liveAreaOk(cases[1], 0, 40), liveAreaOk(cases[1], 40.5, 40), liveAreaOk(cases[1], NaN, 40), liveAreaOk(cases[1], 40, -1)].every(x => x === false) };
      });
      check("area squares match a brute-force centre rule, including short wide lines", fz.n === 61 && fz.bad.length === 0, JSON.stringify(fz.bad));
      check("width is for lines only, and the map size must be sound", fz.widthOnLine && fz.badWH, JSON.stringify(fz));
      await octx.close();
    }

    // ======== Task 7: measuring, with rulers shared while held ========
    {
      const { devices } = require("playwright");
      const open = p => p.evaluate(() => LIVE.peers.get("dm")?.state === "open");
      const reconnect = async p => { if (!await open(p)) await p.evaluate(() => liveJoin()); await p.waitForFunction(() => LIVE.peers.get("dm")?.state === "open", null, { timeout: 20000 }).catch(() => { }); };
      /* Task 5 ended the table: the DM goes live again, every square revealed. Pia's laptop steps aside for her phone. */
      await pl.evaluate(() => { LIVE.auto = false; liveLeave(); location.hash = ""; });
      await dm.evaluate(() => { HOST.fog.fill(1); fogChanged(); });
      await dm.click("#liveGo");
      await dm.waitForFunction(() => LIVE.role === "dm" && !$("#liveEnd").hidden, null, { timeout: 10000 }).catch(() => { });
      await reconnect(rex);
      /* every string Rex receives from here on */
      const rexLog = () => rex.evaluate(() => { window.__liveLog = []; LIVE.peers.get("dm").dc.addEventListener("message", e => { if (typeof e.data === "string") window.__liveLog.push(e.data); }); });
      await rexLog();
      const rexRulers = () => rex.evaluate(() => window.__liveLog.map(s => { try { return JSON.parse(s); } catch { return {}; } }).filter(m => m.t === "rulers"));

      const phCtx = await browser.newContext({ ...devices["iPhone 13"], hasTouch: true, storageState: await pl.context().storageState(), serviceWorkers: "block" });
      await phCtx.addInitScript(() => { window.__liveLog = []; const o = RTCPeerConnection.prototype.createDataChannel; RTCPeerConnection.prototype.createDataChannel = function (...a) { const dc = o.apply(this, a); dc.addEventListener("message", e => { if (typeof e.data === "string") window.__liveLog.push(e.data); }); return dc; }; });
      const pp = await phCtx.newPage(); watch(pp, "pia-phone");
      await pp.goto(URL); await ready(pp);
      await pp.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 }).catch(() => { });
      await pp.evaluate(() => { location.hash = "live"; });
      await pp.waitForFunction(() => document.querySelector("#view-live.active") && LIVE.peers.get("dm")?.state === "open" && LIVEV.scene && LIVEV.scene.tokens.some(t => t.name === "Pia"), null, { timeout: 30000 }).catch(() => { });
      await pp.waitForTimeout(500);
      const pin = await pp.evaluate(() => { const t = LIVEV.scene.tokens.find(t => t.name === "Pia"); return { id: t.id, x: t.x, y: t.y, W: LIVEV.scene.map.W, map: LIVEV.scene.map.id }; }).catch(e => ({ err: String(e) }));
      check("set-up: Pia's phone is at the table", !!pin.id, JSON.stringify(pin));

      const btn = await pp.locator("#liveMeasure").boundingBox().catch(() => null);
      check("the Measure button is on the bar and big enough", !!btn && btn.width >= 44 && btn.height >= 44 && await pp.locator("#liveMeasure").isVisible(), JSON.stringify(btn));
      await pp.tap("#liveMeasure").catch(() => { });

      const cdp = await phCtx.newCDPSession(pp);
      const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
      const dx = pin.x + 3 < pin.W ? 3 : -3;
      const press = async () => {
        const from = await pp.evaluate(id => liveTokenPx(id), pin.id), to = await pp.evaluate(([x, y]) => liveCellPx(x, y), [pin.x + dx, pin.y]);
        await touch("touchStart", [{ x: from.x, y: from.y, id: 1 }]);
        for (let i = 1; i <= 6; i++) { await touch("touchMove", [{ x: from.x + (to.x - from.x) * i / 6, y: from.y + (to.y - from.y) * i / 6, id: 1 }]); await pp.waitForTimeout(40); }
        await pp.waitForTimeout(250);
      };
      const release = () => touch("touchEnd", []);

      // measuring alone: the measurer sees it, nobody else is sent anything
      await rex.evaluate(() => { window.__liveLog.length = 0; });
      await press();
      const held = await pp.evaluate(() => typeof LIVEV.ruler === "object" && LIVEV.ruler ? { r: { x0: LIVEV.ruler.x0, y0: LIVEV.ruler.y0, x1: LIVEV.ruler.x1, y1: LIVEV.ruler.y1 }, label: typeof liveRulerLabel === "function" ? liveRulerLabel(LIVEV.ruler) : "" } : null);
      await release(); await pp.waitForTimeout(300);
      const gone = await pp.evaluate(() => LIVEV.ruler === null);
      const tokenStill = await pp.evaluate(([id, x, y]) => { const t = LIVEV.scene.tokens.find(t => t.id === id); return t.x === x && t.y === y; }, [pin.id, pin.x, pin.y]);
      check("measuring shows the distance live to the measurer",
        !!held && held.r.x0 === pin.x && held.r.y0 === pin.y && held.r.x1 === pin.x + dx && held.r.y1 === pin.y && held.label.startsWith("15 ft") && gone && tokenStill, JSON.stringify({ held, gone, tokenStill }));
      check("an unshared ruler sends nothing", (await rexRulers()).length === 0, JSON.stringify(await rexRulers()));

      // Share on: Rex sees the ruler while Pia holds it, then it goes
      const shareBox = await pp.locator("#liveRulerShare").evaluate(el => { const r = (el.closest("label") || el).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }).catch(() => null);
      await pp.tap("#liveRulerShare").catch(() => { });
      await pp.evaluate(() => { window.__liveLog.length = 0; });
      await rex.evaluate(() => { window.__liveLog.length = 0; });
      await press();
      await rex.waitForFunction(() => LIVEV.rulers && LIVEV.rulers.size === 1, null, { timeout: 3000 }).catch(() => { });
      const mid = { size: await rex.evaluate(() => LIVEV.rulers ? LIVEV.rulers.size : -1), got: await rexRulers() };
      await release();
      await rex.waitForFunction(() => LIVEV.rulers && LIVEV.rulers.size === 0, null, { timeout: 2000 }).catch(() => { });
      const fin = { size: await rex.evaluate(() => LIVEV.rulers ? LIVEV.rulers.size : -1), got: await rexRulers(), own: await pp.evaluate(() => window.__liveLog.filter(s => /"rulers"/.test(s)).length) };
      const on = mid.got.filter(m => !m.off), last = on[on.length - 1] || {};
      const noId = mid.got.concat(fin.got).every(m => !Object.values(m).some(v => String(v) === piaId) && !JSON.stringify(m).includes(piaId));
      check("a shared ruler reaches the others while held, then goes",
        !!shareBox && shareBox[1] >= 44 && mid.size === 1 && on.length >= 1 && on.every(m => m.by === "Pia" && typeof m.key === "string" && [m.x0, m.y0, m.x1, m.y1].every(Number.isInteger)) &&
        last.x1 === pin.x + dx && noId && fin.got.some(m => m.off === true && m.key === last.key) && fin.size === 0 && fin.own === 0,
        JSON.stringify({ shareBox, mid, fin, noId }));

      // a shared ruler held still past the 5 s expiry stays, for the other players and on the DM's map
      await press();
      await rex.waitForFunction(() => LIVEV.rulers && LIVEV.rulers.size === 1, null, { timeout: 3000 }).catch(() => { });
      await pp.waitForTimeout(6500);
      const still = { rex: await rex.evaluate(() => LIVEV.rulers ? LIVEV.rulers.size : -1), dm: await dm.evaluate(() => typeof LIVE_RULERS !== "undefined" ? LIVE_RULERS.size : -1) };
      await release();
      await rex.waitForFunction(() => LIVEV.rulers && LIVEV.rulers.size === 0, null, { timeout: 2000 }).catch(() => { });
      check("a shared ruler held still stays while held", still.rex === 1 && still.dm === 1, JSON.stringify(still));

      // a ruler whose release never arrives goes after 5 s
      await pp.evaluate(map => liveSend("dm", { t: "ruler", map, x0: 1, y0: 1, x1: 2, y1: 2 }), pin.map);
      await rex.waitForFunction(() => LIVEV.rulers && LIVEV.rulers.size === 1, null, { timeout: 3000 }).catch(() => { });
      const stuck0 = await rex.evaluate(() => LIVEV.rulers ? LIVEV.rulers.size : -1);
      await rex.waitForTimeout(6000);
      const stuck1 = await rex.evaluate(() => LIVEV.rulers ? LIVEV.rulers.size : -1);
      check("a stuck ruler expires", stuck0 === 1 && stuck1 === 0, JSON.stringify({ stuck0, stuck1 }));

      // a flood of rulers is cut to the limit
      await rex.evaluate(() => { window.__liveLog.length = 0; });
      await pp.evaluate(map => { for (let i = 0; i < 100; i++) liveSend("dm", { t: "ruler", map, x0: 1, y0: 1, x1: 1 + (i % 5), y1: 2 }); }, pin.map);
      await rex.waitForTimeout(1500);
      const flood = (await rexRulers()).filter(m => !m.off).length;
      check("rulers are rate-limited", flood >= 1 && flood <= 20, String(flood));
      await pp.evaluate(() => liveSend("dm", { t: "ruler", off: true }));
      await rex.waitForTimeout(2000);

      // bad rulers never reach the others; a good one after them does
      await rex.evaluate(() => { window.__liveLog.length = 0; });
      await pp.evaluate(map => {
        for (const bad of [{ x1: 1.5 }, { x1: 9999 }, { map: "not-this-map" }, { x0: "3" }, { y1: -1 }]) liveSend("dm", { t: "ruler", map, x0: 1, y0: 1, x1: 2, y1: 2, ...bad });
        liveSend("dm", { t: "ruler", map, x0: 1, y0: 1, x1: 4, y1: 1 });
      }, pin.map);
      await rex.waitForFunction(() => window.__liveLog.some(s => /"rulers"/.test(s)), null, { timeout: 3000 }).catch(() => { });
      await rex.waitForTimeout(400);
      const badGot = await rexRulers();
      check("bad rulers are dropped", badGot.length === 1 && badGot[0].x1 === 4 && badGot[0].y1 === 1, JSON.stringify(badGot));

      // a player who drops takes their ruler with them at once
      await rex.waitForFunction(() => LIVEV.rulers && LIVEV.rulers.size === 1, null, { timeout: 2000 }).catch(() => { });
      await rex.evaluate(() => { window.__liveLog.length = 0; });
      await dm.evaluate(id => liveDrop(id, LIVE.peers.get(id)), piaId);
      await rex.waitForFunction(() => LIVEV.rulers && LIVEV.rulers.size === 0, null, { timeout: 2000 }).catch(() => { });
      const dropGot = { size: await rex.evaluate(() => LIVEV.rulers ? LIVEV.rulers.size : -1), off: (await rexRulers()).some(m => m.off === true) };
      check("a player who leaves takes their ruler away", dropGot.size === 0 && dropGot.off, JSON.stringify(dropGot));
      await phCtx.close();

      // the DM measures: shared only when both ends are revealed, and the press paints no fog
      const dmSq = await dm.evaluate(() => {
        const d = currentMap; HOST.fog.fill(1); const fogged = [d.W - 2, d.H - 2]; HOST.fog[fogged[1] * d.W + fogged[0]] = 0; fogChanged();
        $("input[name=fogTool][value=brush]").checked = true;
        return { a: [2, 2], b: [6, 2], fogged };
      });
      const dmCtl = await dm.evaluate(() => { const b = $("#liveDmMeasure"); if (!b) return null; b.click(); const s = $("#liveDmRulerShare"); if (s && !s.checked) s.click(); return { tool: MAPUI.liveTool, pressed: b.getAttribute("aria-pressed"), share: !!(s && s.checked) }; });
      const dmDown = (a, b) => dm.evaluate(([a, b]) => {
        const cv = $("#mapCanvas"), r = cv.getBoundingClientRect(), d = currentMap;
        const at = ([x, y]) => ({ clientX: r.left + (x + .5) * CS * r.width / (d.W * CS), clientY: r.top + (TOP + (y + .5) * CS) * r.height / (d.H * CS + TOP) });
        window.__fog0 = fogEncode(HOST.fog);
        cv.dispatchEvent(new PointerEvent("pointerdown", { ...at(a), button: 0, pointerId: 7, pointerType: "mouse", bubbles: true }));
        cv.dispatchEvent(new PointerEvent("pointermove", { ...at(b), pointerId: 7, pointerType: "mouse", bubbles: true }));
      }, [a, b]);
      const dmUp = () => dm.evaluate(() => { $("#mapCanvas").dispatchEvent(new PointerEvent("pointerup", { pointerId: 7, pointerType: "mouse", bubbles: true })); return fogEncode(HOST.fog) === window.__fog0; });
      await rex.evaluate(() => { window.__liveLog.length = 0; });
      await dmDown(dmSq.a, dmSq.b);
      /* the press goes at once, the drag's end at most 100 ms later */
      await rex.waitForFunction(x1 => window.__liveLog.some(s => /"rulers"/.test(s) && JSON.parse(s).x1 === x1), dmSq.b[0], { timeout: 3000 }).catch(() => { });
      const dmHeld = { got: await rexRulers(), ruler: await dm.evaluate(() => typeof LIVE_DM_RULER !== "undefined" && LIVE_DM_RULER ? [LIVE_DM_RULER.x0, LIVE_DM_RULER.y0, LIVE_DM_RULER.x1, LIVE_DM_RULER.y1] : null) };
      const fogSame = await dmUp();
      await rex.waitForTimeout(500);
      const dmOff = (await rexRulers()).some(m => m.off === true);
      await rex.evaluate(() => { window.__liveLog.length = 0; });
      await dmDown(dmSq.fogged, dmSq.b);
      await rex.waitForTimeout(1000);
      const fromFog = await rexRulers();
      const fogSame2 = await dmUp();
      const dmGot = dmHeld.got.filter(m => !m.off);
      check("the DM can measure and share",
        !!dmCtl && dmCtl.tool === "measure" && dmCtl.pressed === "true" && dmCtl.share && dmGot.length >= 1 && dmGot.every(m => m.by === "DM") &&
        dmGot[dmGot.length - 1].x0 === dmSq.a[0] && dmGot[dmGot.length - 1].x1 === dmSq.b[0] && dmOff && fromFog.length === 0 && fogSame && fogSame2,
        JSON.stringify({ dmCtl, dmHeld, dmOff, fromFog, fogSame, fogSame2 }));
      const dmOffTool = await dm.evaluate(() => { $("#liveDmMeasure").click(); $("input[name=fogTool][value=room]").checked = true; return MAPUI.liveTool; });
      check("turning Measure off gives the map back to the fog tools", dmOffTool === null, String(dmOffTool));
      await settle();
    }

    // ======== Task 8: spell areas ========
    {
      const { devices } = require("playwright");
      const J = JSON.stringify;
      /* Task 7 left Pia's laptop off the table: she opens the table again; every square is revealed */
      await dm.evaluate(() => { HOST.fog.fill(1); fogChanged(); });
      await pl.evaluate(() => { location.hash = "live"; });
      await pl.waitForFunction(() => document.querySelector("#view-live.active"), null, { timeout: 5000 }).catch(() => { });
      if (!await pl.evaluate(() => LIVE.peers.get("dm")?.state === "open")) await pl.evaluate(() => liveJoin());
      await pl.waitForFunction(() => LIVE.peers.get("dm")?.state === "open" && LIVEV.scene, null, { timeout: 20000 }).catch(() => { });
      await settle();
      /* a corner far from every token, with room for a 20 ft sphere; another far from it; a room to darken later */
      const A = await dm.evaluate(() => {
        const d = currentMap, W = d.W, H = d.H, toks = mapCampaignTokens();
        const far = (x, y, r) => toks.every(t => Math.hypot(t.x + .5 - x, t.y + .5 - y) > r);
        const cands = []; for (let y = 5; y <= H - 5; y++) for (let x = 5; x <= W - 5; x++) if (far(x, y, 7)) cands.push([x, y]);
        const c = cands[Math.floor(cands.length / 2)] || [Math.floor(W / 2), Math.floor(H / 2)];
        const dark = cands.find(([x, y]) => Math.hypot(x - c[0], y - c[1]) > 9) || [5, 5];
        const room = d.rooms.find(r => r.cx >= 3 && r.cy >= 3 && r.cx <= W - 3 && r.cy <= H - 3 && Math.hypot(r.cx - c[0], r.cy - c[1]) > 9 && Math.hypot(r.cx - dark[0], r.cy - dark[1]) > 4) || d.rooms[0];
        return { W, H, map: liveMapId(d), c, dark, room: [room.cx, room.cy], n: cands.length };
      });
      const sendArea = (a, map = A.map) => pl.evaluate(([a, map]) => liveSend("dm", { t: "area", map, ...a }), [a, map]);
      const freshRate = () => dm.evaluate(id => LIVE_RATE.delete(id), piaId);
      const dmAreas = () => dm.evaluate(() => typeof LIVE_AREAS === "undefined" ? [] : LIVE_AREAS.map(a => ({ ...a })));
      const sceneAreas = p => p.evaluate(() => (window.scene && window.scene.areas) || []);
      /* a point in squares (corners are whole numbers) on Pia's screen */
      const plPx = (x, y) => pl.evaluate(([x, y]) => liveCellPx(x - .5, y - .5), [x, y]);
      const plDrag = async (a, b) => { const p = await plPx(...a), q = await plPx(...(b || a)); await pl.mouse.move(p.x, p.y); await pl.mouse.down(); await pl.mouse.move(q.x, q.y, { steps: 4 }); await pl.mouse.up(); };

      // Pia places a sphere through the bar: Area, Sphere, 20 ft, press at a corner and let go
      await pl.evaluate(() => { window.__areaLog = []; });
      await rex.evaluate(() => { window.__areaLog = []; LIVE.peers.get("dm").dc.addEventListener("message", e => { if (typeof e.data === "string") window.__areaLog.push(e.data); }); });
      /* a hidden foe stands inside where the sphere will go */
      await dm.evaluate(c => { HOST.tokens.push({ id: "tSkulk", name: "Skulker", kind: "foe", x: c[0], y: c[1], hidden: true, campaignId: curCampForMap().id }); tokChanged(); }, A.c);
      await settle();
      await rex.evaluate(() => { window.__areaLog.length = 0; });
      const ui = await pl.evaluate(() => !!document.getElementById("liveArea"));
      if (ui) {
        await pl.click("#liveArea");
        await pl.click('#liveAreaPanel [data-live-shape="sphere"]');
        await pl.fill("#liveAreaSize", "20"); await pl.press("#liveAreaSize", "Tab");
        await plDrag(A.c, [A.c[0] + 1, A.c[1]]);
      }
      await rex.waitForFunction(() => (window.scene?.areas || []).length === 1, null, { timeout: 2000 }).catch(() => { });
      const sph = { rex: await sceneAreas(rex), pia: await sceneAreas(pl) };
      const r0 = sph.rex[0] || {}, cells = await rex.evaluate(a => a && a.shape ? liveAreaCells(a, scene.map.W, scene.map.H).length : -1, sph.rex[0]);
      check("a player places a sphere and everyone sees the same squares",
        ui && sph.rex.length === 1 && r0.by === "Pia" && r0.mine === false && r0.shape === "sphere" && r0.x === A.c[0] && r0.y === A.c[1] && cells === 52 && sph.pia.length === 1 && sph.pia[0].mine === true && sph.pia[0].id === r0.id,
        J({ ui, sph, cells, c: A.c }));
      const sphereId = r0.id;

      // the TV draws the areas players see
      const tv = await dm.evaluate(c => {
        if (typeof LIVE_AREAS === "undefined") return null;
        const px = () => { const cv = hostFrameCanvas(); return [...cv.getContext("2d").getImageData(((c[0] - 1) * CS + CS / 2) * 2, (TOP + (c[1] - 1) * CS + CS / 2) * 2, 1, 1).data].slice(0, 3); };
        const on = px(), saved = LIVE_AREAS.splice(0), off = px(); LIVE_AREAS.push(...saved);
        return { on, off };
      }, A.c);
      check("the TV shows the areas players see", !!tv && tv.on.join() !== tv.off.join(), J(tv));

      // areas carry no token information
      await rex.waitForTimeout(500);
      const leak = await rex.evaluate(() => ({ n: window.__areaLog.length, bad: window.__areaLog.filter(s => /Skulker|tSkulk/.test(s)).length, areas: window.__areaLog.filter(s => /"areas":\[\{/.test(s)).length }));
      check("areas carry no token information", leak.n > 0 && leak.areas > 0 && leak.bad === 0, J(leak));
      await dm.evaluate(() => { HOST.tokens = HOST.tokens.filter(t => t.id !== "tSkulk"); tokChanged(); });

      // a cone follows the drag: Cone 15, pressed on a square's left edge middle, dragged east
      const cone0 = [A.c[0] - 3, A.c[1] + .5];
      if (ui) {
        await pl.click('#liveAreaPanel [data-live-shape="cone"]');
        await pl.fill("#liveAreaSize", "15"); await pl.press("#liveAreaSize", "Tab");
        await plDrag(cone0, [A.c[0], A.c[1] + .5]);
      }
      await dm.waitForFunction(() => typeof LIVE_AREAS !== "undefined" && LIVE_AREAS.some(a => a.shape === "cone"), null, { timeout: 2000 }).catch(() => { });
      const cone = await dm.evaluate(() => { const a = (typeof LIVE_AREAS === "undefined" ? [] : LIVE_AREAS).find(a => a.shape === "cone"); return a ? { id: a.id, x: a.x, y: a.y, dir: a.dir, size: a.size, n: liveAreaCells(a, currentMap.W, currentMap.H).length } : null; });
      const snaps = await pl.evaluate(() => [[10.45, 10.6], [10.6, 10.45], [10.5, 10.5], [3.55, 7.4]].map(([x, y]) => liveAreaSnap("cone", x, y)));
      check("cone and line origins never snap to a square's centre", J(snaps) === J([{ x: 10.5, y: 11 }, { x: 11, y: 10.5 }, { x: 11, y: 10.5 }, { x: 3.5, y: 7 }]), J(snaps));
      check("a cone follows the drag", !!cone && cone.x === cone0[0] && cone.y === cone0[1] && Math.abs(cone.dir) < .2 && cone.size === 15 && cone.n === 5, J(cone));

      // only the placer or the DM removes an area
      await rex.evaluate(id => liveSend("dm", { t: "areaDel", id }), sphereId);
      await dm.waitForTimeout(700);
      const afterRex = (await dmAreas()).some(a => a.id === sphereId);
      await pl.waitForFunction(id => !!document.querySelector(`#liveAreaMine [data-live-area-del="${CSS.escape(id)}"]`), sphereId, { timeout: 2000 }).catch(() => { });
      await pl.evaluate(id => document.querySelector(`#liveAreaMine [data-live-area-del="${CSS.escape(id)}"]`)?.click(), sphereId);
      await dm.waitForFunction(id => typeof LIVE_AREAS !== "undefined" && !LIVE_AREAS.some(a => a.id === id), sphereId, { timeout: 2000 }).catch(() => { });
      const afterPia = (await dmAreas()).some(a => a.id === sphereId);
      const listShown = await dm.evaluate(id => { const l = $("#liveAreaList"); return !!l && !l.hidden && !!l.querySelector(`[data-live-area-del="${CSS.escape(id)}"]`); }, cone && cone.id);
      await dm.evaluate(id => document.querySelector(`#liveAreaList [data-live-area-del="${CSS.escape(id)}"]`)?.click(), cone && cone.id);
      await settle();
      const afterDm = await dmAreas();
      check("only the placer or the DM removes an area", !!sphereId && afterRex && !afterPia && listShown && afterDm.length === 0, J({ afterRex, afterPia, listShown, afterDm: afterDm.length }));

      // a fourth area replaces the oldest
      const four = [0, 1, 2, 3].map(i => ({ shape: "sphere", x: A.c[0] + i - 1, y: A.c[1], dir: 0, size: 10 }));
      for (const a of four) { await freshRate(); await sendArea(a); await dm.waitForTimeout(250); }
      await rex.waitForFunction(() => (window.scene?.areas || []).length === 3, null, { timeout: 2000 }).catch(() => { });
      await settle();
      const f4 = { rex: (await sceneAreas(rex)).map(a => a.x), pia: (await sceneAreas(pl)).filter(a => a.mine).length };
      check("a fourth area replaces the oldest", f4.rex.length === 3 && !f4.rex.includes(four[0].x) && f4.pia === 3, J(f4));

      // bad areas are dropped
      const ids0 = (await dmAreas()).map(a => a.id).join();
      for (const bad of [{ size: 7 }, { shape: "hex" }, { x: A.c[0] + .3 }, { map: "not-this-map" }, { shape: "cone", width: 10 }]) {
        await freshRate();
        const { map, ...rest } = bad;
        await sendArea({ shape: "sphere", x: A.c[0], y: A.c[1], dir: 0, size: 10, ...rest }, map || A.map);
      }
      await dm.waitForTimeout(800);
      const ids1 = (await dmAreas()).map(a => a.id).join();
      check("bad areas are dropped", ids0 === ids1 && ids0.split(",").length === 3, J({ ids0, ids1 }));

      // an area can't start in the dark
      await dm.evaluate(([x, y]) => { const d = currentMap; for (const [i, j] of [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]]) HOST.fog[j * d.W + i] = 0; fogChanged(); }, A.dark);
      await settle();
      const n0 = await pl.evaluate(() => nopes.length);
      await freshRate(); await sendArea({ shape: "sphere", x: A.dark[0], y: A.dark[1], dir: 0, size: 10 });
      await pl.waitForFunction(n => nopes.length > n, n0, { timeout: 2000 }).catch(() => { });
      const dk = { nope: await pl.evaluate(n => nopes.slice(n), n0), ids: (await dmAreas()).map(a => a.id).join() };
      check("an area can't start in the dark", dk.nope.length === 1 && dk.nope[0].why === "blocked" && dk.nope[0].id === "" && dk.ids === ids1, J(dk));
      await dm.evaluate(() => { HOST.fog.fill(1); fogChanged(); });
      await settle();

      // areas outside a fight stay until removed
      await dm.evaluate(() => liveRefresh()); await dm.waitForTimeout(300); await dm.evaluate(() => liveRefresh());
      await dm.waitForTimeout(3000);
      const stay = { dm: (await dmAreas()).length, rex: (await sceneAreas(rex)).length };
      check("areas outside a fight stay until removed", stay.dm === 3 && stay.rex === 3, J(stay));

      // areas clear on the next turn in a fight, unless pinned
      const dmArea = (shape, size, a, b) => dm.evaluate(([shape, size, a, b]) => {
        if (!$("#liveDmArea")) return false;
        if (MAPUI.liveTool !== "area") $("#liveDmArea").click();
        document.querySelector(`#liveDmAreaPanel [data-live-shape="${shape}"]`).click();
        const s = $("#liveDmAreaSize"); s.value = String(size); s.dispatchEvent(new Event("change", { bubbles: true }));
        const cv = $("#mapCanvas"), r = cv.getBoundingClientRect(), d = currentMap;
        const at = ([x, y]) => ({ clientX: r.left + x * CS * r.width / (d.W * CS), clientY: r.top + (TOP + y * CS) * r.height / (d.H * CS + TOP) });
        cv.dispatchEvent(new PointerEvent("pointerdown", { ...at(a), button: 0, pointerId: 9, pointerType: "mouse", bubbles: true }));
        cv.dispatchEvent(new PointerEvent("pointermove", { ...at(b || a), pointerId: 9, pointerType: "mouse", bubbles: true }));
        cv.dispatchEvent(new PointerEvent("pointerup", { ...at(b || a), pointerId: 9, pointerType: "mouse", bubbles: true }));
        return true;
      }, [shape, size, a, b]);
      await dm.evaluate(() => { for (const a of (typeof LIVE_AREAS === "undefined" ? [] : LIVE_AREAS.slice())) liveAreaRemove(a.id); });
      await dm.evaluate(() => {
        const c = Store.get(Portal.linkedTrackerId()); c.encounters = c.encounters || [];
        c.encounters.push({ id: "encLive8", name: "Ambush", status: "Active", startedAt: Date.now(), round: 1, turn: "pa", pcInit: { pa: 15, pr: 12 }, level: 3, enemies: [{ id: "gob8", name: "Goblin", stat: "Goblin", cr: 0.25, ac: 15, hp: 7, max: 7, init: 10 }] });
        Store.save(c);
      });
      await freshRate(); await sendArea({ shape: "sphere", x: A.c[0], y: A.c[1], dir: 0, size: 10 });
      await dm.waitForTimeout(400);
      const placedDm = await dmArea("cube", 15, [A.c[0] + 2, A.c[1] + 2], [A.c[0] + 4, A.c[1] + 4]);
      await dm.waitForTimeout(200);
      const fight0 = await dmAreas();
      const dmA = fight0.find(a => a.owner === "dm");
      await dm.evaluate(id => document.querySelector(`#liveAreaList [data-live-area-pin="${CSS.escape(id)}"]`)?.click(), dmA && dmA.id);
      await pl.waitForFunction(() => (window.scene?.areas || []).length === 2, null, { timeout: 2000 }).catch(() => { });
      const before = (await sceneAreas(pl)).length;
      await dm.evaluate(() => {
        activeId = Portal.linkedTrackerId();
        const b = document.createElement("button"); b.dataset.ea = "next"; b.dataset.eid = "encLive8"; campMain.append(b); b.click(); b.remove();
      });
      await pl.waitForFunction(() => (window.scene?.areas || []).length === 1, null, { timeout: 2000 }).catch(() => { });
      const fight1 = { pia: await sceneAreas(pl), turn: await dm.evaluate(() => findEnc(Store.get(Portal.linkedTrackerId()), "encLive8").turn) };
      check("areas clear on the next turn in a fight, unless pinned",
        placedDm && fight0.length === 2 && !!dmA && /^encLive8:1:/.test(fight0.find(a => a.owner !== "dm")?.stamp || "") && before === 2 &&
        fight1.turn !== "pa" && fight1.pia.length === 1 && fight1.pia[0].by === "DM" && fight1.pia[0].shape === "cube",
        J({ placedDm, fight0, before, fight1 }));
      await dm.evaluate(() => {
        const c = Store.get(Portal.linkedTrackerId()); findEnc(c, "encLive8").status = "Done"; Store.save(c);
        for (const a of (typeof LIVE_AREAS === "undefined" ? [] : LIVE_AREAS.slice())) liveAreaRemove(a.id);
      });
      await settle();

      // the fight bar's Next turn, with no encounter card on screen, clears unpinned areas too
      await dm.evaluate(() => {
        const c = Store.get(Portal.linkedTrackerId());
        c.encounters.push({ id: "encLive9", name: "Second wave", status: "Active", startedAt: Date.now(), round: 1, turn: "pa", pcInit: { pa: 15, pr: 12 }, level: 3, enemies: [{ id: "gob9", name: "Goblin", stat: "Goblin", cr: 0.25, ac: 15, hp: 7, max: 7, init: 10 }] });
        Store.save(c);
      });
      await freshRate(); await sendArea({ shape: "sphere", x: A.c[0], y: A.c[1], dir: 0, size: 10 });
      await dm.waitForTimeout(400);
      await dmArea("cube", 15, [A.c[0] + 2, A.c[1] + 2], [A.c[0] + 4, A.c[1] + 4]);
      await dm.waitForTimeout(200);
      await dm.evaluate(() => { const a = LIVE_AREAS.find(x => x.owner === "dm"); if (a) document.querySelector(`#liveAreaList [data-live-area-pin="${CSS.escape(a.id)}"]`)?.click(); });
      await pl.waitForFunction(() => (window.scene?.areas || []).length === 2, null, { timeout: 2000 }).catch(() => { });
      const bar0 = { n: (await sceneAreas(pl)).length, card: await dm.evaluate(() => !!document.getElementById("enc-encLive9")) };
      await dm.evaluate(() => {
        activeId = Portal.linkedTrackerId();
        const b = document.createElement("button"); b.dataset.fightNext = "encLive9"; $("#fightBar").append(b); b.click(); b.remove();
      });
      await pl.waitForFunction(() => (window.scene?.areas || []).length === 1, null, { timeout: 2000 }).catch(() => { });
      const bar1 = { pia: await sceneAreas(pl), turn: await dm.evaluate(() => findEnc(Store.get(Portal.linkedTrackerId()), "encLive9").turn) };
      check("the fight bar's Next turn clears unpinned areas too", bar0.n === 2 && !bar0.card && bar1.turn !== "pa" && bar1.pia.length === 1 && bar1.pia[0].by === "DM", J({ bar0, bar1 }));
      await dm.evaluate(() => {
        const c = Store.get(Portal.linkedTrackerId()); findEnc(c, "encLive9").status = "Done"; Store.save(c);
        for (const a of LIVE_AREAS.slice()) liveAreaRemove(a.id);
      });

      // with 30 areas on the table, a new one pushes out the oldest unpinned one, not a pinned one
      const cap = await dm.evaluate(c => {
        const add = i => liveAreaAdd({ id: "cap" + i, map: liveMapId(currentMap), shape: "sphere", x: c[0], y: c[1], dir: 0, size: 5, by: "DM", owner: "dm", stamp: null, pin: false });
        for (let i = 0; i < 30; i++) add(i);
        liveAreaPin("cap0", true); add(30);
        const ids = LIVE_AREAS.map(a => a.id), out = { n: ids.length, pinned: ids.includes("cap0"), second: ids.includes("cap1"), last: ids.includes("cap30") };
        for (const a of LIVE_AREAS.slice()) liveAreaRemove(a.id);
        return out;
      }, A.c);
      check("a full table drops the oldest unpinned area", cap.n === 30 && cap.pinned && !cap.second && cap.last, J(cap));
      await settle();

      // a DM area in the dark stays on the DM's screen until a square it touches is revealed
      const dark = await dm.evaluate(([x, y]) => {
        const d = currentMap, tmp = new Uint8Array(d.W * d.H); fogRevealRoom(d, tmp, x, y);
        for (const [i, j] of [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]]) tmp[j * d.W + i] = 1;
        window.__darkSq = [...tmp.keys()].filter(i => tmp[i]); for (const i of __darkSq) HOST.fog[i] = 0; fogChanged();
        return __darkSq.length;
      }, A.room);
      await settle();
      await dmArea("sphere", 10, A.room);
      await dm.waitForTimeout(800);
      const hid = { rex: (await sceneAreas(rex)).length, dm: (await dmAreas()).length, pub: await dm.evaluate(() => typeof LIVE_AREAS !== "undefined" && LIVE_AREAS.length ? liveAreaPublic(LIVE_AREAS[0]) : null) };
      await dm.evaluate(() => { for (const i of __darkSq) HOST.fog[i] = 1; fogChanged(); });
      await rex.waitForFunction(() => (window.scene?.areas || []).length === 1, null, { timeout: 2000 }).catch(() => { });
      const shownNow = (await sceneAreas(rex)).map(a => a.by);
      check("a DM area in the dark stays on the DM's screen", dark > 4 && hid.rex === 0 && hid.dm === 1 && hid.pub === false && J(shownNow) === J(["DM"]), J({ dark, hid, shownNow }));

      // a new map clears the areas
      const oldMap = await rex.evaluate(() => scene.map.id), hadArea = (await sceneAreas(rex)).length === 1;
      await dm.evaluate(() => { $("#mapSeed").value = "LIV2-OTHER"; renderMap(); selectMapCampaign(Portal.linkedTrackerId()); mapMode("run"); });
      await rex.waitForFunction(id => window.scene && window.scene.map.id !== id, oldMap, { timeout: 5000 }).catch(() => { });
      const nm = { hadArea, map: await rex.evaluate(id => scene.map.id !== id, oldMap), rex: await rex.evaluate(() => scene.areas), dm: (await dmAreas()).length };
      check("a new map clears the areas", hadArea && nm.map && Array.isArray(nm.rex) && nm.rex.length === 0 && nm.dm === 0, J(nm));
      await dm.evaluate(() => { if (MAPUI.liveTool) liveToolSet(null); });

      // a player's name shows as text in the DM's list; a removed player's areas go
      const nm2 = await dm.evaluate(() => { HOST.fog.fill(1); fogChanged(); return liveMapId(currentMap); });
      await settle();
      await dm.evaluate(id => { const p = LIVE.peers.get(id); window.__piaName = p.name; p.name = "<img src=x onerror=window.__x=1>"; }, piaId);
      await freshRate(); await sendArea({ shape: "sphere", x: A.c[0], y: A.c[1], dir: 0, size: 10 }, nm2);
      await dm.waitForFunction(() => LIVE_AREAS.length === 1, null, { timeout: 2000 }).catch(() => { });
      await rex.waitForFunction(() => (window.scene?.areas || []).length === 1, null, { timeout: 2000 }).catch(() => { });
      const xss = await dm.evaluate(() => ({ text: $("#liveAreaList").textContent.includes("<img src=x"), img: !!document.querySelector("#liveAreaList img"), x: typeof window.__x }));
      const rexHad = (await sceneAreas(rex)).length;
      await dm.evaluate(id => { const p = LIVE.peers.get(id); if (p) p.name = window.__piaName; window.confirmBox = () => Promise.resolve(true); return liveRemove(id); }, piaId);
      await rex.waitForFunction(() => (window.scene?.areas || []).length === 0, null, { timeout: 3000 }).catch(() => { });
      const gone = { dm: (await dmAreas()).length, rex: (await sceneAreas(rex)).length, removed: await dm.evaluate(id => LIVE_REMOVED.has(id), piaId) };
      check("a player's name in the areas list is text only", xss.text && !xss.img && xss.x === "undefined", J(xss));
      check("a removed player's areas go", rexHad === 1 && gone.removed && gone.dm === 0 && gone.rex === 0, J({ rexHad, gone }));
      await dm.evaluate(id => liveUnblock(id), piaId);

      // area controls are big enough on a phone
      const phCtx = await browser.newContext({ ...devices["iPhone 13"], hasTouch: true, storageState: await pl.context().storageState(), serviceWorkers: "block" });
      const pp = await phCtx.newPage(); watch(pp, "pia-phone8");
      await pp.goto(URL); await ready(pp);
      await pp.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 }).catch(() => { });
      await pp.evaluate(() => { location.hash = "live"; });
      await pp.waitForFunction(() => document.querySelector("#view-live.active"), null, { timeout: 10000 }).catch(() => { });
      await pp.tap("#liveArea").catch(() => { });
      await pp.tap('#liveAreaPanel [data-live-shape="line"]').catch(() => { });
      const sizes = await pp.evaluate(() => {
        const p = $("#liveAreaPanel"); if (!p || p.hidden) return null;
        return [...p.querySelectorAll("button"), $("#liveArea")].filter(b => b.offsetParent !== null).map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
      }).catch(e => String(e));
      await phCtx.close();
      check("area controls are big enough on a phone", Array.isArray(sizes) && sizes.length >= 9 && sizes.every(([w, h]) => w >= 44 && h >= 44), J(sizes));
    }

    // ======== Task 9: movement limit (the warning, Enforce speed, the turn count, Dash) ========
    {
      const J = JSON.stringify;
      /* real characters: Pia saves Ilsa (a human, 30 ft) and Rex saves Brom (speed typed as 25 ft), and each adds theirs to the party */
      const saveHero = async (p, name, typed) => {
        await p.goto(URL + "#roster"); await ready(p);
        await p.waitForFunction(() => Portal.cloud && /Characters saved/.test(document.getElementById("storeBadge").textContent), null, { timeout: 20000 });
        await p.evaluate(([name, typed]) => {
          currentPC = pcEnsure(generateCharacter({ seed: name, name, ed: "2024", race: "Human", cls: "Wizard", level: 1 }));
          if (typed) { currentPC.speedManual = true; currentPC.speed = typed; }
          renderPC();
        }, [name, typed]);
        await Promise.all([
          p.waitForResponse(r => r.url().endsWith("/characters") && r.request().method() === "POST" && r.ok()),
          p.locator('[data-draft="keep"]').click(),
        ]);
        await p.waitForTimeout(400);
        return p.evaluate(async name => { const c = PCS.roster.find(c => c.name === name); await Portal.changeParty(c, true); return c.id; }, name);
      };
      const piaPc = await saveHero(pl, "Ilsa", 0), rexPc = await saveHero(rex, "Brom", 25);
      await dm.waitForFunction(ids => { const c = Store.get(Portal.linkedTrackerId()); return ids.every(id => (c.party || []).some(p => p.pcId === id) && partyPCById(id)); }, [piaPc, rexPc], { timeout: 40000 }).catch(() => { });
      /* a map with a straight run of 11 floor squares (no secret door on it), and squares off that row to park tokens */
      const M = await dm.evaluate(([a, b, pa, pr]) => {
        Portal.ownerOf = id => ({ pcPia: a, pcRex: b, [pa]: a, [pr]: b })[id] || null;
        const c = Store.get(Portal.linkedTrackerId());
        location.hash = "map";
        for (let i = 0; i < 40; i++) {
          $("#mapSeed").value = "LIV2-SPEED-" + i; renderMap(); selectMapCampaign(c.id); mapMode("run");
          const d = currentMap, W = d.W, fl = (x, y) => d.grid[y * W + x] > 0, sec = (x, y) => d.doors.some(o => o.secret && o.x === x && o.y === y);
          let row = null;
          for (let y = 1; y < d.H - 1 && !row; y++) { let run = 0; for (let x = 0; x < W; x++) { run = fl(x, y) && !sec(x, y) ? run + 1 : 0; if (run >= 11) { row = { x0: x - 10, y }; break; } } }
          if (!row) continue;
          const parks = []; for (let y = 0; y < d.H && parks.length < 4; y++) for (let x = 0; x < W && parks.length < 4; x++) if (fl(x, y) && Math.abs(y - row.y) >= 2 && !parks.some(p => Math.abs(p[0] - x) + Math.abs(p[1] - y) < 3)) parks.push([x, y]);
          for (const t of mapCampaignTokens().slice()) HOST.tokens.splice(HOST.tokens.indexOf(t), 1);
          $("#tokParty").click();
          const pp = c.party.find(p => p.pcId === pa), rp = c.party.find(p => p.pcId === pr);
          for (const t of mapCampaignTokens().slice()) if (!pp || !rp || (t.partyId !== pp.id && t.partyId !== rp.id)) HOST.tokens.splice(HOST.tokens.indexOf(t), 1);
          const pt = mapCampaignTokens().find(t => pp && t.partyId === pp.id), rt = mapCampaignTokens().find(t => rp && t.partyId === rp.id);
          if (pt) { pt.x = row.x0; pt.y = row.y; } if (rt) { rt.x = parks[0][0]; rt.y = parks[0][1]; }
          HOST.fog.fill(1); tokChanged(); fogChanged();
          return { map: liveMapId(d), row, parks, pia: pt && String(pt.id), rex: rt && String(rt.id), pp: pp && pp.id, rp: rp && rp.id, seed: i };
        }
        return null;
      }, [piaId, rexId, piaPc, rexPc]);
      /* both players open the table again (their pages were reloaded to save the characters) */
      for (const p of [pl, rex]) {
        if (!await p.evaluate(() => Array.isArray(window.nopes))) await hook(p); /* hooked already unless the page was reloaded */
        await p.evaluate(() => { location.hash = "live"; });
        await p.waitForFunction(() => document.querySelector("#view-live.active"), null, { timeout: 5000 }).catch(() => { });
        if (!await p.evaluate(() => LIVE.peers.get("dm")?.state === "open")) await p.evaluate(() => liveJoin());
        await p.waitForFunction(() => LIVE.peers.get("dm")?.state === "open" && window.scene, null, { timeout: 20000 }).catch(() => { });
      }
      await settle();
      const X = M ? M.row.x0 : 0, Y = M ? M.row.y : 0;
      const sp = await dm.evaluate(([a, b]) => typeof liveSpeedOf === "function" ? [liveSpeedOf(partyPCById(a)), liveSpeedOf(partyPCById(b))] : null, [piaPc, rexPc]);
      check("set-up: real heroes on the table with their sheets' speeds", !!M && !!M.pia && !!M.rex && J(sp) === "[30,25]", J({ M, sp }));
      const pos = id => dm.evaluate(id => { const t = mapCampaignTokens().find(t => String(t.id) === id); return t ? [t.x, t.y] : null; }, id);
      const put = (id, x, y) => dm.evaluate(([id, x, y]) => { const t = mapCampaignTokens().find(t => String(t.id) === id); if (t) { t.x = x; t.y = y; tokChanged(); } }, [id, x, y]);
      const tryMove = async (p, id, x, y) => {
        await dm.evaluate(ids => ids.forEach(i => LIVE_RATE.delete(i)), [piaId, rexId]);
        const n0 = await p.evaluate(() => nopes.length);
        await mv(p, id, x, y, M.map); await dm.waitForTimeout(400);
        return { why: await p.evaluate(n0 => nopes.slice(n0).map(n => n.why), n0), at: await pos(id) };
      };
      const moveOf = (p, id) => p.evaluate(id => { const t = window.scene && scene.tokens.find(t => t.id === id); return t ? t.move || null : undefined; }, id);
      const at = (r, x) => !!r.at && r.at[0] === x && r.at[1] === Y;

      // the drag warns past the hero's speed, in red, but the move goes through while Enforce is off
      await pl.click("#liveMove").catch(() => { });
      await pl.waitForFunction(id => window.scene && scene.tokens.some(t => t.id === id && t.canMove), M && M.pia, { timeout: 5000 }).catch(() => { });
      const a0 = await pl.evaluate(id => liveTokenPx(id), M && M.pia), b0 = await pl.evaluate(([x, y]) => liveCellPx(x, y), [X + 7, Y]);
      await pl.mouse.move(a0.x, a0.y); await pl.mouse.down(); await pl.mouse.move(b0.x, b0.y, { steps: 6 });
      const mid = await pl.evaluate(id => {
        const t = LIVEV.scene.tokens.find(t => t.id === id); if (!LIVEV.drag || !t) return { drag: !!LIVEV.drag };
        const lab = typeof liveDragLabel === "function" ? liveDragLabel(LIVEV.drag, t) : null;
        const c = liveTokC(t), r = liveTokR(t), cv = liveCv(), k = cv.width / cv.getBoundingClientRect().width;
        const px = cv.getContext("2d").getImageData(Math.round((c.x - 90) * k), Math.round((c.y - r - 30) * k), Math.round(180 * k), Math.round(22 * k)).data;
        let red = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 180 && px[i + 1] < 90) red++;
        return { lab, red, dist: document.getElementById("liveDist").textContent };
      }, M && M.pia);
      await pl.mouse.up(); await dm.waitForTimeout(500);
      const warned = await pos(M && M.pia);
      check("the drag warns past your speed but the move goes through",
        !!mid.lab && mid.lab.over === true && /over your 30 ft speed/.test(mid.lab.text) && mid.red > 5 && /over your 30 ft speed/.test(mid.dist) && !!warned && warned[0] === X + 7 && warned[1] === Y, J({ mid, warned }));
      await put(M.pia, X, Y);

      // Enforce speed: a 7-square move is refused with "speed" and a toast; 6 squares go
      await dm.click("#liveEnforce").catch(() => { });
      const pressed = await dm.evaluate(() => $("#liveEnforce") && $("#liveEnforce").getAttribute("aria-pressed"));
      await pl.waitForFunction(() => window.scene && scene.enforce === true, null, { timeout: 3000 }).catch(() => { });
      const e7 = await tryMove(pl, M.pia, X + 7, Y), toastE = await pl.evaluate(() => $("#toast").textContent);
      const e6 = await tryMove(pl, M.pia, X + 6, Y);
      const hint = await pl.evaluate(() => $("#liveHint").textContent);
      check("Enforce speed refuses a move past it, and says why",
        pressed === "true" && J(e7.why) === '["speed"]' && at(e7, X) && toastE === "That's farther than your speed." && e6.why.length === 0 && at(e6, X + 6) && /The DM enforces speed/.test(hint), J({ pressed, e7, toastE, e6, hint }));
      await put(M.pia, X, Y);

      // the speed check comes before the fog check: over speed onto a hidden square says "speed", within speed says "blocked"
      await dm.evaluate(([x, y]) => { const W = currentMap.W; HOST.fog[y * W + x + 7] = 0; HOST.fog[y * W + x + 3] = 0; fogChanged(); }, [X, Y]);
      await settle();
      const f7 = await tryMove(pl, M.pia, X + 7, Y), f3 = await tryMove(pl, M.pia, X + 3, Y);
      await dm.evaluate(() => { HOST.fog.fill(1); fogChanged(); });
      check("the speed check never reveals hidden squares", J(f7.why) === '["speed"]' && J(f3.why) === '["blocked"]' && at(f3, X), J({ f7, f3 }));

      // in a fight, moves add up over the hero's turn
      const enc = (id, turn) => dm.evaluate(([id, turn, pa, pr]) => {
        const c = Store.get(Portal.linkedTrackerId()); c.encounters = c.encounters || [];
        c.encounters.push({ id, name: "Speed trial", status: "Active", startedAt: Date.now(), round: 1, turn: turn === "pia" ? pa : pr, pcInit: { [pa]: 15, [pr]: 12 }, level: 1, enemies: [{ id: id + "g", name: "Goblin", stat: "Goblin", cr: 0.25, ac: 15, hp: 7, max: 7, init: 10 }] });
        Store.save(c); liveRefresh();
      }, [id, turn, M.pp, M.rp]);
      const next = id => dm.evaluate(id => {
        activeId = Portal.linkedTrackerId();
        const b = document.createElement("button"); b.dataset.ea = "next"; b.dataset.eid = id; campMain.append(b); b.click(); b.remove();
        return findEnc(Store.get(Portal.linkedTrackerId()), id).turn;
      }, id);
      const done = id => dm.evaluate(id => { const c = Store.get(Portal.linkedTrackerId()); const e = findEnc(c, id); if (e) e.status = "Done"; Store.save(c); liveRefresh(); }, id);
      await enc("encSpd1", "pia"); await settle();
      const g4 = await tryMove(pl, M.pia, X + 4, Y), g7 = await tryMove(pl, M.pia, X + 7, Y), g6 = await tryMove(pl, M.pia, X + 6, Y);
      await settle();
      const used = await moveOf(pl, M.pia);
      check("in a fight, moves add up over the turn", g4.why.length === 0 && at(g4, X + 4) && J(g7.why) === '["speed"]' && at(g7, X + 4) && g6.why.length === 0 && at(g6, X + 6) && !!used && used.used === 30 && used.fight === true, J({ g4, g7, g6, used }));

      // the count is that hero's turn: Rex's turn doesn't reset it; Pia's next turn does
      const t1 = await next("encSpd1");
      const o1 = await tryMove(pl, M.pia, X + 5, Y);
      const t2 = await next("encSpd1"), t3 = await next("encSpd1"); await settle();
      const o6 = await tryMove(pl, M.pia, X, Y);
      check("the turn count resets when the hero's turn begins", t1 === M.rp && J(o1.why) === '["speed"]' && at(o1, X + 6) && t3 === M.pp && o6.why.length === 0 && at(o6, X), J({ t1, o1, t2, t3, o6 }));

      // Dash: after 30 ft, the button shows; one Dash and another 30 ft go; a third Dash message changes nothing
      await settle();
      const dashVis = await pl.evaluate(() => { const b = $("#liveDash"); return !!b && !b.hidden && b.offsetParent !== null; });
      await dm.evaluate(() => { window.__toasts = []; const t = $("#toast"); new MutationObserver(() => __toasts.push(t.textContent)).observe(t, { childList: true, characterData: true, subtree: true }); });
      await pl.click("#liveDash").catch(() => { });
      await dm.waitForTimeout(400);
      const d6 = await tryMove(pl, M.pia, X + 6, Y);
      await dm.waitForTimeout(1100); await pl.evaluate(id => liveSend("dm", { t: "dash", id }), M.pia);
      await dm.waitForTimeout(1100); await pl.evaluate(id => liveSend("dm", { t: "dash", id }), M.pia);
      await dm.waitForTimeout(600);
      const dashes = await dm.evaluate(id => typeof LIVE_MOVED === "undefined" ? null : LIVE_MOVED.get(id), M.pia), dToasts = await dm.evaluate(() => __toasts.slice());
      await settle();
      const dmv = await moveOf(pl, M.pia);
      check("Dash adds the speed once more, at most twice",
        dashVis && d6.why.length === 0 && at(d6, X + 6) && dToasts.includes("Pia dashes (Ilsa)") && !!dashes && dashes.dash === 2 && dashes.ft === 60 && !!dmv && dmv.dash === 2 && dToasts.filter(t => /dashes/.test(t)).length === 2,
        J({ dashVis, d6, dashes, dToasts, dmv }));
      await done("encSpd1"); await settle();

      // a granted hero uses its own character's speed (Brom, 25 ft), not the mover's
      await put(M.pia, M.parks[1][0], M.parks[1][1]); await put(M.rex, X, Y);
      await dm.evaluate(([t, u]) => liveSetMoveGrant(t, u, true), [M.rex, piaId]); await settle();
      const r6 = await tryMove(pl, M.rex, X + 6, Y), r5 = await tryMove(pl, M.rex, X + 5, Y);
      check("a granted hero uses its own character's speed", J(r6.why) === '["speed"]' && at(r6, X) && r5.why.length === 0 && at(r5, X + 5), J({ r6, r5 }));
      await dm.evaluate(([t, u]) => liveSetMoveGrant(t, u, false), [M.rex, piaId]);
      await put(M.rex, M.parks[0][0], M.parks[0][1]);

      // monsters and NPCs have no limit
      await dm.evaluate(([x, y]) => { HOST.tokens.push({ id: "tGob9", name: "Goblin", kind: "foe", x, y, campaignId: curCampForMap().id }); tokChanged(); }, [X, Y]);
      await dm.evaluate(u => liveSetMoveGrant("tGob9", u, true), piaId); await settle();
      const gob = await tryMove(pl, "tGob9", X + 10, Y), gobMove = await moveOf(pl, "tGob9");
      check("monsters and NPCs have no limit", gob.why.length === 0 && at(gob, X + 10) && gobMove === null, J({ gob, gobMove }));
      await dm.evaluate(() => { HOST.tokens = HOST.tokens.filter(t => t.id !== "tGob9"); tokChanged(); });

      // the DM's own drags don't count
      await put(M.pia, X, Y);
      await enc("encSpd2", "pia"); await settle();
      const u0 = await moveOf(pl, M.pia);
      const cellAt = ([x, y]) => dm.evaluate(([x, y]) => {
        const box = document.querySelector('input[name=fogTool][value=token]'); if (box) box.checked = true;
        const cv = $("#mapCanvas"), d = currentMap, at = () => { const r = cv.getBoundingClientRect(); return { x: r.left + (x + .5) * CS * r.width / (d.W * CS), y: r.top + (TOP + (y + .5) * CS) * r.height / (d.H * CS + TOP) }; };
        const p = at(); window.scrollBy(0, p.y - innerHeight / 2); return at();
      }, [x, y]);
      const da = await cellAt([X, Y]);
      await dm.mouse.move(da.x, da.y); await dm.mouse.down();
      const db = await cellAt([X + 6, Y]);
      await dm.mouse.move(db.x, db.y, { steps: 6 }); await dm.mouse.up();
      await settle();
      const dmDrag = await pos(M.pia), u1 = await moveOf(pl, M.pia);
      check("the DM's own moves don't count", !!dmDrag && dmDrag[0] === X + 6 && !!u0 && !!u1 && u0.used === 0 && u1.used === 0 && u1.fight === true, J({ dmDrag, u0, u1 }));

      // scene fields stay minimal: move only on party tokens that player can move, and only { speed, used, dash, fight }
      const fields = { pia: await pl.evaluate(() => scene.tokens.map(t => [t.id, t.canMove, t.move ? Object.keys(t.move).join() : null])), rex: await rex.evaluate(() => scene.tokens.map(t => [t.id, t.canMove, t.move ? Object.keys(t.move).join() : null])) };
      const ok = list => list.every(([, can, mk]) => mk === null || (can && mk === "speed,used,dash,fight"));
      const own = (list, id) => (list.find(x => x[0] === id) || [])[2];
      check("scene fields stay minimal", ok(fields.pia) && ok(fields.rex) && own(fields.pia, M.pia) === "speed,used,dash,fight" && own(fields.rex, M.pia) === null && own(fields.rex, M.rex) === "speed,used,dash,fight" && own(fields.pia, M.rex) === null, J(fields));
      await done("encSpd2");
      await dm.evaluate(() => { if (LIVE.enforce) $("#liveEnforce").click(); });

      // the Enforce and Dash buttons are big enough on touch screens
      const coarse = await dm.evaluate(() => [...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => r.media && /pointer: *coarse/.test(r.media.mediaText) && /#liveEnforce/.test(r.cssText) && /min-height: *44px/.test(r.cssText)); } catch { return false; } }));
      check("Enforce speed is big enough on touch screens", coarse);
    }

    // ======== Task 10: condition markers that follow the sheets and the fight window ========
    {
      const J = JSON.stringify;
      const { devices } = require("playwright");
      // the sheet and the table toggle conditions the same way (an offline page)
      {
        const oc = await mkCtx(); await oc.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
        const op = await oc.newPage(); watch(op, "offline10");
        await op.goto(URL); await op.waitForFunction(() => typeof renderTracker === "function");
        const same = await op.evaluate(() => {
          if (typeof pcCondToggle !== "function") return { missing: true };
          const c = pcEnsure(generateCharacter({ seed: "Toggle", name: "Toggle", ed: "2024", race: "Human", cls: "Wizard", level: 1 }));
          const a = pcCondToggle(c, "prone", true), prone = !!(c.conds || {}).prone;
          c.conc = { spell: "Sleep", since: 1 };
          const b = pcCondToggle(c, "stunned", true), concGone = !c.conc && !!c.conds.stunned;
          const bad = pcCondToggle(c, "nope", true), off = pcCondToggle(c, "prone", false);
          return { a: a.ok, prone, b: b.ok, concGone, bad: bad.ok, badMsg: typeof bad.msg === "string", off: off.ok && !c.conds.prone };
        });
        /* the sheet's own condition buttons still work */
        await op.evaluate(() => { const c = pcEnsure(generateCharacter({ seed: "Sheet", name: "Sheety", ed: "2024", race: "Human", cls: "Fighter", level: 1 })); PCS.roster.push(c); RC.id = c.id; location.hash = "roster"; renderRosterTab(); });
        await op.waitForSelector('#rosterMain [data-cond="prone"], [data-cond="prone"]', { timeout: 8000 }).catch(() => { });
        await op.click('[data-cond="prone"]').catch(() => { });
        const sheet = await op.evaluate(() => { const c = PCS.roster.find(x => x.name === "Sheety"); return { on: !!(c && c.conds && c.conds.prone), pressed: $('[data-cond="prone"]')?.getAttribute("aria-pressed") }; });
        await oc.close();
        check("the sheet and the table toggle conditions the same way", same.a && same.prone && same.b && same.concGone && same.bad === false && same.badMsg && same.off && sheet.on && sheet.pressed === "true", J({ same, sheet }));
      }

      /* the real heroes from Task 9: Pia's Ilsa and Rex's Brom */
      const piaPc = await pl.evaluate(() => (PCS.roster.find(c => c.name === "Ilsa") || {}).id || null);
      const rexPc = await rex.evaluate(() => (PCS.roster.find(c => c.name === "Brom") || {}).id || null);
      /* a fresh map: both heroes, a goblin in an Active fight, an NPC; everything revealed */
      const K = await dm.evaluate(([a, b, pa, pr]) => {
        Portal.ownerOf = id => ({ pcPia: a, pcRex: b, [pa]: a, [pr]: b })[id] || null;
        const c = Store.get(Portal.linkedTrackerId());
        location.hash = "map"; $("#mapSeed").value = "LIV2-MARK"; renderMap(); selectMapCampaign(c.id); mapMode("run");
        for (const t of mapCampaignTokens().slice()) HOST.tokens.splice(HOST.tokens.indexOf(t), 1);
        $("#tokParty").click();
        const pp = c.party.find(p => p.pcId === pa), rp = c.party.find(p => p.pcId === pr);
        for (const t of mapCampaignTokens().slice()) if (!pp || !rp || (t.partyId !== pp.id && t.partyId !== rp.id)) HOST.tokens.splice(HOST.tokens.indexOf(t), 1);
        const d = currentMap, free = []; for (let y = 1; y < d.H - 1 && free.length < 4; y++) for (let x = 1; x < d.W - 1 && free.length < 4; x++) if (d.grid[y * d.W + x] > 0 && !free.some(f => Math.abs(f[0] - x) + Math.abs(f[1] - y) < 4)) free.push([x, y]);
        const pt = mapCampaignTokens().find(t => pp && t.partyId === pp.id), rt = mapCampaignTokens().find(t => rp && t.partyId === rp.id);
        pt.x = free[0][0]; pt.y = free[0][1]; rt.x = free[1][0]; rt.y = free[1][1];
        c.encounters = (c.encounters || []).filter(e => e.id !== "encMark");
        c.encounters.push({ id: "encMark", name: "Marker trial", status: "Active", startedAt: Date.now(), round: 1, turn: pp.id, pcInit: { [pp.id]: 15, [rp.id]: 12 }, level: 1, notes: "weak to fire", enemies: [{ id: "encMarkg", name: "Goblin", stat: "Goblin", cr: 0.25, ac: 15, hp: 7, max: 7, init: 10 }] });
        HOST.tokens.push({ id: "tGobM", name: "Goblin", kind: "foe", x: free[2][0], y: free[2][1], campaignId: c.id, encounterId: "encMark", foeId: "encMarkg" });
        HOST.tokens.push({ id: "tNpcM", name: "Old Tam", kind: "npc", x: free[3][0], y: free[3][1], campaignId: c.id });
        Store.save(c); HOST.fog.fill(1); tokChanged(); fogChanged();
        return { map: liveMapId(d), pia: String(pt.id), rex: String(rt.id), pp: pp.id, rp: rp.id, gob: [free[2][0], free[2][1]] };
      }, [piaId, rexId, piaPc, rexPc]);
      for (const p of [pl, rex]) {
        if (!await p.evaluate(() => Array.isArray(window.nopes))) await hook(p);
        await p.evaluate(() => { location.hash = "live"; });
        await p.waitForFunction(() => document.querySelector("#view-live.active"), null, { timeout: 5000 }).catch(() => { });
        if (!await p.evaluate(() => LIVE.peers.get("dm")?.state === "open")) await p.evaluate(() => liveJoin());
        await p.waitForFunction(m => LIVE.peers.get("dm")?.state === "open" && window.scene && scene.map.id === m, K.map, { timeout: 20000 }).catch(() => { });
        /* everything the DM sends this page, as text, and every type this page sends */
        await p.evaluate(() => {
          window.__markLog = []; LIVE.peers.get("dm").dc.addEventListener("message", e => { if (typeof e.data === "string") window.__markLog.push(e.data); });
          window.__sent = []; if (!window.__sendWrapped) { const real = liveSend; window.liveSend = (u, m) => { window.__sent.push(m && m.t); return real(u, m); }; window.__sendWrapped = true; }
        });
      }
      await settle();
      const marksOn = (p, id) => p.evaluate(id => { const t = window.scene && scene.tokens.find(t => t.id === id); return t ? t.marks : undefined; }, id);
      /* waits until a token's marks hold every name in need (need = []: until it has none) */
      const waitMarks = (p, id, need, ms = 12000) => p.waitForFunction(([id, need]) => { const t = window.scene && scene.tokens.find(t => t.id === id); return t && Array.isArray(t.marks) && (need.length ? need.every(n => t.marks.includes(n)) : t.marks.length === 0); }, [id, need], { timeout: ms }).catch(() => { });

      // a hero's sheet conditions show as markers: Pia sets Prone on her own sheet
      await pl.evaluate(id => { location.hash = "roster"; RC.id = id; renderRosterTab(); }, piaPc);
      await pl.waitForSelector('[data-cond="prone"]', { timeout: 8000 }).catch(() => { });
      await pl.click('[data-cond="prone"]').catch(() => { });
      await pl.evaluate(() => { location.hash = "live"; });
      await waitMarks(rex, K.pia, ["Prone"]);
      const sheetMarks = await marksOn(rex, K.pia);
      check("a hero's sheet conditions show as markers", Array.isArray(sheetMarks) && sheetMarks.includes("Prone"), J(sheetMarks));

      // concentration and exhaustion show by name only
      await pl.evaluate(id => { const c = PCS.roster.find(x => x.id === id); concStart(c, "Bless"); c.exh = 2; pcPersist(); }, piaPc);
      await waitMarks(rex, K.pia, ["Concentrating", "Exhaustion 2"]);
      const ce = await marksOn(rex, K.pia), bless = await rex.evaluate(() => window.__markLog.filter(s => /Bless/.test(s)).length);
      check("concentration and exhaustion show by name only", Array.isArray(ce) && ce.includes("Concentrating") && ce.includes("Exhaustion 2") && bless === 0 && ce.every(n => n.length <= 24), J({ ce, bless }));
      /* Pia's sheet back to plain */
      await pl.evaluate(id => { const c = PCS.roster.find(x => x.id === id); delete c.conc; c.exh = 0; c.conds = {}; pcPersist(); }, piaPc);
      await waitMarks(rex, K.pia, []);

      // a foe's fight conditions show as markers; the condition's own details and the encounter's notes never go
      await dm.evaluate(() => {
        const c = Store.get(Portal.linkedTrackerId()), e = findEnc(c, "encMark"), w = fightWho(c, e, "foe:encMarkg");
        fightAddCond(c, e, w, { k: "poisoned", ends: "saveEnd", save: { ab: "con", dc: 13 }, src: { by: null, name: "Hidden Hag", spell: "Ray of Sickness" }, note: "smells of garlic" });
        Store.save(c); rerenderEnc(c, e);
      });
      await waitMarks(pl, "tGobM", ["Poisoned"]);
      const gm = await marksOn(pl, "tGobM"), leak = await pl.evaluate(() => window.__markLog.filter(s => /weak to fire|Hidden Hag|Ray of Sickness|garlic|saveEnd|"dc"/.test(s)).length);
      check("a foe's fight conditions show as markers", Array.isArray(gm) && gm.includes("Poisoned") && leak === 0, J({ gm, leak }));

      // an aliased foe shows only plainly visible markers
      await dm.evaluate(() => {
        const c = Store.get(Portal.linkedTrackerId()), e = findEnc(c, "encMark"), w = fightWho(c, e, "foe:encMarkg");
        fightAddCond(c, e, w, { k: "prone", ends: "removed" }); w.m.conc = { castId: "cx", spell: "Hold Person" };
        HOST.tokens.find(t => t.id === "tGobM").alias = "Shadow";
        Store.save(c); rerenderEnc(c, e); tokChanged();
      });
      await pl.waitForFunction(() => { const t = window.scene && scene.tokens.find(t => t.id === "tGobM"); return t && t.name === "Shadow"; }, null, { timeout: 5000 }).catch(() => { });
      await settle();
      const am = await marksOn(pl, "tGobM");
      check("an aliased foe shows only plainly visible markers", J(am) === '["Prone"]', J(am));
      await dm.evaluate(() => {
        const c = Store.get(Portal.linkedTrackerId()), e = findEnc(c, "encMark"), w = fightWho(c, e, "foe:encMarkg");
        for (const cd of [...fightCondList(e, w)]) fightRemoveCond(c, e, w, cd.id); w.m.conc = null;
        delete HOST.tokens.find(t => t.id === "tGobM").alias; Store.save(c); rerenderEnc(c, e); tokChanged();
      });
      await waitMarks(pl, "tGobM", [], 5000);

      // the DM sets markers on any token from the chip's ◉ chooser
      const choose = (id, k) => dm.evaluate(([id, k]) => {
        const b = document.querySelector(`#tokList [data-tokmarks="${id}"]`); if (!b) return { chip: false };
        b.click(); const m = document.getElementById("liveCondModal"), x = m && m.querySelector(`[data-live-cond="${k}"]`);
        if (!x) return { chip: true, open: !!(m && m.classList.contains("open")) };
        x.click(); const pressed = m.querySelector(`[data-live-cond="${k}"]`).getAttribute("aria-pressed");
        return { chip: true, open: m.classList.contains("open"), pressed };
      }, [id, k]);
      const closeChooser = () => dm.evaluate(() => { const c = document.getElementById("liveCondClose"); if (c) c.click(); });
      const npc = await choose("tNpcM", "restrained"); await closeChooser(); await dm.waitForTimeout(700);
      const npcSaved = await dm.evaluate(() => ({ conds: HOST.tokens.find(t => t.id === "tNpcM").conds, stored: ((fogStoreRead()[HOST.key] || {}).k || []).find(t => t.id === "tNpcM")?.conds }));
      await waitMarks(pl, "tNpcM", ["Restrained"], 5000);
      const npcPia = await marksOn(pl, "tNpcM");
      const gob = await choose("tGobM", "stunned"); await closeChooser();
      const gobConds = await dm.evaluate(() => (findEnc(Store.get(Portal.linkedTrackerId()), "encMark").enemies[0].conds || []).map(c => c.k));
      const hero = await choose(K.rex, "grappled"); await closeChooser();
      await rex.waitForFunction(id => { const c = PCS.roster.find(x => x.id === id); return c && c.conds && c.conds.grappled; }, rexPc, { timeout: 15000 }).catch(() => { });
      const rexSheet = await rex.evaluate(id => !!(PCS.roster.find(x => x.id === id)?.conds || {}).grappled, rexPc);
      /* the fight also holds Grappled for Brom; removing it in the chooser takes both away */
      await dm.evaluate(rp => { const c = Store.get(Portal.linkedTrackerId()), e = findEnc(c, "encMark"), w = fightWho(c, e, "pc:" + rp); fightAddCond(c, e, w, { k: "grappled", ends: "removed" }); Store.save(c); }, K.rp);
      const before = await dm.evaluate(() => { const c = Store.get(Portal.linkedTrackerId()), e = findEnc(c, "encMark"); return tvInitRows(c, e, { conds: true }).map(r => r.name + ":" + (r.conds || []).join("/")); });
      const heroOff = await choose(K.rex, "grappled"); await closeChooser();
      const after = await dm.evaluate(rp => { const c = Store.get(Portal.linkedTrackerId()), e = findEnc(c, "encMark"); return { pc: ((e.pcConds || {})[rp] || []).map(x => x.k), rows: tvInitRows(c, e, { conds: true }).map(r => r.name + ":" + (r.conds || []).join("/")) }; }, K.rp);
      check("the DM sets markers on any token",
        npc.pressed === "true" && J(npcSaved.conds) === '["restrained"]' && J(npcSaved.stored) === '["restrained"]' && Array.isArray(npcPia) && npcPia.includes("Restrained") &&
        gob.pressed === "true" && gobConds.includes("stunned") && hero.pressed === "true" && rexSheet &&
        before.some(r => /Grappled/.test(r)) && heroOff.pressed === "false" && after.pc.length === 0 && !after.rows.some(r => /Grappled/.test(r)),
        J({ npc, npcSaved, npcPia, gob, gobConds, hero, rexSheet, before, heroOff, after }));

      // players set markers on their own hero, which updates their sheet
      await pl.click("#liveStatusBtn").catch(() => { });
      const panel = await pl.evaluate(() => { const p = $("#liveStatusPanel"); return p && !p.hidden ? { toks: [...p.querySelectorAll("[data-live-status-tok]")].map(b => b.dataset.liveStatusTok), conds: p.querySelectorAll("[data-live-cond]").length } : null; });
      /* the badge's spot on Pia's own token, before and after */
      const badgePx = () => pl.evaluate(id => {
        const t = LIVEV.scene.tokens.find(t => t.id === id); if (!t || typeof tokBadgeSpots !== "function") return null;
        liveDraw(); const c = liveTokC(t), r = liveTokR(t), s = tokBadgeSpots(1, c.x, c.y, r)[0], cv = liveCv(), k = cv.width / cv.getBoundingClientRect().width;
        return [...cv.getContext("2d").getImageData(Math.round(s.x * k), Math.round((s.y + s.r * .7) * k), 1, 1).data].slice(0, 3);
      }, K.pia);
      const px0 = await badgePx();
      await pl.click('#liveStatusPanel [data-live-cond="poisoned"]').catch(() => { });
      const mine = await pl.evaluate(([id, tid]) => ({ sheet: !!(PCS.roster.find(x => x.id === id)?.conds || {}).poisoned, shown: typeof liveMarksShown === "function" ? liveMarksShown(LIVEV.scene.tokens.find(t => t.id === tid)) : null }), [piaPc, K.pia]);
      const px1 = await badgePx();
      await waitMarks(rex, K.pia, ["Poisoned"]);
      const rexSees = await marksOn(rex, K.pia);
      check("players set markers on their own hero, which updates their sheet",
        !!panel && J(panel.toks) === J([K.pia]) && panel.conds === 14 && mine.sheet && Array.isArray(mine.shown) && mine.shown.includes("Poisoned") && !!px0 && !!px1 && px0.join() !== px1.join() && Array.isArray(rexSees) && rexSees.includes("Poisoned"),
        J({ panel, mine, px0, px1, rexSees }));

      // players can't set markers on others: no entry for Rex's hero or the goblin, and no other message types go out
      const sent = await pl.evaluate(() => [...new Set(window.__sent)]);
      const okTypes = ["hello", "move", "ping", "ruler", "area", "areaDel", "roll", "dash"];
      check("players can't set markers on others", !!panel && !panel.toks.includes(K.rex) && !panel.toks.includes("tGobM") && sent.every(t => okTypes.includes(t)), J({ toks: panel && panel.toks, sent }));

      // the TV draws no token markers (the goblin is Stunned); the DM's own map does
      const tvSpot = () => dm.evaluate(at => {
        const s = tokBadgeSpots(1, at[0] * CS + CS / 2, at[1] * CS + CS / 2, CS * .42)[0], x = Math.round(s.x * 2), y = Math.round((TOP + s.y + s.r * .7) * 2);
        const tv = [...hostFrameCanvas().getContext("2d").getImageData(x, y, 1, 1).data].slice(0, 3);
        const dmCv = document.createElement("canvas"); drawDungeon(dmCv, currentMap, false, { fog: HOST.fog, found: HOST.found, scale: 2, tokens: tokenView() });
        return { tv, dm: [...dmCv.getContext("2d").getImageData(x, y, 1, 1).data].slice(0, 3) };
      }, K.gob);
      const hasTv = await dm.evaluate(() => typeof tokBadgeSpots === "function");
      const withM = hasTv ? await tvSpot() : null;
      await dm.evaluate(() => { const c = Store.get(Portal.linkedTrackerId()), e = findEnc(c, "encMark"), w = fightWho(c, e, "foe:encMarkg"); for (const cd of [...fightCondList(e, w)]) fightRemoveCond(c, e, w, cd.id); Store.save(c); });
      const noM = hasTv ? await tvSpot() : null;
      check("the TV draws no token markers", !!withM && withM.tv.join() === noM.tv.join() && withM.dm.join() !== noM.dm.join(), J({ withM, noM }));
      await dm.evaluate(() => { const c = Store.get(Portal.linkedTrackerId()), e = findEnc(c, "encMark"); e.status = "Done"; Store.save(c); liveRefresh(); });

      // marker controls are big enough on a phone (this page takes Pia's seat at the table)
      const phCtx = await browser.newContext({ ...devices["iPhone 13"], hasTouch: true, storageState: await pl.context().storageState(), serviceWorkers: "block" });
      const pp = await phCtx.newPage(); watch(pp, "pia-phone10");
      await pp.goto(URL); await ready(pp);
      await pp.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 }).catch(() => { });
      await pp.evaluate(() => { location.hash = "live"; });
      await pp.waitForFunction(() => window.LIVEV && LIVEV.scene && LIVEV.scene.tokens.some(t => t.mine), null, { timeout: 20000 }).catch(() => { });
      await pp.tap("#liveStatusBtn").catch(() => { });
      const sizes = await pp.evaluate(() => {
        const p = $("#liveStatusPanel"); if (!p || p.hidden) return null;
        return [...p.querySelectorAll("button"), $("#liveStatusBtn")].filter(b => b.offsetParent !== null).map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
      }).catch(e => String(e));
      await phCtx.close();
      const dmSizes = await dm.evaluate(() => { document.querySelector('#tokList [data-tokmarks="tNpcM"]')?.click(); const m = $("#liveCondModal"); const s = m ? [...m.querySelectorAll("[data-live-cond]")].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }) : null; $("#liveCondClose")?.click(); return s; });
      check("marker controls are big enough on a phone", Array.isArray(sizes) && sizes.length >= 15 && sizes.every(([w, h]) => w >= 44 && h >= 44) && Array.isArray(dmSizes) && dmSizes.length === 14 && dmSizes.every(([w, h]) => w >= 44 && h >= 44), J({ sizes, dmSizes }));
    }

    // ======== Task 11: dice on the table (bubbles over the roller's token, and the table's dice button) ========
    {
      const J = JSON.stringify;
      const { devices } = require("playwright");
      /* the real heroes from Task 9: Pia's Ilsa and Rex's Brom */
      const piaPc = await pl.evaluate(() => (PCS.roster.find(c => c.name === "Ilsa") || {}).id || null);
      const rexPc = await rex.evaluate(() => (PCS.roster.find(c => c.name === "Brom") || {}).id || null);
      /* a fresh map with just the two heroes, well apart and away from the top edge; everything revealed */
      const D = await dm.evaluate(([a, b, pa, pr]) => {
        Portal.ownerOf = id => ({ pcPia: a, pcRex: b, [pa]: a, [pr]: b })[id] || null;
        const c = Store.get(Portal.linkedTrackerId());
        location.hash = "map"; $("#mapSeed").value = "LIV2-DICE"; renderMap(); selectMapCampaign(c.id); mapMode("run");
        for (const t of mapCampaignTokens().slice()) HOST.tokens.splice(HOST.tokens.indexOf(t), 1);
        $("#tokParty").click();
        const pp = c.party.find(p => p.pcId === pa), rp = c.party.find(p => p.pcId === pr);
        for (const t of mapCampaignTokens().slice()) if (!pp || !rp || (t.partyId !== pp.id && t.partyId !== rp.id)) HOST.tokens.splice(HOST.tokens.indexOf(t), 1);
        const d = currentMap, free = [];
        for (let y = 4; y < d.H - 1 && free.length < 2; y++) for (let x = 6; x < d.W - 6 && free.length < 2; x++) if (d.grid[y * d.W + x] > 0 && !free.some(f => Math.abs(f[1] - y) < 5)) free.push([x, y]);
        const pt = mapCampaignTokens().find(t => pp && t.partyId === pp.id), rt = mapCampaignTokens().find(t => rp && t.partyId === rp.id);
        pt.x = free[0][0]; pt.y = free[0][1]; rt.x = free[1][0]; rt.y = free[1][1];
        HOST.fog.fill(1); tokChanged(); fogChanged();
        return { map: liveMapId(d), pia: String(pt.id), rex: String(rt.id), piaAt: [pt.x, pt.y] };
      }, [piaId, rexId, piaPc, rexPc]);
      for (const p of [pl, rex]) {
        if (!await p.evaluate(() => Array.isArray(window.nopes))) await hook(p);
        await p.evaluate(() => { location.hash = "live"; });
        await p.waitForFunction(() => document.querySelector("#view-live.active"), null, { timeout: 5000 }).catch(() => { });
        if (!await p.evaluate(() => LIVE.peers.get("dm")?.state === "open")) await p.evaluate(() => liveJoin());
        await p.waitForFunction(m => LIVE.peers.get("dm")?.state === "open" && window.scene && scene.map.id === m, D.map, { timeout: 20000 }).catch(() => { });
        await p.evaluate(() => { window.__bubbles = []; if (!window.__bubHooked) { liveOn("bubble", m => window.__bubbles.push(m)); window.__bubHooked = true; } });
      }
      await settle();
      const fresh = () => dm.evaluate(ids => ids.forEach(i => LIVE_RATE.delete(i)), [piaId, rexId]);
      const clearBub = () => Promise.all([pl, rex].map(p => p.evaluate(() => { window.__bubbles = []; })));
      const rexBub = () => rex.evaluate(() => window.__bubbles.slice());
      const rolls = () => dm.evaluate(async () => { const me = await (await fetch("/api/me")).json(); return (await (await fetch(`/api/campaigns/${me.campaigns[0].id}/activity`)).json()).map(a => a.summary).filter(s => /^🎲/.test(s)); });
      const dmBub = () => dm.evaluate(() => typeof LIVE_BUBBLES === "undefined" ? null : LIVE_BUBBLES.map(b => ({ id: b.id, text: b.text })));
      const lastLog = () => pl.evaluate(id => { const c = PCS.roster.find(x => x.id === id); return c && c.rollLog && c.rollLog[0] ? { label: c.rollLog[0].label, total: c.rollLog[0].total, d: c.rollLog[0].d, mode: c.rollLog[0].mode } : null; }, piaPc);
      const waitBub = (pred, ms = 3000) => rex.waitForFunction(pred, null, { timeout: ms }).catch(() => { });

      // a shared roll from the sheet pops up over the roller's token
      await fresh(); await clearBub();
      const n0 = (await rolls()).length;
      await pl.evaluate(id => { localStorage.setItem("dmforge.shareRolls", "0"); location.hash = "roster"; RC.id = id; ROLL.open = true; renderRosterTab(); }, piaPc);
      await pl.waitForSelector("[data-rdshare]", { state: "attached", timeout: 8000 }).catch(() => { });
      const tick = await pl.evaluate(() => { const b = document.querySelector("[data-rdshare]"); if (!b) return null; b.click(); return { on: b.checked, text: b.closest("label").textContent.trim() }; });
      await pl.evaluate(() => document.querySelector('[data-roll="save:dex"]')?.click());
      await waitBub(() => window.__bubbles.length > 0);
      await dm.waitForTimeout(600);
      const s1 = { log: await lastLog(), rex: await rexBub(), dm: await dmBub(), feed: (await rolls()).slice(0, n0 + 2) };
      const n1 = (await rolls()).length;
      check("a shared roll from the sheet pops up over the roller's token",
        !!tick && tick.on && tick.text === "Share my rolls with the DM and the live table" && !!s1.log && s1.rex.length === 1 && s1.rex[0].id === D.pia && s1.rex[0].text.includes(String(s1.log.total)) &&
        Array.isArray(s1.dm) && s1.dm.some(b => b.id === D.pia) && n1 === n0 + 1 && s1.feed.some(s => s.includes(s1.log.label)),
        J({ tick, s1, n0, n1 }));

      // a private roll stays private: the tick off, a sheet roll gives Rex nothing and the feed no line
      await fresh(); await clearBub();
      const untick = await pl.evaluate(() => { const b = document.querySelector("[data-rdshare]"); if (!b) return null; b.click(); return b.checked; });
      await pl.evaluate(() => document.querySelector('[data-roll="save:dex"]')?.click());
      await dm.waitForTimeout(1500);
      const s2 = { rex: await rexBub(), n: (await rolls()).length };
      check("a private roll stays private", untick === false && s2.rex.length === 0 && s2.n === n1, J({ untick, s2, n1 }));

      // the table's dice button rolls and shares, tick or not
      await pl.evaluate(() => { location.hash = "live"; });
      await pl.waitForFunction(() => document.querySelector("#view-live.active"), null, { timeout: 5000 }).catch(() => { });
      await fresh(); await clearBub();
      const btn = await pl.evaluate(() => { const b = document.getElementById("liveDice"); return b ? { hidden: b.hidden, disabled: b.disabled } : null; });
      await pl.click("#liveDice", { timeout: 3000 }).catch(() => { });
      await pl.click('#liveDicePanel [data-live-die="20"]', { timeout: 3000 }).catch(() => { });
      for (let i = 0; i < 3; i++) await pl.click('#liveDicePanel [data-live-dstep="mod"][data-by="1"]', { timeout: 3000 }).catch(() => { });
      await pl.click("#liveDiceRoll", { timeout: 3000 }).catch(() => { });
      await waitBub(() => window.__bubbles.length > 0);
      await dm.waitForTimeout(600);
      const s3 = { btn, log: await lastLog(), rex: await rexBub(), n: (await rolls()).length, feed: (await rolls())[0] };
      check("the table's dice button rolls and shares",
        !!btn && !btn.hidden && !btn.disabled && !!s3.log && /^Table: 1d20\+3/.test(s3.log.label) && s3.rex.length === 1 && s3.rex[0].id === D.pia && s3.rex[0].text.includes(String(s3.log.total)) &&
        s3.n === n1 + 1 && typeof s3.feed === "string" && s3.feed.includes("Table: 1d20+3"),
        J({ s3, n1 }));

      // advantage rolls two d20s and keeps the higher
      await fresh();
      await pl.click('#liveDicePanel [data-live-dmode="adv"]', { timeout: 3000 }).catch(() => { });
      await pl.click("#liveDiceRoll", { timeout: 3000 }).catch(() => { });
      await pl.waitForTimeout(300);
      const s4 = await lastLog();
      check("advantage rolls two d20s", !!s4 && Array.isArray(s4.d) && s4.d.length === 2 && s4.total === Math.max(...s4.d) + 3 && s4.mode === "adv" && /^Table: 1d20\+3/.test(s4.label), J(s4));
      await pl.click('#liveDicePanel [data-live-dmode="normal"]', { timeout: 3000 }).catch(() => { });

      // forged and oversized rolls are dropped: someone else's character, then 5,000 characters, then 200 (cut to 80)
      await pl.waitForTimeout(4300); /* the earlier bubbles are gone */
      await fresh(); await clearBub();
      await pl.evaluate(([own, other]) => {
        liveSend("dm", { t: "roll", cid: other, text: "nat 20" });
        liveSend("dm", { t: "roll", cid: own, text: "x".repeat(5000) });
        liveSend("dm", { t: "roll", cid: own, text: "y".repeat(200) });
      }, [piaPc, rexPc]);
      await dm.waitForTimeout(1200);
      const s5 = await rexBub();
      check("forged and oversized rolls are dropped", s5.length === 1 && s5[0].id === D.pia && s5[0].text === "y".repeat(80), J(s5.map(b => ({ id: b.id, n: b.text && b.text.length, t: String(b.text).slice(0, 12) }))));

      // bubbles are text, not HTML
      await fresh(); await clearBub();
      await pl.evaluate(own => liveSend("dm", { t: "roll", cid: own, text: "<img src=x onerror=window.__x=1>" }), piaPc);
      await waitBub(() => window.__bubbles.length > 0);
      await rex.waitForTimeout(300);
      const s6 = await rex.evaluate(() => { try { liveDraw(); } catch (e) { return { err: String(e) }; } return { got: window.__bubbles.map(b => b.text), x: typeof window.__x, imgs: document.querySelectorAll("#view-live img").length, drawn: typeof LIVEV.bubbles !== "undefined" && LIVEV.bubbles.some(b => b.text === "<img src=x onerror=window.__x=1>") }; });
      check("bubbles are text, not HTML", !!s6.got && J(s6.got) === J(["<img src=x onerror=window.__x=1>"]) && s6.x === "undefined" && s6.imgs === 0 && s6.drawn, J(s6));

      // rolls are rate-limited: 10 at once give at most 4 bubbles
      await fresh(); await clearBub();
      await pl.evaluate(own => { for (let i = 0; i < 10; i++) liveSend("dm", { t: "roll", cid: own, text: "Flood " + i }); }, piaPc);
      await dm.waitForTimeout(1200);
      const s7 = (await rexBub()).length;
      check("rolls are rate-limited", s7 >= 1 && s7 <= 4, String(s7));

      // a hidden hero's roll makes no bubble
      await pl.waitForTimeout(4300);
      await fresh(); await clearBub();
      await dm.evaluate(id => { const t = HOST.tokens.find(t => String(t.id) === id); t.hidden = true; tokChanged(); }, D.pia);
      await settle();
      await pl.evaluate(own => liveSend("dm", { t: "roll", cid: own, text: "Hidden: 12" }), piaPc);
      await dm.waitForTimeout(1200);
      const s8 = { rex: await rexBub(), dm: await dmBub() };
      await dm.evaluate(id => { const t = HOST.tokens.find(t => String(t.id) === id); delete t.hidden; tokChanged(); }, D.pia);
      await pl.waitForFunction(id => window.scene && scene.tokens.some(t => t.id === id && t.mine), D.pia, { timeout: 8000 }).catch(() => { });
      check("a hidden hero's roll makes no bubble", s8.rex.length === 0 && Array.isArray(s8.dm) && !s8.dm.some(b => b.text === "Hidden: 12"), J(s8));

      // the TV shows the bubble for a moment: a strip of pixels above Pia's token, just after her table roll and 5 s later
      await fresh();
      await dm.waitForFunction(() => typeof LIVE_BUBBLES !== "undefined" && LIVE_BUBBLES.length === 0, null, { timeout: 6000 }).catch(() => { });
      /* the panel closed itself while Pia had no hero on the table */
      if (await pl.evaluate(() => !!document.getElementById("liveDicePanel")?.hidden)) await pl.click("#liveDice", { timeout: 3000 }).catch(() => { });
      await pl.click("#liveDiceRoll", { timeout: 3000 }).catch(() => { });
      await dm.waitForFunction(() => typeof LIVE_BUBBLES !== "undefined" && LIVE_BUBBLES.length > 0, null, { timeout: 3000 }).catch(() => { });
      const strip = () => dm.evaluate(at => {
        const cv = hostFrameCanvas(), g = cv.getContext("2d"), k = cv.width / (currentMap.W * CS), cx = (at[0] * CS + CS / 2) * k, cy = (TOP + at[1] * CS + CS / 2) * k;
        const out = []; for (let dy = 12; dy <= 26; dy += 2) for (let dx = -16; dx <= 16; dx += 4) out.push(...[...g.getImageData(Math.round(cx + dx * k / 2), Math.round(cy - CS * .42 * k - dy * k / 2), 1, 1).data].slice(0, 3));
        return out.join(",");
      }, D.piaAt);
      const had = await dm.evaluate(() => typeof LIVE_BUBBLES !== "undefined" ? LIVE_BUBBLES.length : 0);
      const tv0 = await strip(); await dm.waitForTimeout(5000); const tv1 = await strip();
      const gone = await dm.evaluate(() => typeof LIVE_BUBBLES !== "undefined" ? LIVE_BUBBLES.length : -1);
      check("the TV shows the bubble for a moment", had === 1 && gone === 0 && tv0 !== tv1, J({ had, gone, tv0: tv0.slice(0, 60), tv1: tv1.slice(0, 60) }));

      // the dice panel is big enough on a phone (this page takes Pia's seat at the table)
      const phCtx = await browser.newContext({ ...devices["iPhone 13"], hasTouch: true, storageState: await pl.context().storageState(), serviceWorkers: "block" });
      const pp = await phCtx.newPage(); watch(pp, "pia-phone11");
      await pp.goto(URL); await ready(pp);
      await pp.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 }).catch(() => { });
      await pp.evaluate(() => { location.hash = "live"; });
      await pp.waitForFunction(() => window.LIVEV && LIVEV.scene && LIVEV.scene.tokens.some(t => t.mine), null, { timeout: 20000 }).catch(() => { });
      await pp.tap("#liveDice").catch(() => { });
      const sizes = await pp.evaluate(() => {
        const p = document.getElementById("liveDicePanel"); if (!p || p.hidden) return null;
        return [...p.querySelectorAll("button"), document.getElementById("liveDice")].filter(b => b.offsetParent !== null).map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
      }).catch(e => String(e));
      await phCtx.close();
      check("the dice panel is big enough on a phone", Array.isArray(sizes) && sizes.length >= 12 && sizes.every(([w, h]) => w >= 44 && h >= 44), J(sizes));
    }

    // ======== Task 12: small fixes the reviews parked ========
    {
      const J = JSON.stringify;
      /* the real heroes from Task 9: Pia's Ilsa and Rex's Brom */
      const piaPc = await pl.evaluate(() => (PCS.roster.find(c => c.name === "Ilsa") || {}).id || null);
      const rexPc = await rex.evaluate(() => (PCS.roster.find(c => c.name === "Brom") || {}).id || null);
      /* a fresh map with just the two heroes, well apart; everything revealed; no fight running */
      const F = await dm.evaluate(([a, b, pa, pr]) => {
        Portal.ownerOf = id => ({ pcPia: a, pcRex: b, [pa]: a, [pr]: b })[id] || null;
        const c = Store.get(Portal.linkedTrackerId());
        for (const e of c.encounters || []) if (e.status === "Active") e.status = "Done";
        Store.save(c);
        location.hash = "map"; $("#mapSeed").value = "LIV2-FIX"; renderMap(); selectMapCampaign(c.id); mapMode("run");
        for (const t of mapCampaignTokens().slice()) HOST.tokens.splice(HOST.tokens.indexOf(t), 1);
        $("#tokParty").click();
        const pp = c.party.find(p => p.pcId === pa), rp = c.party.find(p => p.pcId === pr);
        for (const t of mapCampaignTokens().slice()) if (!pp || !rp || (t.partyId !== pp.id && t.partyId !== rp.id)) HOST.tokens.splice(HOST.tokens.indexOf(t), 1);
        const d = currentMap, free = [];
        for (let y = 4; y < d.H - 1 && free.length < 2; y++) for (let x = 6; x < d.W - 6 && free.length < 2; x++) if (d.grid[y * d.W + x] > 0 && !free.some(f => Math.abs(f[1] - y) < 5)) free.push([x, y]);
        const pt = mapCampaignTokens().find(t => pp && t.partyId === pp.id), rt = mapCampaignTokens().find(t => rp && t.partyId === rp.id);
        pt.x = free[0][0]; pt.y = free[0][1]; rt.x = free[1][0]; rt.y = free[1][1];
        for (const x of (typeof LIVE_AREAS === "undefined" ? [] : LIVE_AREAS.slice())) liveAreaRemove(x.id);
        HOST.fog.fill(1); tokChanged(); fogChanged();
        return { map: liveMapId(d), pia: String(pt.id), rex: String(rt.id), piaAt: [pt.x, pt.y], pp: pp.id, rp: rp.id };
      }, [piaId, rexId, piaPc, rexPc]);
      for (const p of [pl, rex]) {
        if (!await p.evaluate(() => Array.isArray(window.nopes))) await hook(p);
        await p.evaluate(() => { location.hash = "live"; });
        await p.waitForFunction(() => document.querySelector("#view-live.active"), null, { timeout: 5000 }).catch(() => { });
        if (!await p.evaluate(() => LIVE.peers.get("dm")?.state === "open")) await p.evaluate(() => liveJoin());
        await p.waitForFunction(m => LIVE.peers.get("dm")?.state === "open" && window.scene && scene.map.id === m, F.map, { timeout: 20000 }).catch(() => { });
        await p.evaluate(() => { window.__bubbles = []; if (!window.__bubHooked) { liveOn("bubble", m => window.__bubbles.push(m)); window.__bubHooked = true; } });
      }
      await settle();
      const fresh = () => dm.evaluate(ids => ids.forEach(i => LIVE_RATE.delete(i)), [piaId, rexId]);
      const sceneAreas = p => p.evaluate(() => (window.scene && window.scene.areas) || []);
      const marksOn = (p, id) => p.evaluate(id => { const t = window.scene && scene.tokens.find(t => t.id === id); return t ? t.marks : undefined; }, id);

      // fix 1: Complete combat clears unpinned fight areas from the table
      await fresh();
      await dm.evaluate(pp => {
        const c = Store.get(Portal.linkedTrackerId()); c.encounters = (c.encounters || []).filter(e => e.id !== "encFix1");
        c.encounters.push({ id: "encFix1", name: "Last stand", status: "Active", startedAt: Date.now(), round: 1, turn: pp, pcInit: { [pp]: 15 }, level: 1, enemies: [] });
        Store.save(c); liveRefresh();
      }, F.pp);
      await dm.waitForTimeout(300);
      await pl.evaluate(([map, at]) => liveSend("dm", { t: "area", map, shape: "sphere", x: at[0], y: at[1], dir: 0, size: 10 }), [F.map, F.piaAt]);
      await pl.waitForFunction(() => (window.scene?.areas || []).length === 1, null, { timeout: 3000 }).catch(() => { });
      const c0 = { pia: (await sceneAreas(pl)).length, stamp: await dm.evaluate(() => (typeof LIVE_AREAS === "undefined" ? [] : LIVE_AREAS).map(a => a.stamp || "")) };
      await dm.evaluate(() => {
        activeId = Portal.linkedTrackerId(); renderTracker();
        window.__realConfirm = confirmBox; confirmBox = async () => true;
        const b = document.createElement("button"); b.dataset.ea = "complete"; b.dataset.eid = "encFix1"; campMain.append(b); b.click(); b.remove();
      });
      await pl.waitForFunction(() => (window.scene?.areas || []).length === 0, null, { timeout: 2000 }).catch(() => { });
      const c1 = { pia: (await sceneAreas(pl)).length, status: await dm.evaluate(() => { confirmBox = window.__realConfirm; return findEnc(Store.get(Portal.linkedTrackerId()), "encFix1").status; }) };
      check("Complete combat clears unpinned fight areas from the table", c0.pia === 1 && /^encFix1:1:/.test(c0.stamp[0] || "") && c1.status === "Done" && c1.pia === 0, J({ c0, c1 }));

      // fix 2: a blank hand-typed speed falls back to the sheet's own speed
      const sp = await pl.evaluate(id => {
        const c = PCS.roster.find(x => x.id === id); if (!c) return null;
        const at = v => liveSpeedOf({ ...c, speedManual: true, speed: v });
        return { blank: at(""), nul: at(null), junk: at("abc"), typed: at(35), sheet: pcSpeed(c).speed };
      }, piaPc);
      check("a blank hand-typed speed uses the sheet's speed, not 0 ft", !!sp && sp.sheet > 0 && sp.blank === sp.sheet && sp.nul === sp.sheet && sp.junk === sp.sheet && sp.typed === 35, J(sp));

      // fix 3: the player's Status toggle works from the sheet, so a scene arriving before the sync can't flip it back
      const st = await pl.evaluate(tid => {
        const t = (LIVEV.scene && LIVEV.scene.tokens || []).find(x => x.id === tid), c = liveStatusPC(t);
        if (!c) return { noPc: true };
        liveCondWrite(c, "poisoned", false); pcPersist();
        LIVEV.statusId = tid;
        liveStatusToggle("poisoned"); const on1 = condOn(c, "poisoned");
        /* the DM's next scene still lacks it (the sheet hasn't synced yet) */
        const stale = JSON.parse(JSON.stringify(LIVEV.scene)); for (const x of stale.tokens) if (x.id === tid) x.marks = (x.marks || []).filter(n => n !== "Poisoned");
        liveFire("scene", stale, "dm");
        liveStatusToggle("poisoned"); const on2 = condOn(c, "poisoned");
        return { on1, on2 };
      }, F.pia);
      check("the player's Status toggle doesn't flip back", st.on1 === true && st.on2 === false, J(st));

      // fix 4: the DM's own sheet changes refresh the markers, with no map change
      await dm.evaluate(id => { const c = PCS.roster.find(x => x.id === id); if (c && c.conds && c.conds.prone) { pcCondToggle(c, "prone", false, "other", { items: false }); pcPersist(); liveRefresh(); } }, rexPc);
      await rex.waitForFunction(id => { const t = window.scene && scene.tokens.find(t => t.id === id); return t && !(t.marks || []).includes("Prone"); }, F.rex, { timeout: 8000 }).catch(() => { });
      await dm.waitForTimeout(4500); /* past the DM page's own change-counter read, so only the sheet click can refresh */
      const rx0 = await marksOn(rex, F.rex);
      await dm.evaluate(id => { location.hash = "roster"; RC.id = id; renderRosterTab(); }, rexPc);
      await dm.waitForSelector('[data-cond="prone"]', { timeout: 8000 }).catch(() => { });
      const dmPc = await dm.evaluate(id => !!PCS.roster.find(x => x.id === id), rexPc);
      /* the account save is held back, so only the sheet itself can refresh the table (not the change counter after the save) */
      await dm.evaluate(() => { window.__realChanged = Portal.changed; Portal.changed = () => { }; });
      await dm.click('[data-cond="prone"]').catch(() => { });
      await rex.waitForFunction(id => { const t = window.scene && scene.tokens.find(t => t.id === id); return t && (t.marks || []).includes("Prone"); }, F.rex, { timeout: 3000 }).catch(() => { });
      const rx1 = await marksOn(rex, F.rex);
      await dm.evaluate(() => { Portal.changed = window.__realChanged; Portal.changed(); });
      check("the DM's own sheet changes refresh the markers", dmPc && Array.isArray(rx0) && !rx0.includes("Prone") && Array.isArray(rx1) && rx1.includes("Prone"), J({ dmPc, rx0, rx1 }));
      await dm.evaluate(id => { const c = PCS.roster.find(x => x.id === id); if (c) { pcCondToggle(c, "prone", false, "other", { items: false }); pcPersist(); } location.hash = "map"; }, rexPc);

      // fix 5: a roll the server refused makes no bubble
      await fresh();
      await rex.evaluate(() => { window.__bubbles = []; });
      await pl.route("**/api/campaigns/*/rolls", r => r.request().method() === "POST" ? r.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : r.continue());
      if (await pl.evaluate(() => !!document.getElementById("liveDicePanel")?.hidden)) await pl.click("#liveDice", { timeout: 3000 }).catch(() => { });
      await pl.click("#liveDiceRoll", { timeout: 3000 }).catch(() => { });
      await dm.waitForTimeout(2000);
      const refused = await rex.evaluate(() => window.__bubbles.length);
      await pl.unroute("**/api/campaigns/*/rolls");
      await fresh();
      await pl.click("#liveDiceRoll", { timeout: 3000 }).catch(() => { });
      await rex.waitForFunction(() => window.__bubbles.length > 0, null, { timeout: 3000 }).catch(() => { });
      const posted = await rex.evaluate(() => window.__bubbles.length);
      check("a roll the server refused makes no bubble", refused === 0 && posted === 1, J({ refused, posted }));

      // fix 6: message types named like Object's own properties are ignored, and the table still works
      await fresh();
      const dmErrs = () => errs.filter(e => /^dm:/.test(e)).length, e0 = dmErrs();
      await pl.evaluate(() => { for (const t of ["constructor", "toString", "__proto__", "hasOwnProperty"]) liveSend("dm", { t }); });
      await dm.waitForTimeout(600);
      await rex.evaluate(() => { window.pings = []; });
      await pl.evaluate(() => liveSend("dm", { t: "ping", x: 0.25, y: 0.5 }));
      await rex.waitForFunction(() => pings.length > 0, null, { timeout: 3000 }).catch(() => { });
      const pg = await rex.evaluate(() => pings[0]);
      check("a message type named constructor or toString is ignored", dmErrs() === e0 && !!pg && pg.by === "Pia", J({ errs: errs.slice(-3), pg }));
    }

    check("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
  } catch (e) { console.log("FAIL crashed -> " + (e.stack || e)); fails++; }
  await browser.close(); srv.kill();
  console.log(fails ? `\n${fails} FAILED` : "\nAll live stage 2 checks passed");
  process.exit(fails ? 1 : 0);
})();

// The Live table, stage 5B (table tools). Run with:  npm run test:live5b
// The DM hosts Velmor; Pia and Rex join by code. Checked here: Test my connection (each outcome, with a stand-in connection),
// Bring everyone here (the view moves only for squares a player can see; players can't send it), End turn (only the player whose
// hero's turn it is, only with the DM's switch on and a fight running; it advances exactly one turn, with the save reminders),
// the switch surviving a DM reload, and the plain-words reasons on the player's cover when a join fails.
// Builds the portal with the stand-in sign-in and starts the local copy on port 8877.
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8877, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
/* record what a page is sent: scenes, refusals and looks */
const hook = p => p.evaluate(() => { window.nScene = 0; window.nopes = []; window.looks = []; window.scene = null;
  liveOn("scene", m => { window.scene = m; window.nScene++; }); liveOn("nope", m => nopes.push(m)); liveOn("look", m => looks.push(m)); });
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-live5b.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-live5b.js", String(PORT)], { cwd: ROOT });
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
    const { p: pia, id: piaId } = await join("Pia", "pia@example.com", code);
    const { p: rex, id: rexId } = await join("Rex", "rex@example.com", code);
    await dm.waitForTimeout(2000);
    const owners = () => dm.evaluate(([a, b]) => { Portal.ownerOf = id => ({ pcPia: a, pcRex: b })[id] || null; }, [piaId, rexId]);
    const turn = () => dm.evaluate(() => { const e = Store.get(Portal.linkedTrackerId()).encounters.find(x => x.id === "encB"); return { turn: e.turn, round: e.round, status: e.status }; });
    const sceneWhen = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 8000 }).then(() => true).catch(() => false);

    // ---- the DM's map, the party, a foe with secrets, and a fight on Pia's turn (not live yet)
    await owners();
    await dm.evaluate(() => {
      const c = Store.get(Portal.linkedTrackerId());
      c.party = [{ id: "pa", name: "Pia", pcId: "pcPia" }, { id: "pr", name: "Rex", pcId: "pcRex" }]; Store.save(c); renderCampList();
      location.hash = "map"; $("#mapSeed").value = "LIV5B"; renderMap(); selectMapCampaign(c.id); mapMode("run");
      tokAdd("Pia", "pc", null, { partyId: "pa" }); tokAdd("Rex", "pc", null, { partyId: "pr" });
      tokAdd("Goblin", "foe", null, { foeId: "g1", encounterId: "encB" });
      HOST.fog.fill(1); fogChanged(); tokChanged();
      c.encounters = [{ id: "encB", name: "Ambush", status: "Active", startedAt: Date.now(), round: 1, turn: "pa", pcInit: { pa: 15, pr: 12 }, level: 3,
        pcConds: { pa: [{ id: "fcB", k: "poisoned", ends: "saveEnd", save: { ab: "con", dc: 13 } }] },
        enemies: [{ id: "g1", name: "Goblin", stat: "Goblin", cr: 0.25, ac: 15, hp: 7, max: 7, init: 10, note: "secret weakness" }] }];
      Store.save(c); activeId = c.id;
    });
    await dm.waitForTimeout(500);

    // ================= 6. Test my connection (before any table; a stand-in connection reports what we tell it to) =================
    const tb = await dm.evaluate(() => { const b = $("#liveTest"); const r = b.getBoundingClientRect(); return { shown: r.width > 0 && !$("#liveBox").hidden, name: b.textContent.trim(), type: b.type, outHidden: $("#liveTestOut").hidden, role: LIVE.role }; });
    check("connection test: the button is in the Live table box before going live, with a name", tb.shown && tb.name === "Test my connection" && tb.type === "button" && tb.outHidden && tb.role === null, JSON.stringify(tb));
    await dm.evaluate(() => {
      window.__realPC = window.RTCPeerConnection; window.__cands = []; window.__pcMade = 0; window.__pcShut = 0;
      window.RTCPeerConnection = class {
        constructor(cfg) { window.__pcCfg = cfg; window.__pcMade++; this.onicecandidate = null; }
        createDataChannel() { return {}; }
        async createOffer() { return { type: "offer", sdp: "v=0" }; }
        async setLocalDescription() { setTimeout(() => { for (const t of window.__cands) if (this.onicecandidate) this.onicecandidate({ candidate: { candidate: "candidate:1 1 udp 2113937151 192.0.2.7 51000 typ " + t } }); if (this.onicecandidate) this.onicecandidate({ candidate: null }); }, 20); }
        close() { window.__pcShut++; }
      };
    });
    let iceBody = null, iceStatus = 200, iceHits = 0;
    await dm.route("**/api/live/ice", r => { iceHits++; return r.fulfill({ status: iceStatus, contentType: "application/json", body: JSON.stringify(iceBody) }); });
    const STUN = { iceServers: [{ urls: "stun:stun.example.test:3478" }] }, TURN = { iceServers: [{ urls: "stun:stun.example.test:3478" }, { urls: ["turn:relay.example.test:3478?transport=udp", "turns:relay.example.test:5349"], username: "user-1234", credential: "s3cret-credential" }] };
    const runTest = async (body, cands, status = 200) => {
      iceBody = body; iceStatus = status; await dm.evaluate(c => { window.__cands = c; }, cands);
      await dm.click("#liveTest");
      await dm.waitForFunction(() => ["done", "failed"].includes($("#liveTestOut").dataset.state) && !$("#liveTest").disabled, null, { timeout: 15000 }).catch(() => { });
      return dm.evaluate(() => { const o = $("#liveTestOut"); return { state: o.dataset.state, direct: o.dataset.direct || null, relay: o.dataset.relay || null, text: o.textContent, lines: o.children.length, hidden: o.hidden, html: o.innerHTML }; });
    };
    const t1 = await runTest(STUN, ["host", "srflx"]);
    check("connection test: direct connections possible, relay missing (today's live site) is explained", t1.state === "done" && t1.direct === "yes" && t1.relay === "none" && /Direct connections: yes/.test(t1.text) && /Relay: not set up/.test(t1.text) && /Wi-Fi/.test(t1.text) && t1.lines === 2 && !t1.hidden, JSON.stringify(t1));
    const t2 = await runTest(TURN, ["host", "srflx", "relay"]);
    check("connection test: a relay that answers is reported as working", t2.direct === "yes" && t2.relay === "ok" && /Relay: working/.test(t2.text), JSON.stringify(t2));
    const t3 = await runTest(TURN, ["host"]);
    check("connection test: only this network reachable, and a relay that is set up but out of reach", t3.direct === "lan" && t3.relay === "unreachable" && /only on this network/.test(t3.text) && /couldn't reach it/.test(t3.text), JSON.stringify(t3));
    const t4 = await runTest(STUN, []);
    check("connection test: a browser that gathers nothing is told direct connections are blocked", t4.direct === "no" && t4.relay === "none" && /Direct connections: no/.test(t4.text), JSON.stringify(t4));
    const t5 = await runTest({ error: "nope" }, ["host"], 500);
    check("connection test: when the site can't be reached it says so", t5.state === "failed" && t5.direct === null && /Couldn't reach the site/.test(t5.text), JSON.stringify(t5));
    await dm.evaluate(() => { window.__keepPC = window.RTCPeerConnection; window.RTCPeerConnection = undefined; });
    const t6 = await runTest(STUN, ["host"]);
    check("connection test: a browser without WebRTC is told so", t6.state === "failed" && /WebRTC/.test(t6.text), JSON.stringify(t6));
    await dm.evaluate(() => { window.RTCPeerConnection = window.__keepPC; });
    const secret = [t1, t2, t3, t4, t5, t6].map(t => t.text + t.html).join(" ");
    check("connection test: no server address, user name or credential is ever shown", !/relay\.example|stun\.example|s3cret|user-1234|turn:|stun:/i.test(secret), secret.slice(0, 300));
    const after = await dm.evaluate(async () => ({ role: LIVE.role, made: window.__pcMade, shut: window.__pcShut, on: (await (await fetch("/api/campaigns/" + Portal.campId() + "/live")).json()).on, cfg: JSON.stringify(window.__pcCfg) }));
    check("connection test: it starts no table, uses the site's own servers, and closes its test connection", after.role === null && after.on === false && after.made === 4 && after.shut === 4 && iceHits === 6 && /stun\.example\.test/.test(after.cfg), JSON.stringify([after, iceHits]));
    await dm.unroute("**/api/live/ice");
    await dm.evaluate(() => { window.RTCPeerConnection = window.__realPC; });
    check("connection test: the pure wording covers every outcome", await dm.evaluate(() => { const all = []; for (const d of ["yes", "lan", "no"]) for (const r of ["ok", "unreachable", "none"]) all.push(liveConnTestText({ ok: true, direct: d, relay: r })); return all.every(l => l.length === 2 && l.every(s => typeof s === "string" && s.length > 20)) && liveConnTestText(null).length === 1 && liveHasRelay([{ urls: "turn:x" }]) && liveHasRelay([{ urls: ["stun:a", "turns:b"] }]) && !liveHasRelay([{ urls: "stun:a" }]) && !liveHasRelay(null); }));

    // ---- the player's cover before the DM is live
    await hook(pia); await hook(rex);
    await pia.evaluate(() => { location.hash = "live"; });
    await pia.waitForFunction(() => document.querySelector("#view-live.active") && !LIVE.joining, null, { timeout: 15000 }).catch(() => { });
    const c0 = await pia.evaluate(() => { liveOverlay(); return { text: $("#livePausedText").textContent, hidden: $("#livePaused").hidden }; });
    check("cover: before the DM goes live the player is told the DM isn't live yet", !c0.hidden && /isn't live yet/.test(c0.text), JSON.stringify(c0));

    // ---- Go live; both players sit at the table
    await dm.click("#liveGo");
    await dm.waitForFunction(() => LIVE.role === "dm" && !$("#liveEnd").hidden, null, { timeout: 10000 }).catch(() => { });
    await rex.evaluate(() => { location.hash = "live"; });
    for (const p of [pia, rex]) {
      await p.waitForFunction(() => LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open" && window.scene, null, { timeout: 30000 }).catch(async () => { await p.evaluate(() => liveJoin()); });
      await p.waitForFunction(() => window.scene && window.scene.fight && LIVEV.scene, null, { timeout: 20000 }).catch(() => { });
    }
    check("set-up: both players are at the DM's table with the fight", await pia.evaluate(() => !!(window.scene && scene.fight)) && await rex.evaluate(() => !!(window.scene && scene.fight)));
    const mapId = await dm.evaluate(() => liveMapId(currentMap));

    // ================= the players' zoom buttons (2026-12-22): −, +, Fit and a readout, this screen only =================
    {
      await pia.evaluate(() => { window.zSent = []; const s0 = window.zSend0 = RTCDataChannel.prototype.send; RTCDataChannel.prototype.send = function (...a) { try { window.zSent.push(JSON.parse(a[0]).t); } catch { window.zSent.push("?"); } return s0.apply(this, a); }; });
      const zs = () => pia.evaluate(() => {
        const st = $("#liveStage").getBoundingClientRect(), w = liveToWorld(st.width / 2, st.height / 2), gm = liveGeom(), fit = Math.min(st.width / gm.pw, st.height / gm.ph);
        const b = id => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); return { shown: r.width > 0, off: e.disabled, w: Math.round(r.width), h: Math.round(r.height), title: e.title, label: e.getAttribute("aria-label") || e.textContent.trim() }; }, val = document.getElementById("liveZoomVal");
        return { z: LIVEV.zoom, rel: LIVEV.zoom / fit, top: Math.min(8, 6 / fit), cx: w.x, cy: w.y, pan: [Math.round(LIVEV.panX), Math.round(LIVEV.panY)], mid: [Math.round((st.width - gm.pw * fit) / 2), Math.round((st.height - gm.ph * fit) / 2)], out: b("liveZoomOut"), in: b("liveZoomIn"), fit: b("liveZoomFit"), val: val && val.textContent, live: val && val.getAttribute("aria-live") };
      });
      const press = async id => { await pia.click("#" + id); await pia.waitForTimeout(60); return zs(); };
      const J = JSON.stringify, z0 = await zs();
      check("zoom: the players' view has −, + and Fit buttons with a readout", !!z0.out && !!z0.in && !!z0.fit && z0.out.shown && z0.in.shown && z0.fit.shown && /Zoom out/.test(z0.out.label) && /Zoom in/.test(z0.in.label) && /pinch/i.test(z0.in.title) && z0.live === "polite", J(z0));
      if (z0.fit) {
        const f0 = await press("liveZoomFit");
        check("zoom: Fit is the view a map opens with: the whole map, in the middle, read as 100%", Math.abs(f0.rel - 1) < 1e-6 && J(f0.pan) === J(f0.mid) && f0.val === "100%", J(f0));
        const a1 = await press("liveZoomIn");
        check("zoom: + zooms in a step (125%, the same first step as on the DM's map) and the spot in the middle of the view stays there", Math.abs(a1.rel - 1.25) < 1e-6 && a1.val === "125%" && Math.abs(a1.cx - f0.cx) < 1 && Math.abs(a1.cy - f0.cy) < 1, J([f0, a1]));
        await pia.evaluate(() => { LIVEV.panX -= 90; LIVEV.panY -= 60; liveRedraw(); }); const b0 = await zs(), b1 = await press("liveZoomIn"), b2 = await press("liveZoomOut");
        check("zoom: after panning, + and − still zoom about the middle of the view", b1.rel > b0.rel && Math.abs(b1.cx - b0.cx) < 1 && Math.abs(b1.cy - b0.cy) < 1 && Math.abs(b2.rel - b0.rel) < 1e-6 && Math.abs(b2.cx - b0.cx) < 1 && Math.abs(b2.cy - b0.cy) < 1, J([b0, b1, b2]));
        let hi = b2; for (let i = 0; i < 12 && !hi.in.off; i++) hi = await press("liveZoomIn");
        check("zoom: + stops at the most the view allows, and is switched off there", hi.in.off && !hi.out.off && Math.abs(hi.rel - hi.top) < 1e-6, J(hi));
        let lo = hi; for (let i = 0; i < 12 && !lo.out.off; i++) lo = await press("liveZoomOut");
        check("zoom: − stops at the whole map (100%), as on the DM's map, and is switched off there", lo.out.off && !lo.in.off && Math.abs(lo.rel - 1) < 1e-6 && lo.val === "100%", J(lo));
        const under = await pia.evaluate(() => { LIVEV.zoom = liveFitZoom() * .5; liveClamp(); liveZoomUi(); const a = [LIVEV.zoom / liveFitZoom(), $("#liveZoomVal").textContent, $("#liveZoomOut").disabled, $("#liveZoomIn").disabled]; $("#liveZoomIn").click(); return a.concat([LIVEV.zoom / liveFitZoom(), $("#liveZoomVal").textContent]); });
        check("zoom: a pinch or the wheel can still go under 100% (to 60%); the number means the same, − stays off and + comes back to 100%", Math.abs(under[0] - .6) < 1e-6 && under[1] === "60%" && under[2] === true && under[3] === false && Math.abs(under[4] - 1) < 1e-6 && under[5] === "100%", J(under));
        await pia.evaluate(() => { LIVEV.zoom *= 3; LIVEV.panX = -400; LIVEV.panY = -300; liveRedraw(); }); const f1 = await press("liveZoomFit");
        check("zoom: Fit brings back the opening view from anywhere", Math.abs(f1.z - f0.z) < 1e-9 && J(f1.pan) === J(f0.pan), J([f0, f1]));
        const wh = await pia.evaluate(async () => { const cv = $("#liveCanvas"), r = cv.getBoundingClientRect(); cv.dispatchEvent(new WheelEvent("wheel", { deltaY: -300, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); await new Promise(res => setTimeout(res, 120)); return [LIVEV.zoom, $("#liveZoomVal").textContent]; });
        check("zoom: the wheel still zooms, and the readout follows it", wh[0] > f1.z * 1.3 && wh[1] === Math.round(wh[0] / f1.z * 100) + "%", J(wh));
        await pia.waitForTimeout(300);
        const sent = await pia.evaluate(() => window.zSent.filter(t => t !== "hb" && t !== "pong" && t !== "ping"));
        check("zoom: nothing is sent to the DM or anyone when a player zooms", sent.length === 0, J(await pia.evaluate(() => window.zSent)));
        /* a 360 px wide phone: big enough to tap, on the map, clear of the tools */
        await pia.setViewportSize({ width: 360, height: 740 }); await pia.waitForTimeout(300);
        const ph = await pia.evaluate(() => {
          const R = e => e.getBoundingClientRect(), zb = ["liveZoomOut", "liveZoomIn", "liveZoomFit"].map(id => R(document.getElementById(id))), st = R($("#liveStage"));
          const others = [...document.querySelectorAll("#liveBar button, #liveBar label, #liveTop button, #view-live .live-area-panel button, #liveDist")].filter(e => { const r = R(e); return r.width > 0 && r.height > 0; }).map(R);
          const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          return { sizes: zb.map(r => [Math.round(r.width), Math.round(r.height)]), inStage: zb.every(r => r.left >= st.left && r.right <= st.right && r.top >= st.top && r.bottom <= st.bottom), clash: zb.some(a => others.some(b => hit(a, b))), self: hit(zb[0], zb[1]) || hit(zb[1], zb[2]) || hit(zb[0], zb[2]), n: others.length, val: R($("#liveZoomVal")).width > 0, pageW: document.documentElement.scrollWidth, tools: ["liveMove", "livePing", "liveMeasure", "liveArea", "liveDiceBtn"].map(id => { const e = document.getElementById(id); return !e || e.hidden ? null : R(e).width > 0; }) };
        });
        check("zoom: on a 360 px wide phone the buttons are 44 px, on the map and clear of the table tools", ph.sizes.every(s => s[0] >= 44 && s[1] >= 44) && ph.inStage && !ph.clash && !ph.self && ph.n >= 4 && ph.pageW <= 360, J(ph));
        const band = await pia.evaluate(() => { $("#liveZoomFit").click(); const st = $("#liveStage").getBoundingClientRect(), z = $("#liveZoom").getBoundingClientRect(), gm = liveGeom(); return { mapBottom: Math.round(st.top + LIVEV.panY + gm.ph * LIVEV.zoom), zoomTop: Math.round(z.top), zw: Math.round(z.width), zh: Math.round(z.height) }; });
        check("zoom: on a phone, with the whole map showing, the buttons sit in the empty band under the map, not on it", band.zoomTop >= band.mapBottom, J(band));
        const tap = await pia.evaluate(() => { const b = $("#liveZoomIn"), r = b.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b; });
        check("zoom: and nothing lies over them", tap);
        const cover = await pia.evaluate(() => { const was = LIVEV.dark; LIVEV.dark = true; liveOverlay(); const up = !$("#livePaused").hidden, gone = $("#liveZoom").hidden; LIVEV.dark = was; liveOverlay(); return { up, gone, back: !$("#liveZoom").hidden }; });
        check("zoom: the buttons go away while the cover is up, and come back with the map", cover.up && cover.gone && cover.back, J(cover));
        await pia.setViewportSize({ width: 1280, height: 900 }); await pia.waitForTimeout(300); await pia.click("#liveZoomFit");
      }
      await pia.evaluate(() => { RTCDataChannel.prototype.send = window.zSend0; });
    }

    // ================= 4. Bring everyone here =================
    const bui = await dm.evaluate(() => { const b = $("#liveDmBring"), r = b.getBoundingClientRect(); return { shown: r.width > 0 && !$("#liveDmTools").hidden, name: b.textContent.trim(), pressed: b.getAttribute("aria-pressed"), dmOnly: LIVE_DM_ONLY.includes("look") }; });
    check("bring: the DM has a Bring everyone here tool while live, and its message is DM-only", bui.shown && /Bring everyone here/.test(bui.name) && bui.pressed === "false" && bui.dmOnly, JSON.stringify(bui));
    /* both players look somewhere else first, zoomed in */
    const spot = await dm.evaluate(() => { const t = HOST.tokens.find(x => x.name === "Pia"); return { x: t.x, y: t.y }; });
    for (const p of [pia, rex]) await p.evaluate(() => { LIVEV.zoom *= 2.5; LIVEV.panX = -5000; LIVEV.panY = -5000; liveRedraw(); window.z0 = LIVEV.zoom; window.pan0 = [LIVEV.panX, LIVEV.panY]; });
    /* the DM presses the tool and clicks the spot on the map */
    await dm.click("#liveDmBring");
    const armed = await dm.evaluate(() => ({ pressed: $("#liveDmBring").getAttribute("aria-pressed"), tool: MAPUI.liveTool, hint: !$("#liveDmBringHint").hidden }));
    const at = await dm.evaluate(s => {
      const cv = $("#mapCanvas"), d = currentMap; let r = cv.getBoundingClientRect();
      const fy = (TOP + (s.y + .5) * CS) / (d.H * CS + TOP);
      window.scrollBy(0, r.top + r.height * fy - innerHeight / 2); r = cv.getBoundingClientRect();
      return { x: r.left + (s.x + .5) * CS * r.width / (d.W * CS), y: r.top + r.height * fy };
    }, spot);
    await dm.mouse.click(at.x, at.y);
    const got = await Promise.all([pia, rex].map(p => sceneWhen(p, () => window.looks.length === 1 && !!LIVEV.look)));
    const disarmed = await dm.evaluate(() => ({ pressed: $("#liveDmBring").getAttribute("aria-pressed"), tool: MAPUI.liveTool || null, ring: !!LIVE_BRING }));
    check("bring: pressing the tool arms it; one click on the map sends it and puts the tool away", armed.pressed === "true" && armed.tool === "bring" && armed.hint && disarmed.pressed === "false" && disarmed.tool === null && disarmed.ring, JSON.stringify([armed, disarmed]));
    const view = async p => p.evaluate(s => { const c = liveCellPx(s.x, s.y), r = $("#liveStage").getBoundingClientRect(); return { dx: Math.round(c.x - (r.left + r.width / 2)), dy: Math.round(c.y - (r.top + r.height / 2)), zoomKept: Math.abs(LIVEV.zoom - window.z0) < 1e-9, moved: LIVEV.panX !== window.pan0[0] || LIVEV.panY !== window.pan0[1], ring: !!LIVEV.look, msg: window.looks[0] }; }, spot);
    const v = [await view(pia), await view(rex)];
    check("bring: every player's view centres on the spot, keeping their zoom, with a ring", got.every(Boolean) && v.every(x => Math.abs(x.dx) <= 2 && Math.abs(x.dy) <= 2 && x.zoomKept && x.moved && x.ring), JSON.stringify(v));
    check("bring: the message is only the map and the square (nothing else)", v.every(x => x.msg && Object.keys(x.msg).sort().join() === "map,t,x,y" && x.msg.map === mapId && x.msg.x === spot.x && x.msg.y === spot.y), JSON.stringify(v.map(x => x.msg)));
    /* the player can still look elsewhere */
    const away = await pia.evaluate(async () => { const before = LIVEV.panX; const cv = $("#liveCanvas"), r = cv.getBoundingClientRect(); const ev = (t, x) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: "mouse", clientX: x, clientY: r.top + 40, bubbles: true })); ev("pointerdown", r.left + 40); ev("pointermove", r.left + 100); ev("pointermove", r.left + 160); ev("pointerup", r.left + 160); await new Promise(res => setTimeout(res, 400)); return { before, after: LIVEV.panX }; });
    check("bring: a player can pan away afterwards, and the view stays where they put it", Math.abs(away.after - away.before) > 50, JSON.stringify(away));
    /* a square nobody can see: nobody's view moves, and nothing is sent */
    await dm.evaluate(() => { HOST.fog[0] = 0; fogChanged(); });
    await sceneWhen(pia, () => { try { return fogDecode(LIVEV.scene.fog, LIVEV.scene.map.W * LIVEV.scene.map.H)[0] !== 1; } catch { return false; } });
    const n0 = await dm.evaluate(() => liveBring(0, 0));
    await pia.waitForTimeout(700);
    const hid = await Promise.all([pia, rex].map(p => p.evaluate(() => window.looks.length)));
    check("bring: a spot the players can't see moves nobody's view (nothing is sent)", n0 === 0 && hid.join() === "1,1", JSON.stringify([n0, hid]));
    check("bring: off the map, or not whole numbers, does nothing", await dm.evaluate(() => liveBring(-1, 2) === -1 && liveBring(1.5, 2) === -1 && liveBring(99999, 0) === -1 && liveBring("1", 1) === -1));
    /* a player can't send it: the DM's page drops it unread by any handler, and nobody else's view moves */
    await dm.evaluate(() => { window.dmLooks = 0; liveOn("look", () => window.dmLooks++); });
    await pia.evaluate(([map, s]) => liveSend("dm", { t: "look", map, x: s.x, y: s.y }), [mapId, spot]);
    await dm.waitForTimeout(700);
    const forged = { dm: await dm.evaluate(() => window.dmLooks), rex: await rex.evaluate(() => window.looks.length) };
    check("bring: a player can't send the DM-only message (never handled, never passed on)", forged.dm === 0 && forged.rex === 1, JSON.stringify(forged));
    /* the player's page checks what it receives */
    const bad = await rex.evaluate(([map, s]) => {
      const pan = () => LIVEV.panX + "," + LIVEV.panY; LIVEV.panX = -4000; LIVEV.panY = -4000; liveRedraw(); const p0 = pan(), out = {};
      const tryIt = (name, m, from = "dm") => { LIVEV.look = null; LIVEV.lookWait = null; liveFire("look", m, from); out[name] = pan() === p0 && !LIVEV.look; };
      tryIt("otherMap", { t: "look", map: "some other map", x: s.x, y: s.y });
      tryIt("fraction", { t: "look", map, x: s.x + .5, y: s.y });
      tryIt("negative", { t: "look", map, x: -1, y: s.y });
      tryIt("huge", { t: "look", map, x: 1e9, y: s.y });
      tryIt("offMap", { t: "look", map, x: LIVEV.scene.map.W, y: 0 });
      tryIt("text", { t: "look", map, x: "3", y: "4" });
      tryIt("hidden", { t: "look", map, x: 0, y: 0 });
      tryIt("notDm", { t: "look", map, x: s.x, y: s.y }, "someone");
      tryIt("noMap", { t: "look", x: s.x, y: s.y });
      LIVEV.look = null; LIVEV.lookWait = null; liveFire("look", { t: "look", map, x: s.x, y: s.y }, "dm"); out.good = pan() !== p0 && !!LIVEV.look;
      return out;
    }, [mapId, spot]);
    check("bring: the player's page refuses a wrong map, bad numbers, a square off the map or hidden from it, and anyone but the DM", Object.values(bad).every(Boolean), JSON.stringify(bad));
    /* Blackout: nothing about the map is sent */
    const dark = await dm.evaluate(s => { LIVE.blackout = true; const r = liveBring(s.x, s.y); LIVE.blackout = false; return r; }, spot);
    check("bring: nothing is sent during Blackout", dark === -1 && await pia.evaluate(() => window.looks.length) === 1, String(dark));
    await dm.evaluate(() => { HOST.fog[0] = 1; fogChanged(); });

    // ================= 5. End turn =================
    await sceneWhen(pia, () => window.scene && scene.endTurn === true);
    const sw = await dm.evaluate(() => { const b = $("#liveEndTurnOn"); return { shown: b.getBoundingClientRect().width > 0, pressed: b.getAttribute("aria-pressed"), name: b.textContent.trim(), on: LIVE.endTurn }; });
    check("end turn: the DM's switch is in the Live table box and on by default", sw.shown && sw.pressed === "true" && /end their turn/i.test(sw.name) && sw.on !== false, JSON.stringify(sw));
    const btn = p => p.evaluate(() => { const b = $("#liveEndTurn"), r = b.getBoundingClientRect(); return { flag: window.scene ? window.scene.endTurn : null, shown: !b.hidden && r.width > 0, name: b.textContent.trim(), type: b.type, right: Math.round(r.right), bottom: Math.round(r.bottom), w: innerWidth, h: innerHeight, minH: Math.round(r.height) }; });
    const b1 = [await btn(pia), await btn(rex)];
    check("end turn: only the player whose hero's turn it is gets the button", b1[0].flag === true && b1[0].shown && b1[0].name === "End turn" && b1[0].type === "button" && b1[1].flag !== true && !b1[1].shown, JSON.stringify(b1));
    await pia.setViewportSize({ width: 390, height: 780 }); await pia.waitForTimeout(300);
    const ph = await btn(pia);
    check("end turn: on a phone-width screen the button is on screen and big enough to tap", ph.shown && ph.right <= ph.w && ph.bottom <= ph.h && ph.minH >= 44, JSON.stringify(ph));
    await pia.setViewportSize({ width: 1280, height: 900 }); await pia.waitForTimeout(200);
    /* the wrong player */
    await rex.evaluate(() => { window.nopes.length = 0; liveSend("dm", { t: "endTurn" }); });
    await sceneWhen(rex, () => window.nopes.length >= 1);
    const w1 = { nope: await rex.evaluate(() => window.nopes[0]), t: await turn() };
    check("end turn: the wrong player is refused with the single blocked answer, and the turn doesn't move", w1.nope && w1.nope.why === "blocked" && w1.nope.what === "turn" && Object.keys(w1.nope).sort().join() === "id,t,what,why" && w1.nope.id === "" && w1.t.turn === "pa" && w1.t.round === 1, JSON.stringify(w1));
    /* the right player presses the button: exactly one turn, with the save reminder the DM's Next turn would raise */
    await dm.evaluate(() => fightOpen("encB")); await dm.waitForTimeout(400);
    /* review fix 1: the DM is in the middle of typing the goblin's damage when the player ends their turn */
    await dm.click('#fightWin [data-fsel="foe:g1"]'); await dm.waitForTimeout(200);
    await dm.selectOption('#fightWin select[data-fdamage-type="g1"]', "fire");
    await dm.click('#fightWin input[data-amt="g1"]'); await dm.keyboard.type("7");
    await dm.evaluate(() => { window.__amt = document.querySelector('#fightWin input[data-amt="g1"]'); });
    await pia.evaluate(() => { window.nopes.length = 0; });
    await pia.click("#liveEndTurn");
    await dm.waitForFunction(() => Store.get(Portal.linkedTrackerId()).encounters.find(x => x.id === "encB").turn !== "pa", null, { timeout: 8000 }).catch(() => { });
    await dm.waitForTimeout(500);
    const adv = await dm.evaluate(() => { const e = Store.get(Portal.linkedTrackerId()).encounters.find(x => x.id === "encB"), cur = [...document.querySelectorAll("#fightWin .fight-row.cur")].map(r => r.dataset.fkey); return { turn: e.turn, round: e.round, prompts: (e.prompts || []).map(p => p.who + ":" + p.type), hist: (e.combatHistory || []).map(h => h.label), cur, toast: $("#toast").textContent }; });
    check("end turn: the right player's End turn advances exactly one turn", adv.turn === "pr" && adv.round === 1 && adv.hist.filter(h => /^Advanced turn/.test(h)).length === 1, JSON.stringify(adv));
    const typed = await dm.evaluate(() => { const i = document.querySelector('#fightWin input[data-amt="g1"]'), a = document.activeElement; return { value: i && i.value, type: document.querySelector('#fightWin select[data-fdamage-type="g1"]').value, focus: !!a && a === i, redrawn: i !== window.__amt, sel: FIGHT.sel }; });
    await dm.keyboard.type("2");
    typed.after = await dm.evaluate(() => document.querySelector('#fightWin input[data-amt="g1"]').value);
    check("review 1: a player's End turn keeps what the DM is typing in the fight window (amount, damage type, selection, focus)", adv.turn === "pr" && typed.redrawn && typed.value === "7" && typed.type === "fire" && typed.focus && typed.sel === "foe:g1" && typed.after === "72", JSON.stringify(typed));
    await dm.evaluate(() => { const i = document.querySelector('#fightWin input[data-amt="g1"]'); i.value = ""; i.blur(); document.querySelector('#fightWin select[data-fdamage-type="g1"]').value = ""; });
    check("end turn: the DM's fight window agrees, and the save reminder for the hero's end of turn fired", adv.cur.join() === "pc:pr" && adv.prompts.join() === "pc:pa:save" && /Pia ended Pia's turn/.test(adv.toast), JSON.stringify(adv));
    await sceneWhen(rex, () => window.scene && scene.endTurn === true);
    await sceneWhen(pia, () => window.scene && scene.endTurn !== true && scene.fight.rows.some(r => r.cur && r.n === "Rex"));
    const b2 = [await btn(pia), await btn(rex)];
    check("end turn: the button moves to the next player, and the first player's goes", !b2[0].shown && b2[0].flag !== true && b2[1].shown && b2[1].flag === true && await pia.evaluate(() => window.nopes.length) === 0, JSON.stringify(b2));
    /* the switch off: the button goes and a request is refused */
    await dm.click("#liveEndTurnOn");
    await sceneWhen(rex, () => window.scene && scene.endTurn !== true);
    const off = await dm.evaluate(() => ({ pressed: $("#liveEndTurnOn").getAttribute("aria-pressed"), on: LIVE.endTurn }));
    await rex.evaluate(() => { window.nopes.length = 0; liveSend("dm", { t: "endTurn" }); });
    await sceneWhen(rex, () => window.nopes.length >= 1);
    const o1 = { btn: await btn(rex), nope: await rex.evaluate(() => window.nopes[0]), t: await turn() };
    check("end turn: with the DM's switch off the button is hidden and a request is refused", off.pressed === "false" && off.on === false && !o1.btn.shown && o1.nope && o1.nope.why === "blocked" && o1.nope.what === "turn" && o1.t.turn === "pr", JSON.stringify([off, o1]));
    await dm.click("#liveEndTurnOn");
    await sceneWhen(rex, () => window.scene && scene.endTurn === true);
    /* no fight running */
    await dm.evaluate(() => { const c = Store.get(Portal.linkedTrackerId()); c.encounters.find(x => x.id === "encB").status = "Done"; Store.save(c); liveRefresh(); });
    await sceneWhen(rex, () => window.scene && !scene.fight);
    await rex.waitForTimeout(1600);
    await rex.evaluate(() => { window.nopes.length = 0; liveSend("dm", { t: "endTurn" }); });
    await sceneWhen(rex, () => window.nopes.length >= 1);
    const nf = { btn: await btn(rex), nope: await rex.evaluate(() => window.nopes[0]), t: await turn() };
    check("end turn: with no fight running there is no button and a request is refused", !nf.btn.shown && nf.btn.flag !== true && nf.nope && nf.nope.why === "blocked" && nf.t.turn === "pr", JSON.stringify(nf));
    await dm.evaluate(() => { const c = Store.get(Portal.linkedTrackerId()); c.encounters.find(x => x.id === "encB").status = "Active"; Store.save(c); liveRefresh(); });
    await sceneWhen(rex, () => window.scene && scene.endTurn === true);
    /* paused by Blackout */
    await rex.waitForTimeout(1600);
    await dm.evaluate(() => { LIVE.blackout = true; });
    await rex.evaluate(() => { window.nopes.length = 0; liveSend("dm", { t: "endTurn", k: window.scene.turnKey }); });
    await sceneWhen(rex, () => window.nopes.length >= 1);
    check("end turn: refused while the table is blacked out", await rex.evaluate(() => window.nopes[0] && window.nopes[0].why === "blocked") && (await turn()).turn === "pr");
    await dm.evaluate(() => { LIVE.blackout = false; });
    /* pressed many times at once: one turn only (the next turn is the goblin's) */
    await rex.waitForTimeout(1600);
    await rex.evaluate(() => { window.nopes.length = 0; for (let i = 0; i < 6; i++) liveSend("dm", { t: "endTurn", k: window.scene.turnKey }); });
    await dm.waitForFunction(() => Store.get(Portal.linkedTrackerId()).encounters.find(x => x.id === "encB").turn !== "pr", null, { timeout: 8000 }).catch(() => { });
    await rex.waitForTimeout(900);
    const fast = { t: await turn(), nopes: await rex.evaluate(() => window.nopes), hist: await dm.evaluate(() => (Store.get(Portal.linkedTrackerId()).encounters.find(x => x.id === "encB").combatHistory || []).filter(h => /^Advanced turn/.test(h.label)).length) };
    check("end turn: sent six times at once it advances one turn only, and the rest are refused", fast.t.turn === "g1" && fast.t.round === 1 && fast.hist === 2 && fast.nopes.length >= 1 && fast.nopes.every(n => n.why === "blocked" && n.what === "turn"), JSON.stringify(fast));
    check("end turn: the rate limit allows one request, then refuses", await dm.evaluate(() => { const a = liveRate("someone-x", "endTurn"), b = liveRate("someone-x", "endTurn"); LIVE_RATE.delete("someone-x"); return a === true && b === false; }));
    /* a foe's turn: nobody may end it */
    await sceneWhen(pia, () => window.scene && scene.fight && scene.fight.rows.some(r => r.cur && r.n === "Goblin"));
    await pia.evaluate(() => { window.nopes.length = 0; liveSend("dm", { t: "endTurn" }); });
    await sceneWhen(pia, () => window.nopes.length >= 1);
    const foe = { flags: [await pia.evaluate(() => window.scene.endTurn), await rex.evaluate(() => window.scene.endTurn)], t: await turn(), nope: await pia.evaluate(() => window.nopes[0]) };
    check("end turn: on a foe's turn nobody has the button and a request is refused", foe.flags.every(f => f !== true) && foe.t.turn === "g1" && foe.nope && foe.nope.why === "blocked", JSON.stringify(foe));
    /* a hero whose sheet belongs to someone else: only the owner */
    await dm.evaluate(() => { const c = Store.get(Portal.linkedTrackerId()), e = c.encounters.find(x => x.id === "encB"); e.turn = "pa"; e.round = 2; Store.save(c); liveRefresh(); });
    await sceneWhen(pia, () => window.scene && scene.endTurn === true);
    /* nothing secret rides on the new messages */
    const leak = await pia.evaluate(() => JSON.stringify([window.scene, window.nopes, window.looks]));
    check("no secrets: the scene, the refusals and the looks carry no HP, AC, notes or account ids", !/secret weakness|"hp"|"ac"|"max"|"note"/.test(leak) && !leak.includes(piaId) && !leak.includes(rexId) && typeof JSON.parse(leak)[0].endTurn === "boolean", leak.slice(0, 400));
    /* a player's page treats endTurn as a plain yes or no */
    check("end turn: the player's page takes only a true as yes", await rex.evaluate(() => { const keep = LIVEV.scene; const base = JSON.parse(JSON.stringify(keep)); const res = []; for (const v of ["yes", 1, {}, null]) { liveFire("scene", { ...JSON.parse(JSON.stringify(base)), endTurn: v }, "dm"); res.push(LIVEV.scene.endTurn === false && $("#liveEndTurn").hidden); } liveFire("scene", base, "dm"); return res.every(Boolean); }));

    // ---- the switch survives the DM's reload (the stage 5A resume)
    await dm.click("#liveEndTurnOn");
    await sceneWhen(pia, () => window.scene && scene.endTurn !== true);
    const pre = await dm.evaluate(() => { liveResumeSave(true); const s = JSON.parse(sessionStorage.getItem("dmforge.liveResume.v1." + Portal.userId()) || "null"); return { sid: LIVE.sid, endTurn: s && s.endTurn, on: LIVE.endTurn }; });
    check("resume: the End turn switch is in the reload snapshot", pre.endTurn === false && pre.on === false, JSON.stringify(pre));
    check("resume: a snapshot from before this stage (no field) means on; anything but false means on", await dm.evaluate(() => { const keep = LIVE.endTurn, r = []; for (const v of [undefined, true, "no", 0]) { liveResumeApply({ endTurn: v }); r.push(LIVE.endTurn === true); } liveResumeApply({ endTurn: false }); r.push(LIVE.endTurn === false); LIVE.endTurn = keep; return r.every(Boolean); }));
    await dm.waitForTimeout(1500); /* campaign saves are written 600 ms after a change */
    for (const p of [pia, rex]) await p.evaluate(() => { window.nScene = 0; window.scene = null; });
    await dm.reload(); await ready(dm);
    await dm.waitForFunction(() => typeof LIVE !== "undefined" && LIVE.role === "dm" && LIVE.sid, null, { timeout: 40000 }).catch(() => { });
    await owners(); await dm.evaluate(() => liveRefresh());
    await dm.waitForTimeout(400);
    const post = await dm.evaluate(() => ({ role: LIVE.role, sid: LIVE.sid, on: LIVE.endTurn, pressed: $("#liveEndTurnOn").getAttribute("aria-pressed"), shown: !$("#liveEndTurnOn").hidden }));
    check("resume: after the DM's reload the table is live again with the switch still off", post.role === "dm" && post.sid !== pre.sid && post.on === false && post.pressed === "false" && post.shown, JSON.stringify(post));
    for (const p of [pia, rex]) await p.waitForFunction(sid => LIVE.sid === sid && LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open" && window.scene && window.scene.fight, post.sid, { timeout: 60000 }).catch(() => { });
    const rs = await pia.evaluate(() => ({ fight: !!(window.scene && scene.fight), cur: window.scene && scene.fight ? (scene.fight.rows.find(r => r.cur) || {}).n : null, flag: window.scene && scene.endTurn, btn: !$("#liveEndTurn").hidden }));
    check("resume: the player back on the resumed table has no End turn button on their own turn (the switch is off)", rs.fight && rs.cur === "Pia" && rs.flag !== true && !rs.btn, JSON.stringify(rs));
    await dm.click("#liveEndTurnOn");
    const backOn = await sceneWhen(pia, () => window.scene && scene.endTurn === true && !$("#liveEndTurn").hidden);
    check("resume: switching it on again gives the button back", backOn && await dm.evaluate(() => { liveResumeSave(true); return JSON.parse(sessionStorage.getItem("dmforge.liveResume.v1." + Portal.userId())).endTurn === true; }));
    // ---- review fix 4: a stale End turn can't end the next turn (one player owns two heroes in a row)
    const encB = fn => dm.evaluate(fn);
    await dm.evaluate(([a, b]) => {
      Portal.ownerOf = id => ({ pcPia: a, pcPia2: a, pcRex: b })[id] || null;
      const c = Store.get(Portal.linkedTrackerId()), e = c.encounters.find(x => x.id === "encB"); activeId = c.id;
      c.party.push({ id: "pb", name: "Pia Two", pcId: "pcPia2" }); e.pcInit.pb = 14; e.turn = "pa"; e.round = 2; Store.save(c); liveRefresh();
    }, [piaId, rexId]);
    await sceneWhen(pia, () => window.scene && scene.endTurn === true && scene.fight.rows.some(r => r.n === "Pia Two") && typeof scene.turnKey === "string");
    const k1 = await pia.evaluate(() => window.scene.turnKey), rexKey = await rex.evaluate(() => [window.scene.endTurn, window.scene.turnKey]);
    check("review 4: the owner's scene carries an opaque per-turn value; nobody else's does", /^[a-z0-9]{8,24}$/.test(k1 || "") && !/encB|pa|:/.test(k1 || "") && rexKey[0] !== true && !rexKey[1], JSON.stringify([k1, rexKey]));
    await pia.evaluate(() => { window.nopes.length = 0; }); await pia.click("#liveEndTurn");
    await sceneWhen(pia, k => window.scene && scene.endTurn === true && typeof scene.turnKey === "string" && scene.turnKey !== k && scene.fight.rows.some(r => r.cur && r.n === "Pia Two"), k1);
    const k2 = await pia.evaluate(() => window.scene.turnKey);
    await pia.waitForTimeout(1700);
    await pia.evaluate(k => { window.nopes.length = 0; liveSend("dm", { t: "endTurn", k }); }, k1);
    await sceneWhen(pia, () => window.nopes.length >= 1); await pia.waitForTimeout(300);
    const st1 = { t: await turn(), nopes: await pia.evaluate(() => window.nopes) };
    check("review 4: a press carrying the previous turn's value doesn't end the new turn", k2 && k2 !== k1 && st1.t.turn === "pb" && st1.nopes.length === 1 && st1.nopes[0].why === "blocked" && st1.nopes[0].what === "turn", JSON.stringify([k1, k2, st1]));
    await pia.waitForTimeout(1700);
    await pia.evaluate(() => { window.nopes.length = 0; liveSend("dm", { t: "endTurn" }); liveSend("dm", { t: "endTurn", k: 5 }); });
    await pia.waitForTimeout(900);
    check("review 4: a press with no value, or a wrong kind of value, is refused", (await turn()).turn === "pb" && await pia.evaluate(() => window.nopes.length >= 1 && window.nopes.every(n => n.why === "blocked")));
    await pia.waitForTimeout(1700);
    await pia.evaluate(() => { window.nopes.length = 0; }); await pia.click("#liveEndTurn", { timeout: 4000 }).catch(() => { });
    await dm.waitForFunction(() => Store.get(Portal.linkedTrackerId()).encounters.find(x => x.id === "encB").turn === "pr", null, { timeout: 8000 }).catch(() => { });
    check("review 4: the button's own press (the current value) still ends the turn", (await turn()).turn === "pr" && await pia.evaluate(() => window.nopes.length === 0));

    // ---- review fix 1, the Tracker tab: an amount being typed on the encounter card survives a player's End turn
    await sceneWhen(rex, () => window.scene && scene.endTurn === true && typeof scene.turnKey === "string");
    await dm.evaluate(() => { if (FIGHT.eid) fightClose(); subTab = "encounters"; openEncs.add("encB"); closedEncs.delete("encB"); location.hash = "tracker"; });
    await dm.waitForTimeout(500);
    await dm.evaluate(() => { renderTracker(); });
    await dm.waitForSelector('#enc-encB input[data-amt="g1"]', { timeout: 8000 }).catch(() => { });
    await dm.evaluate(() => { const i = document.querySelector('#enc-encB input[data-amt="g1"]'); i.scrollIntoView({ block: "center" }); i.focus(); window.__card = document.getElementById("enc-encB"); });
    await dm.keyboard.type("9");
    await rex.evaluate(() => { window.nopes.length = 0; }); await rex.click("#liveEndTurn", { timeout: 4000 }).catch(() => { });
    await dm.waitForFunction(() => Store.get(Portal.linkedTrackerId()).encounters.find(x => x.id === "encB").turn === "g1", null, { timeout: 8000 }).catch(() => { });
    await dm.waitForTimeout(500);
    const card = await dm.evaluate(() => { const i = document.querySelector('#enc-encB input[data-amt="g1"]'); return { live: LIVE.role, value: i && i.value, focus: !!i && document.activeElement === i, redrawn: document.getElementById("enc-encB") !== window.__card, curRow: !!document.querySelector('#enc-encB tr.cur input[data-amt="g1"]') }; });
    await dm.keyboard.type("1");
    card.after = await dm.evaluate(() => document.querySelector('#enc-encB input[data-amt="g1"]').value);
    check("review 1: on the Tracker tab, a player's End turn redraws the encounter card without wiping the amount the DM is typing", (await turn()).turn === "g1" && card.live === "dm" && card.redrawn && card.value === "9" && card.focus && card.after === "91" && card.curRow, JSON.stringify(card).slice(0, 400));
    /* a half-typed saved field (a foe's HP) is not saved by the redraw, and comes back as typed with the focus */
    const hp0 = await dm.evaluate(() => { const e = Store.get(Portal.linkedTrackerId()).encounters.find(x => x.id === "encB"); const i = document.querySelector('#enc-encB input[data-ef="hp"][data-mid="g1"]'); i.focus(); i.select(); return e.enemies.find(m => m.id === "g1").hp; });
    await dm.keyboard.type("2");
    await dm.evaluate(() => { const c = Store.get(Portal.linkedTrackerId()), e = c.encounters.find(x => x.id === "encB"); window.__card2 = document.getElementById("enc-encB"); rerenderEnc(c, e, true); });
    await dm.waitForFunction(() => document.getElementById("enc-encB") !== window.__card2, null, { timeout: 5000 }).catch(() => { });
    await dm.waitForTimeout(300);
    const half = await dm.evaluate(() => { const e = Store.get(Portal.linkedTrackerId()).encounters.find(x => x.id === "encB"), i = document.querySelector('#enc-encB input[data-ef="hp"][data-mid="g1"]'); return { hp: e.enemies.find(m => m.id === "g1").hp, value: i.value, focus: document.activeElement === i, amt: document.querySelector('#enc-encB input[data-amt="g1"]').value }; });
    /* an untouched focused field takes the redraw's fresh number */
    const fresh = await dm.evaluate(async () => { const c = Store.get(Portal.linkedTrackerId()), e = c.encounters.find(x => x.id === "encB"), m = e.enemies.find(m => m.id === "g1"); const sel = '#enc-encB input[data-ef="hp"][data-mid="g1"]'; rerenderEnc(c, e); await new Promise(r => setTimeout(r, 100)); document.querySelector(sel).focus(); const was = m.hp; m.hp = was - 1; rerenderEnc(c, e, true); await new Promise(r => setTimeout(r, 100)); const i = document.querySelector(sel), out = { shown: i.value, want: String(was - 1), focus: document.activeElement === i }; m.hp = was; rerenderEnc(c, e); await new Promise(r => setTimeout(r, 100)); return out; });
    check("review 1b: a half-typed HP isn't saved by a player's redraw and comes back as typed; an untouched focused field shows the fresh number", half.hp === hp0 && half.value === "2" && half.focus && fresh.shown === fresh.want && fresh.focus, JSON.stringify({ hp0, half, fresh }));

    // ---- review fix 3: the fight bar's Next turn while the fight's card is off screen uses the same code (the goblin is down: the round goes up)
    const bar = await dm.evaluate(async () => {
      const c = Store.get(Portal.linkedTrackerId()), e = c.encounters.find(x => x.id === "encB");
      e.turn = "g1"; e.round = 2; e.enemies[0].hp = 0; Store.save(c); subTab = "overview"; renderTracker(); fightBarSync();
      const b = document.querySelector('#fightBar [data-fight-next="encB"]'); if (!b) return { noBtn: true, html: $("#fightBar").innerHTML.slice(0, 200) };
      const onCard = !!document.getElementById("enc-encB"); b.click(); await new Promise(r => setTimeout(r, 300));
      const out = { onCard, turn: e.turn, round: e.round, hist: (e.combatHistory || [])[0].label };
      e.enemies[0].hp = 7; Store.save(c); return out;
    });
    check("review 3: the fight bar's off-screen Next turn carries on past a creature that just dropped and raises the round", bar.onCard === false && bar.turn === "pa" && bar.round === 3 && /Advanced turn · Round 3/.test(bar.hist), JSON.stringify(bar));
    await dm.evaluate(async () => { location.hash = "map"; await new Promise(r => setTimeout(r, 300)); mapMode("run"); liveRefresh(); });
    await dm.waitForTimeout(400);
    check("set-up: back on the Run map and still live", await dm.evaluate(() => LIVE.role === "dm" && liveHostCurrent()));

    // ---- review fix 2: a lair action stop looks exactly like any other refusal
    await dm.evaluate(() => {
      const c = Store.get(Portal.linkedTrackerId()), e = c.encounters.find(x => x.id === "encB"); if (FIGHT.eid) fightClose();
      e.bossKit = bossFresh(bossConfig({ name: "Lair", initiative: 20, actions: [{ id: "a1", name: "Rumble", text: "secret lair text" }] }));
      e.bossKit.state.resolved = 2; e.turn = "pa"; e.round = 3; Store.save(c); liveRefresh();
    });
    await sceneWhen(pia, () => window.scene && scene.endTurn === true && scene.fight.round === 3 && scene.fight.rows.some(r => r.cur && r.n === "Pia"));
    await pia.waitForTimeout(1700);
    const kGate = await pia.evaluate(() => { window.nopes.length = 0; const k = window.scene.turnKey; liveSend("dm", { t: "endTurn", k }); return k; });
    await sceneWhen(pia, () => window.nopes.length >= 1);
    const g1 = await dm.evaluate(() => { const e = Store.get(Portal.linkedTrackerId()).encounters.find(x => x.id === "encB"); return { turn: e.turn, round: e.round, pending: e.bossKit.state.pending, win: FIGHT.eid, hist: (e.combatHistory || []).filter(h => h.label === "Lair initiative").length }; });
    const gn1 = await pia.evaluate(() => window.nopes.slice());
    check("review 2: the press that reaches a lair action is answered with the ordinary blocked refusal; the DM's fight window opens for it", gn1.length === 1 && JSON.stringify(gn1[0]) === JSON.stringify({ t: "nope", id: "", why: "blocked", what: "turn" }) && g1.turn === "pa" && g1.round === 3 && g1.pending === 3 && g1.win === "encB" && g1.hist === 1, JSON.stringify([gn1, g1]));
    const goneBtn = await sceneWhen(pia, () => window.scene && scene.endTurn !== true && !scene.turnKey && $("#liveEndTurn").hidden);
    check("review 2: while a lair action waits, no player has the End turn button", goneBtn && await rex.evaluate(() => window.scene.endTurn !== true));
    await pia.waitForTimeout(1700);
    await pia.evaluate(k => { window.nopes.length = 0; liveSend("dm", { t: "endTurn", k }); }, kGate);
    await sceneWhen(pia, () => window.nopes.length >= 1); await pia.waitForTimeout(300);
    const g2 = await dm.evaluate(() => { const e = Store.get(Portal.linkedTrackerId()).encounters.find(x => x.id === "encB"); return { turn: e.turn, round: e.round, pending: e.bossKit.state.pending, hist: (e.combatHistory || []).filter(h => h.label === "Lair initiative").length }; });
    const gn2 = await pia.evaluate(() => window.nopes.slice());
    check("review 2: a press while the lair action is pending gets the same answer and changes nothing", gn2.length === 1 && JSON.stringify(gn2[0]) === JSON.stringify(gn1[0]) && g2.turn === "pa" && g2.round === 3 && g2.pending === 3 && g2.hist === 1, JSON.stringify([gn2, g2]));
    const lairLeak = await pia.evaluate(() => JSON.stringify([window.scene, window.nopes]));
    check("review 2: nothing about the lair reaches the player", !/Rumble|secret lair|lair|boss|pending|gate/i.test(lairLeak), lairLeak.slice(0, 300));
    await dm.evaluate(() => { const c = Store.get(Portal.linkedTrackerId()), e = c.encounters.find(x => x.id === "encB"); delete e.bossKit; e.turn = "pa"; Store.save(c); if (FIGHT.eid) fightClose(); liveRefresh(); });
    await sceneWhen(pia, () => window.scene && scene.endTurn === true);
    check("end turn: End and a new Go live start with the switch on again", await dm.evaluate(() => { LIVE.endTurn = false; liveMoveReset(); return LIVE.endTurn === true; }));

    // ================= 6. the player's cover says why a join failed =================
    const leave = p => p.evaluate(() => { LIVE.auto = false; liveRejoinStop(); liveLeave(); LIVE.why = null; });
    const cover = p => p.evaluate(() => { liveOverlay(); return { why: LIVE.why, text: $("#livePausedText").textContent, retry: !$("#liveRetry").hidden, hidden: $("#livePaused").hidden, data: $("#livePaused").dataset.why }; });
    await leave(rex); await rex.waitForFunction(() => !LIVE.joining, null, { timeout: 40000 }).catch(() => { });
    /* not in this campaign */
    await rex.route("**/live", r => r.request().method() === "GET" ? r.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: "You're not in this campaign" }) }) : r.continue());
    const j1 = await rex.evaluate(() => liveJoin()), c1 = await cover(rex);
    check("cover: not in this campaign", j1 === false && c1.why === "notin" && /not in this campaign/.test(c1.text) && !c1.hidden && !c1.retry, JSON.stringify(c1));
    await rex.unroute("**/live"); await leave(rex);
    /* this browser can't connect at all */
    await rex.evaluate(() => { window.__realPC = window.RTCPeerConnection; window.RTCPeerConnection = undefined; });
    const j2 = await rex.evaluate(() => liveJoin()), c2 = await cover(rex);
    check("cover: a browser that can't make the connection", j2 === false && c2.why === "nortc" && /can't make the connection/.test(c2.text) && c2.retry, JSON.stringify(c2));
    await rex.evaluate(() => { window.RTCPeerConnection = window.__realPC; }); await leave(rex);
    /* the DM's browser answered, but the link never opened (a blocked network): with and without a relay on the site */
    await rex.route("**/live/answer", r => r.request().method() === "GET" ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sdp: "v=0\r\nnot a real answer" }) }) : r.continue());
    const j3 = await rex.evaluate(() => liveJoin()), c3 = await cover(rex);
    check("cover: a blocked network, on a site with no relay, says so and suggests Wi-Fi or another network", j3 === false && c3.why === "failed" && /Couldn't connect/.test(c3.text) && /no relay/.test(c3.text) && /Wi-Fi or another network/.test(c3.text) && c3.retry && c3.data === "failed", JSON.stringify(c3));
    const c3b = await rex.evaluate(() => { const keep = LIVE.ice; LIVE.ice = [{ urls: "stun:s.example.test" }, { urls: "turn:relay.example.test:3478", username: "user-1234", credential: "s3cret-credential" }]; liveOverlay(); const t = $("#livePausedText").textContent; LIVE.ice = keep; liveOverlay(); return t; });
    check("cover: with a relay on the site the advice changes, and no address or key is shown", /even through the site's relay/.test(c3b) && !/relay\.example|s3cret|user-1234|turn:/.test(c3b), c3b);
    await rex.unroute("**/live/answer"); await leave(rex);
    await dm.waitForTimeout(500);
    /* review fix 5: the site can't be reached at all: a neutral reason, nothing about networks blocking or relays */
    await rex.route("**/live", r => r.request().method() === "GET" ? r.abort() : r.continue());
    const j7 = await rex.evaluate(() => liveJoin()), c7 = await cover(rex);
    check("review 5: when the site can't be reached the cover says so, and doesn't blame the network or a relay", j7 === false && c7.why === "nosite" && /Couldn't reach the site/.test(c7.text) && !/relay|blocked|Wi-Fi/i.test(c7.text) && c7.retry, JSON.stringify(c7));
    await rex.unroute("**/live"); await leave(rex);
    /* review fix 5: the link fails and the site never said which servers it has: the relay isn't mentioned */
    await rex.evaluate(() => { window.__ice = LIVE.ice; LIVE.ice = null; });
    await rex.route("**/api/live/ice", r => r.fulfill({ status: 500, contentType: "application/json", body: "{}" }));
    await rex.route("**/live/answer", r => r.request().method() === "GET" ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sdp: "v=0\r\nnot a real answer" }) }) : r.continue());
    const j8 = await rex.evaluate(() => liveJoin()), c8 = await cover(rex);
    check("review 5: a failed link mentions the relay only when the site's server list actually arrived", j8 === false && c8.why === "failed" && /Couldn't connect/.test(c8.text) && !/relay/i.test(c8.text) && /another network/.test(c8.text), JSON.stringify(c8));
    await rex.unroute("**/api/live/ice"); await rex.unroute("**/live/answer"); await leave(rex);
    await rex.evaluate(() => { LIVE.ice = null; });
    await dm.waitForTimeout(500);
    /* review fix 6: an offer with no candidates yet is still sent while gathering hasn't finished; refused only when gathering is complete */
    let offers = 0;
    await rex.route("**/live/offer", r => { offers++; return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) }); });
    await rex.route("**/live/answer", r => r.request().method() === "GET" ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sdp: null, closed: true }) }) : r.continue());
    const fakePC = state => rex.evaluate(st => { window.__realPC = window.__realPC || window.RTCPeerConnection; window.RTCPeerConnection = class { constructor() { this.iceGatheringState = st; this.connectionState = "new"; this.localDescription = null; } createDataChannel() { return { close() { }, readyState: "connecting" }; } async createOffer() { return { type: "offer", sdp: "v=0\r\no=- 1 1 IN IP4 0.0.0.0\r\n" }; } async setLocalDescription(d) { this.localDescription = d; } async setRemoteDescription() { } addEventListener() { } removeEventListener() { } close() { } }; }, state);
    await fakePC("gathering");
    const j9 = await rex.evaluate(() => liveJoin()), c9 = await cover(rex), o9 = offers;
    check("review 6: while gathering hasn't finished, an offer without candidates is still sent", j9 === false && o9 === 1 && c9.why !== "nortc", JSON.stringify([c9, o9]));
    await leave(rex); await fakePC("complete");
    const j10 = await rex.evaluate(() => liveJoin()), c10 = await cover(rex);
    check("review 6: gathering finished with no candidates at all: no offer, and the cover says this browser can't connect", j10 === false && offers === 1 && c10.why === "nortc", JSON.stringify([c10, offers]));
    await rex.unroute("**/live/offer"); await rex.unroute("**/live/answer");
    await rex.evaluate(() => { window.RTCPeerConnection = window.__realPC; }); await leave(rex);
    /* removed (the existing cover) */
    const c4 = await rex.evaluate(() => { LIVE.why = "removed"; liveOverlay(); const t = $("#livePausedText").textContent, r = !$("#liveRetry").hidden; LIVE.why = null; liveOverlay(); return { t, r }; });
    check("cover: removed by the DM", /removed you/.test(c4.t) && !c4.r, JSON.stringify(c4));
    /* the DM's browser never answers: a slow join says what it is waiting for, then says the DM's browser didn't answer */
    await rex.route("**/live/answer", r => r.request().method() === "GET" ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sdp: null }) }) : r.continue());
    const jp = rex.evaluate(() => liveJoin());
    await rex.waitForTimeout(2500);
    const early = await rex.evaluate(() => { liveOverlay(); return $("#livePausedText").textContent; });
    const slow = await rex.waitForFunction(() => /Still joining: waiting for the DM's browser to answer/.test($("#livePausedText").textContent), null, { timeout: 15000 }).then(() => true).catch(() => false);
    check("cover: a join that takes long says what it is waiting for", /^Joining the table/.test(early) && slow, early);
    const j5 = await jp, c5 = await cover(rex);
    check("cover: the DM's browser didn't answer", j5 === false && c5.why === "noanswer" && /didn't answer/.test(c5.text) && c5.retry, JSON.stringify(c5));
    await rex.unroute("**/live/answer"); await leave(rex);
    /* the table is off */
    await dm.click("#liveEnd");
    await dm.waitForFunction(() => LIVE.role === null, null, { timeout: 10000 }).catch(() => { });
    await pia.waitForFunction(() => LIVE.why === "off" || !LIVE.peers.get("dm"), null, { timeout: 15000 }).catch(() => { });
    await pia.waitForFunction(() => LIVE.why === "off", null, { timeout: 15000 }).catch(() => { });
    const c6 = await cover(pia);
    check("cover: the table is off", c6.why === "off" && /has closed/.test(c6.text) && !c6.hidden, JSON.stringify(c6));
    const allText = [c1, c2, c3, c5, c6].map(c => c.text).join(" ");
    check("cover: no cover text names a setting, a server or a key", !/FORGE_|\bTURN\b|\bSTUN\b|stun:|turn:|credential|api token|\bkey\b/.test(allText), allText.slice(0, 300));
    check("no page errors", errs.length === 0, errs.join(" | "));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} FAILED` : "\nAll live table stage 5B checks passed"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

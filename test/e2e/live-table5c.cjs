// The Live table, stage 5C: doing more on the map (docs/superpowers/specs/2026-12-21-live-table-stage5-design.md, Stage C).
// Run with:  npm run test:live5c
// The DM hosts Velmor; Pia and Rex join by code and connect. Players open doors next to their own hero (lighting on),
// everyone can draw marks that fade (players only while the DM's switch is on), and linked stairs take the party to another
// saved map. Every refusal a player can get is checked to be the same answer.
// Builds the portal with the stand-in sign-in and starts the local copy on port 8876.
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8876, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
/* record what a page is sent: scenes, refusals (as the exact text that arrived) and marks */
const hook = p => p.evaluate(() => { window.nScene = 0; window.nopes = []; window.marksIn = []; window.scene = null;
  liveOn("scene", m => { window.scene = m; window.nScene++; }); liveOn("nope", m => nopes.push(JSON.stringify(m))); liveOn("marks", m => marksIn.push(JSON.stringify(m))); });
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-live5c.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-live5c.js", String(PORT)], { cwd: ROOT });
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
    const when = (p, fn, arg, ms = 8000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true).catch(() => false);
    const section = async (name, fn) => { try { await fn(); } catch (e) { check(name + ": ran to the end", false, String(e && e.message || e).slice(0, 400)); } };

    // ---- the DM's map: a seed with a secret door and a door whose corridor runs straight behind it; lighting on; Go live
    await owners();
    const M = await dm.evaluate(() => {
      const c = Store.get(Portal.linkedTrackerId());
      c.party = [{ id: "pa", name: "Pia", pcId: "pcPia" }, { id: "pr", name: "Rex", pcId: "pcRex" }]; Store.save(c); renderCampList();
      location.hash = "map";
      let pick = null;
      for (let i = 0; i < 60 && !pick; i++) {
        $("#mapSeed").value = "LIV5C" + i; renderMap();
        const d = currentMap, F = (x, y) => x >= 0 && y >= 0 && x < d.W && y < d.H && d.grid[y * d.W + x] > 0;
        const sec = d.doors.find(o => o.secret && F(o.x, o.y)), plain = d.doors.filter(o => !o.secret);
        const sides = o => [[o.x, o.y], [o.x + (o.dx || 0), o.y + (o.dy || 0)]];
        const far = (a, b) => sides(a).every(p => sides(b).every(q => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])) > 6));
        const d1 = plain.find(o => F(o.x, o.y) && F(o.x - (o.dx || 0), o.y - (o.dy || 0)) && F(o.x + (o.dx || 0), o.y + (o.dy || 0)));
        const d2 = d1 && plain.find(o => o !== d1 && F(o.x, o.y) && far(o, d1) && (!sec || far(o, sec)));
        if (sec && d1 && d2 && far(sec, d1)) pick = { seed: "LIV5C" + i, sec: { x: sec.x, y: sec.y }, d1: { x: d1.x, y: d1.y, dx: d1.dx || 0, dy: d1.dy || 0 }, d2: { x: d2.x, y: d2.y, dx: d2.dx || 0, dy: d2.dy || 0 } };
      }
      if (!pick) return null;
      selectMapCampaign(c.id); mapMode("run");
      tokAdd("Pia", "pc", null, { partyId: "pa" }); tokAdd("Rex", "pc", null, { partyId: "pr" });
      const P = HOST.tokens.find(t => t.name === "Pia"), R = HOST.tokens.find(t => t.name === "Rex");
      P.x = pick.d1.x; P.y = pick.d1.y; R.x = pick.d1.x - pick.d1.dx; R.y = pick.d1.y - pick.d1.dy;
      HOST.fog.fill(1); HOST.light = liveLightSettings({ on: true, ambient: "lit", seen: true }); liveLightChanged(); tokChanged();
      return { ...pick, map: liveMapId(currentMap), W: currentMap.W, H: currentMap.H, k1: pick.d1.x + "," + pick.d1.y, k2: pick.d2.x + "," + pick.d2.y, ks: pick.sec.x + "," + pick.sec.y };
    });
    check("set-up: a map with a secret door and two ordinary doors far apart", !!M, JSON.stringify(M));
    if (!M) throw new Error("no usable map");
    await dm.click("#liveGo");
    await when(dm, () => LIVE.role === "dm" && !$("#liveEnd").hidden, null, 10000);
    await hook(pia); await hook(rex);
    const jr = await Promise.all([pia.evaluate(() => liveJoin()), rex.evaluate(() => liveJoin())]);
    await when(pia, () => window.nScene > 0, null, 20000); await when(rex, () => window.nScene > 0, null, 20000);
    check("set-up: both players join the DM's table", jr[0] === true && jr[1] === true, JSON.stringify(jr));
    await pia.evaluate(() => { location.hash = "live"; }); await rex.evaluate(() => { location.hash = "live"; });
    await when(pia, () => liveVisible() && LIVEV.mapImg && window.scene && typeof scene.lit === "string");
    await when(rex, () => liveVisible() && LIVEV.mapImg && window.scene && typeof scene.lit === "string");
    const litN = p => p.evaluate(() => { const s = window.scene; return s && typeof s.lit === "string" ? fogDecode(s.lit, s.map.W * s.map.H).reduce((a, b) => a + b, 0) : -1; });
    const doorMsg = (p, id, open, map) => p.evaluate(([id, open, map]) => liveSend("dm", { t: "door", map, id, open }), [id, open, map === undefined ? M.map : map]);
    const opens = () => dm.evaluate(() => liveLightOf().open.slice().sort().join(";"));
    const nopeN = p => p.evaluate(() => nopes.length);
    /* send something that must be refused: one more "nope" arrives, and the open doors stay as they were */
    const refused = async (p, send) => {
      const n0 = await nopeN(p), o0 = await opens();
      await send();
      const got = await when(p, n => nopes.length > n, n0, 4000);
      await dm.waitForTimeout(150);
      return { got, same: (await opens()) === o0, text: got ? await p.evaluate(n => nopes[n], n0) : null };
    };
    const DOOR_NO = JSON.stringify({ t: "nope", id: "", why: "blocked", what: "door" });
    const refusals = [];
    const expectNo = async (name, p, send) => { const r = await refused(p, send); refusals.push(r.text); check(name, r.got && r.same && r.text === DOOR_NO, JSON.stringify(r)); await dm.waitForTimeout(1100); /* the rate limit fills again */ };

    // ================= 7. Players open doors =================
    await section("doors", async () => {
      const ui = await dm.evaluate(() => ({ sw: !!$("#liveDoorsOn") && !$("#liveDoorsOn").hidden, pressed: $("#liveDoorsOn") && $("#liveDoorsOn").getAttribute("aria-pressed"), name: $("#liveDoorsOn") && $("#liveDoorsOn").textContent.trim(), type: $("#liveDoorsOn") && $("#liveDoorsOn").type, on: LIVE.doors, lock: !!$("#liveDmLock"), lockName: $("#liveDmLock") && ($("#liveDmLock").textContent.trim() || $("#liveDmLock").getAttribute("aria-label")) }));
      check("doors: the DM has a switch, on by default, and a lock tool, each with a name", ui.sw && ui.pressed === "true" && !!ui.name && ui.type === "button" && ui.on !== false && ui.lock && !!ui.lockName, JSON.stringify(ui));
      await when(pia, k => window.scene && Array.isArray(scene.doors) && scene.doors.some(o => o.id === k), M.k1);
      const s0 = await Promise.all([pia.evaluate(() => window.scene.doors || null), rex.evaluate(() => window.scene.doors || null)]);
      const d1p = (s0[0] || []).find(o => o.id === M.k1);
      check("doors: the scene lists the door next to her hero, closed, with only its id, its place and open or closed", !!d1p && d1p.open === false && Object.keys(d1p).sort().join() === "id,open,x,y", JSON.stringify(s0[0]));
      check("doors: no scene lists the far door or the secret door", [s0[0] || [], s0[1] || []].every(l => !l.some(o => o.id === M.k2 || o.id === M.ks)), JSON.stringify(s0));
      const leak = await Promise.all([pia, rex].map(p => p.evaluate(() => { const s = JSON.stringify(window.scene).replace(/"locked":(true|false)/, ""); /* the movement lock's own field */ return /lock|secret/i.test(s); })));
      check("doors: nothing in a scene speaks of locks or secret doors", !leak[0] && !leak[1]);
      const btn = await pia.evaluate(() => { const b = $("#liveDoor"); return b ? { shown: !b.hidden && b.getBoundingClientRect().width > 0, text: b.textContent.trim(), type: b.type } : null; });
      check("doors: her bar has an Open door button", !!btn && btn.shown && /open door/i.test(btn.text) && btn.type === "button", JSON.stringify(btn));
      check("doors: Rex's hero stands one square further: the door is not in his reach... or it is, and then it is listed as hers is", s0[1] === null || s0[1].every(o => o.id === M.k1), JSON.stringify(s0[1]));

      // the happy path: Pia opens the door from her bar; both players see more
      const lit0 = [await litN(pia), await litN(rex)];
      await pia.click("#liveDoor");
      const opened = await when(dm, k => liveLightOf().open.includes(k), M.k1);
      check("doors: her press opens the door on the DM's map", opened, await opens());
      await when(pia, ([k, n]) => window.scene && (scene.doors || []).some(o => o.id === k && o.open === true) && fogDecode(scene.lit, scene.map.W * scene.map.H).reduce((a, b) => a + b, 0) > n, [M.k1, lit0[0]]);
      await when(rex, n => window.scene && fogDecode(scene.lit, scene.map.W * scene.map.H).reduce((a, b) => a + b, 0) > n, lit0[1]);
      const lit1 = [await litN(pia), await litN(rex)];
      check("doors: with it open she sees more, and so does Rex behind her", lit1[0] > lit0[0] && lit1[1] > lit0[1], JSON.stringify({ lit0, lit1 }));
      check("doors: her button now reads Close door", await when(pia, () => /close door/i.test($("#liveDoor").textContent)));
      const noNope = await nopeN(pia);
      check("doors: an allowed press gets no refusal", noNope === 0, String(noNope));
      await dm.waitForTimeout(1100);
      await doorMsg(pia, M.k1, false);
      check("doors: she can close it again", await when(dm, k => !liveLightOf().open.includes(k), M.k1), await opens());
      await dm.waitForTimeout(1100);

      // a tap on the door's own mark on the map does the same (the mark sits half a square from her hero's middle)
      const mk = await pia.evaluate(k => { const o = LIVEV.scene.doors.find(o => o.id === k), c = liveDoorPx(o), r = $("#liveCanvas").getBoundingClientRect(); return { x: r.left + c.x, y: r.top + c.y }; }, M.k1);
      await pia.mouse.click(mk.x, mk.y);
      check("doors: a tap on the door's mark on the map opens it too", await when(dm, k => liveLightOf().open.includes(k), M.k1), await opens());
      const tk = await pia.evaluate(() => { const t = LIVEV.scene.tokens.find(t => t.mine); return liveTokenPx(t.id); });
      await dm.waitForTimeout(1100); await pia.mouse.click(tk.x, tk.y); await dm.waitForTimeout(400);
      check("doors: a tap on the middle of her own hero leaves the door alone", await dm.evaluate(k => liveLightOf().open.includes(k), M.k1));
      await doorMsg(pia, M.k1, false); await when(dm, k => !liveLightOf().open.includes(k), M.k1); await dm.waitForTimeout(1100);
      // on a phone-sized screen the bar's new buttons fit and are big enough to press
      await pia.setViewportSize({ width: 390, height: 780 }); await pia.waitForTimeout(300);
      const ph = await pia.evaluate(() => { const r = $("#liveDoor").getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), w: innerWidth, sw: document.documentElement.scrollWidth }; });
      check("doors: on a phone the door button is on screen and at least 44 px tall", ph.l >= 0 && ph.r <= ph.w && ph.h >= 44 && ph.sw <= ph.w, JSON.stringify(ph));
      await pia.setViewportSize({ width: 1280, height: 900 }); await pia.waitForTimeout(300);
      // refusals: each is the same answer and changes nothing
      await expectNo("doors refused: a door far from her hero", pia, () => doorMsg(pia, M.k2, true));
      await expectNo("doors refused: a door that isn't on the map", pia, () => doorMsg(pia, "999,999", true));
      await expectNo("doors refused: the unfound secret door, even standing on it", pia, async () => { await dm.evaluate(s => { const P = HOST.tokens.find(t => t.name === "Pia"); window.__pia = [P.x, P.y]; P.x = s.x; P.y = s.y; tokChanged(); }, M.sec); await dm.waitForTimeout(300); await doorMsg(pia, M.ks, true); });
      const secScene = await pia.evaluate(k => (window.scene.doors || []).some(o => o.id === k), M.ks);
      check("doors: standing on the unfound secret door, her scene still doesn't list it", !secScene);
      await dm.evaluate(() => { const P = HOST.tokens.find(t => t.name === "Pia"); P.x = window.__pia[0]; P.y = window.__pia[1]; tokChanged(); });
      // someone else's hero: Rex stands at the far door, Pia doesn't
      await dm.evaluate(s => { const R = HOST.tokens.find(t => t.name === "Rex"); window.__rex = [R.x, R.y]; R.x = s.x; R.y = s.y; tokChanged(); }, M.d2);
      await when(rex, k => window.scene && (scene.doors || []).some(o => o.id === k), M.k2);
      await expectNo("doors refused: a door only someone else's hero stands at", pia, () => doorMsg(pia, M.k2, true));
      await doorMsg(rex, M.k2, true);
      check("doors: that hero's own player can open it", await when(dm, k => liveLightOf().open.includes(k), M.k2), await opens());
      await dm.waitForTimeout(1100);
      await doorMsg(rex, M.k2, false); await when(dm, k => !liveLightOf().open.includes(k), M.k2);
      await dm.evaluate(() => { const R = HOST.tokens.find(t => t.name === "Rex"); R.x = window.__rex[0]; R.y = window.__rex[1]; tokChanged(); });
      await when(pia, k => window.scene && (scene.doors || []).some(o => o.id === k && o.open === false), M.k1);

      // locked: the DM's lock tool on the map; the scene doesn't change shape, the answer is the same
      const lockUi = await dm.evaluate(d1 => {
        $("#liveDmLock").click(); const on = MAPUI.liveTool === "lock", pressed = $("#liveDmLock").getAttribute("aria-pressed");
        const cv = $("#mapCanvas"), r = cv.getBoundingClientRect(), d = currentMap, e = mapDoorEdge(d.doors.find(o => o.x === d1.x && o.y === d1.y));
        const mx = (e[0].x + e[1].x) / 2, my = (e[0].y + e[1].y) / 2;
        liveToolDown({ clientX: r.left + mx * CS * r.width / (d.W * CS), clientY: r.top + (TOP + my * CS) * r.height / (d.H * CS + TOP), pointerId: 1, target: cv });
        const locked = (liveLightOf().locked || []).slice(); $("#liveDmLock").click();
        const saved = (fogStoreRead()[HOST.key].l || {}).locked;
        return { on, pressed, locked, off: MAPUI.liveTool === null, saved, clean: liveLightSettings({ on: true, locked: ["1,2", "<b>", 7, "3,4"] }).locked };
      }, M.d1);
      check("doors: the DM's lock tool locks the door clicked, and the lock is saved with the map's lighting", lockUi.on && lockUi.pressed === "true" && lockUi.locked.join() === M.k1 && lockUi.off && (lockUi.saved || []).join() === M.k1, JSON.stringify(lockUi));
      check("doors: a bad saved list of locks is cleaned", lockUi.clean.join() === "1,2,3,4", JSON.stringify(lockUi.clean));
      await dm.waitForTimeout(400);
      const lockedScene = await pia.evaluate(k => (window.scene.doors || []).find(o => o.id === k) || null, M.k1);
      check("doors: a locked door is listed exactly like any other", !!lockedScene && Object.keys(lockedScene).sort().join() === "id,open,x,y" && lockedScene.open === false, JSON.stringify(lockedScene));
      await expectNo("doors refused: a locked door", pia, () => doorMsg(pia, M.k1, true));
      check("doors: the DM can still open a locked door", await dm.evaluate(k => { liveDoorSet(k, true); const a = liveLightOf().open.includes(k); liveDoorSet(k, false); return a && !liveLightOf().open.includes(k); }, M.k1));
      await dm.evaluate(() => { liveLightOf().locked = []; liveLightChanged(); });

      // a door on squares she can't see (the DM's fog covers both sides)
      await dm.evaluate(d1 => { const d = currentMap; window.__fog = HOST.fog.slice(); HOST.fog[d1.y * d.W + d1.x] = 0; HOST.fog[(d1.y + d1.dy) * d.W + d1.x + d1.dx] = 0; fogChanged(); }, M.d1);
      await when(pia, k => window.scene && !(scene.doors || []).some(o => o.id === k), M.k1);
      check("doors: a door on squares she can't see isn't listed", await pia.evaluate(k => !(window.scene.doors || []).some(o => o.id === k), M.k1));
      await expectNo("doors refused: a door on squares she can't see", pia, () => doorMsg(pia, M.k1, true));
      await dm.evaluate(() => { HOST.fog = window.__fog; fogChanged(); });
      await when(pia, k => window.scene && (scene.doors || []).some(o => o.id === k), M.k1);

      // bad shapes, another map
      await expectNo("doors refused: another map's id", pia, () => doorMsg(pia, M.k1, true, "gen|nope"));
      await expectNo("doors refused: a message with the wrong shapes", pia, () => pia.evaluate(k => liveSend("dm", { t: "door", map: 7, id: { k }, open: "yes" }), M.k1));
      // movement lock
      await dm.evaluate(() => { LIVE.locked = true; liveUi(); liveRefresh(); });
      await when(pia, () => window.scene && scene.locked === true && !scene.doors);
      check("doors: while movement is locked no door is listed and the button is gone", await pia.evaluate(() => !window.scene.doors && $("#liveDoor").hidden));
      await expectNo("doors refused: while movement is locked", pia, () => doorMsg(pia, M.k1, true));
      await dm.evaluate(() => { LIVE.locked = false; liveUi(); liveRefresh(); });
      // the DM's switch
      await dm.click("#liveDoorsOn");
      await when(pia, () => window.scene && scene.locked === false && !scene.doors);
      const off = await Promise.all([dm.evaluate(() => ({ on: LIVE.doors, pressed: $("#liveDoorsOn").getAttribute("aria-pressed") })), pia.evaluate(() => ({ doors: window.scene.doors, btn: $("#liveDoor").hidden }))]);
      check("doors: the switch off takes the doors out of the scene and the button off the bar", off[0].on === false && off[0].pressed === "false" && off[1].doors === undefined && off[1].btn === true, JSON.stringify(off));
      await expectNo("doors refused: the DM's switch is off", pia, () => doorMsg(pia, M.k1, true));
      await dm.click("#liveDoorsOn");
      await when(pia, k => window.scene && (scene.doors || []).some(o => o.id === k), M.k1);
      // lighting off
      await dm.evaluate(() => { liveLightOf().on = false; liveLightChanged(); });
      await when(pia, () => window.scene && scene.lit === undefined);
      check("doors: with lighting off no door is listed", await pia.evaluate(() => window.scene.doors === undefined));
      await expectNo("doors refused: lighting is off", pia, () => doorMsg(pia, M.k1, true));
      await dm.evaluate(() => { liveLightOf().on = true; liveLightChanged(); });
      await when(pia, k => window.scene && (scene.doors || []).some(o => o.id === k), M.k1);
      // Blackout
      await dm.evaluate(() => { LIVE.blackout = true; liveUi(); liveRefresh(); }); await dm.waitForTimeout(300);
      await expectNo("doors refused: during Blackout", pia, () => doorMsg(pia, M.k1, true));
      await dm.evaluate(() => { LIVE.blackout = false; liveUi(); liveRefresh(); }); await dm.waitForTimeout(400);
      // too fast: more presses than the limit allows; the door moves at most as often as the limit, and the answers are the same
      const n0 = await nopeN(pia);
      await pia.evaluate(([k, map]) => { for (let i = 0; i < 12; i++) liveSend("dm", { t: "door", map, id: k, open: i % 2 === 0 }); }, [M.k1, M.map]);
      await when(pia, n => nopes.length > n, n0, 4000); await dm.waitForTimeout(400);
      const fast = await pia.evaluate(n => nopes.slice(n), n0);
      check("doors refused: too many presses at once get the same answer (at most one a second)", fast.length >= 1 && fast.length <= 2 && fast.every(t => t === DOOR_NO), JSON.stringify(fast));
      refusals.push(...fast);
      await dm.evaluate(k => liveDoorSet(k, false), M.k1); await dm.waitForTimeout(1200);
      check("doors: every refusal a player got is the same, byte for byte", refusals.length >= 10 && new Set(refusals).size === 1 && refusals[0] === DOOR_NO, JSON.stringify([...new Set(refusals)]));
      // a hidden hero's player can't open doors (it would show where the hero is)
      await dm.evaluate(() => { HOST.tokens.find(t => t.name === "Pia").hidden = true; tokChanged(); });
      await when(pia, () => window.scene && !scene.doors);
      await expectNo("doors refused: her hero is hidden by the DM", pia, () => doorMsg(pia, M.k1, true));
      await dm.evaluate(() => { delete HOST.tokens.find(t => t.name === "Pia").hidden; tokChanged(); });
      await when(pia, k => window.scene && (scene.doors || []).some(o => o.id === k), M.k1);
      // the player's page takes only well-formed doors
      const clean = await pia.evaluate(() => { const base = JSON.parse(JSON.stringify(LIVEV.scene)); liveFire("scene", { ...JSON.parse(JSON.stringify(base)), doors: [{ id: "<img>", x: 1, y: 1, open: true }, { id: "1,2", x: "a", y: 1, open: true }, { id: "3,4", x: 3.5, y: 4, open: "yes" }, { id: "5,6", x: 99999, y: 1, open: false }, null, { id: "2,2", x: 2.5, y: 2, open: false, name: "Vault" }] }, "dm"); const got = LIVEV.scene.doors; liveFire("scene", base, "dm"); return got; });
      check("doors: the player's page keeps only well-formed doors and their known fields", Array.isArray(clean) && clean.length === 2 && clean.every(o => Object.keys(o).sort().join() === "id,open,x,y") && clean[0].open === false && clean[1].id === "2,2", JSON.stringify(clean));
    });

    // ================= 8. Drawing on the map =================
    const mapMarks = p => p.evaluate(() => LIVEV.marks.map(m => ({ id: m.id, c: m.c, p: m.p.slice(), own: !!m.own })));
    const drawMsg = (p, c, pts, map) => p.evaluate(([c, pts, map]) => liveSend("dm", { t: "draw", map, c, p: pts }), [c, pts, map === undefined ? M.map : map]);
    const DRAW_NO = JSON.stringify({ t: "nope", id: "", why: "blocked", what: "draw" });
    await section("drawing", async () => {
      const draws = () => dm.evaluate(() => LIVE_DRAWS.map(s => ({ id: s.id, owner: s.owner, c: s.c, n: s.p.length / 2 })));
      const ui = await dm.evaluate(() => ({ tool: !!$("#liveDmDraw") && $("#liveDmDraw").type === "button", clear: !!$("#liveDrawClear") && !!$("#liveDrawClear").textContent.trim(), sw: !!$("#liveDrawOn") && !$("#liveDrawOn").hidden, pressed: $("#liveDrawOn") && $("#liveDrawOn").getAttribute("aria-pressed"), on: LIVE.draw }));
      check("drawing: the DM has a Draw tool, Clear drawings, and a switch for players that is off by default", ui.tool && ui.clear && ui.sw && ui.pressed === "false" && ui.on !== true, JSON.stringify(ui));
      const pl0 = await pia.evaluate(() => ({ btn: $("#liveDraw") ? $("#liveDraw").hidden : null, flag: window.scene.draw }));
      check("drawing: with the switch off a player has no Draw button", pl0.btn === true && pl0.flag !== true, JSON.stringify(pl0));
      // where the heroes are: a few squares both can see
      const at = await dm.evaluate(() => { const P = HOST.tokens.find(t => t.name === "Pia"), R = HOST.tokens.find(t => t.name === "Rex"); return { px: P.x, py: P.y, rx: R.x, ry: R.y }; });
      const seg = [at.px * 10 + 5, at.py * 10 + 5, at.rx * 10 + 5, at.ry * 10 + 5]; /* from the middle of Pia's square to the middle of Rex's */

      // the pure rules
      const pure = await dm.evaluate(() => {
        const W = 10, H = 6, ok = (c, p) => !!liveDrawClean({ c, p }, W, H);
        const fog = new Uint8Array(W * H); for (let x = 0; x < 5; x++) for (let y = 0; y < H; y++) fog[y * W + x] = 1; /* the left half shows */
        const long = []; for (let i = 0; i < 65; i++) long.push(i, 5);
        return { good: ok(0, [5, 5, 15, 5]), dot: ok(5, [5, 5, 5, 5]), one: ok(0, [5, 5]), odd: ok(0, [5, 5, 15]), far: ok(0, [5, 5, 26, 5]), col6: ok(6, [5, 5, 15, 5]), colS: ok("red", [5, 5, 15, 5]), colF: ok(1.5, [5, 5, 15, 5]), neg: ok(0, [-1, 5, 5, 5]), off: ok(0, [5, 5, 5, 61]), frac: ok(0, [5.5, 5, 15, 5]), str: ok(0, ["5", 5, 15, 5]), many: ok(0, long), notArr: ok(0, "5,5,15,5"), nan: ok(0, [NaN, 5, 15, 5]),
          colors: LIVE_DRAW_COLORS.length, segIn: liveDrawSegOk(fog, W, H, 5, 5, 45, 5), segOut: liveDrawSegOk(fog, W, H, 45, 5, 55, 5),
          clip: liveDrawClip([5, 5, 25, 5, 45, 5, 55, 5, 75, 5], fog, W, H), clipNone: liveDrawClip([55, 5, 75, 5], fog, W, H), clipAll: liveDrawClip([5, 5, 25, 5], fog, W, H) };
      });
      check("drawing rules: a sound stroke passes; one point, an odd list, a long jump, a bad colour, points off the map, fractions, text and too many points don't",
        pure.good && pure.dot && !pure.one && !pure.odd && !pure.far && !pure.col6 && !pure.colS && !pure.colF && !pure.neg && !pure.off && !pure.frac && !pure.str && !pure.many && !pure.notArr && !pure.nan && pure.colors === 6, JSON.stringify(pure));
      check("drawing rules: a stroke is cut to the squares a viewer can see", pure.segIn && !pure.segOut && JSON.stringify(pure.clip) === "[[5,5,25,5,45,5]]" && pure.clipNone.length === 0 && JSON.stringify(pure.clipAll) === "[[5,5,25,5]]", JSON.stringify(pure));

      // the DM draws: both players get it, with a random key and no account id
      await dm.evaluate(([c, p]) => liveDrawAdd("dm", c, p, liveMapId(currentMap)), [2, seg]);
      await when(pia, () => LIVEV.marks.length === 1); await when(rex, () => LIVEV.marks.length === 1);
      const got = await Promise.all([mapMarks(pia), mapMarks(rex), pia.evaluate(() => marksIn.slice()), dm.evaluate(() => liveRulerKey("dm"))]);
      check("drawing: the DM's stroke reaches both players with its colour and points", got[0].length === 1 && got[1].length === 1 && got[0][0].c === 2 && got[0][0].p.join() === seg.join(), JSON.stringify(got.slice(0, 2)));
      const raw = JSON.parse(got[2][got[2].length - 1]);
      check("drawing: what is sent carries a random key for the drawer and nothing else about them", raw.add && raw.add[0].k === got[3] && /^[a-z0-9]{6}$/.test(raw.add[0].k) && Object.keys(raw.add[0]).sort().join() === "age,c,id,k,p", got[2].join(" "));
      // through the DM's tool: a real drag on the map
      const drag = await dm.evaluate(a => { $("#liveDmDraw").click(); const on = MAPUI.liveTool === "draw", cv = $("#mapCanvas"); cv.scrollIntoView({ block: "center" }); const r = cv.getBoundingClientRect(), d = currentMap, px = (x, y) => ({ x: r.left + (x + .5) * r.width / d.W, y: r.top + (TOP + (y + .5) * CS) * r.height / (d.H * CS + TOP) }); return { on, a: px(a.px, a.py), b: px(a.rx, a.ry), panel: !$("#liveDmDrawPanel").hidden, sw: $("#liveDmDrawPanel").querySelectorAll("[data-live-draw-c]").length }; }, at);
      const n1 = (await draws()).length;
      await dm.mouse.move(drag.a.x, drag.a.y); await dm.mouse.down(); await dm.mouse.move(drag.b.x, drag.b.y, { steps: 5 }); await dm.mouse.up();
      const d2 = await draws();
      check("drawing: the DM's Draw tool turns a drag on the map into a stroke, with a colour row of six", drag.on && drag.panel && drag.sw === 6 && d2.length === n1 + 1 && d2[d2.length - 1].owner === "dm" && d2[d2.length - 1].n >= 2, JSON.stringify({ drag, d2 }));
      await dm.evaluate(() => $("#liveDmDraw").click());
      check("drawing: the tool puts itself away when pressed again", await dm.evaluate(() => MAPUI.liveTool === null));
      await when(pia, () => LIVEV.marks.length === 2);

      // a player's stroke while the switch is off: refused, nothing relayed
      const off = await refused(pia, () => drawMsg(pia, 1, seg));
      check("drawing refused: a player's stroke while the DM's switch is off", off.got && off.text === DRAW_NO && (await draws()).length === d2.length, JSON.stringify(off));
      await dm.waitForTimeout(800);
      // the switch on: the button shows, the stroke is relayed to Rex without Pia's account id
      await dm.click("#liveDrawOn");
      await when(pia, () => window.scene && scene.draw === true && !$("#liveDraw").hidden);
      check("drawing: with the switch on players get a Draw button", await pia.evaluate(() => !$("#liveDraw").hidden && $("#liveDraw").type === "button" && !!$("#liveDraw").textContent.trim()));
      await rex.evaluate(() => { window.marksIn = []; });
      const r0 = (await mapMarks(rex)).length;
      await drawMsg(pia, 1, seg);
      await when(rex, n => LIVEV.marks.length > n, r0);
      const rel = await Promise.all([rex.evaluate(() => marksIn.join("\n")), draws(), dm.evaluate(u => liveRulerKey(u), piaId)]);
      const mine = rel[1].find(s => s.owner === piaId);
      check("drawing: with the switch on her stroke is kept by the DM's page and relayed to Rex", !!mine && mine.c === 1 && rel[0].includes('"add"'), JSON.stringify(rel[1]));
      check("drawing: what Rex is sent has her random key, never her account id or name", rel[0].includes(rel[2]) && !rel[0].includes(piaId) && !/Pia/.test(rel[0]) && rel[2] !== piaId, rel[0]);
      check("drawing: her own stroke isn't sent back to her", await pia.evaluate(k => !marksIn.some(t => t.includes(k)), rel[2]));
      await dm.waitForTimeout(800);

      // refusals with the switch on: the same answer each time, nothing kept
      const nBefore = (await draws()).length, dn = [];
      const no = async (name, send) => { const r = await refused(pia, send); dn.push(r.text); check(name, r.got && r.text === DRAW_NO && (await draws()).length === nBefore, JSON.stringify(r)); await dm.waitForTimeout(750); };
      const long = []; for (let i = 0; i < 65; i++) long.push(seg[0] + (i % 2), seg[1]);
      await no("drawing refused: too many points", () => drawMsg(pia, 1, long));
      await no("drawing refused: a jump longer than two squares", () => drawMsg(pia, 1, [seg[0], seg[1], seg[0] + 30, seg[1]]));
      await no("drawing refused: a colour that isn't in the palette", () => drawMsg(pia, 9, seg));
      await no("drawing refused: a colour as text", () => drawMsg(pia, "#ff0000", seg));
      await no("drawing refused: points off the map", () => drawMsg(pia, 1, [seg[0], seg[1], seg[0], -4]));
      await no("drawing refused: another map's id", () => drawMsg(pia, 1, seg, "gen|nope"));
      await no("drawing refused: one point only", () => drawMsg(pia, 1, [seg[0], seg[1]]));
      // a stroke onto a square its author can't see: the DM's fog covers Rex's square
      await dm.evaluate(a => { const d = currentMap; window.__fog = HOST.fog.slice(); HOST.fog[a.ry * d.W + a.rx] = 0; fogChanged(); }, at);
      await when(pia, a => window.scene && fogDecode(scene.fog, scene.map.W * scene.map.H)[a.ry * scene.map.W + a.rx] === 0, at);
      await no("drawing refused: a stroke that reaches a square its author can't see", () => drawMsg(pia, 1, seg));
      // ...and the DM's own stroke over that square reaches a player only where they can see
      await pia.evaluate(() => { window.marksIn = []; });
      const m0 = (await mapMarks(pia)).length;
      const far = [seg[0], seg[1], seg[2], seg[3], seg[2] + (seg[2] - seg[0]), seg[3] + (seg[3] - seg[1])]; /* Pia's square, the hidden one, the one beyond */
      await dm.evaluate(([p]) => liveDrawAdd("dm", 4, p, liveMapId(currentMap)), [far]);
      await dm.waitForTimeout(700);
      const cut = await pia.evaluate(([a, m0]) => { const sc = window.scene, W = sc.map.W, fog = fogDecode(sc.fog, W * sc.map.H); const news = LIVEV.marks.slice(m0); const pts = []; for (const m of news) for (let i = 0; i < m.p.length; i += 2) pts.push([m.p[i], m.p[i + 1]]);
        return { n: news.length, onHidden: pts.filter(([x, y]) => fog[Math.min(sc.map.H - 1, Math.floor(y / 10)) * W + Math.min(W - 1, Math.floor(x / 10))] !== 1).length, raw: marksIn.join("\n") }; }, [at, m0]);
      check("drawing: a stroke crossing a square she can't see reaches her only on squares she can see", cut.onHidden === 0 && !cut.raw.includes(far.join()), JSON.stringify(cut));
      await dm.evaluate(() => { HOST.fog = window.__fog; fogChanged(); });
      await when(pia, a => window.scene && fogDecode(scene.fog, scene.map.W * scene.map.H)[a.ry * scene.map.W + a.rx] === 1, at);
      // a hidden hero's player draws nothing
      await dm.evaluate(() => { HOST.tokens.find(t => t.name === "Pia").hidden = true; tokChanged(); }); await dm.waitForTimeout(300);
      const nH = (await draws()).length; const rh = await refused(pia, () => drawMsg(pia, 1, seg)); dn.push(rh.text);
      check("drawing refused: her hero is hidden by the DM", rh.got && rh.text === DRAW_NO && (await draws()).length === nH, JSON.stringify(rh));
      await dm.evaluate(() => { delete HOST.tokens.find(t => t.name === "Pia").hidden; tokChanged(); }); await dm.waitForTimeout(900);
      // too fast
      const nF = await nopeN(pia), dF = (await draws()).filter(s => s.owner === piaId).length;
      await pia.evaluate(([map, p]) => { for (let i = 0; i < 20; i++) liveSend("dm", { t: "draw", map, c: 3, p }); }, [M.map, seg]);
      await when(pia, n => nopes.length > n, nF, 4000); await dm.waitForTimeout(400);
      const fast = await pia.evaluate(n => nopes.slice(n), nF), dF2 = (await draws()).filter(s => s.owner === piaId).length;
      check("drawing refused: strokes sent too fast (the same answer, at most one a second) and only a few get through", fast.length >= 1 && fast.length <= 2 && fast.every(t => t === DRAW_NO) && dF2 - dF <= 7 && dF2 <= 8, JSON.stringify({ fast, dF, dF2 }));
      dn.push(...fast);
      check("drawing: every refusal is the same, byte for byte", dn.length >= 9 && new Set(dn).size === 1 && dn[0] === DRAW_NO && off.text === DRAW_NO, JSON.stringify([...new Set(dn)]));
      // limits: 8 a player, 60 on the table
      const caps = await dm.evaluate(([u, p]) => { const map = liveMapId(currentMap); for (let i = 0; i < 12; i++) liveDrawAdd(u, 0, p, map); const each = LIVE_DRAWS.filter(s => s.owner === u).length; for (let o = 0; o < 9; o++) for (let i = 0; i < 8; i++) liveDrawAdd("test" + o, 0, p, map); const all = LIVE_DRAWS.length; for (let i = 0; i < 30; i++) liveDrawAdd("dm", 0, p, map); return { each, all, dm: LIVE_DRAWS.filter(s => s.owner === "dm").length, total: LIVE_DRAWS.length }; }, [piaId, seg]);
      check("drawing: at most 8 strokes a player, 20 for the DM and 60 on the table", caps.each === 8 && caps.all <= 60 && caps.dm <= 20 && caps.total <= 60, JSON.stringify(caps));
      await when(rex, () => LIVEV.marks.length > 10);
      check("drawing: a player's page keeps a bounded number of marks", await rex.evaluate(() => LIVEV.marks.length <= 80));

      // nothing is saved: not in this browser's storage, the campaign, the reload snapshot or the TV's picture
      const kept = await dm.evaluate(() => { liveResumeSave(true); const ids = LIVE_DRAWS.map(s => s.id), all = []; for (let i = 0; i < localStorage.length; i++) all.push(localStorage.getItem(localStorage.key(i))); for (let i = 0; i < sessionStorage.length; i++) all.push(sessionStorage.getItem(sessionStorage.key(i)));
        const text = all.join("\n") + JSON.stringify(Store.get(Portal.linkedTrackerId())) + JSON.stringify(mapEntryNow()), snap = JSON.parse(sessionStorage.getItem("dmforge.liveResume.v1." + Portal.userId()));
        return { n: ids.length, found: ids.filter(id => text.includes(id)).length, keys: Object.keys(snap).sort().join(), draw: snap.draw, doors: snap.doors }; });
      check("drawing: no stroke is in the browser's storage, the campaign, a saved map or the reload snapshot", kept.n > 0 && kept.found === 0 && !/marks|stroke|draws/.test(kept.keys), JSON.stringify(kept));
      check("drawing: the reload snapshot holds the two switches", kept.draw === true && kept.doors === true, JSON.stringify(kept));

      // fading: 30 s, checked by ageing the strokes rather than waiting
      const fade = await dm.evaluate(() => { const ms = LIVE_DRAW_MS, a = LIVE_DRAWS[0], b = LIVE_DRAWS[LIVE_DRAWS.length - 1]; const n0 = LIVE_DRAWS.length; for (const s of LIVE_DRAWS) if (s !== b) s.at -= ms + 5; liveDrawSweep(); return { ms, n0, left: LIVE_DRAWS.length, kept: LIVE_DRAWS[0] === b, gone: !LIVE_DRAWS.includes(a) }; });
      check("drawing: a stroke is gone from the DM's page after 30 seconds", fade.ms === 30000 && fade.left === 1 && fade.kept && fade.gone, JSON.stringify(fade));
      const pf = await rex.evaluate(() => { const n0 = LIVEV.marks.length, keep = LIVEV.marks[LIVEV.marks.length - 1]; for (const m of LIVEV.marks) if (m !== keep) m.at -= LIVE_DRAW_MS + 5; liveMarksSweep(); return { n0, left: LIVEV.marks.length, kept: LIVEV.marks[0] === keep }; });
      check("drawing: and from a player's page after 30 seconds", pf.n0 > 1 && pf.left === 1 && pf.kept, JSON.stringify(pf));
      // a stroke's age travels with it: one that is 20 s old when a player is sent it lasts 10 s more there
      await dm.evaluate(([u]) => { LIVE_DRAWS[0].at = Date.now() - 20000; LIVE_SENT.delete(u); liveRefresh(); }, [rexId]);
      await when(rex, () => LIVEV.marks.some(m => Date.now() - m.at > 15000));
      const aged = await rex.evaluate(() => LIVEV.marks.map(m => Date.now() - m.at));
      check("drawing: a stroke sent late keeps its age", aged.some(a => a >= 19000 && a < 26000), JSON.stringify(aged));

      // through the player's own Draw mode: a real drag on her table
      await dm.evaluate(() => liveDrawClear()); await when(pia, () => LIVEV.marks.length === 0); await dm.waitForTimeout(1500);
      await pia.click("#liveDraw");
      const pm = await pia.evaluate(a => ({ mode: LIVEV.mode, panel: !$("#liveDrawPanel").hidden, sw: $("#liveDrawPanel").querySelectorAll("[data-live-draw-c]").length, named: [...$("#liveDrawPanel").querySelectorAll("[data-live-draw-c]")].every(b => !!b.getAttribute("aria-label")), a: liveCellPx(a.px, a.py), b: liveCellPx(a.rx, a.ry) }), at);
      await pia.evaluate(() => $("#liveDrawPanel").querySelector('[data-live-draw-c="3"]').click());
      const pan0 = await pia.evaluate(() => [LIVEV.panX, LIVEV.panY]);
      await pia.mouse.move(pm.a.x, pm.a.y); await pia.mouse.down(); await pia.mouse.move(pm.b.x, pm.b.y, { steps: 6 }); await pia.mouse.up();
      await when(dm, u => LIVE_DRAWS.some(s => s.owner === u), piaId);
      const own = await Promise.all([draws(), mapMarks(pia), pia.evaluate(() => [LIVEV.panX, LIVEV.panY])]);
      check("drawing: a player's Draw mode has a colour row with names, and a drag draws instead of moving the map", pm.mode === "draw" && pm.panel && pm.sw === 6 && pm.named && own[2].join() === pan0.join(), JSON.stringify({ pm, pan: own[2] }));
      check("drawing: her drag becomes a stroke on the DM's page in her colour, shown on her own table at once", own[0].some(s => s.owner === piaId && s.c === 3) && own[1].some(m => m.own && m.c === 3), JSON.stringify(own.slice(0, 2)));
      await when(rex, () => LIVEV.marks.length === 1);
      // Clear all
      await dm.click("#liveDrawClear");
      const cl = await Promise.all([when(pia, () => LIVEV.marks.length === 0), when(rex, () => LIVEV.marks.length === 0), draws()]);
      check("drawing: Clear drawings empties the DM's page and every player's table, their own strokes included", cl[0] && cl[1] && cl[2].length === 0, JSON.stringify(cl));
      // a player can't pose as the DM
      const fake = await rex.evaluate(() => LIVE_DM_ONLY.includes("marks"));
      check("drawing: marks can only come from the DM's page", fake && await dm.evaluate(() => LIVE_DM_ONLY.includes("marks")));
      const bad = await rex.evaluate(([map]) => { const before = LIVEV.marks.length; for (const add of [[{ id: "a", k: "kkkkkk", c: 9, p: [5, 5, 15, 5], age: 0 }], [{ id: "b", k: "kkkkkk", c: 0, p: [5, 5, 15], age: 0 }], [{ id: "c", k: "kkkkkk", c: 0, p: [5, 5, 99999, 5], age: 0 }], [{ id: {}, k: "kkkkkk", c: 0, p: [5, 5, 15, 5], age: 0 }], "x", [null]]) liveFire("marks", { t: "marks", add }, "dm"); liveFire("marks", { t: "marks", add: [{ id: "ok1", k: "kkkkkk", c: 0, p: [5, 5, 15, 5], age: 0 }] }, "someone"); const bad = LIVEV.marks.length - before; liveFire("marks", { t: "marks", add: [{ id: "ok1", k: "kkkkkk", c: 0, p: [5, 5, 15, 5], age: 0 }] }, "dm"); const good = LIVEV.marks.length - before; liveFire("marks", { t: "marks", del: ["ok1"] }, "dm"); return { bad, good, after: LIVEV.marks.length - before }; }, [M.map]);
      check("drawing: a player's page takes only well-formed marks, and only from the DM", bad.bad === 0 && bad.good === 1 && bad.after === 0, JSON.stringify(bad));
      // a phone: the Draw button and the colour row fit the screen, and a touch drags a stroke instead of panning the map
      await pia.setViewportSize({ width: 390, height: 780 }); await pia.waitForTimeout(300);
      const pd = await pia.evaluate(a => { const rs = [$("#liveDraw"), ...$("#liveDrawPanel").querySelectorAll("[data-live-draw-c]")].map(b => b.getBoundingClientRect()); const cv = $("#liveCanvas"), ev = (type, q) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true, cancelable: true, clientX: q.x, clientY: q.y, button: 0, buttons: type === "pointerup" ? 0 : 1 }));
        const p0 = liveCellPx(a.px, a.py), p1 = liveCellPx(a.rx, a.ry), pan = [LIVEV.panX, LIVEV.panY], n0 = LIVEV.marks.filter(m => m.own).length;
        ev("pointerdown", p0); ev("pointermove", { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }); ev("pointermove", p1); ev("pointerup", p1);
        return { fit: rs.every(r => r.left >= 0 && r.right <= innerWidth && r.height >= 44 && r.width >= 44), sw: document.documentElement.scrollWidth <= innerWidth, drew: LIVEV.marks.filter(m => m.own).length - n0, pan: pan.join() === [LIVEV.panX, LIVEV.panY].join() }; }, at);
      check("drawing: on a phone the Draw button and colours fit and are at least 44 px, and a finger draws without moving the map", pd.fit && pd.sw && pd.drew === 1 && pd.pan, JSON.stringify(pd));
      await pia.setViewportSize({ width: 1280, height: 900 }); await pia.waitForTimeout(300);
      await dm.evaluate(() => liveDrawClear());
      await pia.click("#liveMove");
      // the switch off again: the button goes
      await dm.click("#liveDrawOn");
      check("drawing: switching it off takes the Draw button away", await when(pia, () => window.scene && scene.draw !== true && $("#liveDraw").hidden && LIVEV.mode !== "draw"));
      await dm.click("#liveDrawOn"); await when(pia, () => window.scene && scene.draw === true);
    });

    // ================= 9. Several floors =================
    let F = null;
    await section("floors", async () => {
      // two saved maps in the campaign: the one on the table, and a lower floor
      F = await dm.evaluate(() => {
        const c = Store.get(Portal.linkedTrackerId());
        $("#mapSave").click();
        const a = c.maps.find(m => fogKey(m) === liveMapId(currentMap));
        const p = { ...readMapForm(), name: "Lower crypt", seed: "FLOORB5C" }, cap = { small: 10, medium: 16, large: 24 }[p.size], dB = generateDungeon({ ...p, rooms: Math.min(p.rooms, cap) });
        const b = { ...dB.params, id: uid("m"), saved: Date.now() }; c.maps.push(b); Store.save(c);
        const st = m => mapStairsOfEntry(m);
        return { cid: c.id, a: a && a.id, b: b.id, aName: a && a.name, sa: a ? st(a) : [], sb: st(b), bKey: fogKey(b) };
      });
      check("floors: both saved maps have stairs to link", !!F.a && F.sa.length > 0 && F.sb.length > 0, JSON.stringify(F));
      const before = await Promise.all([pia, rex].map(p => p.evaluate(() => JSON.stringify(window.scene))));
      // Build: the Floors box lists this map's stairs with a picker of the other map's stairs
      await dm.evaluate(() => { mapMode("build"); mapFloorsUi(); });
      const box = await dm.evaluate(() => { const b = $("#mapFloors"), s = b && b.querySelector("select[data-floor]"); return s ? { shown: !b.hidden, label: !!s.getAttribute("aria-label"), opts: [...s.options].map(o => o.textContent), vals: [...s.options].map(o => o.value) } : null; });
      check("floors: Build lists the saved map's stairs, each with a named picker of the other map's stairs", !!box && box.shown && box.label && box.opts.some(t => /Lower crypt/.test(t)) && box.vals[0] === "", JSON.stringify(box));
      await dm.evaluate(([b]) => { const s = $("#mapFloors").querySelector("select[data-floor]"); s.value = [...s.options].find(o => o.value.startsWith(b + "|")).value; s.dispatchEvent(new Event("change", { bubbles: true })); }, [F.b]);
      const linked = await dm.evaluate(([a, b]) => { const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a), B = c.maps.find(m => m.id === b); return { a: A.links, b: B.links, picked: $("#mapFloors").querySelector("select[data-floor]").value }; }, [F.a, F.b]);
      const la = (linked.a || [])[0], lb = (linked.b || [])[0];
      check("floors: picking one links the two stairs both ways, saved on the campaign's map entries", !!la && !!lb && la.to === F.b && lb.to === F.a && la.x === lb.tx && la.y === lb.ty && la.tx === lb.x && la.ty === lb.y && linked.picked.startsWith(F.b + "|"), JSON.stringify(linked));
      // saving the same map again keeps its links; a duplicate has none
      const keep = await dm.evaluate(([a]) => { $("#mapSave").click(); const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a); const n = c.maps.length; return { links: (A && A.links || []).length, n }; }, [F.a]);
      check("floors: saving the same map again keeps its links", keep.links === 1, JSON.stringify(keep));
      // players know nothing of the link
      await dm.evaluate(() => { mapMode("run"); liveRefresh(); }); await dm.waitForTimeout(600);
      const mid = await Promise.all([pia, rex].map(p => p.evaluate(() => JSON.stringify(window.scene))));
      check("floors: linking tells the players nothing (no link, no other map in any scene)", mid.every(s => !s.includes(F.b) && !s.includes("Lower crypt") && !/"links"|"tx"/.test(s)) && before.every(s => !s.includes("Lower crypt")), "");
      // Run: Take the party
      const run = await dm.evaluate(() => { liveUi(); const b = $("#liveFloorBox"), btn = b && b.querySelector("[data-live-floor]"); return btn ? { shown: !b.hidden, text: btn.textContent.trim(), type: btn.type } : null; });
      check("floors: Run has a named Take the party button for the linked stairs", !!run && run.shown && /Take the party (up|down)/.test(run.text) && /Lower crypt/.test(run.text) && run.type === "button", JSON.stringify(run));
      const oldKey = await dm.evaluate(() => HOST.key);
      for (const p of [pia, rex]) await p.evaluate(() => { window.nScene = 0; window.mapVer0 = LIVEV.mapVer; });
      await dm.evaluate(() => $("#liveFloorBox").querySelector("[data-live-floor]").click());
      await when(dm, k => currentMap && liveMapId(currentMap) === k && MAPMODE.m === "run", F.bKey);
      const moved = await dm.evaluate(([oldKey, lk]) => { const d = currentMap, P = HOST.tokens.filter(t => t.kind === "pc"); const old = fogStoreRead()[oldKey];
        return { name: d.params.name, live: LIVE.role === "dm" && liveHostCurrent(), liveMap: LIVE.mapId === liveMapId(d), heroes: P.map(t => [t.name, t.x, t.y]), near: P.every(t => Math.max(Math.abs(t.x - lk.tx), Math.abs(t.y - lk.ty)) <= 3), floor: P.every(t => d.grid[t.y * d.W + t.x] > 0), apart: new Set(P.map(t => t.x + "," + t.y)).size === P.length, oldHas: (old && old.k || []).filter(t => t.kind === "pc").length, shown: HOST.fog[lk.ty * d.W + lk.tx] === 1 }; }, [oldKey, la]);
      check("floors: Take the party opens the linked map in Run with the table still live", moved.name === "Lower crypt" && moved.live && moved.liveMap, JSON.stringify(moved));
      check("floors: the heroes' tokens stand by the linked stairs, each on its own floor square, and are gone from the old map", moved.heroes.length === 2 && moved.near && moved.floor && moved.apart && moved.oldHas === 0 && moved.shown, JSON.stringify(moved));
      const follow = await Promise.all([pia, rex].map(p => when(p, k => window.scene && scene.map.id === k && LIVEV.mapImgId === k && LIVEV.mapVer > window.mapVer0 && scene.tokens.filter(t => t.kind === "pc").length === 2, F.bKey, 15000)));
      const after = await Promise.all([pia, rex].map(p => p.evaluate(() => ({ name: window.scene.map.name, mine: window.scene.tokens.filter(t => t.mine).map(t => [t.x, t.y]), text: JSON.stringify(window.scene) }))));
      check("floors: both players' tables follow to the new map, with its picture and their heroes on it", follow[0] && follow[1] && after.every(s => s.name === "Lower crypt" && s.mine.length === 1), JSON.stringify(after.map(s => [s.name, s.mine])));
      check("floors: their heroes are where the DM's page put them", after[0].mine[0].join() === moved.heroes.find(h => h[0] === "Pia").slice(1).join() && after[1].mine[0].join() === moved.heroes.find(h => h[0] === "Rex").slice(1).join(), JSON.stringify([after.map(s => s.mine), moved.heroes]));
      check("floors: after the move the scenes still hold no link data", after.every(s => !s.text.includes(F.a) && !/"links"|"tx"/.test(s.text) && !s.text.includes(F.aName && F.aName !== "Lower crypt" ? '"' + F.aName + '"' : "\u0000")), "");
      // and back up
      const back = await dm.evaluate(() => { liveUi(); const btn = $("#liveFloorBox").querySelector("[data-live-floor]"); const t = btn ? btn.textContent.trim() : ""; if (btn) btn.click(); return t; });
      await when(dm, k => currentMap && liveMapId(currentMap) === k, M.map);
      const home = await dm.evaluate(([lk]) => { const d = currentMap, P = HOST.tokens.filter(t => t.kind === "pc"); return { n: P.length, near: P.every(t => Math.max(Math.abs(t.x - lk.x), Math.abs(t.y - lk.y)) <= 3), ids: P.map(t => t.id).length === new Set(P.map(t => t.id)).size }; }, [la]);
      check("floors: the linked stairs on the other map take the party back", /Take the party/.test(back) && home.n === 2 && home.near && home.ids, JSON.stringify({ back, home }));
      await Promise.all([pia, rex].map(p => when(p, k => window.scene && scene.map.id === k && LIVEV.mapImgId === k, M.map, 15000)));
      check("floors: the players follow back", await pia.evaluate(k => window.scene.map.id === k, M.map));

      // care: bad shapes are ignored, a duplicate has no links, a renamed map keeps them, a deleted map's links go
      const care = await dm.evaluate(([a, b]) => {
        const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a), B = c.maps.find(m => m.id === b), good = A.links.slice();
        A.links = [...good, null, "x", { x: 1 }, { x: -3, y: 2, to: b, tx: 1, ty: 1 }, { x: good[0].x, y: good[0].y, to: "m-gone", tx: 1, ty: 1 }, { x: good[0].x, y: good[0].y, to: a, tx: good[0].x, ty: good[0].y }];
        const read = mapLinksOf(c, A).length; mapLinksPrune(c); const pruned = A.links.length;
        B.name = "Deep crypt"; const renamed = mapLinksOf(c, A).length;
        A.links = "nonsense"; const junk = mapLinksOf(c, A).length; A.links = good;
        return { read, pruned, renamed, junk };
      }, [F.a, F.b]);
      check("floors: malformed links, links to a missing map and links to itself are ignored and pruned; a rename keeps the link", care.read === 1 && care.pruned === 1 && care.renamed === 1 && care.junk === 0, JSON.stringify(care));
      await dm.waitForTimeout(900); /* the campaign save */
    });

    // ---- the switches, the door locks and the floor links survive the DM's reload (the stage 5A resume)
    await section("resume", async () => {
      await dm.evaluate(k => { liveLightOf().locked = [k]; liveLightChanged(); }, M.k1);
      await dm.click("#liveDoorsOn"); /* off */
      await when(pia, () => window.scene && !scene.doors);
      const pre = await dm.evaluate(() => { liveDrawAdd("dm", 0, [5, 5, 15, 5], liveMapId(currentMap)); liveResumeSave(true); const s = JSON.parse(sessionStorage.getItem("dmforge.liveResume.v1." + Portal.userId()) || "null"); return { sid: LIVE.sid, doors: s && s.doors, draw: s && s.draw, on: [LIVE.doors, LIVE.draw], text: JSON.stringify(s) }; });
      check("resume: both switches are in the reload snapshot, and no stroke is", pre.doors === false && pre.draw === true && pre.on[0] === false && pre.on[1] === true && !/"p":\[/.test(pre.text), JSON.stringify(pre));
      check("resume: a snapshot from before this stage means doors on and drawing off", await dm.evaluate(() => { const k = [LIVE.doors, LIVE.draw], r = []; for (const v of [undefined, "no", 0, true]) { liveResumeApply({ doors: v, draw: v === true ? "yes" : v }); r.push(LIVE.doors === true && LIVE.draw === false); } liveResumeApply({ doors: false, draw: true }); r.push(LIVE.doors === false && LIVE.draw === true); LIVE.doors = k[0]; LIVE.draw = k[1]; return r.every(Boolean); }));
      await dm.waitForTimeout(1500); /* campaign saves are written 600 ms after a change */
      for (const p of [pia, rex]) await p.evaluate(() => { window.nScene = 0; window.scene = null; });
      await dm.reload(); await ready(dm);
      await when(dm, () => typeof LIVE !== "undefined" && LIVE.role === "dm" && LIVE.sid, null, 40000);
      await owners(); await dm.evaluate(() => liveRefresh());
      await dm.waitForTimeout(400);
      const post = await dm.evaluate(([a, b, k]) => { const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a), B = c.maps.find(m => m.id === b);
        return { role: LIVE.role, sid: LIVE.sid, doors: LIVE.doors, draw: LIVE.draw, dp: $("#liveDoorsOn").getAttribute("aria-pressed"), wp: $("#liveDrawOn").getAttribute("aria-pressed"), strokes: LIVE_DRAWS.length, locked: (liveLightOf().locked || []).join(), la: mapLinksOf(c, A).length, lb: mapLinksOf(c, B).length, floor: !!$("#liveFloorBox").querySelector("[data-live-floor]") }; }, [F && F.a, F && F.b, M.k1]);
      check("resume: after the DM's reload the table is live again with doors still off and drawing still on, and no strokes", post.role === "dm" && post.sid !== pre.sid && post.doors === false && post.draw === true && post.dp === "false" && post.wp === "true" && post.strokes === 0, JSON.stringify(post));
      check("resume: the door lock and the floor link are still there after the reload", post.locked === M.k1 && post.la === 1 && post.lb === 1 && post.floor, JSON.stringify(post));
      const backIn = await Promise.all([pia, rex].map(p => when(p, sid => LIVE.sid === sid && LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open" && window.scene && scene.draw === true, post.sid, 60000)));
      check("resume: the players rejoin by themselves and drawing is still allowed, doors still not", backIn[0] && backIn[1] && await pia.evaluate(() => !window.scene.doors), JSON.stringify(backIn));

      // deleting a linked map (the card in Your maps) cleans the link on the other map
      const del = await dm.evaluate(async ([a, b]) => {
        mapMode("list"); const i = MAPMODE.lib.findIndex(x => x.m.id === b), btn = document.querySelector(`#mapLibGrid [data-mapdel="${i}"]`); if (!btn) return { err: "no delete button" };
        btn.click(); await new Promise(r => setTimeout(r, 50)); $("#modalYes").click(); await new Promise(r => setTimeout(r, 100));
        const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a);
        const dupBtn = document.querySelector(`#mapLibGrid [data-mapdup="${MAPMODE.lib.findIndex(x => x.m.id === a)}"]`);
        return { gone: !c.maps.some(m => m.id === b), links: (A.links || []).length, read: mapLinksOf(c, A).length, dup: !!dupBtn };
      }, [F && F.a, F && F.b]);
      check("floors: deleting a linked map removes the link from the map it was linked to", del.gone && del.links === 0 && del.read === 0, JSON.stringify(del));
      const tidy = await dm.evaluate(() => { mapMode("run"); liveUi(); mapMode("build"); mapFloorsUi(); const s = $("#mapFloors").querySelector("select[data-floor]"); mapMode("run"); return { floor: !!$("#liveFloorBox").querySelector("[data-live-floor]"), hidden: $("#liveFloorBox").hidden, pick: s ? s.value : null }; });
      check("floors: with the link gone Run offers no Take the party and Build shows the stairs as not linked", !tidy.floor && tidy.hidden && (tidy.pick === "" || tidy.pick === null), JSON.stringify(tidy));
      const dup = await dm.evaluate(([a]) => { const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a); A.links = [{ x: 1, y: 1, to: "m-x", tx: 2, ty: 2 }]; mapMode("list"); const i = MAPMODE.lib.findIndex(x => x.m.id === a); document.querySelector(`#mapLibGrid [data-mapdup="${i}"]`).click(); const copy = Store.get(c.id).maps.find(m => /copy$/.test(m.name || "")); const r = { copy: !!copy, links: copy ? copy.links : "none" }; A.links = []; mapMode("run"); return r; }, [F && F.a]);
      check("floors: a duplicated map starts with no links", dup.copy && dup.links === undefined, JSON.stringify(dup));
      // a drawn map: its stairs are found, its saved entry is the map on screen, and saving it again keeps one entry and its links
      const dr = await dm.evaluate(([a]) => {
        const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a), sa = mapStairsOfEntry(A)[0];
        mapMode("build"); medOpen(drawnFromGen(currentMap)); const id = currentMap.id, n0 = c.maps.length;
        $("#mapSave").click(); const c1 = Store.get(c.id), E = c1.maps.find(m => m.kind === "drawn"), st = E ? mapStairsOfEntry(E) : [], n1 = c1.maps.length;
        if (!E || !st.length) return { err: "no drawn entry or stairs", n0, n1 };
        mapFloorsUi(); const pick = !!$("#mapFloors").querySelector("select[data-floor]");
        mapLinkSet(c1, E, st[0].x, st[0].y, c1.maps.find(m => m.id === a), sa.x, sa.y);
        $("#mapSave").click(); const c2 = Store.get(c.id), E2 = c2.maps.find(m => m.kind === "drawn");
        const r = { sameId: E.id === id, added: n1 - n0, again: c2.maps.length - n1, links: mapLinksOf(c2, E2).length, back: mapLinksOf(c2, c2.maps.find(m => m.id === a)).length, pick, hand: mapStairsOfEntry({ kind: "drawn", W: 10, H: 10, icons: [{ m: "up", x: 3, y: 3 }, { m: "down", x: 30, y: 3 }, { m: "chest", x: 1, y: 1 }, null], rooms: "x" }).length, img: mapStairsOfEntry({ kind: "image", icons: [{ m: "up", x: 1, y: 1 }] }).length };
        c2.maps = c2.maps.filter(m => m !== E2); mapLinksPrune(c2); Store.save(c2);
        return r;
      }, [F && F.a]);
      check("floors: a drawn map's stairs can be linked, and saving it again updates its one entry and keeps the link", !dr.err && dr.sameId && dr.added === 1 && dr.again === 0 && dr.links === 1 && dr.back === 1 && dr.pick, JSON.stringify(dr));
      check("floors: only up and down stairs on the map count; an imported picture has none", dr.hand === 1 && dr.img === 0, JSON.stringify(dr));
    });

    check("no page errors", errs.length === 0, errs.join(" | "));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} FAILED` : "\nAll live table stage 5C checks passed"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

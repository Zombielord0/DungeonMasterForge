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
    // ================= a pinch on the DM's map does none of the things a tap does (review of the zoom work) =================
    await section("pinch", async () => {
      const J = JSON.stringify, cdp = await dmCtx.newCDPSession(dm); await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
      const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map((t, i) => ({ x: Math.round(t[0]), y: Math.round(t[1]), id: i })) });
      /* the first finger lands on (x, y); a second lands beside it a moment later and they spread */
      const pinchAt = async (x, y) => { await touch("touchStart", [[x, y]]); await dm.waitForTimeout(30); await touch("touchStart", [[x, y], [x + 70, y + 12]]); await dm.waitForTimeout(30); for (let i = 1; i <= 5; i++) { await touch("touchMove", [[x - i * 4, y], [x + 70 + i * 14, y + 12]]); await dm.waitForTimeout(25); } await touch("touchEnd", [[x - 20, y]]); await dm.waitForTimeout(20); await touch("touchEnd", []); await dm.waitForTimeout(500); };
      const tapAt = async (x, y) => { await touch("touchStart", [[x, y]]); await dm.waitForTimeout(40); await touch("touchEnd", []); await dm.waitForTimeout(350); };
      /* one finger pressed on a square and dragged a few squares along, still down */
      const dragFrom = async (x, y) => { await touch("touchStart", [[x, y]]); await dm.waitForTimeout(30); for (let i = 1; i <= 5; i++) { await touch("touchMove", [[x + i * 9, y + i * 3]]); await dm.waitForTimeout(25); } };
      const second = async (x, y) => { await touch("touchStart", [[x + 45, y + 15], [x + 130, y + 40]]); await dm.waitForTimeout(60); };
      const lift = async () => { await touch("touchEnd", []); await dm.waitForTimeout(300); };
      const pt = (x, y) => dm.evaluate(([x, y]) => { mapZoom(1); const cv = $("#mapCanvas"), d = currentMap, w = $("#mapWrap"), fx = (x + .5) * CS / (d.W * CS), fy = (TOP + (y + .5) * CS) / (d.H * CS + TOP); const r0 = cv.getBoundingClientRect(), wr = w.getBoundingClientRect(); w.scrollLeft += r0.left + fx * r0.width - (wr.left + wr.width / 2); w.scrollTop += r0.top + fy * r0.height - (wr.top + wr.height / 2); const r = cv.getBoundingClientRect(); return [r.left + fx * r.width, r.top + fy * r.height]; }, [x, y]);
      await dm.evaluate(() => { mapMode("run"); liveToolSet(null); window.dmSent = []; const s0 = window.dmSend0 = RTCDataChannel.prototype.send; RTCDataChannel.prototype.send = function (...a) { try { window.dmSent.push(JSON.parse(a[0]).t); } catch { window.dmSent.push("?"); } return s0.apply(this, a); }; });
      await dm.waitForTimeout(600);
      const sent = () => dm.evaluate(() => window.dmSent.splice(0).filter(t => !["hb", "ping", "pong"].includes(t)));
      const z = () => dm.evaluate(() => MAPUI.zoom);
      // Doors
      await dm.evaluate(() => liveToolSet("door")); let [x, y] = await pt(M.d2.x, M.d2.y); await sent();
      const o0 = await opens(); await pinchAt(x, y); const o1 = await opens(), s1 = await sent(), z1 = await z();
      check("pinch: starting on a door with Doors on zooms the map and leaves the door as it was, with nothing sent to players", z1 > 1.2 && o1 === o0 && !s1.some(t => ["scene", "patch", "look", "marks"].includes(t)), J([z1, o0, o1, s1]));
      [x, y] = await pt(M.d2.x, M.d2.y); await tapAt(x, y); const o2 = await opens();
      check("pinch: a plain tap on the door still opens or closes it", o2 !== o0, J([o0, o2]));
      [x, y] = await pt(M.d2.x, M.d2.y); await tapAt(x, y); await dm.waitForTimeout(300);
      // Place torch
      const lights = () => dm.evaluate(() => liveLightOf().lights.map(l => l.x + "," + l.y).join(";"));
      const free = await dm.evaluate(() => { const d = currentMap; for (let y = 2; y < d.H - 2; y++) for (let x = 2; x < d.W - 2; x++) if (d.grid[y * d.W + x] > 0 && !HOST.tokens.some(t => Math.abs(t.x - x) < 3 && Math.abs(t.y - y) < 3) && !liveLightOf().lights.some(l => l.x === x && l.y === y)) return [x, y]; return null; });
      await dm.evaluate(() => liveToolSet("light")); [x, y] = await pt(free[0], free[1]);
      const l0 = await lights(); await pinchAt(x, y); const l1 = await lights();
      check("pinch: with Place torch on it places and removes no torch", l1 === l0 && (await z()) > 1.2, J([l0, l1]));
      [x, y] = await pt(free[0], free[1]); await tapAt(x, y); const l2 = await lights();
      check("pinch: a plain tap still places a torch on the square", l2 !== l0 && l2.split(";").includes(free.join()), J([l0, l2, free]));
      [x, y] = await pt(free[0], free[1]); await tapAt(x, y);
      // Bring everyone here
      const P = await dm.evaluate(() => { const t = HOST.tokens.find(t => t.name === "Pia"); return [t.x, t.y]; });
      await dm.evaluate(() => liveToolSet("bring")); [x, y] = await pt(P[0], P[1]); await sent();
      await pinchAt(x, y); const b1 = await sent(), tool1 = await dm.evaluate(() => MAPUI.liveTool);
      check("pinch: with Bring everyone here on no player's view is moved, and the tool stays ready", !b1.includes("look") && tool1 === "bring" && (await z()) > 1.2, J([b1, tool1]));
      [x, y] = await pt(P[0], P[1]); await tapAt(x, y); const b2 = await sent(), tool2 = await dm.evaluate(() => MAPUI.liveTool || null);
      check("pinch: a plain tap still brings everyone there and puts the tool away", b2.includes("look") && tool2 === null, J([b2, tool2]));
      // Measure, Area and Draw: begun by one finger, taken back when a second lands
      await dm.evaluate(() => liveToolSet("measure")); [x, y] = await pt(free[0], free[1]); await dragFrom(x, y);
      const r1 = await dm.evaluate(() => !!LIVE_DM_RULER); await second(x, y); const r2 = await dm.evaluate(() => !!LIVE_DM_RULER); await lift();
      check("pinch: a ruler one finger began is put away when a second finger lands", r1 && !r2 && !(await dm.evaluate(() => !!LIVE_DM_RULER)), J([r1, r2]));
      await dm.evaluate(() => liveToolSet("area")); [x, y] = await pt(free[0], free[1]); const a0 = await dm.evaluate(() => LIVE_AREAS.length); await dragFrom(x, y);
      const a1 = await dm.evaluate(() => !!LIVE_DM_AREA); await second(x, y); const a2 = await dm.evaluate(() => !!LIVE_DM_AREA); await lift();
      check("pinch: a spell area one finger began is dropped, and none is placed", a1 && !a2 && (await dm.evaluate(() => LIVE_AREAS.length)) === a0, J([a1, a2, a0]));
      await dm.evaluate(() => liveToolSet("draw")); [x, y] = await pt(free[0], free[1]); const d0 = await dm.evaluate(() => LIVE_DRAWS.length); await sent(); await dragFrom(x, y);
      const w1 = await dm.evaluate(() => !!LIVE_DM_STROKE); await second(x, y); const w2 = await dm.evaluate(() => !!LIVE_DM_STROKE); await lift(); const ds = await sent();
      check("pinch: a drawing one finger began is dropped: nothing is kept and nothing is sent", w1 && !w2 && (await dm.evaluate(() => LIVE_DRAWS.length)) === d0 && !ds.includes("marks"), J([w1, w2, d0, ds]));
      await dm.evaluate(() => { liveToolSet(null); mapZoom(1); RTCDataChannel.prototype.send = window.dmSend0; });
      await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false }); await dm.waitForTimeout(300);
    });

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

    // ================= review fixes (2026-12-22) =================
    await section("review", async () => {
      const toasts = () => dm.evaluate(() => { window.toastLog = window.toastLog || []; if (!window.toastHooked) { window.toastHooked = true; const t0 = toast; window.toast = (m, ...r) => { toastLog.push(String(m)); return t0(m, ...r); }; } toastLog.length = 0; });
      // back on the first map, in Run, with the heroes on it and drawing allowed
      await dm.evaluate(async a => { const c = Store.get(Portal.linkedTrackerId()); await mapOpenSaved(c.maps.find(m => m.id === a), c.id); mapMode("run"); LIVE.draw = true; liveUi(); liveRefresh(); }, F.a);
      const onA = await when(pia, k => window.scene && scene.map.id === k && scene.draw === true && scene.tokens.some(t => t.mine), M.map, 15000);
      check("review: the first map is open again with the heroes on it", onA, await pia.evaluate(() => JSON.stringify(window.scene && { id: scene.map.id, draw: scene.draw, n: scene.tokens.length })));
      const sq = await pia.evaluate(() => { const t = scene.tokens.find(t => t.mine); return [t.x * 10, t.y * 10]; });
      const line = dy => [sq[0] + 2, sq[1] + dy, sq[0] + 8, sq[1] + dy];
      const own = () => pia.evaluate(() => LIVEV.marks.filter(s => s.own).map(s => ({ n: s.n || "", pend: s.pend, p: s.p.join() })));
      await pia.evaluate(() => { LIVEV.marks = []; window.marksIn = []; }); await rex.evaluate(() => { window.marksIn = []; });

      // ---- 4. only the refused stroke goes; an accepted one is acknowledged to its author
      await pia.evaluate(p => { LIVEV.drawRate = null; liveStrokeSend({ c: 1, p }); }, line(2));
      const kept = await when(dm, ([u, p]) => LIVE_DRAWS.some(s => s.owner === u && s.p.join() === p), [piaId, line(2).join()], 4000);
      await dm.evaluate(() => { LIVE.draw = false; }); /* the DM's page now refuses, and her page doesn't know yet */
      const n0 = await nopeN(pia);
      /* (her page is made to think drawing is still on, whatever scene arrived in between) */
      const o2n = await pia.evaluate(p => { LIVEV.drawRate = null; LIVEV.scene.draw = true; liveStrokeSend({ c: 2, p }); const m = LIVEV.marks.filter(s => s.own).pop(); return m && m.p.join() === p.join() ? { n: m.n || "", pend: m.pend } : null; }, line(5));
      const gotNo = await when(pia, n => nopes.length > n, n0, 4000); await pia.waitForTimeout(150);
      const o2 = await own(), noText = await pia.evaluate(n => nopes[n], n0);
      check("review 4: a refused stroke takes only itself off her screen; the accepted one from a moment ago stays", gotNo && o2.some(s => s.p === line(2).join()) && !o2.some(s => s.p === line(5).join()), JSON.stringify({ o2, noText }));
      const ack = await when(pia, () => LIVEV.marks.some(s => s.own && s.pend === false), null, 3000);
      const o1 = await own();
      check("review 4: an accepted stroke is acknowledged to its author by the id she sent", kept && ack && o1.length === 1 && !o1[0].pend && /^[a-z0-9]{4,8}$/.test(o1[0].n) && await pia.evaluate(n => marksIn.includes(JSON.stringify({ t: "marks", ok: [n] })), o1[0].n), JSON.stringify(o1));
      check("review 4: the acknowledgement goes to nobody else", await rex.evaluate(() => !marksIn.some(t => t.includes('"ok"'))));
      check("review 4: her refusal carries the id she sent and is otherwise the one blocked answer", !!o2n && noText === JSON.stringify({ t: "nope", id: "", why: "blocked", what: "draw", n: o2n.n }), JSON.stringify({ o2n, noText }));
      // the same id under two different reasons: the same bytes. An id that isn't a short [a-z0-9] string is never echoed
      const raw = (extra, c = 1, p = line(7)) => pia.evaluate(([map, c, p, extra]) => liveSend("dm", { t: "draw", map, c, p, ...extra }), [M.map, c, p, extra]);
      await dm.waitForTimeout(750); const ra = await refused(pia, () => raw({ n: "abc123" })); /* the switch is off */
      await dm.evaluate(() => { LIVE.draw = true; liveRefresh(); }); await dm.waitForTimeout(750);
      const rb = await refused(pia, () => raw({ n: "abc123" }, 9)); /* a colour that isn't in the palette */
      await dm.waitForTimeout(750); const rc = await refused(pia, () => raw({ n: "abc123" }, 1, [sq[0] + 5, sq[1] + 5, sq[0] + 5, -4])); /* off the map */
      check("review 4: with the same id, refusals for different reasons are the same, byte for byte", ra.got && rb.got && rc.got && ra.text === rb.text && rb.text === rc.text && ra.text === JSON.stringify({ t: "nope", id: "", why: "blocked", what: "draw", n: "abc123" }), JSON.stringify([ra.text, rb.text, rc.text]));
      const bad = [];
      for (const n of ["<img src=x>", "ABC", "a".repeat(9), 7, { a: 1 }, ""]) { await dm.waitForTimeout(750); bad.push((await refused(pia, () => raw({ n }, 9))).text); }
      check("review 4: an id that isn't a short lower-case code is never sent back", bad.length === 6 && bad.every(t => t === DRAW_NO), JSON.stringify(bad));
      // refused silently (too fast, the one answer a second already sent): her stroke waits, then goes by itself
      await dm.waitForTimeout(1500); await when(pia, () => window.scene && scene.draw === true);
      const nA = (await own()).length;
      await pia.evaluate(([map, p, q]) => { for (let i = 0; i < 20; i++) liveSend("dm", { t: "draw", map, c: 9, p: q }); LIVEV.drawRate = null; LIVEV.scene.draw = true; liveStrokeSend({ c: 3, p }); }, [M.map, line(8), line(7)]);
      await pia.waitForTimeout(700);
      const s1 = await own(), on1 = await dm.evaluate(([u, p]) => LIVE_DRAWS.some(s => s.owner === u && s.p.join() === p), [piaId, line(8).join()]);
      check("review 4: a stroke the DM's page dropped without an answer is still waiting on her screen, not shown as sent", !on1 && s1.some(s => s.p === line(8).join() && s.pend === true) && s1.some(s => s.p === line(2).join() && s.pend === false), JSON.stringify({ on1, s1 }));
      await pia.waitForTimeout(3000);
      const s2 = await own();
      check("review 4: it goes by itself after a couple of seconds; the acknowledged stroke stays", !s2.some(s => s.p === line(8).join()) && s2.some(s => s.p === line(2).join()) && s2.length === nA, JSON.stringify(s2));
      await dm.evaluate(() => liveDrawClear());

      // ---- 2. a generated map's stairs depend on its level and party
      const G = await dm.evaluate(() => {
        const base = { ...readMapForm(), theme: "crypt", size: "medium", rooms: 10, party: 4, style: "parchment" };
        const st = p => generateDungeon({ ...p }).rooms.flatMap(o => (o.icons || []).filter(i => i.m === "up" || i.m === "down").map(i => ({ x: i.x, y: i.y, dir: i.m, room: o.num })));
        let x = null, v = null;
        for (let i = 0; i < 400 && !(x && v); i++) {
          const p3 = { ...base, name: "Upper halls", seed: "REVL" + i, level: 3 }, a = st(p3), b = st({ ...p3, level: 9 });
          const up3 = a.find(s => s.dir === "up"), up9 = b.find(s => s.dir === "up"), dn3 = a.find(s => s.dir === "down"), dn9 = b.find(s => s.dir === "down");
          if (!x && up3 && up9 && dn3 && !dn9 && (up3.x !== up9.x || up3.y !== up9.y)) x = { p: p3, up3, up9, dn3 };
          else if (!v && up3 && dn3) v = { p: { ...p3, name: "Vault" }, up: up3, dn: dn3 };
        }
        if (!x || !v) return { err: "no seeds", x: !!x, v: !!v };
        const c = Store.get(Portal.linkedTrackerId()), X = { ...x.p, id: uid("m"), saved: Date.now() }, V = { ...v.p, id: uid("m"), saved: Date.now() };
        c.maps.push(X, V); Store.save(c);
        const lv3 = mapStairsOfEntry(X).map(s => s.x + "," + s.y + s.dir).sort().join(";"), lv9 = mapStairsOfEntry({ ...X, level: 9 }).map(s => s.x + "," + s.y + s.dir).sort().join(";");
        const want3 = st(x.p).map(s => s.x + "," + s.y + s.dir).sort().join(";"), want9 = st({ ...x.p, level: 9 }).map(s => s.x + "," + s.y + s.dir).sort().join(";");
        mapLinkSet(c, X, x.up3.x, x.up3.y, V, v.up.x, v.up.y); mapLinkSet(c, X, x.dn3.x, x.dn3.y, V, v.dn.x, v.dn.y);
        return { x: X.id, v: V.id, up3: x.up3, up9: x.up9, dn3: x.dn3, vup: v.up, vdn: v.dn, lv3, lv9, want3, want9, links: [(X.links || []).length, (V.links || []).length] };
      });
      check("review 2: two saved maps that differ only in level each have their own stairs", !G.err && G.lv3 === G.want3 && G.lv9 === G.want9 && G.lv3 !== G.lv9 && G.links.join() === "2,2", JSON.stringify(G));
      await toasts();
      const lvl = async fresh => dm.evaluate(async ([g, fresh]) => {
        const cid = Portal.linkedTrackerId(); let c = Store.get(cid);
        if (fresh) MAP_STAIR_CACHE.clear();
        const X = c.maps.find(m => m.id === g.x), V = c.maps.find(m => m.id === g.v);
        return { level: X.level, x: JSON.stringify(X.links || []), v: JSON.stringify(V.links || []), rx: mapLinksOf(c, X).map(l => [l.x, l.y, l.to, l.tx, l.ty].join()), rv: mapLinksOf(c, V).map(l => [l.x, l.y, l.to, l.tx, l.ty].join()), n: c.maps.filter(m => m.name === "Upper halls").length };
      }, [G, fresh]);
      await dm.evaluate(async g => { const cid = Portal.linkedTrackerId(), c = Store.get(cid); mapMode("build"); await mapOpenSaved(c.maps.find(m => m.id === g.x), cid); $("#mapLevel").value = "9"; $("#mapLevel").dispatchEvent(new Event("change", { bubbles: true })); $("#mapSave").click(); }, G);
      const L1 = await lvl(false), told = await dm.evaluate(() => toastLog.slice());
      const wantX = [G.up9.x, G.up9.y, G.v, G.vup.x, G.vup.y].join(), wantV = [G.vup.x, G.vup.y, G.x, G.up9.x, G.up9.y].join();
      check("review 2: saving a linked map again at another level updates its one entry", L1.level === 9 && L1.n === 1, JSON.stringify(L1));
      check("review 2: the link follows its staircase to where it is now, and the way back on the other map follows too", L1.rx.join(";") === wantX && L1.rv.join(";") === wantV, JSON.stringify({ L1, wantX, wantV }));
      check("review 2: a staircase that is gone loses its link at both ends, and the DM is told which map", JSON.parse(L1.x).length === 1 && JSON.parse(L1.v).length === 1 && told.some(t => /stairs moved/i.test(t) && /Vault/.test(t)), JSON.stringify({ L1, told }));
      const L2 = await lvl(true);
      check("review 2: a fresh page reads the same links (nothing rests on what was remembered)", L2.x === L1.x && L2.v === L1.v && L2.rx.join(";") === wantX && L2.rv.join(";") === wantV, JSON.stringify(L2));

      // ---- 3. a duplicate of a linked map is its own entry
      const D = await dm.evaluate(async g => {
        const cid = Portal.linkedTrackerId(); let c = Store.get(cid);
        mapMode("list"); const i = MAPMODE.lib.findIndex(x => x.m.id === g.x); document.querySelector(`#mapLibGrid [data-mapdup="${i}"]`).click();
        c = Store.get(cid); const copy = c.maps.find(m => m.name === "Upper halls copy"), X = c.maps.find(m => m.id === g.x), V = c.maps.find(m => m.id === g.v); if (!copy) return { err: "no copy" };
        const x0 = JSON.stringify(X.links);
        await mapOpenSaved(copy, cid); mapMode("build"); mapFloorsUi();
        const e1 = mapEntryFor(c, currentMap), sel = $("#mapFloors").querySelector(`select[data-floor="${g.up9.x},${g.up9.y}"]`), shown = sel ? sel.value : null;
        if (sel) { sel.value = `${g.v}|${g.vdn.x}|${g.vdn.y}`; sel.dispatchEvent(new Event("change", { bubbles: true })); }
        mapMode("run"); liveFloorUi(); const run = [...$("#liveFloorBox").querySelectorAll("[data-live-floor]")].map(b => b.textContent);
        const r = { opened: e1 && e1.id === copy.id, shown, copy: JSON.stringify(copy.links || []), xSame: JSON.stringify(X.links) === x0, vdn: (V.links || []).some(l => l.to === copy.id && l.x === g.vdn.x && l.y === g.vdn.y), run };
        await mapOpenSaved(X, cid); r.back = mapEntryFor(c, currentMap).id === X.id; mapMode("build"); mapFloorsUi(); const s2 = $("#mapFloors").querySelector(`select[data-floor="${g.up9.x},${g.up9.y}"]`); r.xShown = s2 ? s2.value : null;
        return r;
      }, G);
      check("review 3: opening the copy of a linked map shows the copy's own stairs as not linked", !D.err && D.opened && D.shown === "", JSON.stringify(D));
      check("review 3: linking the copy changes the copy only, and Run offers the copy's link", JSON.parse(D.copy || "[]").length === 1 && D.xSame && D.vdn && D.run.length === 1 && /Vault/.test(D.run[0]), JSON.stringify(D));
      check("review 3: opening the original again shows the original's link", D.back && D.xShown === `${G.v}|${G.vup.x}|${G.vup.y}`, JSON.stringify(D));

      // ---- 5. Take the party when the other map doesn't open: the heroes go back where they were
      await toasts();
      const T = await dm.evaluate(async ([a, g]) => {
        const cid = Portal.linkedTrackerId(), c = Store.get(cid), A = c.maps.find(m => m.id === a), X = c.maps.find(m => m.id === g.x), sa = mapStairsOfEntry(A)[0];
        mapLinkSet(c, A, sa.x, sa.y, X, g.up9.x, g.up9.y);
        await mapOpenSaved(A, cid); mapMode("run"); hostLoad(currentMap); liveUi();
        const pcs = () => HOST.tokens.filter(t => t.kind === "pc").map(t => [t.id, t.x, t.y].join()).sort().join(";"), key = HOST.key, before = pcs(), btn = !!$("#liveFloorBox").querySelector("[data-live-floor]");
        const open0 = mapOpenSaved, r = { btn, n: before.split(";").length };
        window.mapOpenSaved = () => { throw new Error("test: the map can't be opened"); };
        try { r.ok1 = await mapFloorTake(0); } finally { window.mapOpenSaved = open0; }
        r.same1 = pcs() === before && HOST.key === key && liveMapId(currentMap) === key; r.store1 = (fogStoreRead()[key].k || []).filter(t => t.kind === "pc").length;
        /* and when something else opened instead */
        const V = c.maps.find(m => m.id === g.v);
        window.mapOpenSaved = (m, id) => open0(V, id);
        try { r.ok2 = await mapFloorTake(0); } finally { window.mapOpenSaved = open0; }
        r.other = liveMapId(currentMap) === fogKey(V); r.noneHere = HOST.tokens.filter(t => t.kind === "pc").length;
        r.store2 = (fogStoreRead()[key].k || []).filter(t => t.kind === "pc").map(t => [t.id, t.x, t.y].join()).sort().join(";") === before;
        await mapOpenSaved(A, cid); mapMode("run"); hostLoad(currentMap); r.same2 = pcs() === before; liveUi(); liveRefresh();
        return r;
      }, [F.a, G]);
      const told5 = await dm.evaluate(() => toastLog.filter(t => /Couldn't open the linked map/.test(t)).length);
      check("review 5: Take the party with a map that won't open leaves the heroes where they were, and says so", T.btn && T.n === 2 && T.ok1 === false && T.same1 && T.store1 === 2 && told5 >= 1, JSON.stringify(T));
      check("review 5: and when another map opened instead, the heroes are put back on the map they left", T.ok2 === false && T.other && T.noneHere === 0 && T.store2 && T.same2 && told5 === 2, JSON.stringify({ T, told5 }));
      check("review 5: the players still have their heroes on the first map", await when(pia, k => window.scene && scene.map.id === k && scene.tokens.some(t => t.mine), M.map, 15000));

      // ---- 1. a drawn map saved under a new name is a new entry; the first one is untouched
      await toasts();
      const R = await dm.evaluate(async ([a, g]) => {
        const cid = Portal.linkedTrackerId(); let c = Store.get(cid); const A = c.maps.find(m => m.id === a), V = c.maps.find(m => m.id === g.v);
        const ev = (sel, v) => { $(sel).value = v; $(sel).dispatchEvent(new Event("change", { bubbles: true })); };
        mapMode("build"); await mapOpenSaved(A, cid); medOpen(drawnFromGen(currentMap)); ev("#mapName", "Tavern");
        hostLoad(currentMap); tokAdd("Barkeep", "npc"); tokChanged();
        $("#mapSave").click();
        c = Store.get(cid); const T0 = c.maps.find(m => m.kind === "drawn" && m.name === "Tavern"); if (!T0) return { err: "no Tavern" };
        const st = mapStairsOfEntry(T0)[0]; if (!st) return { err: "no stairs" };
        mapLinkSet(c, T0, st.x, st.y, V, g.vup.x, g.vup.y);
        const tid = T0.id, snap = JSON.stringify(c.maps.find(m => m.id === tid)), n0 = c.maps.length, key0 = HOST.key, onScreen = currentMap.id === tid;
        /* redrawn as the cellar, renamed, saved */
        medChange(r => { r.labels.push({ id: uid("l"), x: 3, y: 3, text: "Wine racks", size: 16, dm: false }); });
        ev("#mapName", "Cellar"); tokAdd("Rat", "npc"); tokChanged();
        $("#mapSave").click();
        c = Store.get(cid); const T1 = c.maps.find(m => m.id === tid), C = c.maps.find(m => m.kind === "drawn" && m.name === "Cellar"), names = t => (t || []).map(x => x.name).sort().join();
        const r = { onScreen, n: c.maps.length - n0, tavern: !!T1 && JSON.stringify(T1) === snap, tLinks: T1 ? mapLinksOf(c, T1).length : -1, vBack: mapLinksOf(c, V).some(l => l.to === tid), cellar: !!C };
        if (!C) return r;
        let draft = null; try { draft = JSON.parse(localStorage.getItem("dmforge.mapdraft.v1")).rec.id; } catch { }
        const fs = fogStoreRead();
        Object.assign(r, { newId: C.id !== tid, ids: [currentMap.id, currentMap.rec.id, currentMap.params.id].every(v => v === C.id), draft: draft === C.id, key: HOST.key === "drawn|" + C.id && liveMapId(currentMap) === HOST.key, cTok: names(C.tokens), tTok: names(T1 && T1.tokens), cLabel: (C.labels || []).some(l => l.text === "Wine racks"), tLabel: (T1 && T1.labels || []).some(l => l.text === "Wine racks"), cLinks: C.links, fogNew: names(fs[HOST.key] && fs[HOST.key].k), fogOld: !!fs[key0], entry: (mapEntryFor(c, currentMap) || {}).id === C.id });
        /* saved again without a new name: the same entry; and its links stay */
        $("#mapSave").click(); c = Store.get(cid); r.again = c.maps.length - n0;
        const C1 = c.maps.find(m => m.id === C.id), cs = mapStairsOfEntry(C1)[0];
        mapLinkSet(c, C1, cs.x, cs.y, V, g.vdn.x, g.vdn.y); tokAdd("Cat", "npc"); tokChanged();
        $("#mapSave").click(); c = Store.get(cid); const C2 = c.maps.find(m => m.id === C.id), T2 = c.maps.find(m => m.id === tid);
        Object.assign(r, { again2: c.maps.length - n0, c2Links: C2 ? mapLinksOf(c, C2).length : -1, c2Tok: names(C2 && C2.tokens), tStill: !!T2 && JSON.stringify(T2) === snap, cid: C.id, vid: V.id });
        return r;
      }, [F.a, G]);
      const told1 = await dm.evaluate(() => toastLog.slice());
      check("review 1: a drawn map saved under a new name is added as a new map; the first one keeps its drawing, tokens and links", !R.err && R.onScreen && R.n === 1 && R.cellar && R.tavern && R.tLinks === 1 && R.vBack && R.tTok === "Barkeep" && !R.tLabel, JSON.stringify(R));
      check("review 1: the new copy has its own id, the new drawing and the tokens, and starts with no links", R.newId && R.cLabel && R.cTok === "Barkeep,Rat" && R.cLinks === undefined, JSON.stringify(R));
      check("review 1: the map on screen is the new copy from then on (its id, the editor's draft, the fog and tokens kept on this computer)", R.ids && R.draft && R.key && R.fogNew === "Barkeep,Rat" && R.fogOld && R.entry, JSON.stringify(R));
      check("review 1: saving it again without renaming updates that one entry and keeps its links", R.again === 1 && R.again2 === 1 && R.c2Links === 1 && R.c2Tok === "Barkeep,Cat,Rat" && R.tStill && told1.some(t => /Map saved to/.test(t)) && told1.some(t => /Map updated in/.test(t)), JSON.stringify({ R, told1 }));

      // ---- 5. deleting a linked map on the Tracker's Maps list unlinks the stairs that led to it
      const K = await dm.evaluate(async r => {
        const cid = Portal.linkedTrackerId(); let c = Store.get(cid); const V = c.maps.find(m => m.id === r.vid), had = (V.links || []).some(l => l.to === r.cid);
        activeId = cid; subTab = "maps"; location.hash = "tracker"; renderTracker(); await new Promise(f => setTimeout(f, 100));
        const btn = document.querySelector(`[data-del="maps"][data-id="${r.cid}"]`); if (!btn) return { err: "no delete button", had };
        btn.click(); await new Promise(f => setTimeout(f, 100)); $("#modalYes").click(); await new Promise(f => setTimeout(f, 200));
        c = Store.get(cid); const V2 = c.maps.find(m => m.id === r.vid);
        const out = { had, gone: !c.maps.some(m => m.id === r.cid), raw: (V2.links || []).filter(l => l.to === r.cid).length, read: mapLinksOf(c, V2).filter(l => l.to === r.cid).length, others: mapLinksOf(c, V2).length };
        location.hash = "map"; return out;
      }, R);
      check("review 5: deleting a linked map on the Tracker's Maps list removes the link from the map it was linked to, and leaves that map's other links", !K.err && K.had && K.gone && K.raw === 0 && K.read === 0 && K.others >= 1, JSON.stringify(K));

      // ================= second review (2026-12-22) =================
      // ---- 3 and 1. a drawn map renamed and saved while it is the table's map: the table carries on, the first map keeps its own state
      await dm.evaluate(() => { window.ev = (sel, v) => { $(sel).value = v; $(sel).dispatchEvent(new Event("change", { bubbles: true })); }; });
      const S0 = await dm.evaluate(async a => {
        const cid = Portal.linkedTrackerId(); let c = Store.get(cid); const A = c.maps.find(m => m.id === a);
        mapMode("build"); await mapOpenSaved(A, cid); medOpen(drawnFromGen(currentMap)); ev("#mapName", "Inn");
        hostLoad(currentMap); HOST.fog.fill(1); fogSaveLocal(); $("#mapSave").click();
        c = Store.get(cid); const inn = c.maps.find(m => m.kind === "drawn" && m.name === "Inn"); if (!inn) return { err: "no Inn" };
        mapMode("run"); hostLoad(currentMap); liveUi(); liveRefresh();
        return { inn: inn.id, key0: HOST.key, n0: c.maps.length, fog0: inn.fog };
      }, F.a);
      const onInn = !S0.err && await when(pia, k => window.scene && scene.map.id === k, S0.key0, 15000);
      const S1 = await dm.evaluate(() => {
        const d = currentMap, map = liveMapId(d);
        tokAdd("Rat", "npc"); for (let i = 0; i < d.W; i++) HOST.fog[i] = 0; tokChanged(); fogSaveLocal();
        liveAreaAdd({ id: "revA", map, shape: "sphere", x: 5, y: 5, dir: 0, size: 10, by: "DM", owner: "dm", stamp: null, pin: true });
        const s = liveDrawAdd("dm", 2, [50, 60, 60, 60], map);
        LIVE_RULERS.set("revR", { key: "zz", by: "DM", map, x0: 1, y0: 1, x1: 2, y1: 2 }); LIVE_BRING = { map, x: 5, y: 5, at: Date.now() };
        LIVE_BUBBLES.push({ id: "revB", map, text: "d20: 7", at: Date.now() + 60000 }); LIVE_DM_AREA = { pid: 99, map, area: { shape: "sphere", x: 7, y: 7, dir: 0, size: 10 } };
        return { area: LIVE_AREAS.some(x => x.id === "revA"), stroke: s && s.id };
      });
      const sees = () => pia.evaluate(() => ({ map: window.scene.map.id, area: (window.scene.areas || []).some(x => x.shape === "sphere" && x.x === 5 && x.y === 5 && x.by === "DM"), mark: LIVEV.marks.some(m => !m.own && m.p.join() === "50,60,60,60") }));
      const pre = onInn && await when(pia, () => (window.scene.areas || []).some(x => x.x === 5 && x.y === 5) && LIVEV.marks.some(m => m.p.join() === "50,60,60,60"), null, 8000);
      check("review2: live on a drawn map, the player sees the DM's pinned area and drawing", !!pre && S1.area && !!S1.stroke, JSON.stringify({ S0, S1, onInn }));
      const S2 = await dm.evaluate(async s0 => {
        ev("#mapName", "Inn cellar"); $("#mapSave").click();
        await new Promise(f => setTimeout(f, 1500)); /* a few rounds of the table's own sweeps */
        const cid = Portal.linkedTrackerId(), c = Store.get(cid), copy = c.maps.find(m => m.kind === "drawn" && m.name === "Inn cellar"), inn = c.maps.find(m => m.id === s0.inn), key = HOST.key, names = t => (t || []).map(x => x.name).sort().join();
        liveResumeSave(true); let snap = null; try { snap = JSON.parse(sessionStorage.getItem("dmforge.liveResume.v1." + Portal.userId())); } catch { }
        const old = fogStoreRead()[s0.key0];
        return { copy: copy && copy.id, n: c.maps.length - s0.n0, newKey: key !== s0.key0 && !!copy && key === "drawn|" + copy.id, liveMap: LIVE.mapId === key, area: LIVE_AREAS.filter(x => x.id === "revA" && x.map === key && x.pin).length, draws: LIVE_DRAWS.filter(x => x.map === key && x.p.join() === "50,60,60,60").length, ruler: (LIVE_RULERS.get("revR") || {}).map === key, bring: !!LIVE_BRING && LIVE_BRING.map === key, bubble: LIVE_BUBBLES.some(b => b.id === "revB" && b.map === key), placing: !!LIVE_DM_AREA && LIVE_DM_AREA.map === key, tidy: (LIVE_DM_AREA = null, LIVE_BUBBLES.splice(0, LIVE_BUBBLES.length, ...LIVE_BUBBLES.filter(b => b.id !== "revB")), true),
          snapMap: snap && snap.map === key, snapArea: snap && (snap.areas || []).some(x => x.id === "revA" && x.map === key), key,
          oldTok: old ? names(old.k) : "gone", oldFog: old ? old.f === inn.fog : "gone", innSame: inn.fog === s0.fog0 && names(inn.tokens) === "", copyTok: names(copy && copy.tokens) };
      }, S0);
      check("review2 3: saving the table's drawn map under a new name keeps the pinned area, the area being placed, the DM's drawing, the ruler, the dice bubble and the Bring mark on the DM's page", S2.n === 1 && S2.newKey && S2.liveMap && S2.area === 1 && S2.draws === 1 && S2.ruler && S2.bring && S2.bubble && S2.placing, JSON.stringify(S2));
      check("review2 3: the reload snapshot names the new map and holds the pinned area on it", S2.snapMap === true && S2.snapArea === true, JSON.stringify(S2));
      const post = await when(pia, k => window.scene && scene.map.id === k && (scene.areas || []).some(x => x.x === 5 && x.y === 5) && LIVEV.marks.some(m => !m.own && m.p.join() === "50,60,60,60"), S2.key, 10000);
      const pv = await sees(), ptext = await pia.evaluate(() => JSON.stringify(window.scene));
      check("review2 3: the player gets the ordinary map change and still sees the area and the drawing", post && pv.map === S2.key && pv.area && pv.mark, JSON.stringify(pv));
      check("review2 3: nothing new goes to the player: no owner, stamp or pin on the area, no link data, and the hidden top row stays hidden", !/"owner"|"stamp"|"pin"|"links"/.test(ptext) && await pia.evaluate(() => { const s = window.scene, f = fogDecode(s.fog, s.map.W * s.map.H); return f.slice(0, s.map.W).every(v => v === 0); }), ptext.slice(0, 300));
      check("review2 1: what this computer keeps for the first map is its saved state again (no Rat, its saved fog)", S2.oldTok === "" && S2.oldFog === true && S2.innSame && S2.copyTok === "Rat", JSON.stringify(S2));
      const S3 = await dm.evaluate(async s0 => {
        const cid = Portal.linkedTrackerId(), c = Store.get(cid), inn = c.maps.find(m => m.id === s0.inn), copy = c.maps.find(m => m.name === "Inn cellar"), names = () => HOST.tokens.map(x => x.name).sort().join();
        await mapOpenSaved(inn, cid); hostLoad(currentMap); const a = { tok: names(), fog: fogEncode(HOST.fog) === inn.fog, row0: HOST.fog[0] };
        await mapOpenSaved(copy, cid); hostLoad(currentMap); const b = { tok: names(), row0: HOST.fog[0], row1: HOST.fog[currentMap.W] };
        mapMode("run"); liveUi(); liveRefresh();
        return { a, b };
      }, S0);
      check("review2 1: reopening the first map shows exactly its saved state; the copy has the Rat and the fog as it was left", S3.a.tok === "" && S3.a.fog && S3.a.row0 === 1 && S3.b.tok === "Rat" && S3.b.row0 === 0 && S3.b.row1 === 1, JSON.stringify(S3));

      // ---- 2. one name limit; names compared the same way; the card's Rename reaches the open map
      const N = await dm.evaluate(async g => {
        const cid = Portal.linkedTrackerId(); let c = Store.get(cid); const V = c.maps.find(m => m.id === g.v), X = c.maps.find(m => m.id === g.x), copy = c.maps.find(m => m.name === "Inn cellar"), r = {};
        /* a drawn map whose saved name is longer than drawn maps keep (the card's Rename allowed 80) */
        const long = "L".repeat(70); copy.name = long; const cs = mapStairsOfEntry(copy)[0]; mapLinkSet(c, copy, cs.x, cs.y, V, g.vdn.x, g.vdn.y); Store.save(c);
        let n = c.maps.length;
        mapMode("build"); await mapOpenSaved(copy, cid); $("#mapSave").click(); c = Store.get(cid);
        let E = c.maps.find(m => m.id === copy.id); r.longDrawn = { added: c.maps.length - n, links: E ? mapLinksOf(c, E).length : -1, onScreen: currentMap.id === copy.id };
        /* renamed on its card while it is open, then saved */
        n = c.maps.length; const p0 = window.prompt; let ask = "Wine cellar"; window.prompt = () => ask;
        try {
          mapMode("list"); let i = MAPMODE.lib.findIndex(x => x.m.id === copy.id); document.querySelector(`#mapLibGrid [data-maprename="${i}"]`).click();
          let draft = null; try { draft = JSON.parse(localStorage.getItem("dmforge.mapdraft.v1")).rec; } catch { }
          r.card = { entry: Store.get(cid).maps.find(m => m.id === copy.id).name, rec: currentMap.rec.name, params: currentMap.params.name, field: $("#mapName").value, draft: !draft || draft.id !== copy.id || draft.name === "Wine cellar" };
          mapMode("build"); $("#mapSave").click(); c = Store.get(cid); E = c.maps.find(m => m.id === copy.id);
          r.cardSave = { added: c.maps.length - n, name: E && E.name, links: E ? mapLinksOf(c, E).length : -1 };
          /* Rename keeps what a map's name can hold */
          ask = "W".repeat(80); mapMode("list"); i = MAPMODE.lib.findIndex(x => x.m.id === copy.id); document.querySelector(`#mapLibGrid [data-maprename="${i}"]`).click();
          r.limit = Store.get(cid).maps.find(m => m.id === copy.id).name.length;
          mapMode("build"); $("#mapSave").click(); r.limitSave = Store.get(cid).maps.length - n;
          /* a generated map with an older, longer name: saved again it is still the one entry, name and links kept */
          c = Store.get(cid); const X1 = c.maps.find(m => m.id === g.x), gl = "U".repeat(70), xl = mapLinksOf(c, X1).length; X1.name = gl; Store.save(c); n = c.maps.length;
          await mapOpenSaved(X1, cid); $("#mapSave").click(); c = Store.get(cid); let X2 = c.maps.find(m => m.id === g.x);
          r.longGen = { added: c.maps.length - n, name: X2 && X2.name === gl, links: X2 ? mapLinksOf(c, X2).length : -1, had: xl };
          /* and a generated map renamed on its card while open */
          ask = "Upper halls"; mapMode("list"); i = MAPMODE.lib.findIndex(x => x.m.id === g.x); document.querySelector(`#mapLibGrid [data-maprename="${i}"]`).click();
          r.genCard = { field: $("#mapName").value, params: currentMap.params.name };
          mapMode("build"); $("#mapSave").click(); c = Store.get(cid); X2 = c.maps.find(m => m.id === g.x);
          r.genCardSave = { added: c.maps.length - n, name: X2 && X2.name, links: X2 ? mapLinksOf(c, X2).length : -1 };
          /* a card renamed while ANOTHER map is open leaves the open map alone */
          ask = "Vault"; i = (mapMode("list"), MAPMODE.lib.findIndex(x => x.m.id === g.v)); document.querySelector(`#mapLibGrid [data-maprename="${i}"]`).click(); r.other = $("#mapName").value;
        } finally { window.prompt = p0; }
        return r;
      }, G);
      check("review2 2: a drawn map whose saved name is longer than 60 characters updates in place when saved again, links kept", N.longDrawn.added === 0 && N.longDrawn.links === 1 && N.longDrawn.onScreen, JSON.stringify(N.longDrawn));
      check("review2 2: Rename on the card of the open drawn map renames the open map too (its record, the name box, the draft)", N.card.entry === "Wine cellar" && N.card.rec === "Wine cellar" && N.card.params === "Wine cellar" && N.card.field === "Wine cellar" && N.card.draft, JSON.stringify(N.card));
      check("review2 2: and Save after that updates the one entry, links kept", N.cardSave.added === 0 && N.cardSave.name === "Wine cellar" && N.cardSave.links === 1, JSON.stringify(N.cardSave));
      check("review2 2: Rename keeps at most the 60 characters a map's name holds, so the next Save is no copy", N.limit === 60 && N.limitSave === 0, JSON.stringify(N));
      check("review2 2: a generated map with an older 70-character name updates in place, name and links kept", N.longGen.added === 0 && N.longGen.name && N.longGen.links === N.longGen.had && N.longGen.had >= 1, JSON.stringify(N.longGen));
      check("review2 2: Rename on the card of the open generated map renames it too, and Save adds no copy", N.genCard.field === "Upper halls" && N.genCard.params === "Upper halls" && N.genCardSave.added === 0 && N.genCardSave.name === "Upper halls" && N.genCardSave.links === N.longGen.had && N.other === "Upper halls", JSON.stringify(N));

      // ---- 4a. two saved entries with the same name and the same map: the one the DM opened is the one shown and edited
      const Q = await dm.evaluate(async g => {
        const cid = Portal.linkedTrackerId(), c = Store.get(cid), X = c.maps.find(m => m.id === g.x), twin = c.maps.find(m => m.name === "Upper halls copy"), V = c.maps.find(m => m.id === g.v); if (!twin) return { err: "no twin" };
        twin.name = X.name; delete twin.links; mapLinksPrune(c);
        const A = c.maps.find(m => (m.links || []).some(l => l.to === g.x)); if (!mapLinksOf(c, X).length) return { err: "X has no link" };
        const x0 = JSON.stringify(X.links), r = { sameKey: mapEntryKey(twin) === mapEntryKey(X) && twin.name === X.name };
        await mapOpenSaved(twin, cid); mapMode("build"); mapFloorsUi(); r.twin = (mapEntryFor(c, currentMap) || {}).id === twin.id;
        const sels = [...$("#mapFloors").querySelectorAll("select[data-floor]")]; r.unlinked = sels.length > 0 && sels.every(s => s.value === "");
        const sel = sels[0], opt = sel && [...sel.options].find(o => o.value.startsWith(g.v + "|")); if (opt) { sel.value = opt.value; sel.dispatchEvent(new Event("change", { bubbles: true })); }
        r.twinLinks = mapLinksOf(c, twin).length; r.xSame = JSON.stringify(X.links) === x0;
        $("#mapSave").click(); const c2 = Store.get(cid); r.savedTwin = mapLinksOf(c2, c2.maps.find(m => m.id === twin.id)).length; r.xSame2 = JSON.stringify(c2.maps.find(m => m.id === g.x).links) === x0; r.still = (mapEntryFor(c2, currentMap) || {}).id === twin.id;
        await mapOpenSaved(c2.maps.find(m => m.id === g.x), cid); r.x = (mapEntryFor(c2, currentMap) || {}).id === g.x;
        return r;
      }, G);
      check("review2 4a: of two saved maps with the same name and the same dungeon, the Floors box shows and edits the one that was opened", !Q.err && Q.sameKey && Q.twin && Q.unlinked && Q.twinLinks === 1 && Q.xSame && Q.x, JSON.stringify(Q));
      check("review2 4a: saving it again updates that one, and it stays the open entry", Q.savedTwin === 1 && Q.xSame2 && Q.still, JSON.stringify(Q));

      // ---- 4b. links follow stairs on a redrawn map
      const C4 = await dm.evaluate(() => {
        const up = (x, y) => ({ m: "up", x, y }), dn = (x, y) => ({ m: "down", x, y });
        const mk = (id, name, icons, rooms = []) => ({ kind: "drawn", v: 1, id, name, W: 30, H: 30, icons, rooms: rooms.map((ic, i) => ({ num: i + 1, icons: ic })) });
        const T1 = () => mk("t1", "Deep one", [up(1, 1), up(2, 1), up(3, 1)]), T2 = () => mk("t2", "Deep two", [up(1, 1), up(2, 1)]);
        const run = (old, next, links) => {
          const t1 = T1(), t2 = T2(), c = { maps: [old, t1, t2] }, tg = { t1, t2 };
          old.links = links.map(([x, y, to, tx, ty]) => ({ x, y, to, tx, ty })); for (const [x, y, to, tx, ty] of links) (tg[to].links = tg[to].links || []).push({ x: tx, y: ty, to: old.id, tx: x, ty: y });
          const r = mapLinksCarry(c, old, { ...next, id: old.id });
          return { links: r.links.map(l => [l.x, l.y, l.to, l.tx, l.ty].join()).sort(), lost: r.lost.slice().sort(), back: [...(t1.links || []), ...(t2.links || [])].map(l => [l.to, l.x, l.y, l.tx, l.ty].join()).sort() };
        };
        return {
          /* outside any room, the only staircase of its direction: it moved, the link follows */
          lone: run(mk("o", "Old", [dn(2, 2)]), mk("o", "Old", [dn(9, 9)]), [[2, 2, "t1", 1, 1]]),
          /* outside any room, two of a direction, one stayed and one moved: the moved one is the only one that can be it */
          oneOfTwo: run(mk("o", "Old", [dn(2, 2), dn(5, 5)]), mk("o", "Old", [dn(2, 2), dn(8, 8)]), [[2, 2, "t1", 1, 1], [5, 5, "t1", 2, 1]]),
          /* outside any room, two moved at once: nobody can tell which is which, both links go */
          twoMoved: run(mk("o", "Old", [dn(2, 2), dn(5, 5)]), mk("o", "Old", [dn(12, 2), dn(15, 5)]), [[2, 2, "t1", 1, 1], [5, 5, "t2", 1, 1]]),
          /* two of a direction in one room, both moved a little: each link goes to the nearer one */
          roomBoth: run(mk("o", "Old", [], [[dn(3, 3), dn(4, 6)]]), mk("o", "Old", [], [[dn(3, 4), dn(4, 7)]]), [[3, 3, "t1", 1, 1], [4, 6, "t2", 1, 1]]),
          /* two in one room, the first removed and the second moved: the second keeps its link, the first loses its */
          roomOneGone: run(mk("o", "Old", [], [[dn(3, 3), dn(4, 6)]]), mk("o", "Old", [], [[dn(4, 7)]]), [[3, 3, "t1", 1, 1], [4, 6, "t2", 1, 1]]),
          /* the direction changed (stairs down drawn where stairs up were): not the same staircase */
          dir: run(mk("o", "Old", [up(2, 2)]), mk("o", "Old", [dn(2, 2)]), [[2, 2, "t1", 1, 1]]),
          /* removed */
          gone: run(mk("o", "Old", [dn(2, 2)], [[up(6, 6)]]), mk("o", "Old", [], [[up(6, 6)]]), [[2, 2, "t1", 1, 1], [6, 6, "t2", 2, 1]])
        };
      });
      const j = v => JSON.stringify(v);
      check("review2 4b: a lone staircase outside any room that moved keeps its link, and the way back follows", j(C4.lone) === j({ links: ["9,9,t1,1,1"], lost: [], back: ["o,1,1,9,9"] }), j(C4.lone));
      check("review2 4b: outside any room, when one of two stays and one moves, the moved one keeps its link", j(C4.oneOfTwo) === j({ links: ["2,2,t1,1,1", "8,8,t1,2,1"], lost: [], back: ["o,1,1,2,2", "o,2,1,8,8"] }), j(C4.oneOfTwo));
      check("review2 4b: outside any room, when two of a direction move at once, both links are removed at both ends and named", j(C4.twoMoved) === j({ links: [], lost: ["Deep one", "Deep two"], back: [] }), j(C4.twoMoved));
      check("review2 4b: two staircases of one direction in a room that both moved each keep their own link", j(C4.roomBoth) === j({ links: ["3,4,t1,1,1", "4,7,t2,1,1"], lost: [], back: ["o,1,1,3,4", "o,1,1,4,7"] }), j(C4.roomBoth));
      check("review2 4b: when one of the two is removed and the other moved, the link goes with the nearer staircase and the other is removed", j(C4.roomOneGone) === j({ links: ["4,7,t2,1,1"], lost: ["Deep one"], back: ["o,1,1,4,7"] }), j(C4.roomOneGone));
      check("review2 4b: stairs of the other direction in the same place are not the same staircase", j(C4.dir) === j({ links: [], lost: ["Deep one"], back: [] }), j(C4.dir));
      check("review2 4b: a removed staircase loses its link at both ends; the others stay", j(C4.gone) === j({ links: ["6,6,t2,2,1"], lost: ["Deep one"], back: ["o,2,1,6,6"] }), j(C4.gone));
      // the same through the editor and Save
      await toasts();
      const E4 = await dm.evaluate(async g => {
        const cid = Portal.linkedTrackerId(); let c = Store.get(cid); const inn = c.maps.find(m => m.kind === "drawn" && m.name === "Inn"), V = c.maps.find(m => m.id === g.v); if (!inn) return { err: "no Inn" };
        const st = mapStairsOfEntry(inn)[0]; mapLinkSet(c, inn, st.x, st.y, V, g.vup.x, g.vup.y);
        mapMode("build"); await mapOpenSaved(inn, cid);
        const find = r => { for (const o of r.rooms) for (const ic of o.icons || []) if (ic.x === st.x && ic.y === st.y) return [o, ic]; return [r, (r.icons || []).find(ic => ic.x === st.x && ic.y === st.y)]; };
        const nx = st.x + (st.x + 1 < currentMap.W ? 1 : -1);
        medChange(r => { find(r)[1].x = nx; }); $("#mapSave").click(); c = Store.get(cid);
        let I = c.maps.find(m => m.id === inn.id), V1 = c.maps.find(m => m.id === g.v);
        const r = { moved: mapLinksOf(c, I).map(l => [l.x, l.y].join()).join(";") === nx + "," + st.y, back: (V1.links || []).some(l => l.to === inn.id && l.tx === nx && l.ty === st.y), n1: (I.links || []).length };
        medChange(rec => { for (const o of rec.rooms) o.icons = (o.icons || []).filter(ic => !(ic.x === nx && ic.y === st.y)); rec.icons = (rec.icons || []).filter(ic => !(ic.x === nx && ic.y === st.y)); }); $("#mapSave").click(); c = Store.get(cid);
        I = c.maps.find(m => m.id === inn.id); V1 = c.maps.find(m => m.id === g.v);
        r.gone = !(I.links || []).length && !(V1.links || []).some(l => l.to === inn.id); r.said = toastLog.filter(t => /stairs moved/i.test(t) && /Vault/.test(t)).length;
        const A = c.maps.find(m => m.kind !== "drawn" && mapEntryKey(m) === g.aKey); await mapOpenSaved(A, cid); mapMode("run"); liveUi(); liveRefresh();
        return r;
      }, { ...G, aKey: M.map });
      check("review2 4b: a staircase moved in the editor keeps its link after Save, and one erased loses it with a message naming the other map", !E4.err && E4.moved && E4.back && E4.n1 === 1 && E4.gone && E4.said === 1, JSON.stringify(E4));

      // ================= third review (2026-12-22) =================
      const P = await dm.evaluate(async g => {
        const cid = Portal.linkedTrackerId(); let c = Store.get(cid); const r = {}, p0 = window.prompt; let ask = "";
        window.prompt = () => ask;
        const card = (attr, id) => { mapMode("list"); const i = MAPMODE.lib.findIndex(x => x.m.id === id); document.querySelector(`#mapLibGrid [${attr}="${i}"]`).click(); };
        try {
          /* 1. an older name of 70 characters whose 60th character is a space */
          const sp = "A".repeat(59) + " " + "B".repeat(10);
          r.stable = [sp, "  x  ", " " + "C".repeat(70), "D".repeat(59) + "  E"].every(n => mapNameKey(mapNameKey(n)) === mapNameKey(n) && mapNameKey(n) === mapNameKey(n).trim() && mapNameKey(n).length <= 60);
          const inn = c.maps.find(m => m.kind === "drawn" && m.name === "Inn"); if (!inn) return { err: "no Inn" };
          inn.name = sp; Store.save(c); let n = c.maps.length;
          mapMode("build"); await mapOpenSaved(inn, cid); $("#mapSave").click(); c = Store.get(cid);
          r.spDrawn = { added: c.maps.length - n, rec: currentMap.rec.name, same: currentMap.id === inn.id };
          c.maps = c.maps.filter(m => m.kind !== "drawn" || m.id === inn.id || !/^A{59}/.test(m.name || "")); /* a copy the bug made */
          const X = c.maps.find(m => m.id === g.x), xn = X.name; X.name = sp; Store.save(c); n = c.maps.length;
          await mapOpenSaved(X, cid); $("#mapSave").click(); c = Store.get(cid);
          r.spGen = { added: c.maps.length - n, kept: c.maps.find(m => m.id === g.x).name === sp, field: $("#mapName").value };
          c.maps = c.maps.filter(m => m.id === g.x || m.kind || !/^A{59}/.test(m.name || "")); c.maps.find(m => m.id === g.x).name = xn; Store.save(c);

          /* 2. draw, rename on the card, undo the drawing step, Save */
          c = Store.get(cid); const I = c.maps.find(m => m.id === inn.id); I.name = "Inn"; Store.save(c);
          mapMode("build"); await mapOpenSaved(I, cid); if (currentMap.id !== inn.id) return { err: "Inn did not open", r };
          medChange(rec => { rec.labels.push({ id: uid("l"), x: 4, y: 4, text: "Bar", size: 16, dm: false }); });
          medChange(rec => { rec.labels.push({ id: uid("l"), x: 6, y: 6, text: "Hearth", size: 16, dm: false }); });
          medUndo(true); /* one step back, so there is one to undo and one to redo */
          ask = "Taproom"; card("data-maprename", inn.id); mapMode("build");
          n = Store.get(cid).maps.length;
          medUndo(true); const afterUndo = currentMap.rec.name; medUndo(false); medUndo(false); const afterRedo = currentMap.rec.name;
          $("#mapSave").click(); c = Store.get(cid);
          r.undo = { afterUndo, afterRedo, added: c.maps.length - n, name: (c.maps.find(m => m.id === inn.id) || {}).name, labels: ((c.maps.find(m => m.id === inn.id) || {}).labels || []).length, field: $("#mapName").value };
          c.maps = c.maps.filter(m => m.kind !== "drawn" || m.id === inn.id || m.name !== "Inn"); Store.save(c);

          /* 3. Duplicate of a map whose name is as long as a name can be */
          c = Store.get(cid); const full = "F".repeat(60); c.maps.find(m => m.id === inn.id).name = full; Store.save(c);
          mapMode("build"); await mapOpenSaved(c.maps.find(m => m.id === inn.id), cid); $("#mapSave").click(); /* the record takes the name */
          const ids0 = new Set(Store.get(cid).maps.map(m => m.id)); card("data-mapdup", inn.id); c = Store.get(cid);
          const copy = c.maps.find(m => !ids0.has(m.id)); if (!copy) return { err: "no copy", r };
          r.dup = { name: copy.name, len: copy.name.length, ends: / copy$/.test(copy.name), differs: mapNameKey(copy.name) !== mapNameKey(full) };
          n = c.maps.length; mapMode("build"); await mapOpenSaved(copy, cid); tokAdd("Cook", "npc"); tokChanged(); $("#mapSave").click(); c = Store.get(cid);
          const C2 = c.maps.find(m => m.id === copy.id), O2 = c.maps.find(m => m.id === inn.id);
          r.dupSave = { added: c.maps.length - n, name: C2 && C2.name, cook: !!C2 && (C2.tokens || []).some(t => t.name === "Cook"), orig: !!O2 && O2.name === full && !(O2.tokens || []).some(t => t.name === "Cook"), differs: !!C2 && C2.name !== O2.name };
          c.maps = c.maps.filter(m => m.id !== copy.id); c.maps.find(m => m.id === inn.id).name = "Inn"; mapLinksPrune(c); Store.save(c);

          /* 4. after a refresh nothing remembers which entry was opened: the Floors box and Save still agree */
          c = Store.get(cid); const X1 = c.maps.find(m => m.id === g.x), twin = c.maps.find(m => m.id !== g.x && !m.kind && mapEntryKey(m) === mapEntryKey(X1)); if (!twin) return { err: "no twin", r };
          delete twin.links; mapLinksPrune(c); twin.name = "T".repeat(70); Store.save(c); n = c.maps.length;
          r.agree = { xLinked: mapLinksOf(c, X1).length > 0, xFirst: c.maps.indexOf(X1) < c.maps.indexOf(twin) };
          await mapOpenSaved(twin, cid); MAPSAVED.key = ""; MAPSAVED.id = "";
          r.agree.floors = (mapEntryFor(c, currentMap) || {}).id === twin.id;
          const xs = JSON.stringify(X1); $("#mapSave").click(); c = Store.get(cid);
          Object.assign(r.agree, { added: c.maps.length - n, saved: MAPSAVED.id === twin.id, xSame: JSON.stringify(c.maps.find(m => m.id === g.x)) === xs, name: c.maps.find(m => m.id === twin.id).name.length });
          c.maps.find(m => m.id === twin.id).name = "Upper halls twin"; Store.save(c);
        } finally { window.prompt = p0; }
        return r;
      }, G);
      check("review3 1: a map's name comes out the same however often it is cut (no space left at the end)", !P.err && P.stable, JSON.stringify(P));
      check("review3 1: a drawn map whose older name has a space as its 60th character updates in place", !P.err && P.spDrawn.added === 0 && P.spDrawn.same && P.spDrawn.rec === "A".repeat(59), JSON.stringify(P.spDrawn));
      check("review3 1: so does a generated map, and it keeps its longer name", !P.err && P.spGen.added === 0 && P.spGen.kept, JSON.stringify(P.spGen));
      check("review3 2: undo and redo after a rename on the card keep the new name, and Save updates the one entry", !P.err && P.undo.afterUndo === "Taproom" && P.undo.afterRedo === "Taproom" && P.undo.added === 0 && P.undo.name === "Taproom" && P.undo.labels === 2 && P.undo.field === "Taproom", JSON.stringify(P.undo));
      check("review3 3: Duplicate of a map with a 60-character name gives a name that ends in “ copy”, fits, and differs", !P.err && P.dup.ends && P.dup.len <= 60 && P.dup.differs, JSON.stringify(P.dup));
      check("review3 3: opening the copy and saving updates the copy, which keeps its own name; the first map is untouched", !P.err && P.dupSave.added === 0 && P.dupSave.cook && P.dupSave.orig && P.dupSave.differs && / copy$/.test(P.dupSave.name || ""), JSON.stringify(P.dupSave));
      check("review3 4: with nothing remembered, the Floors box picks the entry with the open map's name even when its saved name is an older, longer one, and Save updates that same entry", !P.err && P.agree.xLinked && P.agree.xFirst && P.agree.floors && P.agree.added === 0 && P.agree.saved && P.agree.xSame && P.agree.name === 70, JSON.stringify(P.agree));
      // ---- 5. a lone staircase that moved follows, room or not; anything unclear is dropped
      const C5 = await dm.evaluate(() => {
        const up = (x, y) => ({ m: "up", x, y }), dn = (x, y) => ({ m: "down", x, y });
        const mk = (id, name, icons, rooms = []) => ({ kind: "drawn", v: 1, id, name, W: 30, H: 30, icons, rooms: rooms.map((ic, i) => ({ num: i + 1, icons: ic })) });
        const run = (old, next, links) => {
          const t1 = mk("t1", "Deep one", [up(1, 1), up(2, 1), up(3, 1)]), t2 = mk("t2", "Deep two", [up(1, 1), up(2, 1)]), c = { maps: [old, t1, t2] }, tg = { t1, t2 };
          old.links = links.map(([x, y, to, tx, ty]) => ({ x, y, to, tx, ty })); for (const [x, y, to, tx, ty] of links) (tg[to].links = tg[to].links || []).push({ x: tx, y: ty, to: old.id, tx: x, ty: y });
          const r = mapLinksCarry(c, old, { ...next, id: old.id });
          return { links: r.links.map(l => [l.x, l.y, l.to, l.tx, l.ty].join()).sort(), lost: r.lost.slice().sort(), back: [...(t1.links || []), ...(t2.links || [])].map(l => [l.to, l.x, l.y, l.tx, l.ty].join()).sort() };
        };
        return {
          toRoom: run(mk("o", "Old", [dn(2, 2)]), mk("o", "Old", [], [[dn(9, 9)]]), [[2, 2, "t1", 1, 1]]),
          toCorridor: run(mk("o", "Old", [], [[dn(3, 3)]]), mk("o", "Old", [dn(9, 9)]), [[3, 3, "t1", 1, 1]]),
          roomToRoom: run(mk("o", "Old", [], [[dn(3, 3)], []]), mk("o", "Old", [], [[], [dn(9, 9)]]), [[3, 3, "t1", 1, 1]]),
          /* one in a corridor and one in a room both moved to corridors: which is which is unknown */
          twoLeft: run(mk("o", "Old", [dn(2, 2)], [[dn(5, 5)]]), mk("o", "Old", [dn(12, 2), dn(15, 5)], [[]]), [[2, 2, "t1", 1, 1], [5, 5, "t2", 1, 1]]),
          /* one moved, and a second new staircase was drawn: two free places */
          twoFree: run(mk("o", "Old", [dn(2, 2)]), mk("o", "Old", [dn(12, 2)], [[dn(9, 9)]]), [[2, 2, "t1", 1, 1]]),
          /* an unlinked staircase moved as well: the linked one can't be told from it */
          unlinkedToo: run(mk("o", "Old", [dn(2, 2), dn(5, 5)]), mk("o", "Old", [dn(20, 20)]), [[2, 2, "t1", 1, 1]]),
          /* the linked one was erased; one that was there already is not it */
          already: run(mk("o", "Old", [dn(2, 2)], [[dn(6, 6)]]), mk("o", "Old", [], [[dn(6, 6)]]), [[2, 2, "t1", 1, 1]])
        };
      });
      check("review3 5: a lone staircase moved from a corridor into a room keeps its link", j(C5.toRoom) === j({ links: ["9,9,t1,1,1"], lost: [], back: ["o,1,1,9,9"] }), j(C5.toRoom));
      check("review3 5: and one moved from a room into a corridor, or into another room", j(C5.toCorridor) === j({ links: ["9,9,t1,1,1"], lost: [], back: ["o,1,1,9,9"] }) && j(C5.roomToRoom) === j(C5.toCorridor), j([C5.toCorridor, C5.roomToRoom]));
      const dropped2 = { links: [], lost: ["Deep one", "Deep two"], back: [] }, dropped1 = { links: [], lost: ["Deep one"], back: [] };
      check("review3 5: when it isn't clear which staircase is which, the links are removed at both ends and named, never guessed", j(C5.twoLeft) === j(dropped2) && j(C5.twoFree) === j(dropped1) && j(C5.unlinkedToo) === j(dropped1), j([C5.twoLeft, C5.twoFree, C5.unlinkedToo]));
      check("review3 5: a staircase that was already there is never taken for the one that was erased", j(C5.already) === j(dropped1), j(C5.already));
      await dm.evaluate(async k => { const cid = Portal.linkedTrackerId(), c = Store.get(cid), A = c.maps.find(m => !m.kind && mapEntryKey(m) === k); await mapOpenSaved(A, cid); mapMode("run"); liveUi(); liveRefresh(); }, M.map);
      await dm.waitForTimeout(900);
    });

    check("no page errors", errs.length === 0, errs.join(" | "));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} FAILED` : "\nAll live table stage 5C checks passed"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

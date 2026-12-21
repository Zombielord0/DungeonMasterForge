// The Live table, stage 5A: staying connected. Run with:  npm run test:live5a
// The DM (Kit) hosts Velmor; Pia and Rex join by code. Checked here: only newly revealed squares are sent (patches), and
// never a pixel of a hidden square; the DM's page goes live again by itself after a reload, with its settings; the DM's
// End never resumes; the screen wake lock is held while hosting.
// Builds the portal with the stand-in sign-in and starts the local copy on port 8878.
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8878, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
/* record what a player's page is sent: scenes, whole-picture headers, patch headers, and every picture with its size */
const hook = p => p.evaluate(() => {
  window.nScene = 0; window.maps = []; window.patches = []; window.pics = [];
  liveOn("scene", m => { window.scene = m; window.nScene++; }); liveOn("map", m => maps.push(m)); liveOn("patch", m => patches.push(m));
  liveOn("blob", m => pics.push({ id: String(m.id), size: m.blob.size, blob: m.blob }));
  /* the mean brightness (0-255) of a rectangle of squares on the map picture this page holds */
  window.meanAt = (x, y, w, h) => { const cv = LIVEV.mapImg, px = cv.width / LIVEV.scene.map.W, m = Math.max(1, Math.floor(px / 4)), g = cv.getContext("2d").getImageData(x * px + m, y * px + m, Math.max(1, w * px - 2 * m), Math.max(1, h * px - 2 * m)).data; let s = 0; for (let i = 0; i < g.length; i += 4) s += (g[i] + g[i + 1] + g[i + 2]) / 3; return s / (g.length / 4); };
});
const counts = p => p.evaluate(() => ({ whole: pics.filter(b => b.id.startsWith("map:")).length, patch: pics.filter(b => b.id.startsWith("patch:")).length, heads: patches.length, ver: LIVEV.mapVer }));
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-live5a.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-live5a.js", String(PORT)], { cwd: ROOT });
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
    const dmCtx = await mkCtx();
    /* a stand-in screen wake lock on the DM's page, counting what is asked for and released */
    await dmCtx.addInitScript(() => {
      window.__wake = { req: 0, rel: 0, types: [] };
      Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async type => { __wake.req++; __wake.types.push(type); const s = { released: false, addEventListener() { }, release: async () => { if (!s.released) { s.released = true; __wake.rel++; } } }; return s; } } });
    });
    const dm = await dmCtx.newPage(); watch(dm, "dm");
    await signUp(dm, "Kit", "kit@example.com"); await dm.waitForSelector("#dmForm");
    await dm.fill("#dCamp", "Velmor"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
    const code = await dm.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0].code);
    const { p: pia, id: piaId } = await join("Pia", "pia@example.com", code);
    const { p: rex, id: rexId } = await join("Rex", "rex@example.com", code);
    await dm.waitForTimeout(2000);

    // ---- the DM opens a map: everything revealed except its last two rooms, the heroes in the first room, a goblin beside them
    const owners = () => dm.evaluate(([a, b]) => { Portal.ownerOf = id => ({ pcPia: a, pcRex: b })[id] || null; }, [piaId, rexId]);
    await owners();
    const m1 = await dm.evaluate(() => {
      const c = Store.get(Portal.linkedTrackerId());
      c.party = [{ id: "pa", name: "Pia", pcId: "pcPia" }, { id: "pr", name: "Rex", pcId: "pcRex" }]; Store.save(c); renderCampList();
      location.hash = "map"; $("#mapSeed").value = "LV5A"; renderMap(); selectMapCampaign(c.id); mapMode("run");
      tokAdd("Pia", "pc", null, { partyId: "pa" }); tokAdd("Rex", "pc", null, { partyId: "pr" }); tokAdd("Goblin", "foe");
      const d = currentMap, n = d.rooms.length; HOST.fog.fill(1);
      for (const r of [d.rooms[n - 1], d.rooms[n - 2]]) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) HOST.fog[y * d.W + x] = 0;
      tokChanged();
      return { id: liveMapId(d), W: d.W, H: d.H, ppg: liveMapPpg(d), rooms: d.rooms.map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h })), goblin: String(HOST.tokens.find(t => t.name === "Goblin").id) };
    });
    const A = m1.rooms[m1.rooms.length - 1], B = m1.rooms[m1.rooms.length - 2];
    check("set-up: the test map has rooms to hide and reveal", m1.rooms.length >= 4 && A.w >= 2 && A.h >= 2, JSON.stringify(m1.rooms));
    check("wake lock: nothing is asked for before going live", await dm.evaluate(() => __wake.req === 0));
    await dm.click("#liveGo");
    await dm.waitForFunction(() => LIVE.role === "dm" && !$("#liveEnd").hidden, null, { timeout: 10000 }).catch(() => { });
    await dm.waitForFunction(() => __wake.req > 0, null, { timeout: 3000 }).catch(() => { });
    const w1 = await dm.evaluate(() => ({ ...__wake, held: !!LIVE_WAKE }));
    check("wake lock: going live asks the browser to keep the screen awake", w1.req === 1 && w1.types[0] === "screen" && w1.held && w1.rel === 0, JSON.stringify(w1));
    /* the browser drops a wake lock when the tab is hidden: coming back asks again */
    const w2 = await dm.evaluate(async () => { const w = LIVE_WAKE; LIVE_WAKE = null; await w.release(); document.dispatchEvent(new Event("visibilitychange")); await new Promise(r => setTimeout(r, 100)); return { ...__wake, held: !!LIVE_WAKE }; });
    check("wake lock: asked for again when the tab becomes visible and the lock was lost", w2.req === 2 && w2.held, JSON.stringify(w2));
    await hook(pia); await hook(rex);
    const jr = await Promise.all([pia.evaluate(() => liveJoin()), rex.evaluate(() => liveJoin())]);
    for (const p of [pia, rex]) await p.waitForFunction(() => window.nScene > 0 && LIVEV.mapImg && pics.some(b => b.id.startsWith("map:")), null, { timeout: 20000 }).catch(() => { });
    check("set-up: both players join and get the whole map picture first", jr[0] === true && jr[1] === true && await pia.evaluate(() => maps.length === 1 && typeof maps[0].rev === "string" && maps[0].px > 0 && pics.filter(b => b.id.startsWith("map:")).length === 1 && patches.length === 0));
    await dm.waitForTimeout(800);

    // ---- (a) (b) (c) a reveal sends a patch: room A except its middle square
    const hid = { x: A.x + Math.floor(A.w / 2), y: A.y + Math.floor(A.h / 2) };
    const before = await pia.evaluate(([A, B]) => ({ a: meanAt(A.x, A.y, A.w, A.h), b: meanAt(B.x, B.y, B.w, B.h), whole: pics.find(b => b.id.startsWith("map:")).size, canvas: LIVEV.mapImg instanceof HTMLCanvasElement }), [A, B]);
    check("patch: before the reveal the hidden rooms are black in the player's picture", before.canvas && before.a <= 8 && before.b <= 8, JSON.stringify(before));
    const c0 = await counts(pia);
    await dm.evaluate(([A, hid]) => { const d = currentMap; for (let y = A.y; y < A.y + A.h; y++) for (let x = A.x; x < A.x + A.w; x++) HOST.fog[y * d.W + x] = x === hid.x && y === hid.y ? 0 : 1; tokChanged(); }, [A, hid]);
    await pia.waitForFunction(v => LIVEV.mapVer > v, c0.ver, { timeout: 8000 }).catch(() => { });
    await pia.waitForTimeout(300);
    const c1 = await counts(pia), ph = await pia.evaluate(() => patches[patches.length - 1] || null);
    check("patch: a fog reveal sends the player a patch, not a whole picture", c1.patch === c0.patch + 1 && c1.whole === c0.whole && c1.heads === c0.heads + 1, JSON.stringify([c0, c1]));
    check("patch: the patch is the rectangle of the newly revealed squares, at the picture's pixels per square", !!ph && ph.map === m1.id && ph.n === 1 && ph.x === A.x && ph.y === A.y && ph.w === A.w && ph.h === A.h && ph.px === await pia.evaluate(() => maps[0].px) && ph.rev === await pia.evaluate(() => maps[0].rev), JSON.stringify([ph, A]));
    const after = await pia.evaluate(([A, B, hid]) => ({ corner: meanAt(A.x, A.y, 1, 1), hid: meanAt(hid.x, hid.y, 1, 1), b: meanAt(B.x, B.y, B.w, B.h), patch: pics[pics.length - 1].size }), [A, B, hid]);
    check("patch: the player's picture now shows the newly revealed squares (and the other hidden room stays black)", after.corner > 30 && after.b <= 8, JSON.stringify(after));
    check("patch: a small reveal's picture is much smaller than the whole picture", after.patch * 5 < before.whole, JSON.stringify({ patch: after.patch, whole: before.whole }));
    /* the safety rule: decode exactly what the player was sent */
    const safe = await pia.evaluate(async ([A, hid]) => {
      const b = pics[pics.length - 1], h = patches[patches.length - 1], bmp = await createImageBitmap(b.blob), cv = document.createElement("canvas"); cv.width = bmp.width; cv.height = bmp.height;
      const g = cv.getContext("2d"); g.drawImage(bmp, 0, 0);
      const sq = (x, y) => { const d = g.getImageData((x - h.x) * h.px + 2, (y - h.y) * h.px + 2, h.px - 4, h.px - 4).data; let max = 0, sum = 0; for (let i = 0; i < d.length; i += 4) { max = Math.max(max, d[i], d[i + 1], d[i + 2]); sum += (d[i] + d[i + 1] + d[i + 2]) / 3; } return { max, mean: sum / (d.length / 4) }; };
      return { id: b.id, w: bmp.width, h: bmp.height, want: [h.w * h.px, h.h * h.px], hidden: sq(hid.x, hid.y), shown: sq(A.x, A.y) };
    }, [A, hid]);
    const raw = await dm.evaluate(([hid]) => { const d = currentMap, k = liveMapPpg(d), src = mapVttPicture(d, k), cv = document.createElement("canvas"); cv.width = k; cv.height = k; const g = cv.getContext("2d"); g.drawImage(src, hid.x * src.width / d.W, hid.y * src.height / d.H, src.width / d.W, src.height / d.H, 0, 0, k, k); const p = g.getImageData(0, 0, k, k).data; let s = 0; for (let i = 0; i < p.length; i += 4) s += (p[i] + p[i + 1] + p[i + 2]) / 3; return s / (p.length / 4); }, [hid]);
    check("safety: the patch as received is the size it says", safe.w === safe.want[0] && safe.h === safe.want[1] && /^patch:[a-z0-9]+:1$/.test(safe.id), JSON.stringify(safe));
    check("safety: a still-hidden square inside the patch's rectangle is black in what the player received (the DM's own map isn't black there)", safe.hidden.max <= 24 && safe.shown.mean > 30 && raw > 30, JSON.stringify({ safe, raw }));
    check("safety: the hidden square is black on the player's picture too", after.hid <= 8, JSON.stringify(after));

    // ---- hiding squares sends no picture; revealing them again sends none either (the player already has them)
    await dm.evaluate(([A]) => { const d = currentMap; for (let y = A.y; y < A.y + A.h; y++) for (let x = A.x; x < A.x + A.w; x++) HOST.fog[y * d.W + x] = 0; tokChanged(); }, [A]);
    await pia.waitForFunction(([A, W]) => fogDecode(scene.fog, scene.map.W * scene.map.H)[A.y * W + A.x] === 0, [A, m1.W], { timeout: 5000 }).catch(() => { });
    await pia.waitForTimeout(1200);
    const c2 = await counts(pia);
    check("patch: hiding squares again sends no picture at all (the fog covers them)", c2.patch === c1.patch && c2.whole === c1.whole, JSON.stringify([c1, c2]));
    // the middle square, never sent before, is revealed with the rest: only it is new
    await dm.evaluate(([A]) => { const d = currentMap; for (let y = A.y; y < A.y + A.h; y++) for (let x = A.x; x < A.x + A.w; x++) HOST.fog[y * d.W + x] = 1; tokChanged(); }, [A]);
    await pia.waitForFunction(v => LIVEV.mapVer > v, c2.ver, { timeout: 8000 }).catch(() => { });
    await pia.waitForTimeout(300);
    const ph2 = await pia.evaluate(([hid]) => ({ h: patches[patches.length - 1], mean: meanAt(hid.x, hid.y, 1, 1) }), [hid]);
    check("patch: a later reveal sends only the squares the player doesn't have yet, in order", ph2.h.n === 2 && ph2.h.x === hid.x && ph2.h.y === hid.y && ph2.h.w === 1 && ph2.h.h === 1 && ph2.mean > 30, JSON.stringify(ph2));
    check("patch: every player gets the same patches with the DM's plain fog", await rex.evaluate(() => patches.length === 2 && pics.filter(b => b.id.startsWith("patch:")).length === 2 && pics.filter(b => b.id.startsWith("map:")).length === 1));

    // ---- the player's page checks every patch it is sent
    const bad = await pia.evaluate(async () => {
      const mk = async (w, h) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return createImageBitmap(cv); };
      const px = LIVEV.mapPx, base = { map: LIVEV.mapImgId, rev: LIVEV.mapRev, n: LIVEV.mapN + 1, x: 0, y: 0, w: 1, h: 1, px }, one = await mk(px, px), W = LIVEV.scene.map.W, ver = LIVEV.mapVer;
      const out = {
        rev: liveMapPatch({ ...base, rev: "zzzz" }, one), map: liveMapPatch({ ...base, map: "other" }, one), order: liveMapPatch({ ...base, n: base.n + 1 }, one), again: liveMapPatch({ ...base, n: base.n - 1 }, one),
        off: liveMapPatch({ ...base, x: W }, one), size: liveMapPatch({ ...base, w: 2 }, one), px: liveMapPatch({ ...base, px: px + 1 }, await mk(px + 1, px + 1)), same: LIVEV.mapVer === ver
      };
      const n0 = LIVEV.patches.size;
      for (const m of [{ t: "patch", map: base.map, rev: base.rev, n: 1.5, x: 0, y: 0, w: 1, h: 1, px }, { t: "patch", map: base.map, rev: "<b>", n: 1, x: 0, y: 0, w: 1, h: 1, px }, { t: "patch", map: base.map, rev: base.rev, n: 1, x: -1, y: 0, w: 1, h: 1, px }, { t: "patch", map: base.map, rev: base.rev, n: 1, x: 0, y: 0, w: 99999, h: 1, px }, { t: "patch", map: 5, rev: base.rev, n: 1, x: 0, y: 0, w: 1, h: 1, px }]) liveFire("patch", m, "dm");
      out.heads = LIVEV.patches.size === n0;
      return out;
    });
    check("player: a patch for another picture or map, out of order, off the map or the wrong size is refused, and nothing is drawn", Object.entries(bad).every(([k, v]) => (k === "same" || k === "heads") ? v === true : v === false), JSON.stringify(bad));

    // ---- (d) whole pictures: found secret doors change the base picture
    const c3 = await counts(pia);
    await dm.evaluate(() => { HOST.found.add("1,1"); tokChanged(); });
    await pia.waitForFunction(n => pics.filter(b => b.id.startsWith("map:")).length > n, c3.whole, { timeout: 8000 }).catch(() => { });
    const c4 = await counts(pia);
    check("whole picture: a found secret door (a new base picture) sends a whole picture, with a new name for its patches", c4.whole === c3.whole + 1 && c4.patch === c3.patch && await pia.evaluate(() => maps.length === 2 && maps[1].rev !== maps[0].rev), JSON.stringify([c3, c4]));

    // ---- (d) (e) another map, all fogged, with lighting on: each player gets their own patches
    const m2 = await dm.evaluate(() => {
      $("#mapSeed").value = "LV5B"; renderMap(); const d = currentMap, n = d.rooms.length;
      tokAdd("Pia", "pc", null, { partyId: "pa" }); tokAdd("Rex", "pc", null, { partyId: "pr" });
      const P = HOST.tokens.find(t => t.name === "Pia"), R = HOST.tokens.find(t => t.name === "Rex"), far = d.rooms.slice().sort((a, b) => Math.hypot(b.cx - d.rooms[0].cx, b.cy - d.rooms[0].cy) - Math.hypot(a.cx - d.rooms[0].cx, a.cy - d.rooms[0].cy))[0];
      P.x = d.rooms[0].cx; P.y = d.rooms[0].cy; P.dv = 15; R.x = far.cx; R.y = far.cy; R.dv = 15;
      HOST.fog.fill(0); const L = liveLightOf(); L.on = true; L.ambient = "dark"; L.seen = true; L.lights = []; liveLightChanged(); tokChanged();
      return { id: liveMapId(d), W: d.W, H: d.H, pia: { x: P.x, y: P.y }, rex: { x: R.x, y: R.y }, n };
    });
    for (const p of [pia, rex]) await p.waitForFunction(id => scene.map.id === id && LIVEV.mapImgId === id && LIVEV.mapImg, m2.id, { timeout: 10000 }).catch(() => { });
    await pia.waitForTimeout(500);
    const c5 = await counts(pia), r5 = await counts(rex);
    check("whole picture: a new map sends a whole picture", c5.whole === c4.whole + 1 && c5.patch === c4.patch && await pia.evaluate(id => maps[maps.length - 1].id === id && LIVEV.mapN === 0, m2.id), JSON.stringify([c4, c5]));
    check("lighting: the heroes stand far apart on the new map", Math.abs(m2.pia.x - m2.rex.x) + Math.abs(m2.pia.y - m2.rex.y) > 8, JSON.stringify(m2));
    await dm.evaluate(() => { HOST.fog.fill(1); tokChanged(); });
    for (const [p, c] of [[pia, c5], [rex, r5]]) await p.waitForFunction(v => LIVEV.mapVer > v, c.ver, { timeout: 8000 }).catch(() => { });
    await pia.waitForTimeout(400);
    const lp = await Promise.all([pia, rex].map(p => p.evaluate(() => ({ h: patches[patches.length - 1], whole: pics.filter(b => b.id.startsWith("map:")).length, patch: pics.filter(b => b.id.startsWith("patch:")).length, n: LIVEV.mapN }))));
    const inside = (h, t) => h && t.x >= h.x && t.x < h.x + h.w && t.y >= h.y && t.y < h.y + h.h;
    check("lighting: each player is sent a patch (not a whole picture) of what their own hero sees", lp[0].whole === c5.whole && lp[1].whole === r5.whole && lp[0].patch === c5.patch + 1 && lp[1].patch === r5.patch + 1 && lp[0].n === 1 && lp[1].n === 1, JSON.stringify(lp));
    check("lighting: the patches are per player: each holds its own hero and not the other's", inside(lp[0].h, m2.pia) && !inside(lp[0].h, m2.rex) && inside(lp[1].h, m2.rex) && !inside(lp[1].h, m2.pia) && lp[0].h.rev !== lp[1].h.rev, JSON.stringify(lp));
    const lsafe = await Promise.all([[pia, m2.rex], [rex, m2.pia]].map(([p, other]) => p.evaluate(o => ({ other: meanAt(o.x, o.y, 1, 1), own: (() => { const t = scene.tokens.find(t => t.mine); return meanAt(t.x, t.y, 1, 1); })() }), other)));
    check("lighting safety: a player's picture is black where only the other player's hero sees", lsafe.every(s => s.other <= 8), JSON.stringify(lsafe));
    /* every square outside what a player may draw is black in the picture they hold */
    const lall = await pia.evaluate(() => { const sc = scene, fog = fogDecode(sc.fog, sc.map.W * sc.map.H); let worst = 0, open = 0; for (let y = 0; y < sc.map.H; y++) for (let x = 0; x < sc.map.W; x++) { if (fog[y * sc.map.W + x] === 1) { open++; continue; } worst = Math.max(worst, meanAt(x, y, 1, 1)); } return { worst, open }; });
    check("lighting safety: every square the player may not draw is black in the picture on their device", lall.worst <= 8 && lall.open > 0 && lall.open < m2.W * m2.H / 2, JSON.stringify(lall));
    // Pia walks to another room: only Pia gets another patch
    const cp = await counts(pia), cr = await counts(rex);
    const step = await dm.evaluate(() => { const d = currentMap, P = HOST.tokens.find(t => t.name === "Pia"), R = HOST.tokens.find(t => t.name === "Rex"), far = (r, t) => Math.abs(r.cx - t.x) + Math.abs(r.cy - t.y) > 8, to = d.rooms.find(r => far(r, P) && far(r, R)); if (!to) return null; P.x = to.cx; P.y = to.cy; tokChanged(); return [to.cx, to.cy]; });
    await pia.waitForFunction(v => LIVEV.mapVer > v, cp.ver, { timeout: 8000 }).catch(() => { });
    await pia.waitForTimeout(900);
    const cp2 = await counts(pia), cr2 = await counts(rex);
    check("lighting: when one hero moves, only that hero's player is sent a patch", !!step && cp2.patch === cp.patch + 1 && cp2.whole === cp.whole && cr2.patch === cr.patch && cr2.whole === cr.whole, JSON.stringify([step, cp, cp2, cr, cr2]));
    // lighting off: nearly the whole map is new to both players, so each gets a whole picture
    await dm.evaluate(() => { liveLightOf().on = false; liveLightChanged(); tokChanged(); });
    await pia.waitForFunction(n => pics.filter(b => b.id.startsWith("map:")).length > n, cp2.whole, { timeout: 10000 }).catch(() => { });
    await pia.waitForTimeout(300);
    const c6 = await counts(pia);
    check("whole picture: a reveal of more than half the map sends a whole picture instead of a patch", c6.whole === cp2.whole + 1 && c6.patch === cp2.patch && await pia.evaluate(() => LIVEV.mapN === 0 && meanAt(0, 0, scene.map.W, scene.map.H) > 8), JSON.stringify([cp2, c6]));

    // ---- (f) the DM's page reloads mid-table
    const pre = await dm.evaluate(async ([pia, gob]) => {
      const d = currentMap; tokAdd("Goblin", "foe"); const g = HOST.tokens.find(t => t.name === "Goblin"); tokChanged();
      $("#liveLock").click(); $("#liveEnforce").click();
      const granted = liveSetMoveGrant(String(g.id), pia, true);
      const P = HOST.tokens.find(t => t.name === "Pia");
      liveAreaAdd({ id: uid("la"), shape: "sphere", x: P.x, y: P.y, dir: 0, size: 20, map: liveMapId(d), by: "DM", owner: "dm", stamp: liveTurnNow(), pin: false });
      liveAreaAdd({ id: uid("la"), shape: "cube", x: P.x, y: P.y, dir: 0, size: 10, map: liveMapId(d), by: "Pia", owner: pia, stamp: null, pin: false }); /* a player's unpinned area: not kept */
      await new Promise(r => setTimeout(r, 400));
      const key = "dmforge.liveResume.v1." + Portal.userId(), snap = JSON.parse(sessionStorage.getItem(key) || "null");
      return { granted, gob: String(g.id), sid: LIVE.sid, map: liveMapId(d), key, snap, inLocal: Object.keys(localStorage).some(k => k.includes("liveResume")), inBackup: BACKUP_KEYS.some(k => String(k).includes("liveResume")) };
    }, [piaId, m1.goblin]);
    check("resume: while hosting, the tab keeps a snapshot in sessionStorage only (campaign, map, lock, Enforce speed, grants, the DM's areas)", pre.granted && !!pre.snap && pre.snap.map === pre.map && pre.snap.locked === true && pre.snap.enforce === true && pre.snap.grants.length === 1 && pre.snap.grants[0].uid === piaId && pre.snap.areas.length === 1 && pre.snap.areas[0].owner === "dm" && !pre.inLocal && !pre.inBackup, JSON.stringify(pre));
    await pia.waitForFunction(() => scene.locked === true && scene.enforce === true && scene.areas.length >= 1, null, { timeout: 5000 }).catch(() => { });
    for (const p of [pia, rex]) await p.evaluate(() => { window.clicks = 0; document.addEventListener("click", () => window.clicks++, true); window.nScene = 0; window.scene = null; window.picN = pics.length; });
    await dm.reload(); await ready(dm);
    await dm.waitForFunction(() => typeof LIVE !== "undefined" && LIVE.role === "dm" && LIVE.sid, null, { timeout: 40000 }).catch(() => { });
    await dm.waitForTimeout(400);
    const post = await dm.evaluate(([pia, gob]) => ({ role: LIVE.role, sid: LIVE.sid, mode: MAPMODE.m, hash: location.hash, map: currentMap ? liveMapId(currentMap) : null, locked: LIVE.locked, enforce: LIVE.enforce, grant: liveHasMoveGrant(gob, pia), areas: LIVE_AREAS.map(a => a.owner + ":" + a.shape), end: !$("#liveEnd").hidden, lockText: $("#liveLock").textContent, wake: __wake.req, grantUi: $("#liveGrantList").textContent }), [piaId, pre.gob]);
    check("resume: after a reload the DM's page goes live again by itself, on the same map, in Run", post.role === "dm" && !!post.sid && post.sid !== pre.sid && post.mode === "run" && post.hash === "#map" && post.map === pre.map && post.end, JSON.stringify(post));
    check("resume: the movement lock, Enforce speed, the movement grant and the DM's spell area come back (a player's unpinned area doesn't)", post.locked === true && post.enforce === true && post.grant === true && post.areas.join() === "dm:sphere" && /Unlock/.test(post.lockText) && /Goblin/.test(post.grantUi), JSON.stringify(post));
    check("wake lock: asked for again on the resumed table", post.wake >= 1, JSON.stringify(post.wake));
    await owners();
    for (const p of [pia, rex]) await p.waitForFunction(sid => LIVE.sid === sid && LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open" && window.scene, post.sid, { timeout: 60000 }).catch(() => { });
    await pia.waitForFunction(() => window.scene && scene.areas.length === 1, null, { timeout: 8000 }).catch(() => { });
    const back = await Promise.all([pia, rex].map(p => p.evaluate(([sid, gob]) => ({ sid: LIVE.sid === sid, open: !!(LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open"), clicks: window.clicks, locked: window.scene && scene.locked, enforce: window.scene && scene.enforce, areas: window.scene ? scene.areas.length : -1, gob: window.scene ? (scene.tokens.find(t => t.id === gob) || {}).canMove : null, map: window.scene && scene.map.id }), [post.sid, pre.gob])));
    check("resume: both players are back on the new table without clicking anything", back.every(b => b.sid && b.open && b.clicks === 0 && b.map === pre.map), JSON.stringify(back));
    check("resume: the players' scenes carry the restored lock, Enforce speed, grant and area", back.every(b => b.locked === true && b.enforce === true && b.areas === 1) && back[0].gob === true && back[1].gob !== true, JSON.stringify(back));
    check("resume: a player back on a new connection gets a whole picture first", await pia.evaluate(() => { const got = pics.slice(picN).filter(b => b.id.startsWith("map:") || b.id.startsWith("patch:")); return got.length >= 1 && got[0].id.startsWith("map:") && !!LIVEV.mapImg; }));

    // ---- a snapshot older than 3 minutes, or malformed, is never used
    const old = await dm.evaluate(() => { const k = "dmforge.liveResume.v1." + Portal.userId(), s = JSON.parse(sessionStorage.getItem(k)); const ok = !!liveResumeRead(k); sessionStorage.setItem("t.old", JSON.stringify({ ...s, at: Date.now() - 181000 })); sessionStorage.setItem("t.future", JSON.stringify({ ...s, at: Date.now() + 60000 })); sessionStorage.setItem("t.bad", JSON.stringify({ ...s, camp: 5 })); sessionStorage.setItem("t.junk", "{nope"); const r = { ok, old: liveResumeRead("t.old"), future: liveResumeRead("t.future"), bad: liveResumeRead("t.bad"), junk: liveResumeRead("t.junk") }; for (const x of ["t.old", "t.future", "t.bad", "t.junk"]) sessionStorage.removeItem(x); return r; });
    check("resume: a snapshot over 3 minutes old, from the future or malformed is refused", old.ok && old.old === null && old.future === null && old.bad === null && old.junk === null, JSON.stringify(old));

    // ---- (g) (h) End: the snapshot goes, the wake lock is released, and a reload doesn't resume
    await dm.click("#liveEnd");
    await dm.waitForFunction(() => LIVE.role === null && __wake.rel > 0, null, { timeout: 8000 }).catch(() => { });
    const ended = await dm.evaluate(() => ({ role: LIVE.role, keys: Object.keys(sessionStorage).filter(k => k.includes("liveResume")), wake: { ...__wake }, held: !!LIVE_WAKE }));
    check("End: the snapshot is removed", ended.role === null && ended.keys.length === 0, JSON.stringify(ended));
    check("wake lock: released when the DM ends the table", ended.wake.rel === ended.wake.req && !ended.held, JSON.stringify(ended));
    await dm.reload(); await ready(dm);
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM() && typeof Cloud !== "undefined" && Cloud.on, null, { timeout: 20000 }).catch(() => { });
    await dm.waitForTimeout(6000);
    const noRes = await dm.evaluate(async () => ({ role: LIVE.role, on: (await (await fetch("/api/campaigns/" + Portal.campId() + "/live")).json()).on, wake: __wake.req }));
    check("End: after the DM pressed End, a reload does not go live again", noRes.role === null && noRes.on === false && noRes.wake === 0, JSON.stringify(noRes));

    // ---- a closed table and a takeover remove the snapshot too
    const gone = await dm.evaluate(async () => {
      const has = () => Object.keys(sessionStorage).some(k => k.includes("liveResume")), out = {};
      location.hash = "map"; await new Promise(r => setTimeout(r, 200)); if (!currentMap) renderMap(); selectMapCampaign(Portal.linkedTrackerId()); mapMode("run");
      out.go1 = await liveGoLive(); liveResumeSave(true); out.has1 = has(); liveHostClosed(); out.closed = !has() && LIVE.role === null;
      await new Promise(r => setTimeout(r, 300));
      out.go2 = await liveGoLive(); liveResumeSave(true); out.has2 = has(); liveTakenOver(); out.taken = !has() && LIVE.role === null;
      await new Promise(r => setTimeout(r, 300));
      out.wake = __wake.rel === __wake.req && !LIVE_WAKE;
      return out;
    });
    check("resume: \"The live table has closed\" and a takeover by another tab both remove the snapshot and release the wake lock", gone.go1 && gone.has1 && gone.closed && gone.go2 && gone.has2 && gone.taken && gone.wake, JSON.stringify(gone));
    check("no page errors", errs.length === 0, errs.join(" | "));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} FAILED` : "\nAll live table stage 5A checks passed"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

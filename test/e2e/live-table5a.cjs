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

    // ---- the player's recovery: a patch that doesn't fit is dropped, the page says hello, and a whole picture comes
    const cR = await counts(pia), rR = await counts(rex);
    await dm.evaluate(([B, pia]) => { LIVE_SENT.get(pia).n += 5; /* as if patches had been lost on the way to Pia */ const d = currentMap; for (let y = B.y; y < B.y + B.h; y++) for (let x = B.x; x < B.x + B.w; x++) HOST.fog[y * d.W + x] = 1; tokChanged(); }, [B, piaId]);
    await pia.waitForFunction(n => pics.filter(b => b.id.startsWith("map:")).length > n, cR.whole, { timeout: 12000 }).catch(() => { });
    await pia.waitForTimeout(400);
    const cR2 = await counts(pia), rR2 = await counts(rex), recB = await pia.evaluate(B => ({ mean: meanAt(B.x, B.y, B.w, B.h), n: LIVEV.mapN, last: patches[patches.length - 1].n }), B);
    check("player: a patch out of order is refused, the page asks again, and a whole picture brings it up to date", cR2.whole === cR.whole + 1 && cR2.patch === cR.patch + 1 && recB.last > 3 && recB.n === 0 && recB.mean > 30, JSON.stringify([cR, cR2, recB]));
    check("player: the other player, whose patches were in order, just gets the patch", rR2.whole === rR.whole && rR2.patch === rR.patch + 1, JSON.stringify([rR, rR2]));
    // ---- the player's page bounds what it decodes: a join's worth of token pictures all arrive, only a flood is cut, and no oversized picture is kept
    const q = await pia.evaluate(async () => {
      const mk = (w, h) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return new Promise(r => cv.toBlob(r, "image/png")); };
      const small = await mk(4, 4), big = await mk(5000, 2), settle = async () => { await LIVEV.picQ; await new Promise(r => setTimeout(r, 150)); await LIVEV.picQ; };
      await settle();
      /* a big table: 60 token pictures land together and every one is kept */
      for (let i = 0; i < 60; i++) liveFire("blob", { t: "blob", id: "tq" + i, blob: small }, "dm");
      await settle();
      const kept = [...LIVEV.pics.keys()].filter(k => k.startsWith("tq")).length;
      for (const k of [...LIVEV.pics.keys()]) if (/^tq\d+$/.test(k)) LIVEV.pics.delete(k);
      /* a flood: never more than the limit waiting at once */
      let most = 0; for (let i = 0; i < 400; i++) { liveFire("blob", { t: "blob", id: "tf" + i, blob: small }, "dm"); most = Math.max(most, LIVEV.picWait); }
      await settle();
      for (const k of [...LIVEV.pics.keys()]) if (/^tf\d+$/.test(k)) LIVEV.pics.delete(k);
      liveFire("blob", { t: "blob", id: "tbig", blob: big }, "dm"); liveFire("blob", { t: "blob", id: "tok", blob: small }, "dm"); await settle();
      const out = { kept, most, limit: LIVE_PIC_QUEUE, big: LIVEV.pics.has("tbig"), ok: LIVEV.pics.has("tok"), wait: LIVEV.picWait };
      for (const k of [...LIVEV.pics.keys()]) if (/^t(q\d+|big|ok)$/.test(k)) LIVEV.pics.delete(k);
      return out;
    });
    check("player: 60 token pictures arriving together are all kept, a flood of 400 never queues past the limit, an oversized picture is not kept, and the queue empties", q.kept === 60 && q.limit === 96 && q.most === 96 && q.big === false && q.ok === true && q.wait === 0, JSON.stringify(q));
    // ---- an imported picture's grid alignment is part of what makes a picture whole
    const al = await dm.evaluate(() => { const f = { kind: "image", params: { kind: "image", imgId: "t5a", W: 10, H: 10, name: "T" }, W: 10, H: 10, px: 50, ox: 0, oy: 0 }, a = livePicBase(f); f.ox = 7; const b = livePicBase(f); f.ox = 0; f.oy = 3; const c = livePicBase(f); f.oy = 0; f.px = 48; const e = livePicBase(f); f.px = 50; return { ox: a !== b, oy: a !== c, px: a !== e, back: livePicBase(f) === a }; });
    check("whole picture: re-aligning an imported map's grid (square size or offset) changes the base, so a whole picture is sent", al.ox && al.oy && al.px && al.back, JSON.stringify(al));

    // ---- (d) whole pictures: found secret doors change the base picture
    const c3 = await counts(pia);
    await dm.evaluate(() => { HOST.found.add("1,1"); tokChanged(); });
    await pia.waitForFunction(n => pics.filter(b => b.id.startsWith("map:")).length > n, c3.whole, { timeout: 8000 }).catch(() => { });
    const c4 = await counts(pia);
    check("whole picture: a found secret door (a new base picture) sends a whole picture, with a new name for its patches", c4.whole === c3.whole + 1 && c4.patch === c3.patch && await pia.evaluate(() => maps.length === 3 && maps[2].rev !== maps[1].rev), JSON.stringify([c3, c4]));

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
      /* an older saved copy of this map (another name and look): the resume must bring back the map as it was live */
      const c = Store.get(Portal.linkedTrackerId()); c.maps = c.maps || []; c.maps.push({ ...d.params, id: "m5a-old", name: "Old saved name", style: d.params.style === "blue" ? "parchment" : "blue", saved: Date.now() }); Store.save(c);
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
    const ver = await dm.evaluate(() => ({ name: currentMap.params.name, style: currentMap.params.style || "", saved: (Store.get(Portal.linkedTrackerId()).maps || []).some(m => m.id === "m5a-old") }));
    check("resume: the map comes back as it was live, not as an older saved copy", ver.saved && ver.name === pre.snap.gen.name && ver.name !== "Old saved name" && ver.style === (pre.snap.gen.style || ""), JSON.stringify(ver));
    check("wake lock: asked for again on the resumed table", post.wake >= 1, JSON.stringify(post.wake));
    await owners();
    for (const p of [pia, rex]) await p.waitForFunction(sid => LIVE.sid === sid && LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open" && window.scene, post.sid, { timeout: 60000 }).catch(() => { });
    await pia.waitForFunction(() => window.scene && scene.areas.length === 1, null, { timeout: 8000 }).catch(() => { });
    const back = await Promise.all([pia, rex].map(p => p.evaluate(([sid, gob]) => ({ sid: LIVE.sid === sid, open: !!(LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open"), clicks: window.clicks, locked: window.scene && scene.locked, enforce: window.scene && scene.enforce, areas: window.scene ? scene.areas.length : -1, gob: window.scene ? (scene.tokens.find(t => t.id === gob) || {}).canMove : null, map: window.scene && scene.map.id }), [post.sid, pre.gob])));
    check("resume: both players are back on the new table without clicking anything", back.every(b => b.sid && b.open && b.clicks === 0 && b.map === pre.map), JSON.stringify(back));
    check("resume: the players' scenes carry the restored lock, Enforce speed, grant and area", back.every(b => b.locked === true && b.enforce === true && b.areas === 1) && back[0].gob === true && back[1].gob !== true, JSON.stringify(back));
    /* the picture follows the scene in 16 KB pieces, so wait for it to land and be drawn */
    await pia.waitForFunction(() => pics.slice(picN).some(b => b.id.startsWith("map:") || b.id.startsWith("patch:")) && !!LIVEV.mapImg && LIVEV.picWait === 0, null, { timeout: 20000 }).catch(() => { });
    const first = await pia.evaluate(() => { const got = pics.slice(picN).filter(b => b.id.startsWith("map:") || b.id.startsWith("patch:")); return { ids: got.map(b => b.id.slice(0, 12)), img: !!LIVEV.mapImg }; });
    check("resume: a player back on a new connection gets a whole picture first", first.ids.length >= 1 && first.ids[0].startsWith("map:") && first.img, JSON.stringify(first));

    // ---- a snapshot older than 3 minutes, or malformed, is never used
    const old = await dm.evaluate(() => { const k = "dmforge.liveResume.v1." + Portal.userId(), s = JSON.parse(sessionStorage.getItem(k)); const ok = !!liveResumeRead(k); sessionStorage.setItem("t.old", JSON.stringify({ ...s, at: Date.now() - 181000 })); sessionStorage.setItem("t.future", JSON.stringify({ ...s, at: Date.now() + 60000 })); sessionStorage.setItem("t.bad", JSON.stringify({ ...s, camp: 5 })); sessionStorage.setItem("t.junk", "{nope"); const r = { ok, old: liveResumeRead("t.old"), future: liveResumeRead("t.future"), bad: liveResumeRead("t.bad"), junk: liveResumeRead("t.junk") }; for (const x of ["t.old", "t.future", "t.bad", "t.junk"]) sessionStorage.removeItem(x); return r; });
    check("resume: a snapshot over 3 minutes old, from the future or malformed is refused", old.ok && old.old === null && old.future === null && old.bad === null && old.junk === null, JSON.stringify(old));

    // ---- a removed player stays removed after the DM's reload (owner, 2026-12-21)
    await dm.evaluate(id => { window.confirmBox = () => Promise.resolve(true); return liveRemove(id); }, rexId);
    await rex.waitForFunction(() => LIVE.why === "removed", null, { timeout: 8000 }).catch(() => { });
    await dm.waitForTimeout(500);
    const rm0 = await dm.evaluate(id => ({ snap: (JSON.parse(sessionStorage.getItem("dmforge.liveResume.v1." + Portal.userId())) || {}).removed, sid: LIVE.sid, has: LIVE_REMOVED.has(id) }), rexId);
    check("removed: the snapshot lists the removed player", rm0.has && Array.isArray(rm0.snap) && rm0.snap.length === 1 && rm0.snap[0].uid === rexId && rm0.snap[0].name === "Rex", JSON.stringify(rm0));
    await pia.evaluate(() => { window.scene = null; });
    await dm.reload(); await ready(dm);
    await dm.waitForFunction(() => typeof LIVE !== "undefined" && LIVE.role === "dm" && LIVE.sid, null, { timeout: 40000 }).catch(() => { });
    await owners();
    await pia.waitForFunction(sid => LIVE.sid === sid && LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open" && window.scene, await dm.evaluate(() => LIVE.sid), { timeout: 60000 }).catch(() => { });
    const rm1 = await dm.evaluate(id => ({ role: LIVE.role, newSid: LIVE.sid, removed: LIVE_REMOVED.get(id), told: LIVE_BLOCK_OK.has(id), row: [...document.querySelectorAll("#livePlayers li")].map(l => l.textContent).join(" | "), unblock: !!document.querySelector(`#livePlayers [data-live-unblock="${CSS.escape(id)}"]`) }), rexId);
    const srv1 = await rex.evaluate(async () => (await (await fetch("/api/campaigns/" + Portal.campId() + "/live")).json()));
    check("removed: after the reload the resumed table still lists the player as removed, and the new server session refuses them", rm1.role === "dm" && rm1.newSid !== rm0.sid && rm1.removed === "Rex" && rm1.told && rm1.unblock && srv1.on === true && srv1.sid === rm1.newSid && srv1.removed === true, JSON.stringify([rm1, srv1]));
    const rj = await rex.evaluate(async () => { const ok = await liveJoin(); liveOverlay(); return { ok, why: LIVE.why, open: !!(LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open"), text: document.querySelector("#livePausedText").textContent }; });
    check("removed: the removed player cannot rejoin the resumed table, and stays on the \"removed\" cover", rj.ok === false && rj.why === "removed" && !rj.open && /removed you/.test(rj.text) && await dm.evaluate(id => !LIVE.peers.has(id), rexId), JSON.stringify(rj));
    check("removed: the other player is back on the resumed table", await pia.evaluate(() => !!(LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open" && window.scene)));
    /* the DM's own guard: an offer from a removed player is never answered, even if the server let it through */
    const guard = await dm.evaluate(async () => { LIVE_REMOVED.set("zz-guard", "Z"); await liveAnswer({ uid: "zz-guard", name: "Z", sdp: "v=0" }).catch(() => { }); const had = LIVE.peers.has("zz-guard"); LIVE_REMOVED.delete("zz-guard"); return had; });
    check("removed: the DM's page never answers an offer from a removed player", guard === false);
    /* a removal the server didn't hear is told again on the heartbeat */
    const retry = await dm.evaluate(async id => { LIVE_BLOCK_OK.delete(id); await fetch("/api/campaigns/" + Portal.campId() + "/live/block", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ sid: LIVE.sid, uid: id, on: false }) }); await liveBeat(); await new Promise(r => setTimeout(r, 600)); return LIVE_BLOCK_OK.has(id); }, rexId);
    check("removed: a removal the server hasn't heard is sent again on the heartbeat", retry === true && (await rex.evaluate(async () => (await (await fetch("/api/campaigns/" + Portal.campId() + "/live")).json()))).removed === true);
    const lb = await dm.evaluate(id => liveUnblock(id), rexId);
    const rj2 = await rex.evaluate(() => liveJoin());
    await rex.waitForFunction(() => LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open", null, { timeout: 20000 }).catch(() => { });
    await dm.waitForTimeout(400);
    check("removed: Let back in still works after a resume", lb === true && rj2 === true && await dm.evaluate(id => !LIVE_REMOVED.has(id) && LIVE.peers.has(id) && !(JSON.parse(sessionStorage.getItem("dmforge.liveResume.v1." + Portal.userId())).removed || []).length, rexId), JSON.stringify([lb, rj2]));
    check("removed: an id longer than the server allows (64) is dropped, one of exactly 64 is kept", await dm.evaluate(() => { const keep = new Map(LIVE_REMOVED); LIVE_REMOVED.clear(); liveResumeApply({ removed: [{ uid: "a".repeat(65), name: "Long" }, { uid: "b".repeat(64), name: "Edge" }] }); const r = [...LIVE_REMOVED.keys()]; LIVE_REMOVED.clear(); for (const [k, v] of keep) LIVE_REMOVED.set(k, v); return r.length === 1 && r[0].length === 64; }));
    check("removed: a malformed removed list in a snapshot is cleaned", await dm.evaluate(() => { const keep = new Map(LIVE_REMOVED); LIVE_REMOVED.clear(); liveResumeApply({ removed: [null, 5, { uid: 7 }, { uid: "x".repeat(200), name: "A" }, { uid: "u1", name: "Bad\u0000Name" + "n".repeat(80) }, { uid: "u2" }] }); const r = [...LIVE_REMOVED]; LIVE_REMOVED.clear(); for (const [k, v] of keep) LIVE_REMOVED.set(k, v); LIVE.locked = true; LIVE.enforce = true; return r.length === 2 && r[0][0] === "u1" && r[0][1].length === 40 && !/\u0000/.test(r[0][1]) && r[1][1] === "Player"; }));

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
    // ---- another account's snapshot, or one for another campaign, never resumes
    const goRun = () => dm.evaluate(async () => { location.hash = "map"; await new Promise(r => setTimeout(r, 200)); if (!currentMap) renderMap(); selectMapCampaign(Portal.linkedTrackerId()); mapMode("run"); const ok = await liveGoLive(); liveResumeSave(true); return ok; });
    const keysGone = () => dm.waitForFunction(() => window.Portal && Portal.cloud && typeof liveResumeKeys === "function" && !liveResumeKeys().length, null, { timeout: 45000 }).then(() => true).catch(() => false);
    await goRun();
    const snapTxt = await dm.evaluate(async () => { const t = sessionStorage.getItem("dmforge.liveResume.v1." + Portal.userId()); await liveHostStop(); liveUi(); return t; });
    check("set-up: a real snapshot to copy, and the table ended", !!snapTxt && await dm.evaluate(() => LIVE.role === null && !liveResumeKeys().length));
    await dm.evaluate(t => sessionStorage.setItem("dmforge.liveResume.v1.someone-else", JSON.stringify({ ...JSON.parse(t), at: Date.now() })), snapTxt);
    await dm.reload(); await ready(dm);
    const g1 = await keysGone(); await dm.waitForTimeout(1500);
    check("resume: a snapshot kept under another account never resumes, and is removed", g1 && await dm.evaluate(() => LIVE.role === null));
    await dm.evaluate(t => sessionStorage.setItem("dmforge.liveResume.v1." + Portal.userId(), JSON.stringify({ ...JSON.parse(t), camp: "another-campaign", at: Date.now() })), snapTxt);
    await dm.reload(); await ready(dm);
    const g2 = await keysGone(); await dm.waitForTimeout(1500);
    check("resume: a snapshot for another campaign never resumes, and is removed", g2 && await dm.evaluate(() => LIVE.role === null));

    // ---- a duplicated tab carries a copy of the snapshot: it must not take over the table that is still on
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM() && Cloud.on && Store.get(Portal.linkedTrackerId()), null, { timeout: 20000 }).catch(() => { });
    const live3 = await goRun();
    const dup0 = await dm.evaluate(() => ({ sid: LIVE.sid, key: "dmforge.liveResume.v1." + Portal.userId(), snap: sessionStorage.getItem("dmforge.liveResume.v1." + Portal.userId()) }));
    const dup = await dmCtx.newPage(); watch(dup, "dup");
    await dup.addInitScript(([k, v]) => { if (!sessionStorage.getItem("t5a.dup")) { sessionStorage.setItem("t5a.dup", "1"); sessionStorage.setItem(k, v); } }, [dup0.key, dup0.snap]);
    await dup.goto(URL); await ready(dup);
    const dupGone = await dup.waitForFunction(() => window.Portal && Portal.cloud && !liveResumeKeys().length, null, { timeout: 45000 }).then(() => true).catch(() => false);
    await dup.waitForTimeout(1000);
    const dupSees = await dup.evaluate(async () => ({ role: LIVE.role, srv: (await (await fetch("/api/campaigns/" + Portal.campId() + "/live")).json()), toast: document.getElementById("toast").textContent }));
    await dm.evaluate(() => liveBeat());
    check("duplicated tab: a resume never takes over a table that is still on; the first tab keeps hosting", live3 === true && dupGone && dupSees.role === null && dupSees.srv.on === true && dupSees.srv.sid === dup0.sid && await dm.evaluate(sid => LIVE.role === "dm" && LIVE.sid === sid, dup0.sid), JSON.stringify(dupSees));
    await dup.close();

    // ---- a resume that can't finish tells the DM
    await dm.route(/\/api\/campaigns\/[^/]+\/live$/, r => r.request().method() === "GET" ? r.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : r.continue());
    await dm.reload(); await ready(dm);
    const said = await dm.waitForFunction(() => /didn't come back/.test(document.getElementById("toast").textContent), null, { timeout: 45000 }).then(() => true).catch(() => false);
    check("resume: when the table can't come back (a request failed) the DM is told, and nothing is left to resume", said && await dm.evaluate(() => LIVE.role === null && !liveResumeKeys().length));
    await dm.unroute(/\/api\/campaigns\/[^/]+\/live$/);

    // ---- a drawn map comes back from the editor's draft only when the draft is what was live
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM() && Cloud.on && Store.get(Portal.linkedTrackerId()), null, { timeout: 20000 }).catch(() => { });
    const dr = await dm.evaluate(async () => {
      const c = Store.get(Portal.linkedTrackerId()), saved = drawnBlank({ ...readMapForm(), name: "Saved copy" });
      c.maps = c.maps || []; c.maps.push(saved);
      localStorage.setItem("dmforge.mapdraft.v1", JSON.stringify({ owner: medOwner(), rec: { ...JSON.parse(JSON.stringify(saved)), name: "Older draft" } }));
      const id = "drawn|" + saved.id, name = () => currentMap && currentMap.params ? currentMap.params.name : null, out = {};
      out.okPlain = await liveResumeOpenMap({ map: id, tracker: c.id }); out.plain = name(); out.plainIsDraft = medDraftOf === currentMap;
      out.okDraft = await liveResumeOpenMap({ map: id, tracker: c.id, draft: true }); out.draft = name(); out.draftIsDraft = medDraftOf === currentMap;
      await liveResumeOpenMap({ map: id, tracker: c.id }); medSaveDraft(); out.afterEdit = medDraftOf === currentMap;
      /* a World place's map keeps its place, whichever way the map comes back; a place that is gone is ignored */
      if (!W.loaded) worldLoad();
      const pl = { id: "t5a-place", name: "Test keep", kind: "site", parent: null }; W.places.push(pl);
      MAPLINK.place = null; await liveResumeOpenMap({ map: id, tracker: c.id, draft: true, place: pl.id }); out.placeDraft = MAPLINK.place;
      MAPLINK.place = null; await liveResumeOpenMap({ map: id, tracker: c.id, place: pl.id }); out.placeSaved = MAPLINK.place;
      MAPLINK.place = null; await liveResumeOpenMap({ map: id, tracker: c.id, place: "no-such-place" }); out.placeGone = MAPLINK.place;
      W.places.splice(W.places.indexOf(pl), 1); MAPLINK.place = null;
      /* a draft that can't be written isn't marked as this map's */
      const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === "dmforge.mapdraft.v1") throw new Error("full"); return set.call(this, k, v); };
      medSaveDraft(); out.fullDraft = medDraftOf; Storage.prototype.setItem = set;
      c.maps.pop(); localStorage.removeItem("dmforge.mapdraft.v1"); medStop(); renderMap();
      return out;
    });
    check("resume: a drawn map reopens from the saved copy unless the editor's draft is what was live", dr.okPlain && dr.plain === "Saved copy" && dr.plainIsDraft === false && dr.okDraft && dr.draft === "Older draft" && dr.draftIsDraft === true && dr.afterEdit === true, JSON.stringify(dr));
    check("resume: a World place's map keeps its place from the draft and from the saved copy, a missing place is ignored, and a draft that can't be written isn't marked", dr.placeDraft === "t5a-place" && dr.placeSaved === "t5a-place" && dr.placeGone === null && dr.fullDraft === null, JSON.stringify(dr));

    // ---- signing out while hosting ends the table and leaves nothing to resume
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM() && Cloud.on && Store.get(Portal.linkedTrackerId()), null, { timeout: 20000 }).catch(() => { });
    const live4 = await goRun();
    const so0 = await dm.evaluate(() => ({ role: LIVE.role, keys: liveResumeKeys().length }));
    await Promise.all([dm.waitForNavigation({ timeout: 30000 }).catch(() => { }), dm.evaluate(() => { Portal.signOut(); })]);
    await ready(dm); await dm.waitForTimeout(1500);
    const so1 = await dm.evaluate(() => ({ keys: Object.keys(sessionStorage).filter(k => k.includes("liveResume")), signedIn: Portal.signedIn(), role: LIVE.role }));
    const soSrv = await pia.evaluate(async () => (await (await fetch("/api/campaigns/" + Portal.campId() + "/live")).json()).on);
    check("sign out: signing out while hosting ends the table and removes the snapshot", live4 === true && so0.role === "dm" && so0.keys === 1 && so1.keys.length === 0 && !so1.signedIn && so1.role === null && soSrv === false, JSON.stringify([so0, so1, soSrv]));
    check("no page errors", errs.length === 0, errs.join(" | "));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} FAILED` : "\nAll live table stage 5A checks passed"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

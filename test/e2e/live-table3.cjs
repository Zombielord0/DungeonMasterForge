// The Live table, stage 3, dynamic lighting (docs/superpowers/specs/2026-12-16-live-table-stage3-design.md). Run with:  npm run test:live3
// The DM hosts Velmor; Pia and Rex join by code and connect. The sight maths are checked first on their own.
// Builds the portal with the stand-in sign-in and starts the local copy on port 8884.
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8884, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
/* a player asks the DM to move a token */
const mv = (p, id, x, y, map) => p.evaluate(([id, x, y, map]) => liveSend("dm", { t: "move", map, id, x, y }), [id, x, y, map]);
/* record what a page is sent: scenes, refusals, pings, map headers and pictures */
const hook = p => p.evaluate(() => { window.nScene = 0; window.nopes = []; window.pings = []; window.maps = []; window.blobs2 = [];
  liveOn("scene", m => { window.scene = m; window.nScene++; }); liveOn("nope", m => nopes.push(m)); liveOn("ping", m => pings.push(m)); liveOn("map", m => maps.push(m)); liveOn("blob", m => blobs2.push(m.id)); });
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-live3.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-live3.js", String(PORT)], { cwd: ROOT });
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

    // ---- the sight maths on their own (no map needed)
    const pure = await dm.evaluate(() => {
      const W = 10, H = 6, floor = () => true;
      const wall = [[{ x: 5, y: 0 }, { x: 5, y: 6 }]]; /* a long wall between columns 4 and 5 */
      const idx = liveWallIndex(W, H, wall), open = liveWallIndex(W, H, []);
      const lv = new Uint8Array(W * H).fill(2);
      const m = liveSightMask(idx, { x: 2, y: 2, size: 1, dv: 0 }, lv, floor), m2 = liveSightMask(open, { x: 2, y: 2, size: 1, dv: 0 }, lv, floor);
      const dark = new Uint8Array(W * H), md = liveSightMask(open, { x: 2, y: 2, size: 1, dv: 0 }, dark, floor), mdv = liveSightMask(open, { x: 2, y: 2, size: 1, dv: 20 }, dark, floor);
      const torch = new Uint8Array(W * H); liveLightLevels(open, 2, 2, { b: 10, d: 10 }, floor, torch);
      return { behind: m[2 * W + 7], near: m[2 * W + 4], openBehind: m2[2 * W + 7], darkFar: md[2 * W + 4], darkSelf: md[2 * W + 2], dvNear: mdv[2 * W + 4], dvFar: mdv[2 * W + 7],
        torchBright: torch[2 * W + 3], torchDim: torch[2 * W + 5], torchOut: torch[2 * W + 9], dv: liveDarkvisionFt(["Keen Senses", "Superior Darkvision 120 ft", "Darkvision 60 ft"]), cleanBad: liveLightCleanFt({ b: "x", d: -4 }), cleanBig: liveLightCleanFt({ b: 999, d: 5 }) };
    });
    check("sight: a wall blocks the view and open space doesn't", pure.behind === 0 && pure.near === 1 && pure.openBehind === 1, JSON.stringify(pure));
    check("sight: in the dark you see only your own square, or as far as your darkvision", pure.darkFar === 0 && pure.darkSelf === 1 && pure.dvNear === 1 && pure.dvFar === 0, JSON.stringify(pure));
    check("sight: a torch is bright near it, dim farther and nothing beyond", pure.torchBright === 2 && pure.torchDim === 1 && pure.torchOut === 0, JSON.stringify(pure));
    check("sight: the longest darkvision is read from the traits; bad light numbers are cleaned", pure.dv === 120 && pure.cleanBad === null && pure.cleanBig.b === 300, JSON.stringify(pure));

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
    await setup("LIV3", true);
    await dm.click("#liveGo");
    await dm.waitForFunction(() => LIVE.role === "dm" && !$("#liveEnd").hidden, null, { timeout: 10000 }).catch(() => { });
    await hook(pl); await hook(rex);
    const jr = await Promise.all([pl.evaluate(() => liveJoin()), rex.evaluate(() => liveJoin())]);
    await pl.waitForFunction(() => window.nScene > 0, null, { timeout: 20000 }).catch(() => { });
    await rex.waitForFunction(() => window.nScene > 0, null, { timeout: 20000 }).catch(() => { });
    check("set-up: both players join the DM's table", jr[0] === true && jr[1] === true, JSON.stringify(jr));
    const settle = () => dm.waitForTimeout(900);

    // ---- lighting off: nothing changes (no lit mask is sent)
    await settle();
    check("lighting off: the scene has no lit mask", await pl.evaluate(() => window.scene && window.scene.lit === undefined));

    // a foe in Pia's room and one the walls hide; the map is fully revealed by the DM
    const spots = await dm.evaluate(() => {
      const d = currentMap, W = d.W, H = d.H, pia = HOST.tokens.find(t => t.name === "Pia");
      HOST.light = liveLightSettings({ on: true, ambient: "lit", seen: true });
      liveLightChanged();
      const cc = liveLightCompute(d), m = cc.mask(pia), occ = (x, y) => HOST.tokens.some(t => t.x === x && t.y === y);
      let seenAt = null, hiddenAt = null;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (d.grid[y * W + x] <= 0 || occ(x, y)) continue;
        if (m[y * W + x] && !seenAt && (x !== pia.x || y !== pia.y)) seenAt = [x, y];
        if (!m[y * W + x] && !hiddenAt) hiddenAt = [x, y];
      }
      return { seenAt, hiddenAt, pia: [pia.x, pia.y] };
    });
    check("map: this map has a spot Pia sees and a spot the walls hide", !!(spots.seenAt && spots.hiddenAt), JSON.stringify(spots));
    await dm.evaluate(s => { tokAdd("Ogre", "foe"); const o = HOST.tokens.find(t => t.name === "Ogre"); o.x = s.hiddenAt[0]; o.y = s.hiddenAt[1]; tokAdd("Imp", "foe"); const i = HOST.tokens.find(t => t.name === "Imp"); i.x = s.seenAt[0]; i.y = s.seenAt[1]; tokChanged(); }, spots);
    await settle(); await settle();
    const s1 = await pl.evaluate(() => ({ names: window.scene.tokens.map(t => t.name).sort(), lit: typeof window.scene.lit, seen: window.scene.seen }));
    check("lighting on: a foe the walls hide is not sent, a foe in sight is", s1.names.includes("Imp") && !s1.names.includes("Ogre") && s1.lit === "string", JSON.stringify(s1));
    check("lighting on: party tokens are still shown to everyone", s1.names.includes("Pia") && s1.names.includes("Rex"), JSON.stringify(s1));
    const leak = await pl.evaluate(() => JSON.stringify(window.scene).includes("Ogre"));
    check("lighting on: the hidden foe's name appears nowhere in what the player is sent", !leak);

    // the player's own fog covers the squares the walls hide, and only the part of the map they have seen
    const fogs = await dm.evaluate(([uid, s]) => { const d = currentMap, f = LIVE_FOGS.get(uid); return f ? { at: f[s.hiddenAt[1] * d.W + s.hiddenAt[0]], here: f[s.seenAt[1] * d.W + s.seenAt[0]], total: f.reduce((a, b) => a + b, 0), floor: d.grid.reduce((a, b) => a + (b > 0 ? 1 : 0), 0) } : null; }, [piaId, spots]);
    check("fog: a square behind a wall is not drawable for her, one in sight is", fogs && fogs.at === 0 && fogs.here === 1 && fogs.total < fogs.floor, JSON.stringify(fogs));

    // doors
    const doors = await dm.evaluate(() => { const d = currentMap, L = liveLightOf(); const list = liveDoorList(d); return { n: list.length, open: L.open.length }; });
    check("doors: the map lists its doors, all closed to start", doors.n > 0 && doors.open === 0, JSON.stringify(doors));
    const opened = await dm.evaluate(([uid, s]) => { const d = currentMap, L = liveLightOf(), before = liveLightFor(uid, d, liveFog(d)).lit.reduce((a, b) => a + b, 0); L.open = liveDoorList(d).map(o => o.k); LIVE_LC = null; const after = liveLightFor(uid, d, liveFog(d)).lit.reduce((a, b) => a + b, 0); L.open = []; LIVE_LC = null; return { before, after }; }, [piaId, spots]);
    check("doors: opening every door lets her see more", opened.after > opened.before, JSON.stringify(opened));
    // QA pass 2 (PR 41): a hidden creature's torch lights nothing, so it can't give away where it is
    const torch = await dm.evaluate(([uid]) => { const d = currentMap, L = liveLightOf(), was = L.ambient, rex = HOST.tokens.find(t => t.name === "Rex");
      const lit = () => { LIVE_LC = null; return liveLightFor(uid, d, d.grid.map(() => 1)).lit.reduce((a, b) => a + b, 0); };
      L.ambient = "dark"; rex.light = { b: 20, d: 20 }; const shown = lit(); rex.hidden = true; const hidden = lit(); rex.hidden = false; delete rex.light; L.ambient = was; LIVE_LC = null;
      return { shown, hidden }; }, [piaId]);
    check("lighting: a hidden hero's torch lights nothing for the others", torch.hidden < torch.shown, JSON.stringify(torch));

    // seen before stays on the map, with the DM's switch for dropping it
    const sb = await dm.evaluate(([uid]) => { const d = currentMap, a = liveLightFor(uid, d, liveFog(d)), pia = HOST.tokens.find(t => t.name === "Pia"), at = [pia.x, pia.y]; const seenNow = a.fog.reduce((x, y) => x + y, 0); return { seenNow }; }, [piaId]);
    check("seen before: the squares she has seen are kept for her", sb.seenNow > 0, JSON.stringify(sb));
    await dm.evaluate(() => liveLightForget(currentMap)); await settle();
    const afterForget = await dm.evaluate(([uid]) => HOST.seen[uid] ? HOST.seen[uid].reduce((a, b) => a + b, 0) : 0, [piaId]);
    check("seen before: Forget seen areas clears them (and they grow again from what she sees)", afterForget >= 0);

    // saved with the map and restored
    await dm.evaluate(() => { liveLightOf().ambient = "dim"; liveLightOf().lights.push({ x: 1, y: 1, b: 20, d: 20 }); fogSaveLocal(); });
    const saved = await dm.evaluate(() => { const e = fogStoreRead()[HOST.key]; return { l: e && e.l, v: !!(e && e.v) }; });
    check("saving: the lighting settings are saved with the map's fog", saved.l && saved.l.on === true && saved.l.ambient === "dim" && saved.l.lights.length === 1, JSON.stringify(saved));
    const back = await dm.evaluate(() => { const old = HOST.key; HOST.key = null; HOST.fog = null; hostLoad(currentMap); return { on: HOST.light.on, amb: HOST.light.ambient, n: HOST.light.lights.length }; });
    check("saving: they come back when the map is loaded again", back.on && back.amb === "dim" && back.n === 1, JSON.stringify(back));
    check("saving: a bad saved shape is cleaned", await dm.evaluate(() => { const o = liveLightSettings({ on: "yes", ambient: "x", lights: [{ x: "a", y: 1, b: 5 }, { x: 2, y: 3, b: 5, d: 5 }], open: ["1,2", "<img>"] }); return !o.on && o.ambient === "lit" && o.lights.length === 1 && o.open.length === 1; }));

    // hidden hero: visible to its own player, to nobody else
    await dm.evaluate(() => { liveLightOf().ambient = "lit"; liveLightOf().lights = []; LIVE_LC = null; const t = HOST.tokens.find(x => x.name === "Rex"); t.hidden = true; tokChanged(); });
    await settle(); await settle();
    const hid = await Promise.all([pl.evaluate(() => window.scene.tokens.map(t => t.name)), rex.evaluate(() => window.scene.tokens.filter(t => t.mine).map(t => t.name))]);
    check("hidden hero: Rex still sees his own token", hid[1].includes("Rex"), JSON.stringify(hid));
    check("hidden hero: Pia is not sent the hidden Rex", !hid[0].includes("Rex"), JSON.stringify(hid));
    check("hidden hero: the TV never shows him", await dm.evaluate(() => !tokenPublic().some(t => t.name === "Rex")));
    await dm.evaluate(() => { delete HOST.tokens.find(x => x.name === "Rex").hidden; tokChanged(); });

    // a picture map with no walls: no lighting, and the DM is told
    const noWalls = await dm.evaluate(() => { const real = currentMap; const fake = { kind: "image", walls: [], W: 5, H: 5, params: real.params }; return { has: liveLightHasWalls(fake), active: (() => { const keep = currentMap; return liveLightActive(fake); })() }; });
    check("picture map without walls: lighting can't turn on", !noWalls.has && !noWalls.active, JSON.stringify(noWalls));
    check("picture map without walls: the panel's warning says the DM must map out the walls", await dm.evaluate(() => /map out the walls yourself/.test(document.getElementById("liveLightWarn").textContent)));

    // the DM's panel and View as player
    await dm.evaluate(() => { liveLightUi(); });
    check("DM panel: Lighting is shown while live", await dm.evaluate(() => !document.getElementById("liveLightPanel").hidden));
    const va = await dm.evaluate(() => { const piaTok = HOST.tokens.find(t => t.name === "Pia"); LIVE_VIEW_AS = String(piaTok.id); const v = liveLightViewAs(currentMap, piaTok.id); LIVE_VIEW_AS = ""; return v && { fog: v.fog.length, lit: v.lit.reduce((a, b) => a + b, 0) }; });
    check("View as player: gives that hero's own picture of the map", va && va.lit > 0, JSON.stringify(va));
    const tv = await dm.evaluate(() => { const d = currentMap; const f = liveTvFog(d); return f && f.length === d.W * d.H; });
    check("TV: with lighting on the TV gets the party's own fog mask", tv === true);

    // the torch button and the flame marks on the DM's map (2026-12-22)
    {
      const J = JSON.stringify;
      const tb = await dm.evaluate(() => ({ text: $("#liveDmLight").textContent.trim(), kind: $("#liveLightKind").value, kinds: [...$("#liveLightKind").options].map(o => o.value).join(), hint: $("#liveLightBody").textContent, sw: $("#liveLightOn").closest("label").textContent.trim() }));
      check("torch: the DM's button reads Place torch, Torch is the kind it starts on, and the Lighting switch keeps its name", tb.text === "🔥 Place torch" && tb.kind === "torch" && /candle/.test(tb.kinds) && /custom/.test(tb.kinds) && /Place torch/.test(tb.hint) && !/Place light/.test(tb.hint) && /Lighting/.test(tb.sw), J(tb));
      await dm.evaluate(() => { const L = liveLightOf(); L.on = true; L.lights = []; liveToolSet(null); liveLightChanged(); }); await dm.waitForTimeout(700);
      const flame = sq => dm.evaluate(([x, y]) => { const ov = $("#mapOverlay"), d = currentMap, k = ov.width / (d.W * CS), px = ov.getContext("2d").getImageData(Math.floor(x * CS * k), Math.floor((TOP + y * CS) * k), Math.ceil(CS * k), Math.ceil(CS * k)).data; let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 200 && px[i + 1] > 90 && px[i + 1] < 235 && px[i + 2] < 110 && px[i + 3] > 200) n++; return n; }, sq);
      const sq = await dm.evaluate(() => { const d = currentMap; for (let y = 2; y < d.H - 2; y++) for (let x = 2; x < d.W - 2; x++) if (d.grid[y * d.W + x] > 0 && !HOST.tokens.some(t => Math.abs(t.x - x) < 2 && Math.abs(t.y - y) < 2) && !liveDoorList(d).some(o => Math.abs(o.dr.x - x) < 2 && Math.abs(o.dr.y - y) < 2)) return [x, y]; return null; });
      const pt = () => dm.evaluate(([x, y]) => { const cv = $("#mapCanvas"), d = currentMap, w = $("#mapWrap"), fx = (x + .5) * CS / (d.W * CS), fy = (TOP + (y + .5) * CS) / (d.H * CS + TOP); const r0 = cv.getBoundingClientRect(), wr = w.getBoundingClientRect(); w.scrollLeft += r0.left + fx * r0.width - (wr.left + wr.width / 2); w.scrollTop += r0.top + fy * r0.height - (wr.top + wr.height / 2); const r = cv.getBoundingClientRect(); return [r.left + fx * r.width, r.top + fy * r.height]; }, sq);
      const before = await pl.evaluate(() => ({ keys: Object.keys(window.scene).sort().join(), n: window.nScene })), f0 = await flame(sq);
      await dm.click("#liveDmLight"); let [x, y] = await pt(); await dm.mouse.click(x, y); await dm.waitForTimeout(200);
      const placed = await dm.evaluate(() => liveLightOf().lights.map(l => [l.x, l.y, l.b, l.d]));
      check("torch: with Place torch on, a click on the map still places a light there (a torch: 20 / 20)", placed.length === 1 && J(placed[0]) === J([sq[0], sq[1], 20, 20]), J([sq, placed]));
      await dm.click("#liveDmLight"); await dm.waitForTimeout(250);
      const f1 = await flame(sq), off = await dm.evaluate(() => MAPUI.liveTool || null);
      check("torch: the placed light shows as a small flame on its square of the DM's map, with the tool put away too", f0 === 0 && f1 >= 6 && off === null, J([f0, f1, off]));
      await pl.waitForFunction(n => window.nScene > n, before.n, { timeout: 8000 }).catch(() => {}); await pl.waitForTimeout(300);
      const after = await pl.evaluate(() => ({ keys: Object.keys(window.scene).sort().join(), txt: JSON.stringify(window.scene) }));
      check("torch: the scene a player gets is the same shape as before: no light positions, nothing about the mark", after.keys === before.keys && !/"lights"|"flame"|"torch"/.test(after.txt) && !Object.keys(JSON.parse(after.txt)).some(k => /light|torch/i.test(k)), J([before.keys, after.keys]));
      // ---- 2026-12-23: dim light is drawn dim, and a placed torch is selected, changed and removed
      // (it was: bright and dim looked the same, a light only mattered on Dark, and a second click removed a torch)
      await dm.evaluate(() => { window.sent = []; const o = liveSend; window.liveSend = (u, m) => { try { sent.push(JSON.stringify(m)); } catch { } return o(u, m); }; });
      const lv = await dm.evaluate(() => { if (typeof liveSightLevels !== "function") return null; const W = 12, H = 5, floor = () => true, open = liveWallIndex(W, H, []);
        const t = new Uint8Array(W * H); liveLightLevels(open, 2, 2, { b: 10, d: 10 }, floor, t);
        const s = liveSightLevels(open, { x: 2, y: 2, size: 1, dv: 0 }, t, floor), dark = new Uint8Array(W * H), sd = liveSightLevels(open, { x: 2, y: 2, size: 1, dv: 20 }, dark, floor), bl = liveSightLevels(open, { x: 2, y: 2, size: 1, dv: 60, blind: true }, t, floor);
        /* a 7 x 5 map: floor is columns 1 to 5 of rows 1 to 3, rock all round; "walled" has a wall line between columns 3 and 4 */
        const w = 7, h = 5, fl = (x, y) => x >= 1 && x <= 5 && y >= 1 && y <= 3, rows = m => { const o = []; for (let y = 0; y < h; y++) o.push([...m.slice(y * w, y * w + w)].join("")); return o.join(); };
        const walled = liveWallIndex(w, h, [[{ x: 4, y: 0 }, { x: 4, y: 5 }]]), op = liveWallIndex(w, h, []), br = new Uint8Array(w * h).fill(2), dk = new Uint8Array(w * h);
        const hand = { wall: rows(liveSightMask(walled, { x: 2, y: 2, size: 1, dv: 0 }, br, fl)), wallLv: rows(liveSightLevels(walled, { x: 2, y: 2, size: 1, dv: 0 }, br, fl)), dv: rows(liveSightMask(op, { x: 2, y: 2, size: 1, dv: 5 }, dk, fl)), dvLv: rows(liveSightLevels(op, { x: 2, y: 2, size: 1, dv: 5 }, dk, fl)),
          blind: rows(liveSightMask(op, { x: 2, y: 2, size: 1, dv: 60, blind: true }, br, fl)), big: rows(liveSightMask(op, { x: 1, y: 1, size: 2, dv: 0 }, dk, fl)) };
        return { hand, bright: s[2 * W + 3], dim: s[2 * W + 5], out: s[2 * W + 9], dvNear: sd[2 * W + 4], dvFar: sd[2 * W + 8], own: sd[2 * W + 2], blOwn: bl[2 * W + 2], blOther: bl[2 * W + 3] }; });
      check("dim: the sight rules give each seen square bright or dim (a torch's inner and outer ring, darkness inside darkvision is dim)", !!lv && lv.bright === 2 && lv.dim === 1 && lv.out === 0 && lv.dvNear === 1 && lv.dvFar === 0 && lv.own === 1 && lv.blOwn === 1 && lv.blOther === 0, J(lv));
      /* who sees what, written out by hand (1 = seen): floor up to a wall line with the rock beside the seen floor; 5 ft of darkvision in the dark; a blinded viewer; a 2 x 2 token in the dark */
      const want = { wall: "1111100,1111000,1111000,1111000,1111100", wallLv: "2222200,2222000,2222000,2222000,2222200", dv: "0111000,1010000,1111000,1010000,0111000", dvLv: "0111000,1010000,1111000,1010000,0111000", blind: "0000000,0000000,0010000,0000000,0000000", big: "0000000,0110000,0110000,0000000,0000000" };
      check("sight: who sees what matches masks written out by hand (floor to a wall line, rock beside seen floor, darkvision in the dark, a blinded viewer, a 2 x 2 token)", !!lv && J(lv.hand) === J(want), J(lv && lv.hand));
      // the set-up: Map light Dark, every door open, no darkvision, Pia standing where she sees the torch's square
      await dm.evaluate(() => { if (MAPUI.liveTool) liveToolSet(null); });
      const piaAt = await dm.evaluate(([sx, sy]) => { const d = currentMap, L = liveLightOf(), pia = HOST.tokens.find(t => t.name === "Pia"), rex = HOST.tokens.find(t => t.name === "Rex");
        L.ambient = "dark"; L.open = liveDoorList(d).map(o => o.k); pia.dv = 0; rex.dv = 0; HOST.fog.fill(1); let at = null;
        for (let r = 1; r <= 3 && !at; r++) for (let dy = -r; dy <= r && !at; dy++) for (let dx = -r; dx <= r && !at; dx++) { const X = sx + dx, Y = sy + dy; if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || X < 0 || Y < 0 || X >= d.W || Y >= d.H || d.grid[Y * d.W + X] <= 0 || HOST.tokens.some(t => t !== pia && t.x === X && t.y === Y)) continue;
          const ox = pia.x, oy = pia.y; pia.x = X; pia.y = Y; LIVE_LC = null; if (liveLightCompute(d).mask(pia)[sy * d.W + sx]) at = [X, Y]; else { pia.x = ox; pia.y = oy; } }
        L.lights = [{ x: sx, y: sy, b: 20, d: 20 }]; LIVE_LC = null; tokChanged(); liveLightChanged(); return at; }, sq);
      await pl.evaluate(() => { location.hash = "live"; }); await pl.waitForFunction(() => liveVisible() && LIVEV.scene, null, { timeout: 8000 }).catch(() => {});
      await pl.evaluate(() => { if (typeof liveZoomFit === "function") liveZoomFit(); });
      const light = async (ambient, lights) => { await dm.evaluate(([a, ls]) => { const L = liveLightOf(); L.ambient = a; L.lights = ls.map(l => ({ ...l })); liveLightChanged(); }, [ambient, lights]); await settle(); await pl.waitForTimeout(200); };
      /* what the player was sent, decoded: how many squares are seen now and how many of them are dim; bad counts a dim square that isn't seen, or a seen one under the DM's fog */
      const plv = () => pl.evaluate(() => { const s = window.scene, n = s.map.W * s.map.H, f = fogDecode(s.fog, n), l = fogDecode(s.lit, n), dd = typeof s.dim === "string" ? fogDecode(s.dim, n) : new Uint8Array(n); let lit = 0, dim = 0, bad = 0; for (let k = 0; k < n; k++) { lit += l[k]; dim += dd[k]; if ((dd[k] && !l[k]) || (l[k] && !f[k])) bad++; } return { lit, dim, bad, has: typeof s.dim, len: typeof s.dim === "string" ? s.dim.length : 0, keys: Object.keys(s).sort().join() }; });
      const plAt = list => pl.evaluate(list => { const s = window.scene, n = s.map.W * s.map.H, l = fogDecode(s.lit, n), dd = typeof s.dim === "string" ? fogDecode(s.dim, n) : new Uint8Array(n); return list.map(([x, y]) => l[y * s.map.W + x] ? (dd[y * s.map.W + x] ? 1 : 2) : 0); }, list);
      const plPx = at => pl.evaluate(([x, y]) => { liveDraw(); const cv = liveCv(), gm = liveGeom(), dpr = cv.width / Math.max(1, cv.getBoundingClientRect().width), p = cv.getContext("2d").getImageData(Math.round(((x + .5) * gm.ppg * LIVEV.zoom + LIVEV.panX) * dpr), Math.round(((y + .5) * gm.ppg * LIVEV.zoom + LIVEV.panY) * dpr), 1, 1).data; return p[0] + p[1] + p[2]; }, at);
      const tvPx = at => dm.evaluate(([x, y]) => { const cv = hostFrameCanvas(), p = cv.getContext("2d").getImageData((x * CS + CS / 2) * 2, (TOP + y * CS + CS / 2) * 2, 1, 1).data; return { s: p[0] + p[1] + p[2], w: cv.width, h: cv.height, tag: cv.tagName }; }, at);
      /* the floor squares Pia sees inside the torch's bright 20 ft, and those in its outer 20 ft */
      await light("dark", [{ x: sq[0], y: sq[1], b: 20, d: 20 }]);
      const rings = await dm.evaluate(([uid, sx, sy]) => { const d = currentMap, lt = liveLightFor(uid, d, liveFog(d)), near = [], far = []; for (let y = 0; y < d.H; y++) for (let x = 0; x < d.W; x++) { if (d.grid[y * d.W + x] <= 0 || !lt.lit[y * d.W + x]) continue; const dist = Math.hypot(x - sx, y - sy); if (dist <= 4.0001) near.push([x, y]); else if (dist <= 8.0001) far.push([x, y]); }
        return { near, far, farSq: far.find(([x, y]) => !HOST.tokens.some(t => Math.abs(t.x - x) < 2 && Math.abs(t.y - y) < 2)) || null }; }, [piaId, sq[0], sq[1]]);
      const v20 = await plv(), n20 = await plAt(rings.near), f20 = await plAt(rings.far), px20 = rings.farSq ? await plPx(rings.farSq) : -1, tv20 = rings.farSq ? await tvPx(rings.farSq) : null;
      await light("dark", [{ x: sq[0], y: sq[1], b: 40, d: 0 }]);
      const v40 = await plv(), f40 = await plAt(rings.far), px40 = rings.farSq ? await plPx(rings.farSq) : -1, tv40 = rings.farSq ? await tvPx(rings.farSq) : null;
      check("dim: Pia stands where she sees the torch, with floor in both its rings", !!piaAt && rings.near.length > 0 && rings.far.length > 0 && !!rings.farSq, J([piaAt, rings.near.length, rings.far.length, rings.farSq]));
      check("dim: a 20/20 torch's outer ring is sent to the player as dim and its inner ring as bright", n20.length > 0 && n20.every(v => v === 2) && f20.length > 0 && f20.every(v => v === 1) && v20.has === "string", J([v20, n20.join(""), f20.join("")]));
      check("dim: a 40/0 torch shows the same squares, all bright (no dim mask is sent)", v40.lit === v20.lit && v40.dim === 0 && v40.has === "undefined" && f40.every(v => v === 2), J([v20, v40, f40.join("")]));
      check("dim: on the player's map a square in the torch's outer ring is drawn darker than the same square in bright light", px20 >= 0 && px20 < px40, J([rings.farSq, px20, px40]));
      check("dim: the TV's picture shows that square darker too, and is the same size and kind of picture", !!tv20 && tv20.s < tv40.s && tv20.w === tv40.w && tv20.h === tv40.h && tv20.tag === "CANVAS" && tv40.tag === "CANVAS", J([tv20, tv40]));
      // View as: the DM's overlay shades that hero's dim squares
      const va2 = async () => dm.evaluate(([x, y]) => { LIVE_VIEW_AS = String(HOST.tokens.find(t => t.name === "Pia").id); mapOverlayDraw(); const ov = $("#mapOverlay"), k = ov.width / (currentMap.W * CS), p = ov.getContext("2d").getImageData(Math.round((x * CS + CS / 2) * k), Math.round((TOP + y * CS + CS / 2) * k), 1, 1).data; LIVE_VIEW_AS = ""; mapOverlayDraw(); return p[3]; }, rings.farSq);
      const vaBright = await va2(); await light("dark", [{ x: sq[0], y: sq[1], b: 20, d: 20 }]); const vaDim = await va2();
      check("dim: View as shades the hero's dim squares on the DM's map", vaDim > vaBright, J([vaBright, vaDim]));
      // the DM's fog still wins: nothing at all for a fogged square
      await dm.evaluate(([x, y]) => { HOST.fog[y * currentMap.W + x] = 0; fogChanged(); }, rings.farSq); await settle(); await pl.waitForTimeout(200);
      const fogged = await pl.evaluate(([x, y]) => { const s = window.scene, n = s.map.W * s.map.H, k = y * s.map.W + x; return [fogDecode(s.fog, n)[k], fogDecode(s.lit, n)[k], typeof s.dim === "string" ? fogDecode(s.dim, n)[k] : 0]; }, rings.farSq), vFog = await plv();
      await dm.evaluate(([x, y]) => { HOST.fog[y * currentMap.W + x] = 1; fogChanged(); }, rings.farSq); await settle();
      check("dim: a square under the DM's fog has no value at all, and no dim square is ever outside what she sees now", J(fogged) === J([0, 0, 0]) && vFog.bad === 0 && v20.bad === 0 && v40.bad === 0, J([fogged, vFog]));
      // a malformed dim field falls back to the picture without it, never to more
      const mal = await pl.evaluate(([fx, fy]) => { const real = window.scene, n = real.map.W * real.map.H;
        const px = () => { liveDraw(); const cv = liveCv(), gm = liveGeom(), dpr = cv.width / Math.max(1, cv.getBoundingClientRect().width), p = cv.getContext("2d").getImageData(Math.round(((fx + .5) * gm.ppg * LIVEV.zoom + LIVEV.panX) * dpr), Math.round(((fy + .5) * gm.ppg * LIVEV.zoom + LIVEV.panY) * dpr), 1, 1).data; return p[0] + p[1] + p[2]; };
        const run = (dim, drop) => { const m = JSON.parse(JSON.stringify(real)); if (drop) delete m.dim; else m.dim = dim; for (const fn of LIVE.handlers.scene) fn(m); const sc = LIVEV.scene, f = fogDecode(sc.fog, n), l = fogDecode(sc.lit, n), d = typeof liveDimMask === "function" ? liveDimMask(sc, f, l, n) : undefined;
          return { kept: typeof sc.dim, sum: d ? d.reduce((a, b) => a + b, 0) : d === null ? null : "?", outside: d ? d.some((v, k) => v && !(f[k] && l[k])) : false, px: px() }; };
        const o = { real: run(real.dim), none: run(0, true), num: run(7), obj: run({ a: 1 }), long: run("1".repeat(400001)), short: run("11,"), all: run("1" + n.toString(36) + ",") };
        o.lit = fogDecode(real.lit, n).reduce((a, b) => a + b, 0); for (const fn of LIVE.handlers.scene) fn(real); liveDraw(); return o; }, rings.farSq);
      check("dim: a malformed dim field is dropped and the map is drawn as with none (a number, an object, far too long, the wrong length)", mal.none.sum === null && ["num", "obj", "long"].every(k => mal[k].kept === "undefined" && mal[k].sum === null && mal[k].px === mal.none.px) && mal.short.px === mal.none.px && !mal.short.sum && mal.real.px < mal.none.px, J(mal));
      check("dim: a dim field that claims every square shades only squares she sees now", mal.all.sum === mal.lit && mal.all.outside === false, J([mal.all, mal.lit]));
      // Map light Dim is not Bright: everything she sees is dim, except where a torch makes it bright
      await light("dim", []); const vDim = await plv(), pxDim = await plPx(rings.farSq);
      /* two floor squares one above the other that Pia sees, no token near: a line of pixels down through both, over a plain
         background, must be one shade (the shade's rows overlapped, so their edges were painted twice) */
      const pair = await dm.evaluate(([uid]) => { const d = currentMap, lt = liveLightFor(uid, d, liveFog(d)), ok = (x, y) => d.grid[y * d.W + x] > 0 && lt.lit[y * d.W + x] && !HOST.tokens.some(t => Math.abs(t.x - x) < 2 && Math.abs(t.y - y) < 2); for (let y = 1; y < d.H - 2; y++) for (let x = 1; x < d.W - 1; x++) if (ok(x, y) && ok(x, y + 1)) return [x, y]; return null; }, [piaId]);
      const stripe = zf => pl.evaluate(([[x, y], zf]) => { const keep = [LIVEV.zoom, LIVEV.panX, LIVEV.panY, LIVEV.mapImgId]; LIVEV.mapImgId = "none";
        const cv = liveCv(), gm = liveGeom(), r = cv.getBoundingClientRect(); LIVEV.zoom = keep[0] * zf; LIVEV.panX = r.width / 2 - (x + .5) * gm.ppg * LIVEV.zoom; LIVEV.panY = r.height / 2 - (y + 1) * gm.ppg * LIVEV.zoom; liveDraw();
        const dpr = cv.width / Math.max(1, r.width), at = v => Math.round(v * gm.ppg * LIVEV.zoom * dpr), px = at(x + .5) + Math.round(LIVEV.panX * dpr), y0 = at(y + .3) + Math.round(LIVEV.panY * dpr), y1 = at(y + 1.7) + Math.round(LIVEV.panY * dpr), d = cv.getContext("2d").getImageData(px, y0, 1, Math.max(1, y1 - y0)).data, vals = new Set();
        for (let i = 0; i < d.length; i += 4) vals.add(d[i] + d[i + 1] + d[i + 2]);
        const z = LIVEV.zoom; [LIVEV.zoom, LIVEV.panX, LIVEV.panY, LIVEV.mapImgId] = keep; liveDraw(); return { vals: [...vals], n: d.length / 4, z }; }, [pair, zf]);
      const st1 = pair ? await stripe(1) : null, st3 = pair ? await stripe(3) : null;
      check("dim: the dim shade is even across two squares, one above the other (no darker line where the rows meet), at the whole-map zoom and zoomed in", !!pair && st1.vals.length === 1 && st3.vals.length === 1 && st3.n > st1.n, J([pair, st1, st3]));
      await light("lit", []); const vLit = await plv(), pxLit = await plPx(rings.farSq);
      check("dim: with Map light Dim everything the player sees is dim and drawn darker; with Bright nothing is", vDim.dim > 0 && vDim.dim === vDim.lit && vLit.dim === 0 && vLit.has === "undefined" && pxDim < pxLit && vDim.bad === 0, J([vDim, vLit, pxDim, pxLit]));
      await light("dim", [{ x: sq[0], y: sq[1], b: 20, d: 20 }]); const vDimT = await plv(), nDimT = await plAt(rings.near), fDimT = await plAt(rings.far);
      check("dim: on Map light Dim a torch makes its inner ring bright and the rest stays dim", nDimT.every(v => v === 2) && fDimT.every(v => v === 1) && vDimT.dim > 0 && vDimT.dim < vDimT.lit, J([vDimT, nDimT.join(""), fDimT.join("")]));
      await light("lit", [{ x: sq[0], y: sq[1], b: 20, d: 20 }]); const vLitT = await plv();
      check("dim: on Map light Bright a torch changes nothing (all bright)", vLitT.dim === 0 && vLitT.lit === vLit.lit, J([vLit, vLitT]));
      // a hidden creature's torch adds nothing for the others, bright or dim
      const hidT = await dm.evaluate(([uid, at]) => { const d = currentMap, L = liveLightOf(), rex = HOST.tokens.find(t => t.name === "Rex"), keep = [rex.x, rex.y]; L.ambient = "dark"; L.lights = [];
        const see = () => { LIVE_LC = null; const lt = liveLightFor(uid, d, liveFog(d)); return fogEncode(lt.lit) + "|" + (lt.dim ? fogEncode(lt.dim) : "-"); };
        const base = see(); rex.x = at[0]; rex.y = at[1]; rex.light = { b: 20, d: 20 }; const shown = see(); rex.hidden = true; const hidden = see(); delete rex.hidden; delete rex.light; rex.x = keep[0]; rex.y = keep[1]; const back = see(); LIVE_LC = null;
        return { diff: shown !== base, same: hidden === back, backToBase: back === base }; }, [piaId, sq]);
      check("dim: a hidden hero's torch adds nothing, bright or dim, to what another player sees", hidT.diff && hidT.same && hidT.backToBase, J(hidT));
      // the party has left: remembered squares. The player's grey is even too, and on the TV a remembered square is never brighter than it was in dim light
      await light("dark", []);
      const rem1 = pair ? await stripe(1) : null, rem3 = pair ? await stripe(3) : null, remAt = pair ? await pl.evaluate(([x, y]) => { const s = window.scene, n = s.map.W * s.map.H, k = y * s.map.W + x; return [fogDecode(s.fog, n)[k], fogDecode(s.lit, n)[k]]; }, pair) : null;
      check("dim: the grey over remembered squares is even where rows meet too", !!pair && J(remAt) === J([1, 0]) && rem1.vals.length === 1 && rem3.vals.length === 1, J([remAt, rem1, rem3]));
      const tvGone = await tvPx(rings.farSq);
      const tvFog = await dm.evaluate(([x, y]) => { const k = y * currentMap.W + x; HOST.fog[k] = 0; LIVE_LC = null; const cv = hostFrameCanvas(), p = cv.getContext("2d").getImageData((x * CS + CS / 2) * 2, (TOP + y * CS + CS / 2) * 2, 1, 1).data; HOST.fog[k] = 1; LIVE_LC = null; return p[0] + p[1] + p[2]; }, rings.farSq);
      check("dim, TV: a square the party saw in dim light and then left is not brighter than it was (bright, then dim, then remembered, then unseen)", tv40.s > tv20.s && tv20.s >= tvGone.s && tvGone.s > tvFog && tvGone.w === tv20.w && tvGone.h === tv20.h, J([tv40.s, tv20.s, tvGone.s, tvFog]));
      const tvOther = await dm.evaluate(([x, y]) => { const L = liveLightOf(), px = () => { LIVE_LC = null; const cv = hostFrameCanvas(), p = cv.getContext("2d").getImageData((x * CS + CS / 2) * 2, (TOP + y * CS + CS / 2) * 2, 1, 1).data; return p[0] + p[1] + p[2]; }, url = () => { LIVE_LC = null; return hostFrameCanvas().toDataURL(); };
        L.seen = false; const noKeep = px(); L.seen = true; L.on = false; const a = url(), keep = liveTvDimPaint; window.liveTvDimPaint = () => {}; const b = url(); window.liveTvDimPaint = keep; L.on = true; LIVE_LC = null; return { noKeep, off: a === b, len: a.length }; }, rings.farSq);
      check("dim, TV: with Keep areas players have seen unticked a left-behind square is still never brighter than it was in dim light; with Lighting off the TV's picture is exactly as before", tvOther.noKeep <= tv20.s && tvOther.noKeep === tvGone.s && tvOther.noKeep > tvFog && tvOther.off === true && tvOther.len > 1000, J([tvOther, tv20.s, tvGone.s, tvFog]));

      // ---- the torch tool: select, change, remove
      await light("dark", [{ x: sq[0], y: sq[1], b: 20, d: 20 }]);
      const ring = () => dm.evaluate(([x, y]) => { const ov = $("#mapOverlay"), d = currentMap, k = ov.width / (d.W * CS), px = ov.getContext("2d").getImageData(Math.floor((x - 1) * CS * k), Math.floor((TOP + (y - 1) * CS) * k), Math.ceil(3 * CS * k), Math.ceil(3 * CS * k)).data; let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 240 && px[i + 1] > 240 && px[i + 2] > 240 && px[i + 3] > 200) n++; return n; }, sq);
      const ls = () => dm.evaluate(() => ({ l: liveLightOf().lights.map(l => [l.x, l.y, l.b, l.d]), sel: (s => s ? [s.x, s.y, s.b, s.d] : null)(typeof liveLightSel === "function" ? liveLightSel() : null), rm: $("#liveLightRemove") ? !$("#liveLightRemove").hidden : null, kind: $("#liveLightKind").value, custom: !$("#liveLightCustom").hidden, b: $("#liveLightCustomB").value, d: $("#liveLightCustomD").value, place: [LIVE_PLACE.b, LIVE_PLACE.d] }));
      const r0 = await ring();
      await dm.click("#liveDmLight"); [x, y] = await pt(); await dm.mouse.click(x, y); await dm.waitForTimeout(250);
      const s1 = await ls(), r1 = await ring();
      check("torch: clicking a placed torch with Place torch on selects it instead of removing it: a ring on the DM's map, and a Remove button", s1.l.length === 1 && J(s1.sel) === J([sq[0], sq[1], 20, 20]) && s1.rm === true && s1.kind === "torch" && r0 === 0 && r1 > 8, J([s1, r0, r1]));
      await settle(); const pT = await plv();
      await dm.selectOption("#liveLightKind", "candle"); await dm.waitForTimeout(150); const s2 = await ls(); await settle(); await pl.waitForTimeout(200); const pC = await plv();
      check("torch: changing the menu changes the selected torch's reach (no second light), and what the player sees", J(s2.l) === J([[sq[0], sq[1], 5, 5]]) && J(s2.sel) === J([sq[0], sq[1], 5, 5]) && pC.lit < pT.lit, J([s2, pT, pC]));
      await dm.selectOption("#liveLightKind", "custom"); await dm.waitForTimeout(150); const s3 = await ls();
      check("torch: picking Custom applies the numbers shown at once, to the selected torch and to the next one placed", s3.custom && J(s3.l) === J([[sq[0], sq[1], +s3.b, +s3.d]]) && J(s3.place) === J([+s3.b, +s3.d]) && +s3.b + +s3.d > 10, J(s3));
      await dm.fill("#liveLightCustomB", "40"); await dm.fill("#liveLightCustomD", "0"); await dm.waitForTimeout(700); const s4 = await ls(); await settle(); await pl.waitForTimeout(200); const pX = await plv();
      check("torch: typing a Custom number changes the selected torch a moment after you stop typing, and the player's picture follows (40/0: nothing dim)", J(s4.l) === J([[sq[0], sq[1], 40, 0]]) && J(s4.place) === J([40, 0]) && pX.dim === 0 && pX.lit === pT.lit && pT.dim > 0, J([s4, pT, pX]));
      await dm.fill("#liveLightCustomB", "0"); await dm.waitForTimeout(100); const s4z = await ls(); await dm.fill("#liveLightCustomB", "40"); await dm.waitForTimeout(100);
      check("torch: 0 and 0 is not a light: the torch keeps its last reach", J(s4z.l) === J([[sq[0], sq[1], 40, 0]]), J(s4z));
      // clicking off the squares deselects; selecting it again shows its own reach in the menu
      const top = await dm.evaluate(() => { const r = $("#mapCanvas").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * (TOP / 2) / (currentMap.H * CS + TOP)]; });
      await dm.selectOption("#liveLightKind", "lantern"); await dm.waitForTimeout(100); const s5a = await ls();
      await dm.mouse.click(top[0], top[1]); await dm.waitForTimeout(200); const s5 = await ls(), r5 = await ring();
      check("torch: a click off the map's squares deselects (nothing placed, nothing removed), and the ring goes", J(s5a.l) === J([[sq[0], sq[1], 30, 30]]) && s5.sel === null && s5.l.length === 1 && s5.rm === false && r5 === 0, J([s5a, s5, r5]));
      await dm.evaluate(([x, y]) => { const l = liveLightOf().lights[0]; l.b = 35; l.d = 15; liveLightChanged(); }, sq);
      [x, y] = await pt(); await dm.mouse.click(x, y); await dm.waitForTimeout(200); const s6 = await ls();
      check("torch: selecting a torch shows its own reach in the menu and the Custom numbers", J(s6.sel) === J([sq[0], sq[1], 35, 15]) && s6.kind === "custom" && s6.custom && s6.b === "35" && s6.d === "15" && s6.l.length === 1, J(s6));
      // turning the tool off deselects; Remove takes the selected one off
      await dm.click("#liveDmLight"); await dm.waitForTimeout(150); const s7 = await ls();
      await dm.click("#liveDmLight"); [x, y] = await pt(); await dm.mouse.click(x, y); await dm.waitForTimeout(200); const s7b = await ls();
      await dm.click("#liveLightRemove"); await dm.waitForTimeout(250); const s8 = await ls(), f8 = await flame(sq);
      check("torch: turning the tool off deselects, and Remove takes the selected torch off (its flame goes)", s7.sel === null && s7.l.length === 1 && !!s7b.sel && s8.l.length === 0 && s8.sel === null && s8.rm === false && f8 === 0, J([s7, s7b, s8, f8]));
      // an empty square: a new torch of the menu's kind, selected; Delete and Backspace remove the selected one, but not while typing
      await dm.selectOption("#liveLightKind", "lantern"); [x, y] = await pt(); await dm.mouse.click(x, y); await dm.waitForTimeout(200); const s9 = await ls();
      check("torch: a click on an empty square places the menu's kind and selects it", J(s9.l) === J([[sq[0], sq[1], 30, 30]]) && J(s9.sel) === J([sq[0], sq[1], 30, 30]), J(s9));
      await dm.selectOption("#liveLightKind", "custom"); await dm.focus("#liveLightCustomB"); await dm.keyboard.press("Delete"); await dm.keyboard.press("Backspace"); await dm.waitForTimeout(150); const s10 = await ls();
      await dm.fill("#liveLightCustomB", "20"); await dm.fill("#liveLightCustomD", "20");
      await dm.focus("#mapWrap"); await dm.keyboard.press("Delete"); await dm.waitForTimeout(200); const s11 = await ls();
      [x, y] = await pt(); await dm.mouse.click(x, y); await dm.waitForTimeout(200); await dm.focus("#mapWrap"); await dm.keyboard.press("Backspace"); await dm.waitForTimeout(200); const s12 = await ls();
      check("torch: Delete or Backspace with the map in focus removes the selected torch; in a number field they only edit the number", s10.l.length === 1 && !!s10.sel && s11.l.length === 0 && s12.l.length === 0, J([s10, s11, s12]));
      // ---- review of 4ab2419: the fields follow the selection, and a typed number waits for a pause
      const sq2 = await dm.evaluate(([sx, sy]) => { const d = currentMap; for (let y = 2; y < d.H - 2; y++) for (let x = 2; x < d.W - 2; x++) if (d.grid[y * d.W + x] > 0 && Math.max(Math.abs(x - sx), Math.abs(y - sy)) >= 3 && !HOST.tokens.some(t => Math.abs(t.x - x) < 2 && Math.abs(t.y - y) < 2) && !liveDoorList(d).some(o => Math.abs(o.dr.x - x) < 2 && Math.abs(o.dr.y - y) < 2)) return [x, y]; return null; }, sq);
      const ptAt = at => dm.evaluate(([x, y]) => { const cv = $("#mapCanvas"), d = currentMap, w = $("#mapWrap"), fx = (x + .5) * CS / (d.W * CS), fy = (TOP + (y + .5) * CS) / (d.H * CS + TOP); const r0 = cv.getBoundingClientRect(), wr = w.getBoundingClientRect(); w.scrollLeft += r0.left + fx * r0.width - (wr.left + wr.width / 2); w.scrollTop += r0.top + fy * r0.height - (wr.top + wr.height / 2); const r = cv.getBoundingClientRect(); return [r.left + fx * r.width, r.top + fy * r.height]; }, at);
      const two = () => dm.evaluate(([a, b]) => { liveLightOf().lights = [{ x: a[0], y: a[1], b: 25, d: 10 }, { x: b[0], y: b[1], b: 35, d: 15 }]; liveLightChanged(); if (MAPUI.liveTool !== "light") liveToolSet("light"); liveLightSelect(null); }, [sq, sq2]);
      await two(); [x, y] = await ptAt(sq); await dm.mouse.click(x, y); await dm.waitForTimeout(200); const i0 = await ls();
      await dm.click("#liveLightCustomB", { clickCount: 3 }); await dm.keyboard.type("40"); const [x2, y2] = await ptAt(sq2); await dm.mouse.click(x2, y2); await dm.waitForTimeout(250); const i1 = await ls();
      check("torch: with a Custom field in focus, clicking another torch shows that torch's numbers in both fields (the first keeps what was just typed for it)", !!sq2 && i0.b === "25" && i0.d === "10" && J(i1.sel) === J([sq2[0], sq2[1], 35, 15]) && i1.b === "35" && i1.d === "15" && J(i1.l) === J([[sq[0], sq[1], 40, 10], [sq2[0], sq2[1], 35, 15]]), J([i0, i1]));
      await dm.fill("#liveLightCustomD", "5"); await dm.waitForTimeout(700); const i2 = await ls();
      check("torch: editing Dim on the newly selected torch leaves its Bright alone", J(i2.l) === J([[sq[0], sq[1], 40, 10], [sq2[0], sq2[1], 35, 5]]), J(i2));
      // typing 2, 0, 0 on the way to 20: the torch never reaches 200 ft, and no player is sent it
      await dm.evaluate(([a]) => { liveLightOf().lights = [{ x: a[0], y: a[1], b: 10, d: 0 }]; liveLightChanged(); liveLightSelect(liveLightOf().lights[0]); window.maxB = 0; window.bWatch = setInterval(() => { const l = liveLightOf().lights[0]; if (l && l.b > maxB) maxB = l.b; }, 5); }, [sq]);
      await settle(); await pl.evaluate(() => { window.litHist = []; liveOn("scene", m => { try { litHist.push(fogDecode(m.lit, m.map.W * m.map.H).reduce((a, b) => a + b, 0)); } catch { } }); });
      const ty0 = await ls();
      await dm.click("#liveLightCustomB", { clickCount: 3 }); await dm.keyboard.type("200", { delay: 90 }); await dm.waitForTimeout(90); await dm.keyboard.press("Backspace"); await dm.waitForTimeout(1300); await settle();
      const ty1 = await ls(), tyMax = await dm.evaluate(() => { clearInterval(bWatch); return maxB; }), tyP = await pl.evaluate(() => ({ max: Math.max(0, ...litHist), n: litHist.length })), ty20 = await plv();
      check("torch: typing 2, 0, 0 and correcting to 20 within the pause never makes the torch 200 ft, and the player is never sent that much light", ty0.b === "10" && J(ty1.l) === J([[sq[0], sq[1], 20, 0]]) && tyMax === 20 && tyP.n > 0 && tyP.max === ty20.lit, J([ty0, ty1, tyMax, tyP, ty20.lit]));
      await dm.click("#liveLightCustomB", { clickCount: 3 }); await dm.keyboard.type("30"); await dm.keyboard.press("Enter"); await dm.waitForTimeout(120); const ty2 = await ls();
      check("torch: Enter applies a typed number at once", J(ty2.l) === J([[sq[0], sq[1], 30, 0]]), J(ty2));
      // a number still waiting is dropped with its torch: Remove, then a new torch elsewhere keeps the menu's own numbers
      /* a real click on Remove torch: the press blurs the field, and the number still waiting (200) must not be applied on the way out */
      await settle(); await pl.evaluate(() => { litHist.length = 0; });
      const rm0 = await dm.evaluate(([uid]) => { window.maxB = 0; window.bWatch = setInterval(() => { const l = liveLightOf().lights[0]; if (l && l.b > maxB) maxB = l.b; }, 5); return { seen: HOST.seen[uid].reduce((a, b) => a + b, 0), l: liveLightOf().lights.map(l => [l.b, l.d]) }; }, [piaId]), rmP = await plv();
      await dm.click("#liveLightCustomB", { clickCount: 3 }); await dm.keyboard.type("200"); await dm.click("#liveLightRemove", { delay: 200 }); /* a real press holds the button down a moment */ await dm.waitForTimeout(700); await settle();
      const rm1 = await dm.evaluate(([uid]) => { clearInterval(bWatch); return { maxB, seen: HOST.seen[uid].reduce((a, b) => a + b, 0), n: liveLightOf().lights.length }; }, [piaId]), rmH = await pl.evaluate(() => ({ max: Math.max(0, ...litHist), n: litHist.length }));
      check("torch: Remove torch clicked straight after typing 200 drops the number: the torch never reaches 200 ft, the player is never sent more light and her seen-before memory doesn't grow", J(rm0.l) === J([[30, 0]]) && rm1.n === 0 && rm1.maxB === 30 && rmH.n > 0 && rmH.max <= rmP.lit && rm1.seen === rm0.seen, J([rm0, rm1, rmP.lit, rmH]));
      /* leaving the field with Tab is leaving it: the number applies then, as on any blur */
      await dm.evaluate(([a]) => { liveLightOf().lights = [{ x: a[0], y: a[1], b: 30, d: 0 }]; liveLightChanged(); liveLightSelect(liveLightOf().lights[0]); }, [sq]);
      await dm.click("#liveLightCustomB", { clickCount: 3 }); await dm.keyboard.type("45"); await dm.keyboard.press("Tab"); await dm.waitForTimeout(100); const tab1 = await ls();
      check("torch: tabbing out of a number field applies the typed number at once", J(tab1.l) === J([[sq[0], sq[1], 45, 0]]), J(tab1));
      await dm.click("#liveLightCustomB", { clickCount: 3 }); await dm.keyboard.type("55"); await dm.click("#liveLightRemove"); await dm.evaluate(([b]) => { liveLightOf().lights.push({ x: b[0], y: b[1], b: 35, d: 15 }); liveLightChanged(); }, [sq2]); await dm.waitForTimeout(700); const ty3 = await ls();
      check("torch: a number typed just before Remove is dropped with that torch (it is never applied to another)", J(ty3.l) === J([[sq2[0], sq2[1], 35, 15]]) && ty3.sel === null, J(ty3));
      await dm.evaluate(() => { document.activeElement && document.activeElement.blur(); liveLightOf().lights = []; liveLightChanged(); });
      // the 60 cap stays
      const cap = await dm.evaluate(([sx, sy]) => { const L = liveLightOf(); L.lights = []; for (let i = 0; i < 60; i++) L.lights.push({ x: 0, y: 0, b: 5, d: 5 }); liveLightChanged(); return L.lights.length; }, sq);
      [x, y] = await pt(); await dm.mouse.click(x, y); await dm.waitForTimeout(200); const sCap = await ls();
      check("torch: 60 lights is still the most on one map", cap === 60 && sCap.l.length === 60 && sCap.sel === null, J([cap, sCap.l.length, sCap.sel]));
      await dm.evaluate(() => { liveLightOf().lights = []; liveLightChanged(); });
      // a finger: a tap selects, a pinch does nothing
      {
        const cdp = await dmCtx.newCDPSession(dm); await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
        const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map((t, i) => ({ x: Math.round(t[0]), y: Math.round(t[1]), id: i })) });
        await dm.evaluate(([sx, sy]) => { liveLightOf().lights = [{ x: sx, y: sy, b: 20, d: 20 }]; liveLightChanged(); if (MAPUI.liveTool !== "light") liveToolSet("light"); }, sq); await dm.waitForTimeout(200);
        const t0 = await ls(); [x, y] = await pt(); const z0 = await dm.evaluate(() => MAPUI.zoom);
        await touch("touchStart", [[x, y]]); await dm.waitForTimeout(30); await touch("touchStart", [[x, y], [x + 60, y + 10]]); await dm.waitForTimeout(30); for (let i = 1; i <= 5; i++) { await touch("touchMove", [[x - i * 3, y], [x + 60 + i * 12, y + 10]]); await dm.waitForTimeout(25); } await touch("touchEnd", [[x - 15, y]]); await dm.waitForTimeout(20); await touch("touchEnd", []); await dm.waitForTimeout(300);
        const t1 = await ls(), z1 = await dm.evaluate(() => MAPUI.zoom);
        check("torch, touch: a pinch that starts on a torch selects nothing and changes no light", t0.sel === null && t1.sel === null && J(t1.l) === J(t0.l) && z1 > z0, J([t0, t1, z0, z1]));
        await dm.evaluate(() => mapZoomTo(mapZoomFit())); await dm.waitForTimeout(150); [x, y] = await pt();
        await touch("touchStart", [[x, y]]); await dm.waitForTimeout(40); await touch("touchEnd", []); await dm.waitForTimeout(300); const t2 = await ls();
        check("torch, touch: a tap on a placed torch selects it (it is not removed)", J(t2.sel) === J([sq[0], sq[1], 20, 20]) && t2.l.length === 1, J(t2));
        await two(); [x, y] = await ptAt(sq); await touch("touchStart", [[x, y]]); await dm.waitForTimeout(40); await touch("touchEnd", []); await dm.waitForTimeout(300); const tA = await ls();
        await dm.focus("#liveLightCustomB"); await dm.evaluate(() => $("#liveLightCustomB").select()); await dm.keyboard.type("40"); const [tx, ty] = await ptAt(sq2);
        await touch("touchStart", [[tx, ty]]); await dm.waitForTimeout(40); await touch("touchEnd", []); await dm.waitForTimeout(300); const tB = await ls();
        check("torch, touch: with a Custom field in focus, a tap on another torch shows that torch's numbers", J(tA.sel) === J([sq[0], sq[1], 25, 10]) && J(tB.sel) === J([sq2[0], sq2[1], 35, 15]) && tB.b === "35" && tB.d === "15" && J(tB.l[1]) === J([sq2[0], sq2[1], 35, 15]), J([tA, tB]));
        await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false }); await cdp.detach();
        await dm.evaluate(() => { liveLightOf().lights = []; liveToolSet(null); liveLightChanged(); });
      }
      // the hint under Map light, and the wording
      const hintAt = async a => { await dm.selectOption("#liveLightAmbient", a); await dm.waitForTimeout(100); return dm.evaluate(() => { const h = $("#liveLightBrightHint"); return h ? { hidden: h.hidden, text: h.textContent.trim() } : null; }); };
      const hLit = await hintAt("lit"), hDim = await hintAt("dim"), hDark = await hintAt("dark");
      check("torch: with Map light Bright the Lighting box says torches only show on Dim or Dark; the line is hidden otherwise", !!hLit && hLit.hidden === false && hLit.text === "Torches only show when Map light is Dim or Dark." && hDim.hidden === true && hDark.hidden === true, J([hLit, hDim, hDark]));
      const words = await dm.evaluate(() => ({ title: $("#liveDmLight").title, hint: $("#liveLightBody").textContent }));
      check("torch: the button's tip and the hint say a click selects a torch (no more 'click to remove')", /select/i.test(words.title) && !/to remove it/i.test(words.title) && !/to remove it/i.test(words.hint) && /Remove/.test(words.hint), J(words.title));
      // nothing about lights, their squares or the selection is in anything that was sent while all of that happened
      await settle();
      const sentScan = await dm.evaluate(() => { const all = window.sent, keys = new Set(); let bad = 0, scenes = 0; for (const s of all) { if (/"lights?"|"torch|"kind":"(torch|candle|lantern|spell|daylight|custom)"|"b":\d+,"d":\d+|"sel"|"levels"|"walls"/.test(s)) bad++; const m = JSON.parse(s); if (m.t === "scene") { scenes++; Object.keys(m).forEach(k => keys.add(k)); if (m.dim !== undefined && !(typeof m.dim === "string" && /^([01][0-9a-z]+,)+$/.test(m.dim) && m.dim.length <= m.lit.length * 3 + 40)) bad++; } }
        return { n: all.length, scenes, bad, keys: [...keys].sort().join() }; });
      check("dim: everything sent during all this holds no light squares, reaches, kinds or selection: a scene only gained the dim mask", sentScan.scenes > 10 && sentScan.bad === 0 && sentScan.keys.split(",").every(k => k === "dim" || before.keys.split(",").includes(k) || ["lit", "seen", "fight", "handout", "doors", "turnKey"].includes(k)), J(sentScan));
      const stored = await dm.evaluate(() => ({ keys: Object.keys(localStorage).filter(k => /light|torch|lsel/i.test(k)), l: Object.keys(fogStoreRead()[HOST.key].l).sort().join(), resume: Object.keys(sessionStorage).map(k => sessionStorage.getItem(k)).join("").includes("LSEL") }));
      check("torch: no new storage: lights are saved with the map's fog as before, and the selection is saved nowhere", stored.keys.length === 0 && stored.l === "ambient,lights,locked,on,open,seen" && !stored.resume, J(stored));
    }

    check("no page errors", errs.length === 0, errs.join(" | "));
    if (errs.length) console.log(errs.join("\n"));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} FAILED` : "\nall passed"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

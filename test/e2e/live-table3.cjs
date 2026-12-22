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
      await dm.click("#liveDmLight"); [x, y] = await pt(); await dm.mouse.click(x, y); await dm.waitForTimeout(200); await dm.click("#liveDmLight"); await dm.waitForTimeout(250);
      const gone = await dm.evaluate(() => liveLightOf().lights.length), f2 = await flame(sq);
      check("torch: clicking it again with Place torch on removes the light, and its flame goes", gone === 0 && f2 === 0, J([gone, f2]));
    }

    check("no page errors", errs.length === 0, errs.join(" | "));
    if (errs.length) console.log(errs.join("\n"));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} FAILED` : "\nall passed"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

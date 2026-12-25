// The Live table's connection layer (src/app/03f-live-net.js). Run with:  npm run test:live
// The DM hosts, a player connects over WebRTC (two browser contexts, no relay needed), messages and a 300 KB picture cross.
// Builds the portal with the stand-in sign-in and starts the local copy on port 8889.
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8889, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-live.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-live.js", String(PORT)], { cwd: ROOT });
  await new Promise((res, rej) => { srv.stdout.on("data", d => { if (/running/.test(String(d))) res(); }); srv.on("exit", c => rej(new Error("server exited " + c))); setTimeout(() => rej(new Error("server didn't start")), 20000); });
  const browser = await chromium.launch(), errs = [];
  const log = async () => (await (await fetch(URL + "__apilog")).json());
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
    const dmCtx = await mkCtx(), dm = await dmCtx.newPage(); watch(dm, "dm");
    await signUp(dm, "Kit", "kit@example.com"); await dm.waitForSelector("#dmForm");
    await dm.fill("#dCamp", "Velmor"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
    const code = await dm.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0].code);
    const plCtx = await mkCtx(), pl = await plCtx.newPage(); watch(pl, "pia");
    await signUp(pl, "Pia", "pia@example.com"); await pl.waitForSelector("#jCode");
    await pl.fill("#jCode", code); await pl.fill("#jName", "Pia"); await pl.click("#joinForm button[type=submit]"); await pl.click('#partyPick [data-pick="later"]');
    await pl.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 });
    const piaId = await pl.evaluate(async () => (await (await fetch("/api/me")).json()).user.id);
    await dm.waitForTimeout(2000);

    // ---- connecting
    await dm.evaluate(() => { window.got = []; liveOn("echo", (m, uid) => got.push({ m, uid })); return liveHostStart(); });
    await pl.evaluate(() => { window.got = []; liveOn("echo", (m, uid) => got.push({ m, uid })); window.blobs = []; liveOn("blob", m => blobs.push(m)); });
    const joined = await pl.evaluate(() => liveJoin()).catch(e => String(e));
    const tJoined = Date.now();
    check("a player connects to the DM's table", joined === true && await dm.evaluate(id => LIVE.peers.has(id) && LIVE.peers.get(id).state === "open", piaId), String(joined));

    // ---- messages both ways
    await dm.evaluate(id => liveSend(id, { t: "echo", x: 1 }), piaId);
    await pl.evaluate(() => liveSend("dm", { t: "echo", x: 2 }));
    await pl.waitForFunction(() => got.length === 1, null, { timeout: 5000 }).catch(() => { });
    await dm.waitForFunction(() => got.length === 1, null, { timeout: 5000 }).catch(() => { });
    const gp = await pl.evaluate(() => got), gd = await dm.evaluate(() => got);
    check("a message goes both ways", gp.length === 1 && gp[0].m.x === 1 && gd.length === 1 && gd[0].m.x === 2 && gd[0].uid === piaId, JSON.stringify([gp, gd]));

    // ---- a 300 KB picture
    await dm.evaluate(id => { const a = new Uint8Array(300 * 1024); for (let i = 0; i < a.length; i++) a[i] = (i * 7 + 3) & 255; return liveSendBlob(id, "pic1", new Blob([a], { type: "image/webp" })); }, piaId);
    await pl.waitForFunction(() => blobs.length === 1, null, { timeout: 10000 }).catch(() => { });
    const pic = await pl.evaluate(async () => { const b = blobs[0]; if (!b) return null; const a = new Uint8Array(await b.blob.arrayBuffer()); return { id: b.id, size: a.length, first: a[0], last: a[a.length - 1], type: b.blob.type }; });
    check("a 300 KB picture arrives whole", pic && pic.size === 300 * 1024 && pic.first === 3 && pic.last === (((300 * 1024 - 1) * 7 + 3) & 255) && pic.id === "pic1", JSON.stringify(pic));

    // ---- no checking after connecting
    const quiet = Math.max(0, 5500 - (Date.now() - tJoined)); await dm.waitForTimeout(quiet);
    const after = (await log()).filter(x => x.at >= tJoined && x.u === piaId && /live\/answer$/.test(x.p));
    check("joining stops checking after it connects", after.length === 0, JSON.stringify(after.slice(0, 3)));

    // ---- a player can't pose as the built-in events, or flood the DM with pictures (fix round 1)
    await dm.evaluate(() => { window.ev = []; window.dblobs = []; for (const t of ["peer", "leave"]) liveOn(t, m => ev.push(t)); liveOn("blob", m => dblobs.push(m.id)); });
    await pl.evaluate(() => { for (const t of ["peer", "leave", "blob"]) liveSend("dm", { t, uid: "x", id: "fake" }); liveSend("dm", { t: "x".repeat(200) }); liveSend("dm", { t: "echo", x: 9 }); });
    await dm.waitForFunction(() => got.length === 2, null, { timeout: 5000 }).catch(() => { });
    const fake = await dm.evaluate(() => ({ ev: ev.slice(), dblobs: dblobs.slice(), echoes: got.length }));
    check("a player can't send the built-in peer, leave or blob events", fake.ev.length === 0 && fake.dblobs.length === 0 && fake.echoes === 2, JSON.stringify(fake));
    // pictures only go from the DM to players (stage 2's channel guard): a player's picture starts nothing on the DM's page
    await pl.evaluate(() => liveSendBlob("dm", "up", new Blob([new Uint8Array(40000)], { type: "image/png" })));
    await pl.evaluate(() => liveSend("dm", { t: "echo", x: 10 }));
    await dm.waitForFunction(() => got.length === 3, null, { timeout: 5000 }).catch(() => { });
    const up = await dm.evaluate(() => ({ dblobs: dblobs.slice(), left: LIVE.blobs.size, dropped: LIVE.dropped.size, echoes: got.length }));
    check("a player's picture makes no picture on the DM's page", up.echoes === 3 && up.dblobs.length === 0 && up.left === 0 && up.dropped === 0, JSON.stringify(up));
    // the player's side: an oversized or wrong-type picture from the DM is dropped, a good one after it still arrives
    await pl.evaluate(() => { window.blobs = []; });
    await dm.evaluate(id => liveSendBlob(id, "big", new Blob([new Uint8Array(9 * 1024 * 1024)], { type: "image/webp" })), piaId);
    await dm.evaluate(id => liveSendBlob(id, "bad", new Blob([new Uint8Array(40000)], { type: "text/html" })), piaId);
    await dm.evaluate(id => liveSendBlob(id, "ok", new Blob([new Uint8Array(40000)], { type: "image/png" })), piaId);
    await pl.waitForFunction(() => blobs.some(b => b.id === "ok"), null, { timeout: 15000 }).catch(() => { });
    const flood = await pl.evaluate(() => ({ ids: blobs.map(b => b.id), left: LIVE.blobs.size }));
    check("an oversized or wrong-type picture is dropped, a good one after it still arrives", JSON.stringify(flood.ids) === '["ok"]' && flood.left === 0, JSON.stringify(flood));
    await dm.evaluate(id => { const p = LIVE.peers.get(id); p.dc.send(JSON.stringify({ t: "pic", id: "half", n: 9, i: 0, last: false, type: "image/png" })); p.dc.send(new ArrayBuffer(100)); }, piaId);
    await pl.waitForFunction(() => LIVE.blobs.size === 1, null, { timeout: 5000 }).catch(() => { });
    const halfIn = await pl.evaluate(() => LIVE.blobs.size);
    await pl.evaluate(() => liveDrop("dm", LIVE.peers.get("dm")));
    check("a dropped connection's half-sent picture is cleared", halfIn === 1 && await pl.evaluate(() => LIVE.blobs.size === 0), String(halfIn));
    await pl.evaluate(() => liveLeave());
    await pl.evaluate(() => liveJoin());
    await dm.waitForFunction(id => LIVE.peers.get(id) && LIVE.peers.get(id).state === "open", piaId, { timeout: 15000 }).catch(() => { });

    // ---- a second join replaces the first
    const pl2 = await plCtx.newPage(); watch(pl2, "pia2");
    await pl2.goto(URL); await pl2.waitForFunction(() => window.Portal && Portal.cloud && !Portal.isDM() && typeof liveJoin === "function", null, { timeout: 15000 });
    const j2 = await pl2.evaluate(async () => { const s = await Portal.api("campaigns/" + Portal.campId() + "/live"); const r = await liveJoin(); return [r, s.data]; }).catch(e => String(e));
    await pl.close(); await dm.waitForTimeout(500);
    const st = await dm.evaluate(id => ({ n: [...LIVE.peers.keys()].filter(k => k === id).length, total: LIVE.peers.size, state: LIVE.peers.get(id) && LIVE.peers.get(id).state }), piaId);
    check("a second join from the same account replaces the first", j2[0] === true && st.n === 1 && st.total === 1 && st.state === "open", JSON.stringify([j2, st]));

    // ---- the DM hosts: Go live, scenes, checking moves (Task 5)
    {
      const rexCtx = await mkCtx(), rex = await rexCtx.newPage(); watch(rex, "rex");
      await signUp(rex, "Rex", "rex@example.com"); await rex.waitForSelector("#jCode");
      await rex.fill("#jCode", code); await rex.fill("#jName", "Rex"); await rex.click("#joinForm button[type=submit]"); await rex.click('#partyPick [data-pick="later"]');
      await rex.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 });
      const rexId = await rex.evaluate(async () => (await (await fetch("/api/me")).json()).user.id);
      await dm.evaluate(() => liveHostStop());
      const setup = async (seed, fresh) => dm.evaluate(([a, b, s, fresh]) => {
        Portal.ownerOf = id => ({ pcPia: a, pcRex: b })[id] || null;
        const c = Store.get(Portal.linkedTrackerId());
        if (!c) throw new Error("Linked campaign tracker missing");
        if (fresh) { c.party = [{ id: "pa", name: "Pia", pcId: "pcPia" }, { id: "pr", name: "Rex", pcId: "pcRex" }]; Store.save(c); }
        renderCampList();
        location.hash = "map"; $("#mapSeed").value = s; renderMap(); selectMapCampaign(c.id); mapMode("run");
        if (fresh) { tokAdd("Pia", "pc", null, { partyId: "pa" }); tokAdd("Rex", "pc", null, { partyId: "pr" }); HOST.fog.fill(1); tokChanged(); }
        return { vis: !$("#liveBox").hidden, goHidden: $("#liveGo").hidden, n: HOST.tokens.length, fresh };
      }, [piaId, rexId, seed, fresh]);
      const s1 = await setup("LIV1", true);
      check("Go live shows for a signed-in DM in Run mode", s1.vis && !s1.goHidden, JSON.stringify(s1));
      await dm.click("#liveGo");
      await dm.waitForFunction(() => LIVE.role === "dm" && !$("#liveEnd").hidden, null, { timeout: 10000 }).catch(() => { });
      const hook = p => p.evaluate(() => { window.nScene = 0; window.nopes = []; window.pings = []; window.maps = []; window.blobs2 = [];
        liveOn("scene", m => { window.scene = m; window.nScene++; }); liveOn("nope", m => nopes.push(m)); liveOn("ping", m => pings.push(m)); liveOn("map", m => maps.push(m)); liveOn("blob", m => blobs2.push(m.id)); });
      await hook(pl2); await hook(rex);
      const jr = await Promise.all([pl2.evaluate(() => liveJoin()), rex.evaluate(() => liveJoin())]);
      await pl2.waitForFunction(() => window.nScene > 0 && maps.length > 0 && blobs2.includes("map:" + maps[0].id), null, { timeout: 20000 }).catch(() => { });
      await rex.waitForFunction(() => window.nScene > 0, null, { timeout: 20000 }).catch(() => { });
      const st0 = await dm.evaluate(() => [...document.querySelectorAll("#livePlayers li")].filter(li => /connected/.test(li.textContent)).map(li => li.textContent).join(" | "));
      check("both players connect and are sent the map and its picture", jr[0] === true && jr[1] === true && await pl2.evaluate(() => maps.length >= 1 && blobs2.includes("map:" + maps[0].id) && scene.map.id === maps[0].id), JSON.stringify(jr));
      check("the live box lists who is connected", /Pia/.test(st0) && /Rex/.test(st0), st0);
      // Go live alone (no TV window): the fog tools and party tokens work, and the player sees the result
      {
        const en = await dm.evaluate(() => ({ tv: HOST.on, disabled: $("#fogTools").disabled, fogging: $("#mapCanvas").classList.contains("fogging") }));
        check("Go live alone enables the fog tools", en.tv === false && en.disabled === false && en.fogging === true, JSON.stringify(en));
        await dm.evaluate(() => { HOST.tokens = []; HOST.fog.fill(0); tokChanged(); document.querySelector("input[name=fogTool][value=room]").checked = true; document.querySelector("input[name=fogVal][value=reveal]").checked = true; });
        await dm.evaluate(() => $("#tokParty").click());
        const room = await dm.evaluate(() => {
          const d = currentMap, o = d.rooms[0], r = $("#mapCanvas").getBoundingClientRect();
          const clientX = r.left + (o.cx + .5) / d.W * r.width, clientY = r.top + (TOP + (o.cy + .5) * CS) / (d.H * CS + TOP) * r.height;
          $("#mapCanvas").dispatchEvent(new PointerEvent("pointerdown", { clientX, clientY, button: 0, bubbles: true }));
          window.dispatchEvent(new PointerEvent("pointerup", { clientX, clientY, button: 0, bubbles: true }));
          return { i: o.cy * d.W + o.cx, W: d.W, H: d.H };
        });
        await pl2.waitForFunction(r => scene.tokens.some(t => t.name === "Pia") && scene.tokens.some(t => t.name === "Rex") && fogDecode(scene.fog, r.W * r.H)[r.i] === 1 && fogDecode(scene.fog, r.W * r.H).some(v => v === 0), room, { timeout: 4000 }).catch(() => { });
        const seen = await pl2.evaluate(r => ({ names: scene.tokens.map(t => t.name), shown: fogDecode(scene.fog, r.W * r.H)[r.i], total: fogDecode(scene.fog, r.W * r.H).reduce((a, b) => a + b, 0) }), room);
        check("a revealed room and the party tokens reach the player without a TV", seen.names.includes("Pia") && seen.names.includes("Rex") && seen.shown === 1 && seen.total > 0 && seen.total < room.W * room.H, JSON.stringify(seen));
        await dm.evaluate(() => { HOST.fog.fill(1); tokChanged(); });
        await pl2.waitForFunction(r => fogDecode(scene.fog, r.W * r.H).every(v => v === 1), room, { timeout: 3000 }).catch(() => { });
      }
      // a fog brush stroke (many fog changes in a row) sends the player one new map picture, not one per change
      {
        await pl2.waitForTimeout(800); /* let the picture for the last fog change arrive first */
        /* stage 5A: only squares the player doesn't have yet are sent, so the stroke reveals 12 squares that are new to them:
           a fresh whole picture without those squares first, as for a player who has just joined */
        await dm.evaluate(() => { for (let i = 0; i < 12; i++) HOST.fog[i] = 0; LIVE_SENT.clear(); tokChanged(); });
        await pl2.waitForTimeout(1500);
        await pl2.evaluate(() => { window.blobs2 = []; window.nScene0 = window.nScene; });
        for (let i = 0; i < 12; i++) {
          await dm.evaluate(i => { HOST.fog[i] = HOST.fog[i] ? 0 : 1; tokChanged(); }, i);
          await dm.waitForTimeout(250); /* a slow brush drag: one change every quarter second for 3 s */
        }
        await pl2.waitForTimeout(1500);
        const burst = await pl2.evaluate(() => ({ pics: blobs2.filter(id => id.startsWith("map:") || id.startsWith("patch:")).length, whole: blobs2.filter(id => id.startsWith("map:")).length, scenes: window.nScene - window.nScene0 }));
        check("a burst of 12 fog changes sends the player 1 or 2 map patches, no whole picture (each scene still goes at once)", burst.pics >= 1 && burst.pics <= 2 && burst.whole === 0 && burst.scenes >= 6, JSON.stringify(burst));
        await dm.evaluate(() => { HOST.fog.fill(1); tokChanged(); });
        await pl2.waitForTimeout(800);
      }
      // squares: free floor next to Pia, a wall square, a floor square behind a wall
      const sq = await dm.evaluate(() => {
        const d = currentMap, W = d.W, t1 = HOST.tokens.find(t => t.name === "Pia"), t2 = HOST.tokens.find(t => t.name === "Rex");
        const occ = (x, y) => HOST.tokens.some(t => t.x === x && t.y === y), fl = (x, y) => x >= 0 && y >= 0 && x < W && y < d.H && d.grid[y * W + x] > 0;
        let free = null; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = t1.x + dx, y = t1.y + dy; if (fl(x, y) && !occ(x, y)) { free = [x, y]; break; } }
        let wall = null; for (let y = 0; y < d.H && !wall; y++) for (let x = 0; x < W; x++) if (!fl(x, y) && Math.abs(x - t1.x) + Math.abs(y - t1.y) < 12) { wall = [x, y]; break; }
        let behind = null;
        for (let y = 0; y < d.H && !behind; y++) for (let x = 0; x < W; x++) {
          if (!fl(x, y) || occ(x, y)) continue; const n = 40; let crosses = false;
          for (let i = 1; i < n; i++) { const px = Math.floor(t1.x + .5 + (x - t1.x) * i / n), py = Math.floor(t1.y + .5 + (y - t1.y) * i / n); if (!fl(px, py)) { crosses = true; break; } }
          if (crosses) { behind = [x, y]; break; }
        }
        return { t1: [t1.id, t1.x, t1.y], t2: [t2.id, t2.x, t2.y], free, wall, behind, map: liveMapId(d) };
      });
      const mv = (p, id, x, y, map) => p.evaluate(([id, x, y, map]) => liveSend("dm", { t: "move", map, id, x, y }), [id, x, y, map]);
      const settle = () => dm.waitForTimeout(800);
      await mv(pl2, sq.t1[0], sq.free[0], sq.free[1], sq.map);
      await dm.waitForFunction(([id, x, y]) => { const t = HOST.tokens.find(t => t.id === id); return t.x === x && t.y === y; }, [sq.t1[0], ...sq.free], { timeout: 5000 }).catch(() => { });
      const tk = await dm.evaluate(id => { const t = HOST.tokens.find(t => t.id === id); return { x: t.x, y: t.y, f: t.facing }; }, sq.t1[0]);
      await rex.waitForFunction(([id, x, y]) => scene.tokens.some(t => t.id === id && t.x === x && t.y === y), [sq.t1[0], ...sq.free], { timeout: 2000 }).catch(() => { });
      const rs = await rex.evaluate(id => scene.tokens.find(t => t.id === id), sq.t1[0]);
      check("a player's own move is accepted", tk.x === sq.free[0] && tk.y === sq.free[1] && typeof tk.f === "number" && rs && rs.x === sq.free[0] && rs.y === sq.free[1], JSON.stringify([tk, rs, sq.free]));
      const refused = async (id, x, y, map, why) => {
        const n0 = await pl2.evaluate(() => nopes.length), before = await dm.evaluate(() => JSON.stringify(HOST.tokens.map(t => [t.id, t.x, t.y])));
        await mv(pl2, id, x, y, map);
        await pl2.waitForFunction(n => nopes.length > n, n0, { timeout: 4000 }).catch(() => { });
        const after = await dm.evaluate(() => JSON.stringify(HOST.tokens.map(t => [t.id, t.x, t.y])));
        const got = await pl2.evaluate(n => nopes.slice(n), n0);
        return got.length >= 1 && got[0].id === id && typeof got[0].why === "string" && before === after ? true : JSON.stringify([got, before === after]);
      };
      check("moving someone else's token is refused", await refused(sq.t2[0], sq.free[0], sq.free[1], sq.map) === true);
      // A DM can grant one connected player control of one specific token for this session.
      const guide = await dm.evaluate(() => { tokAdd("Guide", "npc"); tokChanged(); return HOST.tokens.find(t => t.name === "Guide").id; });
      await pl2.waitForFunction(id => scene.tokens.some(t => t.id === id && t.canMove === false), guide, { timeout: 3000 }).catch(() => { });
      await dm.locator("#livePerms > summary").click();
      await dm.selectOption("#liveGrantPlayer", piaId); await dm.selectOption("#liveGrantToken", guide); await dm.click("#liveGrantAdd");
      await pl2.waitForFunction(id => scene.tokens.some(t => t.id === id && t.canMove === true && !t.mine), guide, { timeout: 3000 }).catch(() => { });
      await rex.waitForFunction(id => scene.tokens.some(t => t.id === id && t.canMove === false), guide, { timeout: 3000 }).catch(() => { });
      const grantState = await Promise.all([
        pl2.evaluate(id => { const t = scene.tokens.find(t => t.id === id); return t && { mine: t.mine, canMove: t.canMove }; }, guide),
        rex.evaluate(id => { const t = scene.tokens.find(t => t.id === id); return t && { mine: t.mine, canMove: t.canMove }; }, guide)
      ]);
      check("the DM's token grant applies only to the selected player", grantState[0]?.mine === false && grantState[0]?.canMove === true && grantState[1]?.mine === false && grantState[1]?.canMove === false, JSON.stringify(grantState));
      const guideMove = await dm.evaluate(id => {
        const t = HOST.tokens.find(t => t.id === id), d = currentMap;
        return { id:t.id, from:[t.x,t.y], to:tokFree(t.x,t.y), map:liveMapId(d) };
      }, guide);
      const rexNopes = await rex.evaluate(() => nopes.length), guideBefore = await dm.evaluate(id => { const t=HOST.tokens.find(t=>t.id===id); return [t.x,t.y]; }, guide);
      await mv(rex, guideMove.id, ...guideMove.to, guideMove.map);
      await rex.waitForFunction(n => nopes.length > n, rexNopes, { timeout: 3000 }).catch(() => { });
      const rexDenied = await rex.evaluate(({ n, id }) => nopes.slice(n).some(x => x.id === id && typeof x.why === "string"), { n: rexNopes, id: guideMove.id });
      const guideAfterRex = await dm.evaluate(id => { const t=HOST.tokens.find(t=>t.id===id); return [t.x,t.y]; }, guide);
      check("a player without that grant cannot move the granted token", !!guideMove.to && JSON.stringify(guideBefore) === JSON.stringify(guideAfterRex) && rexDenied, JSON.stringify({guideMove,guideBefore,guideAfterRex}));
      await mv(pl2, guideMove.id, ...guideMove.to, guideMove.map);
      await dm.waitForFunction(([id,x,y])=>{const t=HOST.tokens.find(t=>t.id===id);return t&&t.x===x&&t.y===y;}, [guideMove.id,...guideMove.to], {timeout:4000}).catch(()=>{});
      let guidePos = await dm.evaluate(id => { const t=HOST.tokens.find(t=>t.id===id); return [t.x,t.y]; }, guide);
      check("the selected player can move the granted token", guidePos[0] === guideMove.to[0] && guidePos[1] === guideMove.to[1], JSON.stringify({guidePos,guideMove}));
      const lockedSpot = await dm.evaluate(id => {
        const t=HOST.tokens.find(t=>t.id===id);return tokFree(t.x,t.y);
      }, guide);
      await dm.click("#liveLock"); await pl2.waitForFunction(() => scene.locked === true, null, { timeout: 3000 }).catch(() => { });
      check("the DM's movement lock also blocks a granted token", !!lockedSpot && await pl2.evaluate(() => scene.locked) === true && await refused(guide, lockedSpot[0], lockedSpot[1], sq.map) === true);
      await dm.click("#liveLock"); await pl2.waitForFunction(() => scene.locked === false, null, { timeout: 3000 }).catch(() => { });
      await dm.locator(`[data-live-revoke-player="${piaId}"][data-live-revoke-token="${guide}"]`).click();
      await pl2.waitForFunction(id => scene.tokens.some(t => t.id === id && t.canMove === false), guide, { timeout: 3000 }).catch(() => { });
      check("the DM can revoke an extra token grant", await pl2.evaluate(id => scene.tokens.find(t => t.id === id)?.canMove === false, guide));
      await dm.evaluate(id => { HOST.tokens = HOST.tokens.filter(t => t.id !== id); tokChanged(); }, guide);
      check("a move through a wall is refused", sq.behind && await refused(sq.t1[0], sq.behind[0], sq.behind[1], sq.map) === true, JSON.stringify(sq.behind));
      check("a move onto a wall square is refused", sq.wall && await refused(sq.t1[0], sq.wall[0], sq.wall[1], sq.map) === true, JSON.stringify(sq.wall));
      check("a move onto another token is refused", await refused(sq.t1[0], sq.t2[1], sq.t2[2], sq.map) === true);
      check("a move off the map is refused", await refused(sq.t1[0], -1, 0, sq.map) === true);
      // refusals say the same thing whatever the reason, and fogged squares are refused
      {
        const hid = await dm.evaluate(() => {
          const d = currentMap, W = d.W, t1 = HOST.tokens.find(t => t.name === "Pia"), occ = (x, y) => HOST.tokens.some(t => t.x === x && t.y === y), out = [];
          for (let y = Math.max(0, t1.y - 3); y <= Math.min(d.H - 1, t1.y + 3) && out.length < 2; y++) for (let x = Math.max(0, t1.x - 3); x <= Math.min(W - 1, t1.x + 3) && out.length < 2; x++) if (d.grid[y * W + x] > 0 && !occ(x, y)) out.push([x, y]);
          HOST.fog[out[0][1] * W + out[0][0]] = 0;
          HOST.tokens.push({ id: "hidfoe", name: "Hidden Foe", kind: "foe", x: out[1][0], y: out[1][1], campaignId: curCampForMap().id });
          HOST.fog[out[1][1] * W + out[1][0]] = 0; tokChanged(); return out;
        });
        const whys = [];
        for (const [x, y] of [hid[0], hid[1], sq.wall, [-1, 0]]) {
          const n0 = await pl2.evaluate(() => nopes.length); await mv(pl2, sq.t1[0], x, y, sq.map);
          await pl2.waitForFunction(n => nopes.length > n, n0, { timeout: 3000 }).catch(() => { });
          whys.push(await pl2.evaluate(n => (nopes[n] || {}).why, n0));
        }
        check("fogged squares, a hidden foe's square and walls all get the same refusal", whys.length === 4 && whys.every(w => w === "blocked"), JSON.stringify(whys));
        await dm.evaluate(() => { HOST.tokens = HOST.tokens.filter(t => t.id !== "hidfoe"); HOST.fog.fill(1); tokChanged(); });
      }
      // locked
      await dm.click("#liveLock");
      await pl2.waitForFunction(() => scene.locked === true, null, { timeout: 3000 }).catch(() => { });
      check("locked movement refuses moves", await pl2.evaluate(() => scene.locked) === true && await refused(sq.t1[0], sq.t1[1], sq.t1[2], sq.map) === true);
      await dm.click("#liveLock");
      await pl2.waitForFunction(() => scene.locked === false, null, { timeout: 3000 }).catch(() => { });
      // ping
      await dm.evaluate(() => { window.tvPings = []; window.bc = new BroadcastChannel("dmforge.map"); bc.onmessage = e => { if (e.data && e.data.t === "ping") tvPings.push(e.data); }; hostStart(); });
      await dm.waitForFunction(() => HOST.on && HOST.ch).catch(() => { });
      await pl2.evaluate(() => liveSend("dm", { t: "ping", x: 0.25, y: 0.5 }));
      await rex.waitForFunction(() => pings.length > 0, null, { timeout: 3000 }).catch(() => { });
      await dm.waitForFunction(() => tvPings.length > 0, null, { timeout: 3000 }).catch(() => { });
      const pg = await Promise.all([rex.evaluate(() => pings[0]), pl2.evaluate(() => pings[0]), dm.evaluate(() => tvPings[0])]);
      check("a ping reaches everyone and the TV", pg[0] && pg[0].by === "Pia" && pg[0].x === 0.25 && pg[1] && pg[1].by === "Pia" && pg[2] && pg[2].x === 0.25, JSON.stringify(pg));
      // the alias button
      {
        const rexTok = await dm.evaluate(() => HOST.tokens.find(t => t.name === "Rex").id);
        const press = async (sel, answer) => { const h = d => d.accept(answer); dm.once("dialog", h); await dm.evaluate(s => { const b = document.querySelector(s); if (b) b.click(); }, sel); await dm.waitForTimeout(150); dm.off("dialog", h); };
        const al = () => dm.evaluate(id => ({ alias: HOST.tokens.find(t => t.id === id).alias, real: !!document.querySelector(`[data-tokreal="${id}"]`) }), rexTok);
        await press(`[data-tokalias="${rexTok}"]`, "");
        const a1 = await al();
        await press(`[data-tokalias="${rexTok}"]`, "Mystery");
        const a2 = await al();
        await pl2.waitForFunction(() => scene.tokens.some(t => t.name === "Mystery"), null, { timeout: 3000 }).catch(() => { });
        const seenAlias = await pl2.evaluate(() => scene.tokens.map(t => t.name));
        await dm.evaluate(id => document.querySelector(`[data-tokreal="${id}"]`).click(), rexTok);
        const a3 = await al();
        check("an empty OK leaves a token with no alias alone", a1.alias === undefined && !a1.real, JSON.stringify(a1));
        check("the alias is set, shown to players, and the Real name button removes it", a2.alias === "Mystery" && a2.real && seenAlias.includes("Mystery") && !seenAlias.includes("Rex") && a3.alias === undefined && !a3.real, JSON.stringify([a2, a3, seenAlias]));
      }
      // switching maps
      const oldId = sq.map;
      await dm.evaluate(() => { $("#mapSeed").value = "LIV2"; renderMap(); tokAdd("Pia", "pc", null, { partyId: "pa" }); tokAdd("Rex", "pc", null, { partyId: "pr" }); HOST.fog.fill(1); tokChanged(); });
      await pl2.waitForFunction(old => scene.map.id !== old && maps.length >= 2, oldId, { timeout: 5000 }).catch(() => { });
      const newMap = await pl2.evaluate(() => ({ id: scene.map.id, n: maps.length }));
      const t1b = await dm.evaluate(() => { const t = HOST.tokens.find(t => t.name === "Pia"); return [t.id, t.x, t.y]; });
      check("a move for an old map is refused, and the new map was sent", newMap.id !== oldId && newMap.n >= 2 && await refused(t1b[0], t1b[1], t1b[2], oldId) === true, JSON.stringify(newMap));
      // rejoin after the DM reloads
      const n0 = await pl2.evaluate(() => window.nScene);
      await dm.reload(); await ready(dm); await dm.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
      /* stage 5A: the reloaded page goes live again by itself, on the same map */
      await dm.waitForFunction(() => LIVE.role === "dm" && !$("#liveEnd").hidden, null, { timeout: 40000 }).catch(() => { });
      check("after a reload the DM's page goes live again by itself, on the same map in Run", await dm.evaluate(() => LIVE.role === "dm" && MAPMODE.m === "run" && !!currentMap && currentMap.params.seed === "LIV2"));
      await setup("LIV2", false);
      const tR = Date.now();
      await pl2.waitForFunction(n => LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open" && window.nScene > n, n0, { timeout: 20000 }).catch(() => { });
      const back = await pl2.evaluate(n => ({ open: !!(LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open"), more: window.nScene > n }), n0);
      check("a player rejoins after the DM reloads", back.open && back.more, JSON.stringify([back, Date.now() - tR]));
      // An established table should not need signaling requests during play.
      await rex.waitForFunction(() => LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open", null, { timeout: 20000 }).catch(() => { });
      await dm.waitForTimeout(5000);
      const t0 = Date.now(); await dm.waitForTimeout(20000);
      const calls = (await log()).filter(x => x.at >= t0 && /\/live(?:\/|$)/.test(x.p));
      check("an established table makes no signaling requests during play", calls.length === 0, JSON.stringify(calls.slice(0, 4)));
      await rexCtx.close();
    }

    // ---- players on the table ride the DM's change counter (Task 6b)
    {
      const rexCtx2 = await mkCtx(), rex2 = await rexCtx2.newPage(); watch(rex2, "rex2");
      await signUp(rex2, "Rex", "rex2@example.com"); await rex2.waitForSelector("#jCode");
      await rex2.fill("#jCode", code); await rex2.fill("#jName", "Rex"); await rex2.click("#joinForm button[type=submit]"); await rex2.click('#partyPick [data-pick="later"]');
      await rex2.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 });
      await pl2.waitForFunction(() => LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open", null, { timeout: 20000 }).catch(() => { });
      await pl2.evaluate(() => { location.hash = "#whispers"; });
      await pl2.waitForSelector("#whispersMain [data-chat-open=party]");
      await pl2.click("#whispersMain [data-chat-open=party]");
      await rex2.waitForTimeout(500); await dm.waitForTimeout(5000);
      const t0 = Date.now(); await dm.waitForTimeout(20000);
      const lg = (await log()).filter(x => x.at >= t0 && /\/pulse$/.test(x.p));
      const byPia = lg.filter(x => x.u === piaId).length;
      const dmId = await dm.evaluate(() => Portal.userId());
      const byDm2 = lg.filter(x => x.u === dmId).length;
      check("connected players stop asking the counter", byPia === 0 && byDm2 >= 3 && byDm2 <= 7, JSON.stringify({ byPia, byDm2 }));
      await rex2.evaluate(async () => { const me = await (await fetch("/api/me")).json(); await fetch(`/api/campaigns/${me.campaigns[0].id}/whispers`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ to: "party", body: "Relay hello" }) }); });
      const got = await pl2.waitForFunction(() => /Relay hello/.test((document.querySelector(".chat-list") || {}).textContent || ""), null, { timeout: 10000 }).then(() => true).catch(() => false);
      check("changes still reach a connected player", got);
      await rexCtx2.close();
    }

    // ---- the players' table view (Task 6)
    {
      const { devices } = require("playwright");
      const phoneCtx = await browser.newContext({ ...devices["iPhone 13"], serviceWorkers: "block" });
      await phoneCtx.addInitScript(() => { window.__liveLog = []; const o = RTCPeerConnection.prototype.createDataChannel; RTCPeerConnection.prototype.createDataChannel = function (...a) { const dc = o.apply(this, a); dc.addEventListener("message", e => { if (typeof e.data === "string") window.__liveLog.push(e.data); }); return dc; }; });
      const pip = await phoneCtx.newPage(); watch(pip, "pip");
      await signUp(pip, "Pip", "pip@example.com"); await pip.waitForSelector("#jCode");
      await pip.fill("#jCode", code); await pip.fill("#jName", "Pip"); await pip.click("#joinForm button[type=submit]"); await pip.click('#partyPick [data-pick="later"]');
      await pip.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 });
      const pipId = await pip.evaluate(async () => (await (await fetch("/api/me")).json()).user.id);
      // the DM is still live on the second map: add Pip's token with a portrait, a hidden foe and a foe with a nasty name
      const dmSet = await dm.evaluate(async pipId => {
        const prev = Portal.ownerOf; Portal.ownerOf = id => id === "pcPip" ? pipId : prev(id);
        const c = curCampForMap();
        if (!c.party.some(p => p.id === "pp")) { c.party.push({ id: "pp", name: "Pip", pcId: "pcPip" }); Store.save(c); }
        const cv = document.createElement("canvas"); cv.width = cv.height = 64; const g = cv.getContext("2d"); g.fillStyle = "#e0a020"; g.fillRect(0, 0, 64, 64);
        PCS.roster.push({ id: "pcPip", name: "Pip", portrait: cv.toDataURL("image/png") });
        const d = currentMap, W = d.W, occ = (x, y) => HOST.tokens.some(t => t.x === x && t.y === y), fl = (x, y) => x >= 0 && y >= 0 && x < W && y < d.H && d.grid[y * W + x] > 0;
        HOST.tokens = HOST.tokens.filter(t => t.name === "Pia" || t.name === "Rex");
        tokAdd("Pip", "pc", null, { partyId: "pp" });
        const t = HOST.tokens.find(t => t.name === "Pip");
        /* a spot with free floor two squares away in a straight line (and the square between) */
        let spot = null;
        for (const r of d.rooms) { for (let y = r.cy - 2; y <= r.cy + 2 && !spot; y++) for (let x = r.cx - 2; x <= r.cx + 2 && !spot; x++) { if (!fl(x, y) || occ(x, y)) continue; for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (fl(x + dx, y + dy) && fl(x + dx / 2, y + dy / 2) && !occ(x + dx, y + dy) && !occ(x + dx / 2, y + dy / 2)) { spot = { x, y, dx, dy }; break; } } if (spot) break; }
        t.x = spot.x; t.y = spot.y;
        const free = []; for (let y = 0; y < d.H && free.length < 40; y++) for (let x = 0; x < W; x++) if (fl(x, y) && !occ(x, y) && !(Math.abs(x - spot.x) < 3 && Math.abs(y - spot.y) < 3)) free.push([x, y]);
        const far = free[free.length - 1], near = free[0];
        HOST.fog.fill(1); HOST.fog[far[1] * W + far[0]] = 0;
        HOST.tokens.push({ id: "secretogre", name: "Secret Ogre", kind: "foe", x: far[0], y: far[1], campaignId: c.id });
        HOST.tokens.push({ id: "xssfoe", name: '<img src=x onerror="window.__x=1">', kind: "foe", x: near[0], y: near[1], campaignId: c.id });
        tokChanged();
        return { spot, pipTok: t.id, near };
      }, pipId);
      check("the table view's test setup found room to move", !!dmSet.spot, JSON.stringify(dmSet));

      // the banner shows although the page opened after the DM went live, and opens the table
      const banner = await pip.waitForSelector("#liveBanner", { timeout: 12000 }).then(() => true).catch(() => false);
      check("the banner appears when the DM goes live and opens the table", banner && /The DM is live/.test(await pip.locator("#liveBanner").innerText()));
      await pip.locator("#liveBanner button").click();
      await pip.waitForFunction(() => location.hash === "#live" && document.querySelector("#view-live.active") && typeof LIVEV !== "undefined" && LIVEV.scene && LIVEV.mapImg && LIVEV.scene.tokens.some(t => t.name === "Pip" && t.pic && LIVEV.pics.has(t.pic)), null, { timeout: 40000 }).catch(() => { });
      await pip.waitForTimeout(400);
      const view = await pip.evaluate(() => ({ hash: location.hash, active: !!document.querySelector("#view-live.active"), banner: !!document.getElementById("liveBanner"), scene: !!(typeof LIVEV !== "undefined" && LIVEV.scene), img: !!(typeof LIVEV !== "undefined" && LIVEV.mapImg) }));
      check("joining from the banner shows the table view", view.hash === "#live" && view.active && !view.banner && view.scene && view.img, JSON.stringify(view));
      const px = await pip.evaluate(() => {
        const t = LIVEV.scene.tokens.find(t => t.name === "Pip"), p = liveTokenPx(t.id), cv = document.querySelector("#liveCanvas"), r = cv.getBoundingClientRect(), k = cv.width / r.width;
        const d = cv.getContext("2d").getImageData(Math.round((p.x - r.left) * k), Math.round((p.y - r.top) * k), 1, 1).data;
        /* the 22 px touch minimum gives way only to a neighbour closer than that (45% of the way to its centre, test:live-qa) */
        const near = Math.min(...LIVEV.scene.tokens.filter(o => o.id !== t.id).map(o => { const q = liveTokenPx(o.id); return Math.hypot(q.x - p.x, q.y - p.y); }));
        return { rgb: [d[0], d[1], d[2]], r: p.r, min: Math.min(22, near * .45), hasBar: !!document.querySelector("#liveBar #liveMove") };
      });
      check("the player sees the map and their token picture", Math.abs(px.rgb[0] - 0xe0) < 24 && Math.abs(px.rgb[1] - 0xa0) < 24 && Math.abs(px.rgb[2] - 0x20) < 24 && px.r >= px.min - .01 && px.hasBar, JSON.stringify(px));
      const lg = await pip.evaluate(() => window.__liveLog.join("\n"));
      check("a hidden foe is never received", lg.length > 200 && !lg.includes("Secret Ogre") && !lg.includes("secretogre"), String(lg.length));

      // a touch drag of two squares: the distance reads 10 ft, and the DM's token moves
      const cdp = await phoneCtx.newCDPSession(pip);
      const sp = dmSet.spot, tgt = [sp.x + sp.dx, sp.y + sp.dy];
      const from = await pip.evaluate(([x, y]) => liveCellPx(x, y), [sp.x, sp.y]), to = await pip.evaluate(([x, y]) => liveCellPx(x, y), tgt);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from.x, y: from.y, id: 1 }] });
      for (let i = 1; i <= 6; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + (to.x - from.x) * i / 6, y: from.y + (to.y - from.y) * i / 6, id: 1 }] });
      await pip.waitForTimeout(150);
      const dist = await pip.evaluate(() => document.querySelector("#liveDist").textContent);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await dm.waitForFunction(([id, x, y]) => { const t = HOST.tokens.find(t => t.id === id); return t.x === x && t.y === y; }, [dmSet.pipTok, ...tgt], { timeout: 6000 }).catch(() => { });
      const moved = await dm.evaluate(id => { const t = HOST.tokens.find(t => t.id === id); return [t.x, t.y]; }, dmSet.pipTok);
      check("dragging your token moves it, and the distance reads 10 ft for two squares", dist === "10 ft" && moved[0] === tgt[0] && moved[1] === tgt[1], JSON.stringify([dist, moved, tgt]));
      await pip.waitForFunction(([id, x, y]) => { const t = LIVEV.scene.tokens.find(t => t.id === id); return t.x === x && t.y === y; }, [dmSet.pipTok, ...tgt], { timeout: 5000 }).catch(() => { });
      const after = await pip.evaluate(id => { const t = LIVEV.scene.tokens.find(t => t.id === id); return [t.x, t.y]; }, dmSet.pipTok);
      check("the player's own view follows the DM's answer", after[0] === tgt[0] && after[1] === tgt[1], JSON.stringify(after));

      // names are text: hover a token whose name is HTML on the laptop page
      await pl2.evaluate(() => { location.hash = "live"; });
      await pl2.waitForFunction(() => document.querySelector("#view-live.active") && typeof LIVEV !== "undefined" && LIVEV.scene && LIVEV.mapImg && LIVEV.scene.tokens.some(t => t.id === "xssfoe"), null, { timeout: 20000 }).catch(() => { });
      await pl2.waitForTimeout(300);
      const xp = await pl2.evaluate(() => liveTokenPx("xssfoe"));
      await pl2.mouse.move(xp.x, xp.y);
      await pl2.waitForTimeout(300);
      const xs = await pl2.evaluate(() => ({ x: window.__x, imgs: document.querySelectorAll("#view-live img").length, hover: LIVEV.hover, names: [...document.querySelectorAll("#view-live *")].some(e => e.textContent.includes("onerror")) }));
      check("names stay text", xs.x === undefined && xs.imgs === 0 && xs.hover === "xssfoe" && !xs.names, JSON.stringify(xs));
      await pl2.mouse.move(5, 5);

      // the Names switch and the ping
      await pl2.evaluate(() => document.querySelector("#liveNames").click());
      check("the Names switch shows every name", await pl2.evaluate(() => LIVEV.showNames === true));
      await pl2.evaluate(() => document.querySelector("#livePing").click());
      const pg = await pl2.evaluate(() => { const cv = document.querySelector("#liveCanvas"), r = cv.getBoundingClientRect(), p = liveTokenPx(LIVEV.scene.tokens.find(t => t.name === "Pia").id); return { x: p.x, y: p.y }; });
      await dm.evaluate(() => { window.pg = []; liveOn("ping", m => pg.push(m)); });
      await pl2.mouse.click(pg.x, pg.y);
      await dm.waitForFunction(() => pg.length > 0, null, { timeout: 4000 }).catch(() => { });
      const pm = await dm.evaluate(() => pg[0]);
      check("tapping in Ping mode sends a ping as fractions of the map", pm && pm.x > 0 && pm.x < 1 && pm.y > 0 && pm.y < 1, JSON.stringify(pm));

      // screenshots
      const outDir = path.join(ROOT, ".superpowers", "sdd", "2026-12-08-live-table-stage1");
      await pip.screenshot({ path: path.join(outDir, "live-phone.png") });
      await pl2.screenshot({ path: path.join(outDir, "live-laptop.png") });

      // the side menu
      const menu = await pip.evaluate(() => { const a = document.querySelector('#fside a[data-view="live"]'); return a ? { hidden: a.hidden, text: a.textContent.trim() } : null; });
      const dmMenu = await dm.evaluate(() => { const a = document.querySelector('#fside a[data-view="live"]'); return a ? a.hidden : "none"; });
      const offCtx2 = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
      await offCtx2.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
      const op2 = await offCtx2.newPage(); watch(op2, "offline2");
      await op2.goto(URL + "#tracker"); await op2.waitForFunction(() => typeof renderMap === "function");
      const offMenu = await op2.evaluate(() => { const a = document.querySelector('#fside a[data-view="live"]'); return a ? a.hidden : "none"; });
      await offCtx2.close();
      check("the side menu shows Live table to players only when signed in", menu && menu.hidden === false && menu.text === "Live table" && dmMenu === true && offMenu === true, JSON.stringify([menu, dmMenu, offMenu]));

      // the table pauses and recovers
      await dm.close();
      const paused = await pip.waitForFunction(() => { const o = document.querySelector("#livePaused"); return o && !o.hidden && /paused|has closed/i.test(o.textContent); }, null, { timeout: 45000 }).then(() => true).catch(() => false);
      check("the table pauses (or says it has closed) when the DM goes away", paused);
      const dm2 = await dmCtx.newPage(); watch(dm2, "dm2");
      await dm2.goto(URL); await ready(dm2); await dm2.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
      await dm2.waitForTimeout(1500);
      await dm2.evaluate(() => { const c = Store.get(Portal.linkedTrackerId()); location.hash = "map"; $("#mapSeed").value = "LIV2"; renderMap(); selectMapCampaign(c.id); mapMode("run"); });
      await dm2.click("#liveGo");
      const back = await pip.waitForFunction(() => { const o = document.querySelector("#livePaused"); return o && o.hidden && LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open"; }, null, { timeout: 45000 }).then(() => true).catch(() => false);
      check("the table recovers when the DM goes live again", back);
      await phoneCtx.close();
      // fix round 1: a player already on #live joins by itself when the DM goes live, and no banner covers the bar
      await dm2.evaluate(() => liveHostStop()).catch(() => { });
      await pl2.close();
      const pl3 = await plCtx.newPage(); watch(pl3, "pia3");
      await pl3.goto(URL + "#live"); await pl3.waitForFunction(() => window.Portal && Portal.cloud && !Portal.isDM() && typeof LIVEV !== "undefined", null, { timeout: 20000 });
      await pl3.waitForFunction(() => /isn't live/.test(document.querySelector("#livePausedText").textContent), null, { timeout: 15000 }).catch(() => { });
      await dm2.evaluate(() => liveHostStart());
      const auto = await pl3.waitForFunction(() => LIVE.peers.get("dm") && LIVE.peers.get("dm").state === "open" && document.querySelector("#livePaused").hidden, null, { timeout: 45000 }).then(() => true).catch(() => false);
      const cover = await pl3.evaluate(() => { const b = document.querySelector("#liveBar").getBoundingClientRect(), e = document.elementFromPoint(b.left + 20, b.top + b.height / 2); return { banner: !!document.getElementById("liveBanner"), onBar: !!(e && e.closest("#liveBar")) }; });
      check("a player already on the table joins by itself when the DM goes live, and no banner covers the bar", auto && !cover.banner && cover.onBar, JSON.stringify([auto, cover]));
      // fix round 1: a lingering banner is cleared for a DM (campaign switch)
      const gone = await dm2.evaluate(async () => { liveBanner(true); const had = !!document.getElementById("liveBanner"); await liveOnPulse(); return [had, !document.getElementById("liveBanner")]; });
      check("the banner doesn't linger for a DM", gone[0] && gone[1], JSON.stringify(gone));
      await dm2.evaluate(() => liveHostStop()).catch(() => { });
    }

    // ---- pictures (offline page, its own context so it doesn't disturb the signed-in part)
    {
      const offCtx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, serviceWorkers: "block" });
      await offCtx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
      const op = await offCtx.newPage(); watch(op, "offline");
      await op.goto(URL + "#tracker"); await op.waitForFunction(() => typeof renderMap === "function");
      const shr = await op.evaluate(async () => {
        if (typeof picShrink !== "function") return null;
        const cv = document.createElement("canvas"); cv.width = 1200; cv.height = 800; const g = cv.getContext("2d"); g.fillStyle = "#c33"; g.fillRect(0, 0, 1200, 800);
        const blob = await new Promise(r => cv.toBlob(r, "image/png"));
        const url = await picShrink(blob); const bmp = await createImageBitmap(await (await fetch(url)).blob());
        return { ok: picOk(url), w: bmp.width, h: bmp.height, type: url.slice(0, 15) };
      }).catch(e => String(e));
      check("picShrink makes a small WebP or PNG", shr && shr.ok && shr.w === 256 && /^data:image\/(webp|png)/.test(shr.type || ""), JSON.stringify(shr));
      const bad = await op.evaluate(() => typeof picOk === "function" ? [picOk("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="), picOk("javascript:alert(1)"), picOk("data:image/png;base64,AAAA"), picOk("data:image/png;base64," + "A".repeat(100000))] : null).catch(e => String(e));
      check("picOk refuses SVG and scripts", Array.isArray(bad) && bad[0] === false && bad[1] === false && bad[2] === true && bad[3] === false, JSON.stringify(bad));
      const lvl = await op.evaluate(() => { const c = pcEnsure(generateCharacter({ seed: "PORT", name: "Pic", cls: "Fighter", ed: "2024", level: 1 })); c.portrait = "data:image/png;base64,AAAA"; pcLevelTo(c, 3); return c.portrait; });
      check("a portrait survives level up", lvl === "data:image/png;base64,AAAA", String(lvl));
      await op.goto(URL + "#map"); await op.waitForFunction(() => typeof renderMap === "function");
      const px = await op.evaluate(async () => {
        const cv0 = document.createElement("canvas"); cv0.width = cv0.height = 64; const g0 = cv0.getContext("2d"); g0.fillStyle = "#f00"; g0.fillRect(0, 0, 64, 64);
        const red = cv0.toDataURL("image/png");
        const pc = pcEnsure(generateCharacter({ seed: "RED", name: "Redd", cls: "Fighter", ed: "2024", level: 1 })); pc.portrait = red; PCS.roster.push(pc); pcPersist();
        const c = blankCampaign("Pics"); c.party = [{ id: "pp1", name: "Redd", pcId: pc.id }]; Store.save(c); renderCampList();
        $("#mapSeed").value = "PIC1"; renderMap(); selectMapCampaign(c.id);
        const { cx: x, cy: y } = currentMap.rooms[0];
        const toks = [{ id: "t1", name: "Redd", kind: "pc", x, y, campaignId: c.id, partyId: "pp1" }];
        const cv = document.createElement("canvas");
        drawDungeon(cv, currentMap, false, { scale: 1, tokens: toks });
        await new Promise(r => setTimeout(r, 400));
        drawDungeon(cv, currentMap, false, { scale: 1, tokens: toks });
        return Array.from(cv.getContext("2d").getImageData(Math.round(x * CS + CS / 2), Math.round(TOP + y * CS + CS / 2), 1, 1).data);
      }).catch(e => String(e));
      check("a token with a portrait draws the picture", Array.isArray(px) && px[0] > 200 && px[1] < 60 && px[2] < 60, JSON.stringify(px));
      // 2026-12-18: a foe token uses the picture added to its monster in the Compendium, and a hero typed by name finds its sheet's portrait
      const auto = await op.evaluate(async () => {
        const pic = colour => { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const g = cv.getContext("2d"); g.fillStyle = colour; g.fillRect(0, 0, 64, 64); return cv.toDataURL("image/webp", .8); };
        const blue = pic("#0000ff"), green = pic("#00ff00");
        const c = curCampForMap(), ed = campaignEdition(c);
        bsLoad(); const gob = BS.data[ed].find(m => !m.src && monByName(BS.data[ed], m.n) === m), ref = bsPrintingRef(gob, ed);
        await compendiumArtIO("readwrite", s => s.put(blue, entityArtKey(compendiumArtScope(), ["printing", ref], "monster")));
        c.encounters = c.encounters || []; c.encounters.push({ id: "encPic", name: "Pics", enemies: [{ id: "fPic", name: "Sneaky", stat: gob.n, statEdition: ed, statRef: ref }] }); Store.save(c);
        const linked = { id: "tf1", name: "Sneaky", kind: "foe", x: 1, y: 1, campaignId: c.id, encounterId: "encPic", foeId: "fPic" };
        const byName = { id: "tf2", name: gob.n + " 2", kind: "foe", x: 1, y: 1, campaignId: c.id };
        const none = { id: "tf3", name: "Nobody Here", kind: "foe", x: 1, y: 1, campaignId: c.id };
        tokPic(linked); tokPic(byName); tokPic(none);
        await new Promise(r => setTimeout(r, 400));
        const hero = pcEnsure(generateCharacter({ seed: "GRN", name: "Greta", cls: "Fighter", ed: "2024", level: 1 })); hero.portrait = green; PCS.roster.push(hero); pcPersist();
        const typed = { id: "tp1", name: "Greta", kind: "pc", x: 1, y: 1, campaignId: c.id };
        const before = tokPic(linked) === blue && tokPic(byName) === blue && tokPic(none) === null && tokPic(typed) === green;
        await compendiumArtIO("readwrite", s => s.delete(entityArtKey(compendiumArtScope(), ["printing", ref], "monster"))); tokArtChanged();
        await new Promise(r => setTimeout(r, 300));
        return { before, after: tokPic(linked) === null };
      }).catch(e => ({ err: String(e) }));
      check("a foe token uses its monster's Compendium picture (by its fight's printing and by name); a hero typed by name uses its portrait", auto.before === true, JSON.stringify(auto));
      check("removing the Compendium picture takes it off the token", auto.after === true, JSON.stringify(auto));

      // ---- each player's scene
      await op.goto(URL + "#map"); await op.waitForFunction(() => typeof renderMap === "function");
      const sc = await op.evaluate(() => {
        window.Portal = window.Portal || {}; Portal.ownerOf = id => ({ pcPia: "u-pia", pcRex: "u-rex" })[id] || null;
        const c = blankCampaign("Scene"); c.party = [{ id: "pa", name: "Pia", pcId: "pcPia" }, { id: "pr", name: "Rex", pcId: "pcRex" }]; Store.save(c); renderCampList();
        $("#mapSeed").value = "SCN1"; renderMap(); selectMapCampaign(c.id); hostLoad(currentMap);
        const d = currentMap, R = d.rooms, W = d.W;
        HOST.fog.fill(0); const r0 = R[0], r1 = R[R.length - 1];
        HOST.fog[r0.cy * W + r0.cx] = 1; HOST.fog[(r0.cy) * W + r0.cx + 0] = 1;
        const far = HOST.fog[r1.cy * W + r1.cx] === 1;
        const base = { campaignId: c.id };
        HOST.tokens = [
          { id: "t1", name: "Pia", kind: "pc", x: r1.cx, y: r1.cy, partyId: "pa", ...base },
          { id: "t2", name: "Rex", kind: "pc", x: r0.cx, y: r0.cy, partyId: "pr", ...base },
          { id: "t3", name: "Goblin Boss", kind: "foe", x: r0.cx, y: r0.cy, hp: 21, notes: "secretnote", ...base },
          { id: "t4", name: "Lurking Wraith", kind: "foe", x: r1.cx, y: r1.cy, hp: 40, notes: "wraithnote", ...base },
          { id: "t5", name: "Mr Hidden Name", kind: "npc", x: r0.cx, y: r0.cy, alias: "Hooded figure", ...base },
          { id: "t6", name: "Real Secret Name", kind: "npc", x: r0.cx, y: r0.cy, alias: "", ...base }
        ];
        const pia = liveSceneFor("u-pia"), rex = liveSceneFor("u-rex");
        return { far, pia, rex, json: JSON.stringify(pia), keys: pia.tokens.map(t => Object.keys(t).join(",")), key0: R.map(r => r.key || r.desc || r.text || "").filter(x => x && String(x).length > 6) };
      }).catch(e => String(e));
      const tk = (s, n) => s.tokens.find(t => t.name === n);
      check("the scene holds only the allowed fields", sc && sc.pia && sc.keys.every((k, i) => { const t = sc.pia.tokens[i], base = "id,name,kind,x,y,size,facing,pic,state,mine,canMove,marks" + (t.mine ? ",cid" : ""); /* marks: condition names; cid only on the player's own heroes */
        return Array.isArray(t.marks) && t.marks.every(n => typeof n === "string" && n.length <= 24) && (k === base || (k === base + ",move" && t.canMove && t.kind === "pc" && Object.keys(t.move).join() === "speed,used,dash,fight")); }) && Object.keys(sc.pia).sort().join() === "areas,enforce,fog,locked,map,t,tokens" && Object.keys(sc.pia.map).join() === "id,name,W,H,ppg" && !/Lurking Wraith|"hp"|"notes"|secretnote|wraithnote/.test(sc.json) && sc.key0.every(k => !sc.json.includes(k)) && !sc.far, JSON.stringify(sc).slice(0, 400));
      check("party tokens are sent even under fog", sc && sc.pia && !!tk(sc.pia, "Pia") && !!tk(sc.pia, "Rex") && !!tk(sc.pia, "Goblin Boss"), JSON.stringify(sc && sc.pia && sc.pia.tokens.map(t => t.name)));
      check("an alias replaces the name", sc && sc.pia && !!tk(sc.pia, "Hooded figure") && !!tk(sc.pia, "???") && !/Mr Hidden Name|Real Secret Name/.test(sc.json));
      check("only the owner can move their token by default", sc && sc.pia && tk(sc.pia, "Pia").mine === true && tk(sc.pia, "Pia").canMove === true && tk(sc.pia, "Rex").mine === false && tk(sc.pia, "Rex").canMove === false && tk(sc.rex, "Rex").mine === true && tk(sc.rex, "Rex").canMove === true && tk(sc.rex, "Pia").mine === false && tk(sc.rex, "Pia").canMove === false && tk(sc.pia, "Goblin Boss").mine === false && tk(sc.pia, "Goblin Boss").canMove === false);
      const big = await op.evaluate(async () => {
        const img = document.createElement("canvas"); img.width = 8000; img.height = 6000; const g = img.getContext("2d"); g.fillStyle = "#468"; g.fillRect(0, 0, 8000, 6000);
        const d = { kind: "image", W: 80, H: 60, px: 100, ox: 0, oy: 0, img, params: { kind: "image", id: "big", imgId: "big", W: 80, H: 60 } };
        const r = await liveMapPicture(d); const bmp = await createImageBitmap(r.blob);
        return { w: bmp.width, h: bmp.height, ppg: r.ppg, W: d.W, type: r.blob.type, id: liveMapId(d), a: livePicId("data:image/png;base64,AAAA"), b: livePicId("data:image/png;base64,AAAA"), c: livePicId("data:image/png;base64,AAAB") };
      }).catch(e => String(e));
      check("big picture map is shrunk and stays aligned", big && big.w <= 4096 && big.h <= 4096 && big.w === big.W * big.ppg && big.ppg <= 70 && /^img\|big\|80x60$/.test(big.id) && big.a === big.b && big.a !== big.c, JSON.stringify(big));
      const masked = await op.evaluate(async () => {
        /* open square red, hidden square green: any green in the sent picture would be hidden detail leaking */
        const img=document.createElement("canvas"); img.width=200; img.height=100;
        const ctx=img.getContext("2d");ctx.fillStyle="#f02020";ctx.fillRect(0,0,100,100);ctx.fillStyle="#20f020";ctx.fillRect(100,0,100,100);
        const d={kind:"image",W:2,H:1,px:100,ox:0,oy:0,img,params:{kind:"image",imgId:"mask-fixture",W:2,H:1}};
        const save={key:HOST.key,fog:HOST.fog};HOST.key=liveMapId(d);HOST.fog=new Uint8Array([1,0]);
        try {
          const {blob,ppg}=await liveMapPicture(d), bmp=await createImageBitmap(blob);
          const cv=document.createElement("canvas");cv.width=bmp.width;cv.height=bmp.height;
          const g=cv.getContext("2d");g.drawImage(bmp,0,0);bmp.close();
          const read=x=>Array.from(g.getImageData(x,Math.floor(ppg/2),1,1).data.slice(0,3));
          const covered=g.getImageData(ppg,0,ppg,ppg).data;
          /* lossy encoding smudges the open square's red a few pixels over the edge; that's the open square, not hidden detail */
          let leak=-255,interiorMax=0,bleed=0;
          for(let i=0;i<covered.length;i+=4){
            const x=(i/4)%ppg, m=Math.max(covered[i],covered[i+1],covered[i+2]);
            leak=Math.max(leak,covered[i+1]-covered[i]);
            if(x>=8)interiorMax=Math.max(interiorMax,m); else bleed=Math.max(bleed,m);
          }
          return {open:read(Math.floor(ppg/2)),covered:read(Math.floor(ppg*1.5)),leak,interiorMax,bleed,type:blob.type};
        } finally {HOST.key=save.key;HOST.fog=save.fog;}
      });
      check("sent image hides the covered square: no trace of its green, near-black past the edge smudge (WebP or JPEG)", masked.open[0]>150 && masked.leak<=8 && masked.interiorMax<=8 && masked.covered.every(x=>x<=8) && /^image\/(webp|jpeg)$/.test(masked.type),JSON.stringify(masked));
      const fx = await op.evaluate(() => {
        const d = currentMap, r0 = d.rooms[0], c = curCampForMap(), W = d.W;
        d.rooms[0].notes = "NOTEZQX1 under the altar"; d.rooms[0].content = ["CONTENTZQX2 a trapped chest"];
        const cv = document.createElement("canvas"); cv.width = cv.height = 64; cv.getContext("2d").fillStyle = "#0f0"; cv.getContext("2d").fillRect(0, 0, 64, 64);
        const url = cv.toDataURL("image/png");
        HOST.tokens = [
          { id: "f1", name: "Visible Ogre", kind: "foe", x: r0.cx, y: r0.cy, campaignId: c.id },
          { id: "f2", name: "Pictured Spy", kind: "foe", x: r0.cx, y: r0.cy, alias: "Hooded figure", pic: url, campaignId: c.id },
          { id: "f3", name: "Plain Pic", kind: "foe", x: r0.cx, y: r0.cy, pic: url, campaignId: c.id },
          { id: "p1", name: "Pia", kind: "pc", x: r0.cx, y: r0.cy, partyId: "pa", campaignId: c.id }];
        const open = liveSceneFor("u-pia"), openJ = JSON.stringify(open);
        const keep = { fog: HOST.fog, key: HOST.key }, out = {};
        HOST.fog = null; out.nullFog = liveSceneFor("u-pia");
        HOST.fog = keep.fog; HOST.key = "gen|other|map"; out.otherKey = liveSceneFor("u-pia");
        HOST.key = keep.key; HOST.fog = new Uint8Array(5).fill(1); out.shortFog = liveSceneFor("u-pia");
        HOST.fog = keep.fog;
        const allHidden = sc => fogDecode(sc.fog, W * d.H).every(v => v === 0);
        const fogOk = Object.values(out).every(sc => allHidden(sc) && sc.tokens.map(t => t.name).join() === "Pia");
        const spy = open.tokens.find(t => t.name === "Hooded figure"), plain = open.tokens.find(t => t.name === "Plain Pic");
        return { fogOk, names: Object.values(out).map(sc => sc.tokens.map(t => t.name).join()), visible: open.tokens.some(t => t.name === "Visible Ogre"), spyPic: spy && spy.pic, plainPic: plain && plain.pic, urlLeak: openJ.includes(url) || openJ.includes("Pictured Spy"), picsHasSpy: [...LIVE_PICS.values()].filter(v => v === url).length, picsSize: LIVE_PICS.size, noteLeak: openJ.includes("NOTEZQX1") || openJ.includes("CONTENTZQX2") || openJ.includes("altar") || openJ.includes("chest") };
      }).catch(e => String(e));
      check("without the DM's fog for this map, foes are held back and the fog is all hidden", fx && fx.fogOk && fx.visible, JSON.stringify(fx));
      check("an aliased token sends no picture", fx && fx.spyPic === null && !!fx.plainPic && !fx.urlLeak, JSON.stringify(fx));
      check("room notes and content never reach the scene", fx && fx.noteLeak === false, JSON.stringify(fx));
      await offCtx.close();
    }

    // a dropped player goes back to asking (last: it closes the DM's page)
    {
      const pl3 = await plCtx.newPage(); watch(pl3, "pia3");
      await pl3.goto(URL); await pl3.waitForFunction(() => window.Portal && Portal.cloud && !Portal.isDM() && typeof liveJoin === "function", null, { timeout: 15000 });
      await pl3.evaluate(() => liveJoin()); await pl3.waitForTimeout(6000);
      const tc = Date.now();
      await dm.close().catch(() => { }); /* the DM's page goes away */
      const back = await (async () => { const end = Date.now() + 10000; while (Date.now() < end) { if ((await log()).some(x => x.at >= tc && x.u === piaId && /\/pulse$/.test(x.p))) return true; await new Promise(r => setTimeout(r, 300)); } return false; })();
      check("a dropped player goes back to asking", back);
    }

    check("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
  } catch (e) { console.log("FAIL crashed -> " + (e.stack || e)); fails++; }
  await browser.close(); srv.kill();
  console.log(fails ? `\n${fails} FAILED` : "\nAll live checks passed");
  process.exit(fails ? 1 : 0);
})();

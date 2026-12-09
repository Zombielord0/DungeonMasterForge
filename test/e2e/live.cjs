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
      await p.goto(URL); await ready(p); await p.waitForSelector("#gate.open");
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
    await pl.fill("#jCode", code); await pl.fill("#jName", "Pia"); await pl.click("#joinForm button[type=submit]");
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
    await pl.evaluate(() => liveSendBlob("dm", "big", new Blob([new Uint8Array(9 * 1024 * 1024)], { type: "image/webp" })));
    await pl.evaluate(() => liveSendBlob("dm", "bad", new Blob([new Uint8Array(40000)], { type: "text/html" })));
    await pl.evaluate(() => liveSendBlob("dm", "ok", new Blob([new Uint8Array(40000)], { type: "image/png" })));
    await dm.waitForFunction(() => dblobs.includes("ok"), null, { timeout: 15000 }).catch(() => { });
    const flood = await dm.evaluate(() => ({ dblobs: dblobs.slice(), left: LIVE.blobs.size }));
    check("an oversized or wrong-type picture is dropped, a good one after it still arrives", JSON.stringify(flood.dblobs) === '["ok"]' && flood.left === 0, JSON.stringify(flood));
    await pl.evaluate(() => { const p = LIVE.peers.get("dm"); p.dc.send(JSON.stringify({ t: "pic", id: "half", n: 9, i: 0, last: false, type: "image/png" })); p.dc.send(new ArrayBuffer(100)); });
    await dm.waitForFunction(() => LIVE.blobs.size === 1, null, { timeout: 5000 }).catch(() => { });
    await dm.evaluate(id => liveDrop(id, LIVE.peers.get(id)), piaId);
    check("a dropped player's half-sent picture is cleared", await dm.evaluate(() => LIVE.blobs.size === 0));
    await pl.evaluate(() => liveLeave());
    await pl.evaluate(() => liveJoin());
    await dm.waitForFunction(id => LIVE.peers.get(id) && LIVE.peers.get(id).state === "open", piaId, { timeout: 15000 }).catch(() => { });

    // ---- a second join replaces the first
    const pl2 = await plCtx.newPage(); watch(pl2, "pia2");
    await pl2.goto(URL); await pl2.waitForFunction(() => window.Portal && Portal.cloud && !Portal.isDM() && typeof liveJoin === "function", null, { timeout: 15000 });
    const j2 = await pl2.evaluate(async () => { const s = await Portal.api("campaigns/" + Portal.campId() + "/live"); const r = await liveJoin(); return [r, s.data]; }).catch(e => String(e));
    await dm.waitForTimeout(500);
    const st = await dm.evaluate(id => ({ n: [...LIVE.peers.keys()].filter(k => k === id).length, total: LIVE.peers.size, state: LIVE.peers.get(id) && LIVE.peers.get(id).state }), piaId);
    check("a second join from the same account replaces the first", j2[0] === true && st.n === 1 && st.total === 1 && st.state === "open", JSON.stringify([j2, st]));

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
      check("the scene holds only the allowed fields", sc && sc.pia && sc.keys.every(k => k === "id,name,kind,x,y,size,facing,pic,state,mine") && Object.keys(sc.pia).sort().join() === "fog,locked,map,t,tokens" && Object.keys(sc.pia.map).join() === "id,name,W,H,ppg" && !/Lurking Wraith|"hp"|"notes"|secretnote|wraithnote/.test(sc.json) && sc.key0.every(k => !sc.json.includes(k)) && !sc.far, JSON.stringify(sc).slice(0, 400));
      check("party tokens are sent even under fog", sc && sc.pia && !!tk(sc.pia, "Pia") && !!tk(sc.pia, "Rex") && !!tk(sc.pia, "Goblin Boss"), JSON.stringify(sc && sc.pia && sc.pia.tokens.map(t => t.name)));
      check("an alias replaces the name", sc && sc.pia && !!tk(sc.pia, "Hooded figure") && !!tk(sc.pia, "???") && !/Mr Hidden Name|Real Secret Name/.test(sc.json));
      check("only the owner's token is mine", sc && sc.pia && tk(sc.pia, "Pia").mine === true && tk(sc.pia, "Rex").mine === false && tk(sc.rex, "Rex").mine === true && tk(sc.rex, "Pia").mine === false && tk(sc.pia, "Goblin Boss").mine === false);
      const big = await op.evaluate(async () => {
        const img = document.createElement("canvas"); img.width = 8000; img.height = 6000; const g = img.getContext("2d"); g.fillStyle = "#468"; g.fillRect(0, 0, 8000, 6000);
        const d = { kind: "image", W: 80, H: 60, px: 100, ox: 0, oy: 0, img, params: { kind: "image", id: "big", imgId: "big", W: 80, H: 60 } };
        const r = await liveMapPicture(d); const bmp = await createImageBitmap(r.blob);
        return { w: bmp.width, h: bmp.height, ppg: r.ppg, W: d.W, type: r.blob.type, id: liveMapId(d), a: livePicId("data:image/png;base64,AAAA"), b: livePicId("data:image/png;base64,AAAA"), c: livePicId("data:image/png;base64,AAAB") };
      }).catch(e => String(e));
      check("big picture map is shrunk and stays aligned", big && big.w <= 4096 && big.h <= 4096 && big.w === big.W * big.ppg && big.ppg <= 70 && /^img\|big\|80x60$/.test(big.id) && big.a === big.b && big.a !== big.c, JSON.stringify(big));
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

    check("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
  } catch (e) { console.log("FAIL crashed -> " + (e.stack || e)); fails++; }
  await browser.close(); srv.kill();
  console.log(fails ? `\n${fails} FAILED` : "\nAll live checks passed");
  process.exit(fails ? 1 : 0);
})();

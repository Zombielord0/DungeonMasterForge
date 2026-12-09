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

    check("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
  } catch (e) { console.log("FAIL crashed -> " + (e.stack || e)); fails++; }
  await browser.close(); srv.kill();
  console.log(fails ? `\n${fails} FAILED` : "\nAll live checks passed");
  process.exit(fails ? 1 : 0);
})();

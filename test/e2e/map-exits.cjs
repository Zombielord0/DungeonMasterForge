// Map exits: linking maps without stairs (docs/superpowers/specs/2026-12-22-map-exits-design.md).
// Run with:  npm run test:exits
// The DM hosts Velmor with one player, Pia. The DM adds exits to saved maps (a generated one, a drawn one, an imported
// picture), links them to exits and to stairs on other saved maps, and takes the party through them. Everything the DM's
// page sends to the player, the picture made for players, the TV's picture and the exported files are checked to hold
// nothing about an exit.
// Builds the portal with the stand-in sign-in and starts the local copy on port 8875.
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8875, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const j = v => JSON.stringify(v);
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-exits.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-exits.js", String(PORT)], { cwd: ROOT });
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
    const when = (p, fn, arg, ms = 8000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true).catch(() => false);
    const section = async (name, fn) => { try { await fn(); } catch (e) { check(name + ": ran to the end", false, String(e && e.message || e).slice(0, 500)); } };
    const dmCtx = await mkCtx(), dm = await dmCtx.newPage(); watch(dm, "dm");
    /* everything the DM's page sends over a live table's data channels, as text, and every file it saves */
    await dm.addInitScript(() => {
      window.sentAll = []; window.filesOut = [];
      const send = RTCDataChannel.prototype.send;
      RTCDataChannel.prototype.send = function (v) { if (typeof v === "string") window.sentAll.push(v); return send.call(this, v); };
    });
    await signUp(dm, "Kit", "kit@example.com"); await dm.waitForSelector("#dmForm");
    await dm.fill("#dCamp", "Velmor"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
    const code = await dm.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0].code);
    const pctx = await mkCtx(), pia = await pctx.newPage(); watch(pia, "pia");
    await signUp(pia, "Pia", "pia@example.com"); await pia.waitForSelector("#jCode");
    await pia.fill("#jCode", code); await pia.fill("#jName", "Pia"); await pia.click("#joinForm button[type=submit]"); await pia.click('#partyPick [data-pick="later"]');
    await pia.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 });
    const piaId = await pia.evaluate(async () => (await (await fetch("/api/me")).json()).user.id);
    await dm.waitForTimeout(2000);
    await dm.evaluate(a => { Portal.ownerOf = id => ({ pcPia: a })[id] || null; window.toastLog = []; const t0 = window.toast; window.toast = (m, ...r) => { toastLog.push(String(m)); return t0(m, ...r); }; }, piaId);
    const toasts = () => dm.evaluate(() => toastLog.splice(0).join(" | "));
    /* click the middle of a map square with the real mouse */
    const clickCell = async (x, y) => {
      const pt = await dm.evaluate(([x, y]) => {
        const cv = $("#mapCanvas"), d = currentMap; cv.scrollIntoView({ block: "center" });
        const w = $("#mapWrap"), r0 = cv.getBoundingClientRect(), fx = (x + .5) * CS / (d.W * CS), fy = (TOP + (y + .5) * CS) / (d.H * CS + TOP);
        /* bring the square into the visible part of the scrolling map */
        const wr = w.getBoundingClientRect(); w.scrollLeft += r0.left + fx * r0.width - (wr.left + wr.width / 2); w.scrollTop += r0.top + fy * r0.height - (wr.top + wr.height / 2);
        const r = cv.getBoundingClientRect(); let px = r.left + fx * r.width, py = r.top + fy * r.height;
        if (py < 80 || py > innerHeight - 10) { scrollBy(0, py - innerHeight / 2); const r2 = cv.getBoundingClientRect(); px = r2.left + fx * r2.width; py = r2.top + fy * r2.height; }
        return [px, py];
      }, [x, y]);
      await dm.mouse.click(pt[0], pt[1]); await dm.waitForTimeout(120);
    };
    /* is anything drawn on the DM's overlay in the middle of a square? */
    const marked = (x, y) => dm.evaluate(([x, y]) => { mapOverlayDraw(); const ov = $("#mapOverlay"), d = currentMap, k = ov.width / (d.W * CS), g = ov.getContext("2d"); const px = g.getImageData(Math.round((x * CS + CS / 2 - 8) * k), Math.round((TOP + y * CS + CS / 2 - 8) * k), Math.max(1, Math.round(16 * k)), Math.max(1, Math.round(16 * k))).data; let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 40) n++; return n; }, [x, y]);
    const NAME = "Zqx corridor", NAME2 = "Wvk gate";

    // ---- map A on the table, not saved yet
    const M = await dm.evaluate(() => {
      const c = Store.get(Portal.linkedTrackerId());
      c.party = [{ id: "pa", name: "Pia", pcId: "pcPia" }]; Store.save(c); renderCampList();
      location.hash = "map"; $("#mapName").value = "Upper halls"; $("#mapSeed").value = "EXITS1"; renderMap(); selectMapCampaign(c.id); mapMode("build"); mapFloorsUi();
      const d = currentMap, b = $("#mapFloors");
      const floor = []; for (let y = 0; y < d.H; y++) for (let x = 0; x < d.W; x++) if (d.grid[y * d.W + x] > 0 && !d.rooms.some(r => (r.icons || []).some(i => i.x === x && i.y === y)) && !d.rooms.some(r => r.cx === x && r.cy === y)) floor.push([x, y]);
      let wall = null; for (let y = 0; y < d.H && !wall; y++) for (let x = 0; x < d.W && !wall; x++) if (!d.grid[y * d.W + x]) wall = [x, y];
      return { cid: c.id, key: fogKey(d.params), W: d.W, H: d.H, floor, wall, box: { hidden: b.hidden, text: b.textContent, add: !!$("#mapExitAdd"), label: b.getAttribute("aria-label") } };
    });
    await section("build", async () => {
      check("build: the box is called Linked maps, and for a map that isn't saved yet it says to save it first (no Add an exit)", !M.box.hidden && /Linked maps/.test(M.box.text) && /[Ss]ave this map/.test(M.box.text) && !M.box.add && M.box.label === "Linked maps", j(M.box));
      await dm.evaluate(() => { $("#mapSave").click(); mapFloorsUi(); });
      const A = await dm.evaluate(k => { const c = Store.get(Portal.linkedTrackerId()), a = c.maps.find(m => fogKey(m) === k); const btn = $("#mapExitAdd"); return { id: a && a.id, add: !!btn, type: btn && btn.type, text: btn && btn.textContent.trim(), stairs: a ? mapStairsOfEntry(a) : [] }; }, M.key);
      M.a = A.id; M.stairs = A.stairs;
      check("build: a saved map has an Add an exit button", A.add && A.type === "button" && /Add an exit/.test(A.text), j(A));
      // press it, click a wall: refused; click a floor square: an exit
      await dm.click("#mapExitAdd");
      const picking = await dm.evaluate(() => ({ mode: MAPEXIT.mode && MAPEXIT.mode.kind, cancel: !!$("#mapExitCancel"), text: $("#mapFloors").textContent }));
      check("build: pressing it asks for a square on the map, with a Cancel", picking.mode === "add" && picking.cancel && /[Cc]lick/.test(picking.text), j(picking));
      await toasts(); await clickCell(M.wall[0], M.wall[1]);
      const no = await dm.evaluate(a => ({ n: mapExitsOf(Store.get(Portal.linkedTrackerId()).maps.find(m => m.id === a)).length, mode: !!MAPEXIT.mode }), M.a);
      check("build: a wall square is refused with a reason, and the DM can click again", no.n === 0 && no.mode && /floor/.test(await toasts()), j(no));
      const p1 = M.floor[Math.floor(M.floor.length / 3)], p2 = M.floor[Math.floor(M.floor.length * 2 / 3)], p3 = M.floor[Math.floor(M.floor.length / 2)];
      M.p1 = p1; M.p2 = p2; M.p3 = p3;
      await clickCell(p1[0], p1[1]);
      const one = await dm.evaluate(a => { const c = Store.get(Portal.linkedTrackerId()), E = mapExitsOf(c.maps.find(m => m.id === a)), inp = $("#mapFloors").querySelector("[data-exit-name]"); return { exits: E, raw: c.maps.find(m => m.id === a).exits, mode: !!MAPEXIT.mode, focus: !!inp && document.activeElement === inp, label: inp && (inp.getAttribute("aria-label") || (inp.labels && inp.labels[0] && inp.labels[0].textContent)), max: inp && inp.maxLength }; }, M.a);
      check("build: clicking a floor square adds the exit there, saved on the campaign's map entry", one.exits.length === 1 && one.exits[0].x === p1[0] && one.exits[0].y === p1[1] && typeof one.exits[0].id === "string" && Array.isArray(one.raw) && !one.mode, j(one));
      check("build: its name box is ready to type in, labelled and limited in length", one.focus && !!one.label && one.max > 0 && one.max <= 40, j(one));
      M.e1 = one.exits[0] && one.exits[0].id;
      await dm.keyboard.press("Control+A"); await dm.keyboard.type(NAME); await dm.keyboard.press("Enter"); await dm.waitForTimeout(150);
      const named = await dm.evaluate(a => mapExitsOf(Store.get(Portal.linkedTrackerId()).maps.find(m => m.id === a))[0].name, M.a);
      check("build: typing a name and pressing Enter names the exit", named === NAME, named);
      check("build: the DM's map shows a marker on the exit's square", (await marked(p1[0], p1[1])) > 20 && (await marked(M.wall[0], M.wall[1])) === 0, "");
      // not on another exit, not on stairs, not off the map; the pick can be cancelled
      const rules = await dm.evaluate(([a, p1, st]) => { const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a), n0 = mapExitsOf(A).length;
        const r = { same: mapExitAdd(c, A, p1[0], p1[1], "x"), off: mapExitAdd(c, A, 999, 2, "x"), neg: mapExitAdd(c, A, -1, 2, "x"), frac: mapExitAdd(c, A, 2.5, 2, "x"), stairs: st ? mapExitAdd(c, A, st.x, st.y, "x") : null, n: mapExitsOf(A).length - n0 };
        $("#mapExitAdd").click(); const on = !!MAPEXIT.mode; $("#mapExitCancel").click(); r.cancel = on && !MAPEXIT.mode && !!$("#mapExitAdd"); return r; }, [M.a, p1, M.stairs[0] || null]);
      check("build: no exit on another exit, on stairs or off the map; Cancel leaves things as they were", !rules.same && !rules.off && !rules.neg && !rules.frac && !rules.stairs && rules.n === 0 && rules.cancel, j(rules));
      // a second exit, then a lower map with an exit of its own and (if it has them) stairs
      await dm.click("#mapExitAdd"); await clickCell(p2[0], p2[1]); await dm.keyboard.press("Control+A"); await dm.keyboard.type(NAME2); await dm.keyboard.press("Tab"); await dm.waitForTimeout(150);
      const B = await dm.evaluate(([a]) => {
        const c = Store.get(Portal.linkedTrackerId()); let b = null, dB = null;
        for (let i = 0; i < 40 && !b; i++) { const p = { ...readMapForm(), name: "Lower crypt", seed: "EXITSB" + i }, cap = { small: 10, medium: 16, large: 24 }[p.size]; dB = generateDungeon({ ...p, rooms: Math.min(p.rooms, cap) }); const e = { ...dB.params, id: uid("m"), saved: Date.now() }; if (mapStairsOfEntry(e).length) b = e; }
        c.maps.push(b); const fl = []; for (let y = 0; y < dB.H; y++) for (let x = 0; x < dB.W; x++) if (dB.grid[y * dB.W + x] > 0 && !mapStairsOfEntry(b).some(s => s.x === x && s.y === y)) fl.push([x, y]);
        const q = fl[Math.floor(fl.length / 2)], ex = mapExitAdd(c, b, q[0], q[1], "West door"); Store.save(c);
        $("#mapFloors").dataset.sig = ""; mapFloorsUi();
        const A = c.maps.find(m => m.id === a), E = mapExitsOf(A), sel = id => { const x = E.find(e => e.id === id); return $("#mapFloors").querySelector(`select[data-floor="${x.x},${x.y}"]`); };
        const s1 = sel(E[0].id);
        return { b: b.id, bKey: fogKey(b), bx: ex, st: mapStairsOfEntry(b), nA: E.length, name2: E[1] && E[1].name, opts: s1 ? [...s1.options].map(o => o.textContent) : null, label: s1 && s1.getAttribute("aria-label"), stairRows: [...$("#mapFloors").querySelectorAll("select[data-floor]")].length };
      }, [M.a]);
      M.b = B.b; M.bKey = B.bKey; M.bx = B.bx; M.bst = B.st[0];
      check("build: a second exit is added and named the same way", B.nA === 2 && B.name2 === NAME2, j([B.nA, B.name2]));
      check("build: each exit has a named picker listing the other map's exits and stairs", !!B.opts && B.opts[0] === "Not linked" && B.opts.some(t => /Lower crypt/.test(t) && /West door/.test(t)) && B.opts.some(t => /Lower crypt/.test(t) && /stairs/i.test(t)) && !!B.label && B.stairRows === 2 + M.stairs.length, j(B));
      // link exit 1 <-> B's exit, exit 2 <-> B's stairs
      const pickOpt = (ex, val) => dm.evaluate(([a, ex, val]) => { const c = Store.get(Portal.linkedTrackerId()), x = mapExitsOf(c.maps.find(m => m.id === a)).find(e => e.id === ex), s = $("#mapFloors").querySelector(`select[data-floor="${x.x},${x.y}"]`); s.value = val; s.dispatchEvent(new Event("change", { bubbles: true })); }, [M.a, ex, val]);
      M.e2 = await dm.evaluate(a => mapExitsOf(Store.get(Portal.linkedTrackerId()).maps.find(m => m.id === a))[1].id, M.a);
      await pickOpt(M.e1, `${M.b}|${M.bx.x}|${M.bx.y}`); await pickOpt(M.e2, `${M.b}|${M.bst.x}|${M.bst.y}`);
      const L = await dm.evaluate(([a, b]) => { const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a), Bm = c.maps.find(m => m.id === b); return { a: mapLinksOf(c, A).map(l => [l.x, l.y, l.to, l.tx, l.ty, l.kind].join()), b: mapLinksOf(c, Bm).map(l => [l.x, l.y, l.to, l.tx, l.ty, l.kind].join()), rawA: A.links, shape: Object.keys(A.links[0]).sort().join() }; }, [M.a, M.b]);
      check("build: an exit links to an exit on another saved map, both ways", L.a.includes([p1[0], p1[1], M.b, M.bx.x, M.bx.y, "exit"].join()) && L.b.includes([M.bx.x, M.bx.y, M.a, p1[0], p1[1], "exit"].join()), j(L));
      check("build: an exit links to a staircase on another saved map, both ways", L.a.includes([p2[0], p2[1], M.b, M.bst.x, M.bst.y, "exit"].join()) && L.b.includes([M.bst.x, M.bst.y, M.a, p2[0], p2[1], "stairs"].join()) && L.shape === "to,tx,ty,x,y", j(L));
      // one place leads to one place: linking exit 2 to B's exit takes exit 1's link away, at both ends
      await pickOpt(M.e2, `${M.b}|${M.bx.x}|${M.bx.y}`);
      const one1 = await dm.evaluate(([a, b]) => { const c = Store.get(Portal.linkedTrackerId()); return { a: mapLinksOf(c, c.maps.find(m => m.id === a)).map(l => [l.x, l.y, l.tx, l.ty].join()), b: mapLinksOf(c, c.maps.find(m => m.id === b)).map(l => [l.x, l.y, l.tx, l.ty].join()) }; }, [M.a, M.b]);
      check("build: one place leads to one place (a new link replaces the older ones at both ends)", j(one1.a) === j([[p2[0], p2[1], M.bx.x, M.bx.y].join()]) && j(one1.b) === j([[M.bx.x, M.bx.y, p2[0], p2[1]].join()]), j(one1));
      await pickOpt(M.e1, `${M.b}|${M.bx.x}|${M.bx.y}`); await pickOpt(M.e2, `${M.b}|${M.bst.x}|${M.bst.y}`);
      // rename keeps the link; move keeps the link and updates both ends
      await dm.evaluate(([e1]) => { const inp = $("#mapFloors").querySelector(`[data-exit-name="${e1}"]`); inp.value = "   " + "Q".repeat(90); inp.dispatchEvent(new Event("change", { bubbles: true })); }, [M.e1]);
      const long = await dm.evaluate(([a, e1]) => { const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a); const n = mapExitsOf(A).find(e => e.id === e1).name; const inp = $("#mapFloors").querySelector(`[data-exit-name="${e1}"]`); inp.value = "   "; inp.dispatchEvent(new Event("change", { bubbles: true })); const n2 = mapExitsOf(Store.get(c.id).maps.find(m => m.id === a)).find(e => e.id === e1).name; return { n, n2, links: mapLinksOf(c, A).length }; }, [M.a, M.e1]);
      check("build: a long name is cut to 40 characters, an empty one keeps the old name, and renaming keeps the links", long.n === "Q".repeat(40) && long.n2 === long.n && long.links === 2, j(long));
      await dm.evaluate(([e1, nm]) => { const inp = $("#mapFloors").querySelector(`[data-exit-name="${e1}"]`); inp.value = nm; inp.dispatchEvent(new Event("change", { bubbles: true })); $("#mapFloors").querySelector(`[data-exit-move="${e1}"]`).click(); }, [M.e1, NAME]);
      const mv0 = await dm.evaluate(() => MAPEXIT.mode && MAPEXIT.mode.kind);
      await clickCell(p3[0], p3[1]);
      const mv = await dm.evaluate(([a, b, e1]) => { const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a), Bm = c.maps.find(m => m.id === b), x = mapExitsOf(A).find(e => e.id === e1); return { at: [x.x, x.y], name: x.name, a: mapLinksOf(c, A).map(l => [l.x, l.y, l.tx, l.ty].join()), b: mapLinksOf(c, Bm).map(l => [l.x, l.y, l.tx, l.ty].join()), mode: !!MAPEXIT.mode }; }, [M.a, M.b, M.e1]);
      check("build: Move and a click on another square moves the exit; its link follows at both ends", mv0 === "move" && j(mv.at) === j(p3) && mv.name === NAME && mv.a.includes([p3[0], p3[1], M.bx.x, M.bx.y].join()) && mv.b.includes([M.bx.x, M.bx.y, p3[0], p3[1]].join()) && mv.a.length === 2 && !mv.mode, j(mv));
      check("build: the marker moved with it", (await marked(p3[0], p3[1])) > 20 && (await marked(p1[0], p1[1])) === 0, "");
      // names are shown as text, never as HTML
      const xss = await dm.evaluate(([a, e2]) => { const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a); mapExitRename(c, A, e2, '<img src=x id="xssExit">"\'&'); $("#mapFloors").dataset.sig = ""; mapFloorsUi(); mapMode("run"); liveFloorUi(); const r = { img: !!document.querySelector("#xssExit"), val: $("#mapFloors").querySelector(`[data-exit-name="${e2}"]`).value, run: $("#liveFloorBox").textContent.includes("<img") }; mapMode("build"); return r; }, [M.a, M.e2]);
      check("build: an exit's name is always shown as plain text", !xss.img && xss.val.startsWith("<img") && xss.run, j(xss));
      await dm.evaluate(([a, e2, n]) => { const c = Store.get(Portal.linkedTrackerId()); mapExitRename(c, c.maps.find(m => m.id === a), e2, n); $("#mapFloors").dataset.sig = ""; mapFloorsUi(); }, [M.a, M.e2, NAME2]);
      // a phone: the box fits
      await dm.setViewportSize({ width: 390, height: 800 }); await dm.waitForTimeout(200);
      const ph = await dm.evaluate(() => { const b = $("#mapFloors"); b.scrollIntoView(); return { fits: b.scrollWidth <= b.clientWidth + 1 && [...b.querySelectorAll("input,select,button")].every(el => { const r = el.getBoundingClientRect(), br = b.getBoundingClientRect(); return r.right <= br.right + 1 && r.left >= br.left - 1; }), n: b.querySelectorAll("button").length }; });
      await dm.setViewportSize({ width: 1280, height: 900 }); await dm.waitForTimeout(200);
      check("build: on a phone the box's fields and buttons stay inside it", ph.fits && ph.n >= 5, j(ph));
    });

    await section("data", async () => {
      const D = await dm.evaluate(([a, b]) => {
        const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a), good = A.exits.slice(), goodLinks = A.links.slice(), n0 = mapExitsOf(A).length, r = {};
        const proto = JSON.parse('{"id":"__proto__","x":1,"y":1,"name":"p"}');
        A.exits = [...good, null, "x", 7, { id: "k1" }, { id: "k2", x: -1, y: 2, name: "n" }, { id: "k3", x: 2, y: 9999, name: "n" }, { id: "k4", x: 1.5, y: 2, name: "n" }, { id: good[0].id, x: 3, y: 3, name: "same id" }, { id: "k5", x: good[0].x, y: good[0].y, name: "same square" }, { id: 12, x: 4, y: 4, name: "n" }, { id: "x".repeat(200), x: 4, y: 4, name: "n" }, { id: "k<6>", x: 5, y: 5, name: "n" }, proto, { id: "k7", x: 6, y: 6, name: { toString() { return "obj"; } } }, { id: "k8", x: 7, y: 7, name: "  " + "N".repeat(300) }];
        const read = mapExitsOf(A); r.read = read.length - n0; r.k7 = (read.find(e => e.id === "k7") || {}).name; r.k8 = (read.find(e => e.id === "k8") || {}).name; r.plain = read.every(e => Object.keys(e).sort().join() === "id,name,x,y");
        A.exits = Array.from({ length: 60 }, (_, i) => ({ id: "c" + i, x: i % 20, y: 1 + Math.floor(i / 20), name: "E" + i })); r.cap = mapExitsOf(A).length; r.full = mapExitAdd(c, A, 19, 19, "over");
        A.exits = "nonsense"; r.junk = mapExitsOf(A).length; A.exits = { length: 3, 0: { id: "a", x: 1, y: 1, name: "n" } }; r.obj = mapExitsOf(A).length;
        r.none = mapExitsOf(null).length + mapExitsOf("x").length + mapExitsOf({ kind: "drawn", W: "big", H: 3, exits: [{ id: "a", x: 1, y: 1, name: "n" }] }).length + mapExitsOf({ size: "constructor", exits: [{ id: "a", x: 1, y: 1, name: "n" }] }).length;
        A.exits = good;
        /* links: an end with neither a staircase nor an exit is ignored and pruned */
        A.links = [...goodLinks, { x: 0, y: 0, to: b, tx: 0, ty: 0 }, { x: good[0].x, y: good[0].y, to: "m-gone", tx: 1, ty: 1 }];
        r.links = mapLinksOf(c, A).length; mapLinksPrune(c); r.pruned = A.links.length; Store.save(c);
        return r;
      }, [M.a, M.b]);
      check("data: damaged exits in a save are ignored: wrong shapes, off the map, a repeated id or square, odd ids", D.read === 2 && D.plain && D.none === 0 && D.junk === 0 && D.obj === 0, j(D));
      check("data: a name that isn't text gets a plain default, a long one is cut, and a map reads at most 24 exits (no more can be added)", typeof D.k7 === "string" && D.k7 !== "obj" && D.k8 === "N".repeat(40) && D.cap === 24 && !D.full, j(D));
      check("data: a link is only read when each end has a staircase or an exit, and the rest are pruned", D.links === 2 && D.pruned === 2, j(D));
      // a level change (the stairs may move): the exits and their links stay exactly where they are
      const lv = await dm.evaluate(async ([a, b]) => {
        const cid = Portal.linkedTrackerId(), c = Store.get(cid), A = c.maps.find(m => m.id === a), before = { ex: JSON.stringify(mapExitsOf(A)), l: mapLinksOf(c, A).map(l => [l.x, l.y, l.to, l.tx, l.ty].join()).sort().join(";"), n: c.maps.length, lvl: A.level };
        await mapOpenSaved(A, cid); mapMode("build");
        $("#mapLevel").value = String(A.level >= 15 ? 2 : +A.level + 9); renderMap(); $("#mapSave").click();
        const c2 = Store.get(cid), A2 = c2.maps.find(m => m.id === a), Bm = c2.maps.find(m => m.id === b);
        return { same: !!A2 && c2.maps.length === before.n, lvl: [before.lvl, A2 && A2.level], ex: A2 && JSON.stringify(mapExitsOf(A2)) === before.ex, l: A2 && mapLinksOf(c2, A2).map(l => [l.x, l.y, l.to, l.tx, l.ty].join()).sort().join(";") === before.l, back: mapLinksOf(c2, Bm).filter(l => l.to === a).length, toast: toastLog.splice(0).join("|") };
      }, [M.a, M.b]);
      check("data: saving the map again at another level keeps its exits and their links, at both ends", lv.same && lv.lvl[0] !== lv.lvl[1] && lv.ex && lv.l && lv.back === 2 && !/removed/.test(lv.toast), j(lv));
      const carry = await dm.evaluate(() => {
        /* by hand: a drawn map with one linked staircase and one linked exit is saved again with the staircase gone */
        const mk = (id, name, icons, exits) => ({ id, kind: "drawn", name, W: 30, H: 30, rooms: [], icons, exits });
        const old = mk("o", "Old", [{ m: "down", x: 2, y: 2 }], [{ id: "e", x: 5, y: 5, name: "Gap" }]), t = mk("t", "Deep", [{ m: "up", x: 1, y: 1 }], [{ id: "f", x: 8, y: 8, name: "Hole" }]);
        old.links = [{ x: 2, y: 2, to: "t", tx: 1, ty: 1 }, { x: 5, y: 5, to: "t", tx: 8, ty: 8 }]; t.links = [{ x: 1, y: 1, to: "o", tx: 2, ty: 2 }, { x: 8, y: 8, to: "o", tx: 5, ty: 5 }];
        const c = { maps: [old, t] }, r = {};
        const k1 = mapLinksCarry(c, old, mk("o", "Old", [{ m: "down", x: 20, y: 20 }, { m: "down", x: 22, y: 22 }], old.exits)); r.kept = k1.links.map(l => [l.x, l.y, l.tx, l.ty].join()); r.lost = k1.lost; r.back = t.links.map(l => [l.x, l.y, l.tx, l.ty].join());
        /* the exit itself gone from the new entry: its link goes, at both ends */
        const old2 = mk("o", "Old", [], [{ id: "e", x: 5, y: 5, name: "Gap" }]); old2.links = [{ x: 5, y: 5, to: "t", tx: 8, ty: 8 }]; t.links = [{ x: 8, y: 8, to: "o", tx: 5, ty: 5 }];
        const c2 = { maps: [old2, t] }, k2 = mapLinksCarry(c2, old2, mk("o", "Old", [{ m: "down", x: 5, y: 6 }], [])); r.gone = [k2.links.length, (k2.lostExits || []).join(), t.links.length]; r.goneExit = k2.lost.length === 0; r.lostExits1 = k1.lostExits;
        return r;
      });
      check("data: an exit's link is never moved to a staircase or dropped when the stairs change; only a missing exit loses its link", j(carry.kept) === j(["5,5,8,8"]) && j(carry.lost) === j(["Deep"]) && j(carry.back) === j(["8,8,5,5"]) && j(carry.gone) === j([0, "Deep", 0]) && carry.goneExit, j(carry));
    });

    // ---- the live table: nothing about exits reaches the player or the TV
    await section("players", async () => {
      await dm.evaluate(async ([a]) => { const cid = Portal.linkedTrackerId(), c = Store.get(cid); await mapOpenSaved(c.maps.find(m => m.id === a), cid); mapMode("run"); tokAdd("Pia", "pc", null, { partyId: "pa" }); HOST.fog.fill(1); tokChanged(); }, [M.a]);
      await dm.click("#liveGo");
      await when(dm, () => LIVE.role === "dm" && !$("#liveEnd").hidden, null, 10000);
      await pia.evaluate(() => { window.nScene = 0; window.scenes = []; window.scene = null; liveOn("scene", m => { window.scene = m; window.nScene++; scenes.push(JSON.stringify(m)); }); });
      const jr = await pia.evaluate(() => liveJoin());
      await when(pia, () => window.nScene > 0, null, 20000);
      check("players: the player joins the DM's table", jr === true, j(jr));
      await pia.evaluate(() => { location.hash = "live"; });
      await when(pia, () => liveVisible() && LIVEV.mapImg && window.scene);
      const run = await dm.evaluate(() => { liveUi(); liveFloorUi(); const b = $("#liveFloorBox"); return { shown: !b.hidden, texts: [...b.querySelectorAll("[data-live-floor]")].map(x => x.textContent.trim()), types: [...b.querySelectorAll("[data-live-floor]")].every(x => x.type === "button") }; });
      check("players: Run names each linked exit on its button: Take the party to “map” (exit name)", run.shown && run.types && run.texts.length === 2 && run.texts.some(t => t.includes("Take the party to “Lower crypt” (" + NAME + ")")) && run.texts.some(t => t.includes("(" + NAME2 + ")")), j(run));
      check("players: the DM's map shows the exit markers in Run too", (await marked(M.p3[0], M.p3[1])) > 20 && (await marked(M.p2[0], M.p2[1])) > 20, "");
      const pic = await dm.evaluate(([a]) => {
        const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a), d = currentMap, keep = A.exits, keepL = A.links;
        const live = () => liveSafeCanvas(d, HOST.fog, 20).toDataURL(), tv = () => hostFrameCanvas().toDataURL(), exp = () => { const cv = document.createElement("canvas"); drawDungeon(cv, d, true, { player: true, fog: HOST.fog, found: HOST.found, scale: 1, tokens: [] }); return cv.toDataURL(); };
        const w = [live(), tv(), exp()], w2 = [live(), tv(), exp()];
        delete A.exits; delete A.links; mapOverlayDraw();
        const wo = [live(), tv(), exp()]; A.exits = keep; A.links = keepL; mapOverlayDraw();
        return { steady: w.every((v, i) => v === w2[i]), live: w[0] === wo[0], tv: w[1] === wo[1], exp: w[2] === wo[2], big: w.every(v => v.length > 2000) };
      }, [M.a]);
      check("players: the picture made for players is the same with and without exits (nothing of them is drawn on it)", pic.steady && pic.big && pic.live && pic.exp, j(pic));
      check("players: the TV's picture is the same with and without exits", pic.steady && pic.tv, j(pic));
      await dm.evaluate(() => { liveRefresh(); }); await dm.waitForTimeout(900);
      const sc = await pia.evaluate(() => ({ n: scenes.length, keys: Object.keys(window.scene).sort().join(), all: scenes.join("\n") }));
      const sent0 = await dm.evaluate(() => sentAll.join("\n"));
      const clean = t => !t.includes("Zqx") && !t.includes("Wvk") && !t.includes("West door") && !/"exits?"|"links"|"tx"/.test(t) && !t.includes(M.e1) && !t.includes(M.e2) && !t.includes(M.b);
      check("players: no scene the player received says anything about an exit, a link or the other map", sc.n > 0 && clean(sc.all), sc.keys);
      check("players: nothing the DM's page sent over the table does either", sent0.length > 100 && clean(sent0), "");
      // exported files hold no exits
      const files = await dm.evaluate(async () => { const out = [], keep = window.saveFile; window.saveFile = async (n, data) => { out.push(n + "\n" + (typeof data === "string" ? data : "")); }; try { $("#mapExportFile").click(); await new Promise(r => setTimeout(r, 600)); } finally { window.saveFile = keep; } return out; });
      check("players: the exported map file holds no exits or links", files.length === 1 && files[0].length > 200 && clean(files[0]), j(files.map(f => f.slice(0, 80))));

      // Take the party through the exit
      await pia.evaluate(() => { window.nScene = 0; window.mapVer0 = LIVEV.mapVer; });
      await dm.evaluate(n => { [...$("#liveFloorBox").querySelectorAll("[data-live-floor]")].find(b => b.textContent.includes(n)).click(); }, NAME);
      await when(dm, k => currentMap && liveMapId(currentMap) === k && MAPMODE.m === "run", M.bKey);
      const moved = await dm.evaluate(([a, lk]) => { const d = currentMap, P = HOST.tokens.filter(t => t.kind === "pc"), old = fogStoreRead()[a];
        return { name: d.params.name, live: LIVE.role === "dm" && LIVE.mapId === liveMapId(d), heroes: P.map(t => [t.name, t.x, t.y]), near: P.every(t => Math.max(Math.abs(t.x - lk.x), Math.abs(t.y - lk.y)) <= 3), floor: P.every(t => d.grid[t.y * d.W + t.x] > 0), oldHas: (old && old.k || []).filter(t => t.kind === "pc").length, shown: HOST.fog[lk.y * d.W + lk.x] === 1, some: HOST.fog.reduce((s, v) => s + v, 0) < d.W * d.H, toast: toastLog.splice(0).join("|") }; }, [M.key, M.bx]);
      check("players: Take the party opens the linked map in Run, the table still live", moved.name === "Lower crypt" && moved.live, j(moved));
      check("players: the hero stands at the linked exit on a floor square, is gone from the old map, and the place is revealed (not the whole map)", moved.heroes.length === 1 && moved.near && moved.floor && moved.oldHas === 0 && moved.shown && moved.some, j(moved));
      const follow = await when(pia, k => window.scene && scene.map.id === k && LIVEV.mapImgId === k && LIVEV.mapVer > window.mapVer0 && scene.tokens.filter(t => t.mine).length === 1, M.bKey, 15000);
      const after = await pia.evaluate(() => ({ name: window.scene.map.name, mine: window.scene.tokens.filter(t => t.mine).map(t => [t.x, t.y]) }));
      check("players: the player's table follows to the new map with their hero where the DM's page put it", follow && after.name === "Lower crypt" && after.mine.length === 1 && after.mine[0].join() === moved.heroes[0].slice(1).join(), j([after, moved.heroes]));
      // back: B's exit leads to A's exit; B's stairs lead to A's other exit
      const backBtns = await dm.evaluate(() => { liveUi(); liveFloorUi(); return [...$("#liveFloorBox").querySelectorAll("[data-live-floor]")].map(b => b.textContent.trim()); });
      check("players: on the other map the exit's button names it, and the stairs keep their up / down wording", backBtns.length === 2 && backBtns.some(t => t.includes("Take the party to “Upper halls” (West door)")) && backBtns.some(t => /Take the party (up|down) to “Upper halls”/.test(t)), j(backBtns));
      await dm.evaluate(() => { [...$("#liveFloorBox").querySelectorAll("[data-live-floor]")].find(b => /Take the party (up|down)/.test(b.textContent)).click(); });
      await when(dm, k => currentMap && liveMapId(currentMap) === k && MAPMODE.m === "run", M.key);
      const home = await dm.evaluate(([p]) => { const P = HOST.tokens.filter(t => t.kind === "pc"); return { n: P.length, near: P.every(t => Math.max(Math.abs(t.x - p[0]), Math.abs(t.y - p[1])) <= 3), at: P.map(t => [t.x, t.y]) }; }, [M.p2]);
      check("players: stairs linked to an exit take the party to that exit", home.n === 1 && home.near, j([home, M.p2]));
      await when(pia, k => window.scene && scene.map.id === k && LIVEV.mapImgId === k, M.key, 15000);
      await dm.waitForTimeout(600);
      const sc2 = await pia.evaluate(() => scenes.join("\n")), sent1 = await dm.evaluate(() => sentAll.join("\n"));
      const clean2 = t => !t.includes("Zqx") && !t.includes("Wvk") && !t.includes("West door") && !/"exits?"|"links"|"tx"/.test(t) && !t.includes(M.e1) && !t.includes(M.e2);
      check("players: after both journeys, still nothing about exits or links was ever sent", clean2(sc2) && clean2(sent1), "");
    });

    // ---- an imported picture
    await section("picture", async () => {
      const I = await dm.evaluate(async () => {
        const cid = Portal.linkedTrackerId(), cv = document.createElement("canvas"); cv.width = 700; cv.height = 560; const g = cv.getContext("2d"); g.fillStyle = "#6a5a40"; g.fillRect(0, 0, 700, 560); g.fillStyle = "#222"; g.fillRect(100, 100, 300, 200);
        await MAPIMG.put("img-exits-test", await canvasBlob(cv));
        imgUse(imageMapBuild({ imgId: "img-exits-test", name: "Cave picture", px: 70 }, cv)); selectMapCampaign(cid); mapMode("build"); mapFloorsUi();
        const b = $("#mapFloors"), r = { before: { hidden: b.hidden, add: !!$("#mapExitAdd"), text: b.textContent.slice(0, 80) } };
        $("#mapSave").click(); mapFloorsUi();
        const c = Store.get(cid), E = c.maps.find(m => m.kind === "image" && m.imgId === "img-exits-test");
        r.id = E && E.id; r.key = fogKey(currentMap.params); r.W = currentMap.W; r.H = currentMap.H; r.add = !!$("#mapExitAdd"); r.hidden = b.hidden; r.stairs = E ? mapStairsOfEntry(E).length : -1;
        return r;
      });
      check("picture: a saved imported picture has the Linked maps box with Add an exit", !I.before.hidden && !I.before.add && !!I.id && !I.hidden && I.add && I.stairs === 0, j(I));
      await dm.click("#mapExitAdd"); await clickCell(7, 5); await dm.keyboard.press("Control+A"); await dm.keyboard.type("Cave mouth"); await dm.keyboard.press("Enter"); await dm.waitForTimeout(150);
      const pe = await dm.evaluate(([id, a, e2]) => { const c = Store.get(Portal.linkedTrackerId()), E = c.maps.find(m => m.id === id), ex = mapExitsOf(E), A = c.maps.find(m => m.id === a), x2 = mapExitsOf(A).find(e => e.id === e2);
        const s = ex[0] && $("#mapFloors").querySelector(`select[data-floor="${ex[0].x},${ex[0].y}"]`); const r = { ex, opts: s ? [...s.options].map(o => o.textContent) : null };
        if (s) { s.value = `${a}|${x2.x}|${x2.y}`; s.dispatchEvent(new Event("change", { bubbles: true })); }
        const c2 = Store.get(c.id); r.l = mapLinksOf(c2, c2.maps.find(m => m.id === id)).map(l => [l.x, l.y, l.to, l.tx, l.ty].join()); r.a = mapLinksOf(c2, c2.maps.find(m => m.id === a)).map(l => [l.x, l.y, l.to].join()); return r; }, [I.id, M.a, M.e2]);
      check("picture: clicking a square of the picture's grid adds an exit there, with a picker of the other maps' places", pe.ex.length === 1 && pe.ex[0].x === 7 && pe.ex[0].y === 5 && pe.ex[0].name === "Cave mouth" && !!pe.opts && pe.opts.some(t => /Upper halls/.test(t) && t.includes(NAME2)), j(pe));
      check("picture: it links to an exit on a generated map, both ways (that exit's older link to the stairs is replaced)", j(pe.l) === j([[7, 5, M.a, M.p2[0], M.p2[1]].join()]) && pe.a.includes([M.p2[0], M.p2[1], I.id].join()) && pe.a.length === 2, j(pe));
      check("picture: the DM's map shows the marker on the picture", (await marked(7, 5)) > 20 && (await marked(2, 2)) === 0, "");
      // from the generated map to the picture and back, the player following
      await dm.evaluate(async ([a]) => { const cid = Portal.linkedTrackerId(), c = Store.get(cid); await mapOpenSaved(c.maps.find(m => m.id === a), cid); mapMode("run"); liveUi(); liveFloorUi(); liveRefresh(); }, [M.a]);
      await when(pia, k => window.scene && scene.map.id === k, M.key, 15000);
      const btns = await dm.evaluate(() => [...$("#liveFloorBox").querySelectorAll("[data-live-floor]")].map(b => b.textContent.trim()));
      await pia.evaluate(() => { window.mapVer0 = LIVEV.mapVer; });
      await dm.evaluate(() => { [...$("#liveFloorBox").querySelectorAll("[data-live-floor]")].find(b => b.textContent.includes("Cave picture")).click(); });
      await when(dm, k => currentMap && currentMap.kind === "image" && liveMapId(currentMap) === k && MAPMODE.m === "run", I.key, 10000);
      const there = await dm.evaluate(() => { const d = currentMap, P = HOST.tokens.filter(t => t.kind === "pc"), n = HOST.fog.reduce((s, v) => s + v, 0); liveUi(); liveFloorUi(); return { kind: d.kind, heroes: P.map(t => [t.x, t.y]), near: P.every(t => Math.max(Math.abs(t.x - 7), Math.abs(t.y - 5)) <= 2), shown: HOST.fog[5 * d.W + 7] === 1, n, all: d.W * d.H, back: [...$("#liveFloorBox").querySelectorAll("[data-live-floor]")].map(b => b.textContent.trim()) }; });
      check("picture: Take the party to the picture's exit opens it in Run with the hero at the exit", btns.some(t => t.includes("Take the party to “Cave picture” (" + NAME2 + ")")) && there.kind === "image" && there.heroes.length === 1 && there.near, j([btns, there]));
      check("picture: a small area round the exit is revealed, not the whole picture", there.shown && there.n >= 9 && there.n < there.all, j([there.n, there.all]));
      const pf = await when(pia, k => window.scene && scene.map.id === k && LIVEV.mapImgId === k && LIVEV.mapVer > window.mapVer0 && scene.tokens.filter(t => t.mine).length === 1, I.key, 15000);
      check("picture: the player follows to the picture", pf, "");
      check("picture: the way back is offered from the picture's exit", there.back.length === 1 && there.back[0].includes("Take the party to “Upper halls” (Cave mouth)"), j(there.back));
      await dm.evaluate(() => $("#liveFloorBox").querySelector("[data-live-floor]").click());
      await when(dm, k => currentMap && liveMapId(currentMap) === k && MAPMODE.m === "run", M.key, 10000);
      const home = await dm.evaluate(([p]) => { const P = HOST.tokens.filter(t => t.kind === "pc"); return { n: P.length, near: P.every(t => Math.max(Math.abs(t.x - p[0]), Math.abs(t.y - p[1])) <= 3) }; }, [M.p2]);
      check("picture: and it takes the party back", home.n === 1 && home.near, j(home));
      await when(pia, k => window.scene && scene.map.id === k, M.key, 15000); await dm.waitForTimeout(500);
      const sc = await pia.evaluate(() => scenes.join("\n")), sent = await dm.evaluate(() => sentAll.join("\n"));
      check("picture: nothing about the picture's exit was sent either", !sc.includes("Cave mouth") && !sent.includes("Cave mouth") && !/"exits?"|"links"/.test(sent), "");
      M.img = I.id;
    });

    // ---- delete, copies, a drawn map
    await section("care", async () => {
      // Delete an exit from the box: its link goes at both ends
      await dm.evaluate(() => { mapMode("build"); mapFloorsUi(); });
      const del = await dm.evaluate(([a, e2, img]) => { const b = $("#mapFloors").querySelector(`[data-exit-del="${e2}"]`), type = b && b.type; if (b) b.click(); const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a), I = c.maps.find(m => m.id === img); return { type, exits: mapExitsOf(A).map(e => e.id), links: mapLinksOf(c, A).length, raw: (A.links || []).length, img: (I.links || []).length, row: !!$("#mapFloors").querySelector(`[data-exit-del="${e2}"]`) }; }, [M.a, M.e2, M.img]);
      check("care: Delete on an exit removes it and its link at both ends", del.type === "button" && j(del.exits) === j([M.e1]) && del.links === 1 && del.raw === 1 && del.img === 0 && !del.row, j(del));
      check("care: its marker is gone from the DM's map", (await marked(M.p2[0], M.p2[1])) === 0 && (await marked(M.p3[0], M.p3[1])) > 20, "");
      // Duplicate: the copy has the exits and no links
      const dup = await dm.evaluate(([a]) => { const c = Store.get(Portal.linkedTrackerId()); mapMode("list"); const i = MAPMODE.lib.findIndex(x => x.m.id === a); document.querySelector(`#mapLibGrid [data-mapdup="${i}"]`).click(); const c2 = Store.get(c.id), copy = c2.maps.find(m => /copy$/.test(m.name || "")); const r = { copy: !!copy, exits: copy ? mapExitsOf(copy).length : -1, links: copy ? copy.links : "none", orig: mapLinksOf(c2, c2.maps.find(m => m.id === a)).length }; c2.maps = c2.maps.filter(m => m !== copy); Store.save(c2); mapMode("build"); return r; }, [M.a]);
      check("care: a duplicated map starts with the exits and no links", dup.copy && dup.exits === 1 && dup.links === undefined && dup.orig === 1, j(dup));
      // a drawn map: exits on the saved entry survive saving again; saved under a new name the copy has exits, no links
      const dr = await dm.evaluate(([b, bx]) => {
        const cid = Portal.linkedTrackerId(); mapMode("build"); medOpen(drawnFromGen(currentMap)); $("#mapName").value = "Drawn halls"; $("#mapName").dispatchEvent(new Event("input", { bubbles: true })); $("#mapName").dispatchEvent(new Event("change", { bubbles: true }));
        $("#mapSave").click(); mapFloorsUi();
        const c = Store.get(cid), E = c.maps.find(m => m.kind === "drawn"), d = currentMap; if (!E) return { err: "no drawn entry" };
        let fl = null; for (let y = 0; y < d.H && !fl; y++) for (let x = 0; x < d.W && !fl; x++) if (d.grid[y * d.W + x] > 0 && !mapStairsOfEntry(E).some(s => s.x === x && s.y === y)) fl = [x, y];
        return { id: E.id, name: E.name, fl, add: !!$("#mapExitAdd") };
      }, [M.b, M.bx]);
      check("care: a saved drawn map has Add an exit", !dr.err && dr.add, j(dr));
      await dm.click("#mapExitAdd"); await clickCell(dr.fl[0], dr.fl[1]); await dm.keyboard.press("Control+A"); await dm.keyboard.type("Drawn gap"); await dm.keyboard.press("Enter"); await dm.waitForTimeout(150);
      const dr2 = await dm.evaluate(([id, b, bx]) => {
        const cid = Portal.linkedTrackerId(), c = Store.get(cid), E = c.maps.find(m => m.id === id), ex = mapExitsOf(E), r = { ex: ex.map(e => [e.x, e.y, e.name]), medOn: MED.on, undo: MED.undo.length };
        if (!ex.length) return r;
        mapLinkSet(c, E, ex[0].x, ex[0].y, c.maps.find(m => m.id === b), bx.x, bx.y); r.linked = mapLinksOf(c, E).length;
        $("#mapSave").click(); const c2 = Store.get(cid), E2 = c2.maps.find(m => m.id === id); r.again = { n: c2.maps.filter(m => m.kind === "drawn").length, exits: mapExitsOf(E2).length, links: mapLinksOf(c2, E2).length };
        $("#mapName").value = "Drawn halls two"; $("#mapName").dispatchEvent(new Event("input", { bubbles: true })); $("#mapName").dispatchEvent(new Event("change", { bubbles: true })); $("#mapSave").click();
        const c3 = Store.get(cid), copy = c3.maps.find(m => m.kind === "drawn" && m.id !== id), E3 = c3.maps.find(m => m.id === id);
        r.copy = copy ? { name: copy.name, exits: mapExitsOf(copy).map(e => [e.x, e.y, e.name]), links: copy.links } : null; r.orig = E3 ? { exits: mapExitsOf(E3).length, links: mapLinksOf(c3, E3).length } : null;
        return r;
      }, [dr.id, M.b, M.bx]);
      check("care: an exit is added to a drawn map with a click, without drawing on it", dr2.ex.length === 1 && dr2.ex[0].join() === [dr.fl[0], dr.fl[1], "Drawn gap"].join(), j(dr2));
      check("care: saving the drawn map again keeps its exits and links", !!dr2.again && dr2.again.n === 1 && dr2.again.exits === 1 && dr2.again.links === 1 && dr2.linked === 1, j(dr2));
      check("care: saved under a new name, the new map starts with the exits and no links; the first keeps both", !!dr2.copy && dr2.copy.exits.length === 1 && dr2.copy.links === undefined && !!dr2.orig && dr2.orig.exits === 1 && dr2.orig.links === 1, j(dr2));
      // deleting a map removes links to its exits; the exits on the other maps stay
      const gone = await dm.evaluate(async ([a, b]) => {
        const cid = Portal.linkedTrackerId(), c = Store.get(cid); mapMode("list"); const i = MAPMODE.lib.findIndex(x => x.m.id === b); const keep = window.confirmBox; window.confirmBox = async () => true;
        try { document.querySelector(`#mapLibGrid [data-mapdel="${i}"]`).click(); await new Promise(r => setTimeout(r, 300)); } finally { window.confirmBox = keep; }
        const c2 = Store.get(cid), A = c2.maps.find(m => m.id === a); return { gone: !c2.maps.some(m => m.id === b), exits: mapExitsOf(A).length, links: (A.links || []).length, any: c2.maps.reduce((n, m) => n + (m.links || []).filter(l => l.to === b).length, 0) };
      }, [M.a, M.b]);
      check("care: deleting a map removes every link to it and leaves the other maps' exits", gone.gone && gone.exits === 1 && gone.links === 0 && gone.any === 0, j(gone));
      // a read-only campaign view offers nothing to change
      const ro = await dm.evaluate(async ([a]) => { const cid = Portal.linkedTrackerId(), c = Store.get(cid); await mapOpenSaved(c.maps.find(m => m.id === a), cid); mapMode("build"); const keep = Store.readOnly; Store.readOnly = true; $("#mapFloors").dataset.sig = ""; mapFloorsUi(); const r = { add: !!$("#mapExitAdd"), inputs: $("#mapFloors").querySelectorAll("input,select,button").length }; Store.readOnly = keep; $("#mapFloors").dataset.sig = ""; mapFloorsUi(); return r; }, [M.a]);
      check("care: a read-only campaign view has no exit controls", !ro.add && ro.inputs === 0, j(ro));
      await dm.waitForTimeout(900);
    });

    // ---- the review of 0b4f4fd: real mouse and keyboard, a pending pick, copies' ids, lost exits said plainly, many links
    await section("review", async () => {
      const exitsA = () => dm.evaluate(a => mapExitsOf(Store.get(Portal.linkedTrackerId()).maps.find(m => m.id === a)), M.a);
      const active = () => dm.evaluate(() => { const el = document.activeElement; return el ? { tag: el.tagName, id: el.id, name: el.dataset.exitName || "", floor: el.dataset.floor || "", move: el.dataset.exitMove || "", inBox: $("#mapFloors").contains(el) } : null; });
      await dm.evaluate(async a => { const cid = Portal.linkedTrackerId(), c = Store.get(cid); await mapOpenSaved(c.maps.find(m => m.id === a), cid); mapMode("build"); $("#mapFloors").dataset.sig = ""; mapFloorsUi(); }, M.a);
      // 1. name an exit, then use another control with the real mouse or keyboard: it acts the first time
      await dm.click("#mapExitAdd"); await clickCell(M.p1[0], M.p1[1]); await dm.waitForTimeout(150);
      const id = (await exitsA()).find(e => e.x === M.p1[0] && e.y === M.p1[1]).id;
      await dm.keyboard.press("Control+A"); await dm.keyboard.type("Kq one");
      await dm.click(`#mapFloors [data-exit-move="${id}"]`); await dm.waitForTimeout(100);
      const r1 = await dm.evaluate(() => ({ mode: MAPEXIT.mode && MAPEXIT.mode.kind, id: MAPEXIT.mode && MAPEXIT.mode.id }));
      check("review 1: after typing a name, one real click on Move starts the move (and the name is saved)", r1.mode === "move" && r1.id === id && (await exitsA()).find(e => e.id === id).name === "Kq one", j(r1));
      await dm.keyboard.press("Escape"); await dm.waitForTimeout(80);
      const esc1 = await dm.evaluate(() => ({ mode: !!MAPEXIT.mode, add: !!$("#mapExitAdd"), cancel: !!$("#mapExitCancel"), cls: $("#mapWrap").classList.contains("exit-pick") }));
      check("review 7: Escape cancels a pending pick", !esc1.mode && esc1.add && !esc1.cancel && !esc1.cls && j((await exitsA()).find(e => e.id === id)) === j({ id, x: M.p1[0], y: M.p1[1], name: "Kq one" }), j(esc1));
      await dm.click(`#mapFloors [data-exit-name="${id}"]`); await dm.keyboard.press("Control+A"); await dm.keyboard.type("Kq two"); await dm.keyboard.press("Tab"); await dm.waitForTimeout(100);
      const a2 = await active();
      check("review 1: Tab from the name box saves the name and lands on that exit's picker", !!a2 && a2.tag === "SELECT" && a2.floor === M.p1.join(",") && (await exitsA()).find(e => e.id === id).name === "Kq two" && (await dm.evaluate(([f]) => $("#mapFloors").querySelector(`select[data-floor="${f}"]`).getAttribute("aria-label"), [M.p1.join(",")])).includes("Kq two"), j(a2));
      await dm.keyboard.press("ArrowDown"); await dm.waitForTimeout(150);
      const a3 = await active(), l3 = await dm.evaluate(([a, p]) => { const c = Store.get(Portal.linkedTrackerId()); return mapLinksOf(c, c.maps.find(m => m.id === a)).filter(l => l.x === p[0] && l.y === p[1]).length; }, [M.a, M.p1]);
      check("review 1: choosing in the picker with the keyboard links, and the focus stays on that picker", l3 === 1 && !!a3 && a3.tag === "SELECT" && a3.floor === M.p1.join(","), j([l3, a3]));
      await dm.click(`#mapFloors [data-exit-name="${id}"]`); await dm.keyboard.press("Control+A"); await dm.keyboard.type("Kq three"); await dm.keyboard.press("Enter"); await dm.waitForTimeout(100);
      const a4 = await active();
      check("review 1: Enter saves the name and the focus stays in the name box", !!a4 && a4.name === id && (await exitsA()).find(e => e.id === id).name === "Kq three", j(a4));
      await dm.keyboard.press("Control+A"); await dm.keyboard.type("Kq four");
      await dm.click(`#mapFloors [data-exit-del="${id}"]`); await dm.waitForTimeout(100);
      const a5 = await active();
      check("review 1: after typing a name, one real click on Delete deletes the exit, and the focus goes to Add an exit", !(await exitsA()).some(e => e.id === id) && !!a5 && a5.inBox && a5.id === "mapExitAdd", j(a5));

      // 6. the keyboard: arrow keys move a cursor square, Enter places
      await dm.click("#mapExitAdd"); await dm.keyboard.press("ArrowRight"); await dm.waitForTimeout(60);
      const k0 = await dm.evaluate(() => ({ cur: MAPEXIT.mode && MAPEXIT.mode.cur, text: ($("#mapFloors").querySelector("[role=status]") || {}).textContent || "" }));
      check("review 6: while a pick is pending the arrow keys move a cursor square, and the box's status line says where it is", !!k0.cur && Number.isInteger(k0.cur.x) && k0.text.includes(k0.cur.x + ", " + k0.cur.y) && /Enter/.test(k0.text), j(k0));
      if (k0.cur) {
        check("review 6: the cursor square is drawn on the DM's map", (await marked(k0.cur.x, k0.cur.y)) > 10, "");
        const go = async (from, to) => { for (let i = 0; i < Math.abs(to[0] - from[0]); i++) await dm.keyboard.press(to[0] > from[0] ? "ArrowRight" : "ArrowLeft"); for (let i = 0; i < Math.abs(to[1] - from[1]); i++) await dm.keyboard.press(to[1] > from[1] ? "ArrowDown" : "ArrowUp"); };
        await toasts(); await go([k0.cur.x, k0.cur.y], M.wall); for (let i = 0; i < 3; i++) await dm.keyboard.press("ArrowLeft"); await dm.keyboard.press("Enter"); await dm.waitForTimeout(80);
        const kw = await dm.evaluate(() => ({ mode: !!MAPEXIT.mode, cur: MAPEXIT.mode && MAPEXIT.mode.cur }));
        check("review 6: the cursor stops at the map's edge, and Enter on a wall is refused with the reason", kw.mode && j(kw.cur) === j({ x: M.wall[0] === 0 ? 0 : kw.cur.x, y: M.wall[1] }) && kw.cur.x >= 0 && /floor/.test(await toasts()), j(kw));
        await go([kw.cur.x, kw.cur.y], M.p1); await dm.keyboard.press("Enter"); await dm.waitForTimeout(150);
        const kd = await exitsA(), a6 = await active(), ke = kd.find(e => e.x === M.p1[0] && e.y === M.p1[1]);
        check("review 6: Enter on a floor square places the exit there and its name box takes the focus", !!ke && !!a6 && a6.name === (ke && ke.id) && !(await dm.evaluate(() => !!MAPEXIT.mode)), j([kd, a6]));
        M.e3 = ke && ke.id;
        await dm.evaluate(id => { $("#mapFloors").querySelector(`[data-exit-move="${id}"]`).focus(); }, M.e3); await dm.keyboard.press("Enter"); await dm.keyboard.press("ArrowDown"); await dm.waitForTimeout(60);
        const km = await dm.evaluate(() => MAPEXIT.mode && { kind: MAPEXIT.mode.kind, cur: MAPEXIT.mode.cur });
        check("review 6: Move by keyboard starts its cursor at the exit", !!km && km.kind === "move" && j(km.cur) === j({ x: M.p1[0], y: Math.min(M.p1[1] + 1, M.H - 1) }), j(km));
        await dm.keyboard.press("Escape");
      }

      // 3. a pending pick doesn't outlive the map, the campaign, the mode or the tab, and only a tap places
      const before3 = (await exitsA()).length;
      await dm.click("#mapExitAdd");
      const cellPt = (x, y) => dm.evaluate(([x, y]) => { const cv = $("#mapCanvas"), d = currentMap, r = cv.getBoundingClientRect(); return [r.left + (x + .5) * CS / (d.W * CS) * r.width, r.top + (TOP + (y + .5) * CS) / (d.H * CS + TOP) * r.height]; }, [x, y]);
      await dm.evaluate(() => { $("#mapCanvas").scrollIntoView({ block: "center" }); $("#mapWrap").scrollLeft = 0; $("#mapWrap").scrollTop = 0; });
      const free = M.floor.find(q => q[0] < 20 && q[1] < 12 && !(q[0] === M.p1[0] && q[1] === M.p1[1]) && !(q[0] === M.p3[0] && q[1] === M.p3[1])), pt = await cellPt(free[0], free[1]);
      await dm.mouse.move(pt[0], pt[1]); await dm.mouse.down(); await dm.mouse.move(pt[0] + 45, pt[1] + 30, { steps: 4 }); await dm.mouse.up(); await dm.waitForTimeout(80);
      const drag = await dm.evaluate(() => !!MAPEXIT.mode);
      check("review 3: a press that moves (a drag, a scroll swipe) places nothing; the pick waits for a tap", (await exitsA()).length === before3 && drag, j([before3, drag]));
      const drop = async (name, act) => { await dm.evaluate(async a => { const cid = Portal.linkedTrackerId(), c = Store.get(cid); if (location.hash !== "#map") location.hash = "map"; if (!currentMap || mapEntryFor(c, currentMap) !== c.maps.find(m => m.id === a) || MAPMODE.m !== "build") { await mapOpenSaved(c.maps.find(m => m.id === a), cid); mapMode("build"); } mapFloorsUi(); if (!MAPEXIT.mode) $("#mapExitAdd").click(); }, M.a);
        const on = await dm.evaluate(() => !!MAPEXIT.mode); await act(); await dm.waitForTimeout(350);
        const r = await dm.evaluate(() => ({ mode: !!MAPEXIT.mode, cls: $("#mapWrap").classList.contains("exit-pick"), cancel: !!$("#mapExitCancel") })); check(name, on && !r.mode && !r.cls && !r.cancel, j([on, r])); };
      await drop("review 7: switching to Run drops a pending pick", () => dm.evaluate(() => mapMode("run")));
      await drop("review 3: going to Your maps drops a pending pick", () => dm.evaluate(() => mapMode("list")));
      await drop("review 3: leaving the tab drops a pending pick", async () => { await dm.evaluate(() => { location.hash = "tracker"; }); await dm.waitForTimeout(200); await dm.evaluate(() => { location.hash = "map"; }); });
      await drop("review 3: opening another map drops a pending pick", () => dm.evaluate(async img => { const cid = Portal.linkedTrackerId(), c = Store.get(cid); await mapOpenSaved(c.maps.find(m => m.id === img), cid); }, M.img));
      await drop("review 3: generating another map drops a pending pick", () => dm.evaluate(() => { $("#mapSeed").value = "EXITSOTHER"; renderMap(); }));
      await drop("review 3: choosing another campaign drops a pending pick", () => dm.evaluate(() => { $("#mapCampaign").dispatchEvent(new Event("change", { bubbles: true })); }));
      const dupIds = await dm.evaluate(async ([a, e3]) => {
        const cid = Portal.linkedTrackerId(), c = Store.get(cid); mapMode("list"); const i = MAPMODE.lib.findIndex(x => x.m.id === a); document.querySelector(`#mapLibGrid [data-mapdup="${i}"]`).click();
        const c2 = Store.get(cid), A = c2.maps.find(m => m.id === a), copy = c2.maps.find(m => /copy$/.test(m.name || "")), r = { a: mapExitsOf(A).map(e => e.id), copy: copy ? mapExitsOf(copy).map(e => e.id) : null, at: copy ? mapExitsOf(copy).map(e => [e.x, e.y, e.name].join()).join(";") === mapExitsOf(A).map(e => [e.x, e.y, e.name].join()).join(";") : false };
        /* a Move pending on the first map, then its copy (the same dungeon) is opened */
        await mapOpenSaved(A, cid); mapMode("build"); mapFloorsUi(); [...$("#mapFloors").querySelectorAll("[data-exit-move]")].find(b => b.dataset.exitMove === e3).click(); r.on = !!MAPEXIT.mode;
        await mapOpenSaved(copy, cid); await new Promise(res => setTimeout(res, 350)); r.after = !!MAPEXIT.mode; r.entry = mapEntryFor(c2, currentMap) === copy;
        c2.maps = c2.maps.filter(m => m !== copy); Store.save(c2); await mapOpenSaved(A, cid); mapMode("build"); mapFloorsUi();
        const dr = c2.maps.filter(m => m.kind === "drawn").map(m => mapExitsOf(m).map(e => e.id)); r.drawn = dr;
        return r;
      }, [M.a, M.e3]);
      check("review 3: a Duplicate's exits get ids of their own, in the same places with the same names", !!dupIds.copy && dupIds.copy.length === dupIds.a.length && dupIds.at && dupIds.copy.every(x => !dupIds.a.includes(x)), j(dupIds));
      check("review 3: a Move pending on a map is dropped when its copy is opened", dupIds.on && !dupIds.after && dupIds.entry, j(dupIds));
      check("review 3: a map saved under a new name gets exit ids of its own too", dupIds.drawn.length === 2 && dupIds.drawn[0].length === 1 && dupIds.drawn[1].length === 1 && dupIds.drawn[0][0] !== dupIds.drawn[1][0], j(dupIds.drawn));
      const tool = await dm.evaluate(async () => { const cid = Portal.linkedTrackerId(), c = Store.get(cid), D = c.maps.find(m => m.kind === "drawn"); await mapOpenSaved(D, cid); mapMode("build"); if (!MED.on) medStart(); mapFloorsUi(); $("#mapExitAdd").click(); const on = !!MAPEXIT.mode, t = document.querySelector("[data-medtool]"); t.click(); await new Promise(r => setTimeout(r, 100)); return { on, after: !!MAPEXIT.mode, medOn: MED.on }; });
      check("review 3: picking an editor tool drops a pending pick", tool.on && !tool.after && tool.medOn, j(tool));

      // 2. a linked staircase that moves onto an exit's square loses its link (said), instead of leaving a one-way link
      const c2 = await dm.evaluate(() => {
        const mk = (id, name, icons, exits) => ({ id, kind: "drawn", name, W: 30, H: 30, rooms: [], icons, exits });
        const old = mk("o", "Old", [{ m: "down", x: 2, y: 2 }], [{ id: "e", x: 9, y: 9, name: "Gap" }]), t = mk("t", "Deep", [{ m: "up", x: 1, y: 1 }], [{ id: "f", x: 8, y: 8, name: "Hole" }]);
        old.links = [{ x: 2, y: 2, to: "t", tx: 1, ty: 1 }, { x: 9, y: 9, to: "t", tx: 8, ty: 8 }]; t.links = [{ x: 1, y: 1, to: "o", tx: 2, ty: 2 }, { x: 8, y: 8, to: "o", tx: 9, ty: 9 }];
        const c = { maps: [old, t] }, next = mk("o", "Old", [{ m: "down", x: 9, y: 9 }], old.exits), k = mapLinksCarry(c, old, next);
        next.links = k.links; c.maps[0] = next; const sq = k.links.map(l => l.x + "," + l.y);
        return { links: k.links.map(l => [l.x, l.y, l.tx, l.ty].join()), lost: k.lost, one: new Set(sq).size === sq.length, back: t.links.map(l => [l.x, l.y, l.tx, l.ty].join()), bothWays: mapLinksOf(c, t).every(l => mapLinksOf(c, next).some(q => q.x === l.tx && q.y === l.ty && q.tx === l.x && q.ty === l.y)) };
      });
      check("review 2: stairs that moved onto an exit's square lose their link at both ends and it is named; the exit keeps its own", j(c2.links) === j(["9,9,8,8"]) && j(c2.lost) === j(["Deep"]) && c2.one && j(c2.back) === j(["8,8,9,9"]) && c2.bothWays, j(c2));

      // 4a. a drawn map saved again smaller: exits off the map are dropped and the toast says so, in words about exits
      const small = await dm.evaluate(async ([a, e3]) => {
        const cid = Portal.linkedTrackerId(), c = Store.get(cid), A = c.maps.find(m => m.id === a), E = c.maps.find(m => m.kind === "drawn"), x3 = mapExitsOf(A).find(e => e.id === e3);
        await mapOpenSaved(E, cid); mapMode("build"); const n0 = mapExitsOf(E).length;
        E.W += 6; E.exits = [...E.exits, { id: "far1", x: E.W - 2, y: 1, name: "Far" }, { id: "far2", x: E.W - 3, y: 1, name: "Far two" }];
        mapLinkSet(c, E, E.W - 2, 1, A, x3.x, x3.y); const linked = mapLinksOf(c, E).some(l => l.name === "Far");
        toastLog.splice(0); $("#mapSave").click(); const c2 = Store.get(cid), E2 = c2.maps.find(m => m.id === E.id), A2 = c2.maps.find(m => m.id === a);
        return { linked, n0, n1: mapExitsOf(E2).length, raw: (E2.exits || []).length, aLinks: (A2.links || []).filter(l => l.to === E.id).length, toast: toastLog.splice(0).join(" | ") };
      }, [M.a, M.e3]);
      check("review 4a: exits that are no longer on a map saved again are removed with their links, and the save says so about exits, not stairs", small.linked && small.n1 === small.n0 && small.raw === small.n0 && small.aLinks === 0 && /2 exits are no longer on the map/.test(small.toast) && /link to “Upper halls”/.test(small.toast) && !/stairs moved/.test(small.toast), j(small));
      // 4b. an imported picture whose grid changed is saved as a new map: its exits go to the same places on the picture
      const grid = await dm.evaluate(async ([a, img, e3]) => {
        const cid = Portal.linkedTrackerId(), c = Store.get(cid), A = c.maps.find(m => m.id === a), I = c.maps.find(m => m.id === img), x3 = mapExitsOf(A).find(e => e.id === e3), ex = mapExitsOf(I)[0];
        mapLinkSet(c, I, ex.x, ex.y, A, x3.x, x3.y);
        await mapOpenSaved(I, cid); mapMode("build"); currentMap.px = 35; imgRegrid(currentMap); drawMapDM();
        toastLog.splice(0); $("#mapSave").click(); const c2 = Store.get(cid), N = c2.maps.find(m => m.kind === "image" && m.id !== img), I2 = c2.maps.find(m => m.id === img);
        const r = { made: !!N, W: N && N.W, exits: N ? mapExitsOf(N).map(e => [e.x, e.y, e.name].join()) : null, newId: N ? mapExitsOf(N)[0] && mapExitsOf(N)[0].id !== ex.id : false, links: N ? N.links : "none", old: mapExitsOf(I2).length, oldLinks: mapLinksOf(c2, I2).length, toast: toastLog.splice(0).join(" | ") };
        if (N) { c2.maps = c2.maps.filter(m => m !== N); Store.save(c2); } await mapOpenSaved(I2, cid); mapMode("build"); return r;
      }, [M.a, M.img, M.e3]);
      check("review 4b: a picture saved with a new grid starts with its exits on the same spots of the picture, with ids of their own and no links", grid.made && grid.W === 20 && j(grid.exits) === j(["15,11,Cave mouth"]) && grid.newId && grid.links === undefined && grid.old === 1 && grid.oldLinks === 1, j(grid));
      check("review 4b: and the save says what happened to the exits and the link", /grid changed/.test(grid.toast) && /1 exit/.test(grid.toast) && /link/.test(grid.toast), grid.toast);

      // 7. the Tracker's Maps list: deleting a linked map whose end is an exit
      const trk = await dm.evaluate(async ([a, img]) => {
        const cid = Portal.linkedTrackerId(), c = Store.get(cid), before = { links: mapLinksOf(c, c.maps.find(m => m.id === a)).filter(l => l.to === img).length, exits: mapExitsOf(c.maps.find(m => m.id === a)).length };
        activeId = cid; subTab = "maps"; location.hash = "tracker"; renderTracker(); await new Promise(r => setTimeout(r, 200));
        const btn = document.querySelector(`[data-del="maps"][data-id="${img}"]`), keep = window.confirmBox; window.confirmBox = async () => true;
        try { if (btn) btn.click(); await new Promise(r => setTimeout(r, 400)); } finally { window.confirmBox = keep; }
        const c2 = Store.get(cid), A = c2.maps.find(m => m.id === a); const r = { btn: !!btn, before, gone: !c2.maps.some(m => m.id === img), raw: (A.links || []).filter(l => l.to === img).length, exits: mapExitsOf(A).length };
        location.hash = "map"; await new Promise(r2 => setTimeout(r2, 200)); await mapOpenSaved(A, cid); mapMode("build"); return r;
      }, [M.a, M.img]);
      check("review 7: deleting a linked map in the Tracker's Maps list removes the link at the exit's end and keeps the exit", trk.btn && trk.before.links === 1 && trk.gone && trk.raw === 0 && trk.exits === trk.before.exits, j(trk));

      // 5. Run offers every link a map can have, in a box that scrolls on a phone
      const many = await dm.evaluate(([a, fl]) => {
        const cid = Portal.linkedTrackerId(), c = Store.get(cid), A = c.maps.find(m => m.id === a), keep = { exits: A.exits, links: A.links };
        const big = { id: "m-big", kind: "drawn", name: "Big", W: 30, H: 30, rooms: [], icons: [], exits: Array.from({ length: 24 }, (_, i) => ({ id: "b" + i, x: i, y: 2, name: "B" + i })) };
        c.maps.push(big); A.exits = fl.slice(0, 24).map((q, i) => ({ id: "a" + i, x: q[0], y: q[1], name: "A" + i }));
        A.links = A.exits.map((e, i) => ({ x: e.x, y: e.y, to: "m-big", tx: i, ty: 2 })); big.links = A.exits.map((e, i) => ({ x: i, y: 2, to: a, tx: e.x, ty: e.y }));
        mapMode("run"); liveFloorUi(); window.keepA = keep;
        return { read: mapLinksOf(c, A).length, btns: $("#liveFloorBox").querySelectorAll("[data-live-floor]").length };
      }, [M.a, M.floor.filter(q => !M.stairs.some(s => s.x === q[0] && s.y === q[1]))]);
      await dm.setViewportSize({ width: 390, height: 800 }); await dm.waitForTimeout(250);
      const scroll = await dm.evaluate(() => { const b = $("#liveFloorBox"), r = b.getBoundingClientRect(); return { h: Math.round(r.height), sh: b.scrollHeight, ch: b.clientHeight, oy: getComputedStyle(b).overflowY, shown: r.height > 0 }; });
      await dm.setViewportSize({ width: 1280, height: 900 });
      await dm.evaluate(a => { const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a); if (keepA.exits) A.exits = keepA.exits; else delete A.exits; if (keepA.links) A.links = keepA.links; else delete A.links; c.maps = c.maps.filter(m => m.id !== "m-big"); mapLinksPrune(c); Store.save(c); liveFloorUi(); mapMode("build"); }, M.a);
      check("review 5: Run offers a button for every one of a map's 24 linked exits", many.read === 24 && many.btns === 24, j(many));
      check("review 5: on a phone that box stays a sensible height and scrolls", scroll.shown && scroll.h <= 360 && scroll.sh > scroll.ch && /auto|scroll/.test(scroll.oy), j(scroll));
      await dm.waitForTimeout(900);
    });

    // ---- the re-review of 959b0df: two keyboard notes
    await section("review2", async () => {
      const exitsA = () => dm.evaluate(a => mapExitsOf(Store.get(Portal.linkedTrackerId()).maps.find(m => m.id === a)), M.a);
      const free = await dm.evaluate(async ([a, fl]) => { const cid = Portal.linkedTrackerId(), c = Store.get(cid), A = c.maps.find(m => m.id === a); await mapOpenSaved(A, cid); mapMode("build");
        const ok = q => !mapExitsOf(A).some(e => e.x === q[0] && e.y === q[1]) && !mapStairsOfEntry(A).some(s => s.x === q[0] && s.y === q[1]); let i = 0; for (const q of fl) { if (mapExitsOf(A).length >= 4) break; if (ok(q) && i++ % 7 === 0) mapExitAdd(c, A, q[0], q[1], ""); }
        $("#mapFloors").dataset.sig = ""; mapFloorsUi(); return fl.filter(ok).slice(-1)[0]; }, [M.a, M.floor]);
      const e0 = await exitsA();
      // 1. Delete by keyboard: one exit goes, the focus goes to Add an exit, and a held Enter deletes only one
      await dm.evaluate(() => $("#mapFloors").querySelector("[data-exit-del]").focus()); await dm.keyboard.press("Enter"); await dm.waitForTimeout(100);
      const e1 = await exitsA(), f1 = await dm.evaluate(() => document.activeElement && document.activeElement.id);
      check("review2 1: Enter on an exit's Delete removes that one exit and puts the focus on Add an exit, never on another Delete", e0.length === 4 && e1.length === 3 && !e1.some(e => e.id === e0[0].id) && f1 === "mapExitAdd", j([e0.length, e1.length, f1]));
      await dm.evaluate(() => $("#mapFloors").querySelector("[data-exit-del]").focus()); await dm.keyboard.down("Enter"); await dm.keyboard.down("Enter"); await dm.keyboard.down("Enter"); await dm.keyboard.up("Enter"); await dm.waitForTimeout(100);
      const e2 = await exitsA(), f2 = await dm.evaluate(() => ({ id: document.activeElement && document.activeElement.id, mode: !!MAPEXIT.mode }));
      check("review2 1: a held Enter on Delete deletes one exit and starts nothing else", e2.length === 2 && f2.id === "mapExitAdd" && !f2.mode, j([e2.length, f2]));
      // 2. during a pick, after an arrow key, Enter on another button presses that button; on Cancel it places
      await dm.click("#mapExitAdd"); await dm.keyboard.press("ArrowRight");
      const z0 = await dm.evaluate(() => { $("#mapZoomIn").focus(); return MAPUI.zoom; }); await dm.keyboard.press("Enter"); await dm.waitForTimeout(150);
      const z1 = await dm.evaluate(() => ({ zoom: MAPUI.zoom, mode: MAPEXIT.mode && MAPEXIT.mode.kind, cur: MAPEXIT.mode && MAPEXIT.mode.cur }));
      check("review2 2: with a cursor square out, Enter on another button presses that button and places no exit", z1.zoom > z0 && (await exitsA()).length === 2 && z1.mode === "add" && !!z1.cur, j([z0, z1]));
      if (z1.cur) {
        await dm.evaluate(() => { mapZoom(1); $("#mapExitCancel").focus(); });
        for (let i = 0; i < Math.abs(free[0] - z1.cur.x); i++) await dm.keyboard.press(free[0] > z1.cur.x ? "ArrowRight" : "ArrowLeft"); for (let i = 0; i < Math.abs(free[1] - z1.cur.y); i++) await dm.keyboard.press(free[1] > z1.cur.y ? "ArrowDown" : "ArrowUp");
        await dm.keyboard.press("Enter"); await dm.waitForTimeout(150);
        const e3 = await exitsA();
        check("review2 2: with the focus on Cancel, Enter still places the exit on the cursor square", e3.length === 3 && e3.some(e => e.x === free[0] && e.y === free[1]) && !(await dm.evaluate(() => !!MAPEXIT.mode)), j([e3, free]));
      }
      // ---- the review of d9a6129: Move by keyboard, and no scroll jump after a mouse Delete
      {
        const S = await dm.evaluate(([a, fl]) => { const cid = Portal.linkedTrackerId(), c = Store.get(cid), A = c.maps.find(m => m.id === a), D = c.maps.find(m => m.kind === "drawn" && mapExitsOf(m).length), x = mapExitsOf(A)[0], dx = mapExitsOf(D)[0];
          mapLinkSet(c, A, x.x, x.y, D, dx.x, dx.y); $("#mapFloors").dataset.sig = ""; mapFloorsUi();
          const ok = q => !mapExitsOf(A).some(e => e.x === q[0] && e.y === q[1]) && !mapStairsOfEntry(A).some(s => s.x === q[0] && s.y === q[1]), near = fl.filter(ok).sort((p, q) => Math.hypot(p[0] - x.x, p[1] - x.y) - Math.hypot(q[0] - x.x, q[1] - x.y));
          return { id: x.id, at: [x.x, x.y], t1: near[0], t2: near[1], d: D.id, linked: mapLinksOf(c, A).some(l => l.x === x.x && l.y === x.y) }; }, [M.a, M.floor]);
        const arrows = async (from, to) => { for (let i = 0; i < Math.abs(to[0] - from[0]); i++) await dm.keyboard.press(to[0] > from[0] ? "ArrowRight" : "ArrowLeft"); for (let i = 0; i < Math.abs(to[1] - from[1]); i++) await dm.keyboard.press(to[1] > from[1] ? "ArrowDown" : "ArrowUp"); };
        const state = () => dm.evaluate(([a, id, d]) => { const c = Store.get(Portal.linkedTrackerId()), A = c.maps.find(m => m.id === a), D = c.maps.find(m => m.id === d), x = mapExitsOf(A).find(e => e.id === id), el = document.activeElement; return { at: [x.x, x.y], mode: MAPEXIT.mode && MAPEXIT.mode.kind, focus: el ? (el.id || "") + "|" + (el.dataset.exitMove || "") : "", link: mapLinksOf(c, A).filter(l => l.x === x.x && l.y === x.y && l.to === d).length, back: mapLinksOf(c, D).filter(l => l.to === a && l.tx === x.x && l.ty === x.y).length }; }, [M.a, S.id, S.d]);
        await dm.evaluate(id => [...$("#mapFloors").querySelectorAll("[data-exit-move]")].find(b => b.dataset.exitMove === id).focus(), S.id);
        await dm.keyboard.press("Enter"); await dm.waitForTimeout(60); const k0 = await state();
        await arrows(S.at, S.t1); await dm.keyboard.press("Enter"); await dm.waitForTimeout(120); const k1 = await state();
        check("review3 1: Move started with the keyboard puts the focus on Cancel", S.linked && k0.mode === "move" && k0.focus.startsWith("mapExitCancel|"), j(k0));
        check("review3 1: Move by keyboard (Enter on Move, arrows, Enter) moves the exit, its link follows at both ends, and the focus is back on its Move button", j(k1.at) === j(S.t1) && !k1.mode && k1.link === 1 && k1.back === 1 && k1.focus.endsWith("|" + S.id), j([k1, S]));
        await dm.click(`#mapFloors [data-exit-move="${S.id}"]`); await dm.waitForTimeout(60); const m0 = await state();
        await arrows(k1.at, S.t2); await dm.keyboard.press("Enter"); await dm.waitForTimeout(120); const m1 = await state();
        check("review3 1: Move started with a click, then arrows and Enter, moves it too", m0.mode === "move" && m0.focus.startsWith("mapExitCancel|") && j(m1.at) === j(S.t2) && !m1.mode && m1.link === 1 && m1.back === 1 && m1.focus.endsWith("|" + S.id), j([m0, m1]));
        await dm.click(`#mapFloors [data-exit-move="${S.id}"]`); await dm.click("#mapExitCancel"); await dm.waitForTimeout(60); const c1 = await state();
        check("review3 1: Cancel on a move puts the focus back on that exit's Move button", !c1.mode && c1.focus.endsWith("|" + S.id) && j(c1.at) === j(S.t2), j(c1));
        // a long list: a mouse Delete near the top doesn't scroll the DM down to Add an exit
        const sc = await dm.evaluate(([a, fl]) => { const cid = Portal.linkedTrackerId(), c = Store.get(cid), A = c.maps.find(m => m.id === a); let i = 0; for (const q of fl) { if (mapExitsOf(A).length >= 14) break; if (i++ % 5 === 0) mapExitAdd(c, A, q[0], q[1], ""); }
          $("#mapFloors").dataset.sig = ""; mapFloorsUi(); const b = $("#mapFloors").querySelector("[data-exit-del]"); b.scrollIntoView({ block: "center" });
          window.scrollers = []; for (let el = b.parentElement; el; el = el.parentElement) window.scrollers.push(el); const add = $("#mapExitAdd").getBoundingClientRect(); /* where things are at the moment of the press itself (the click may first scroll the button into view) */ document.addEventListener("pointerdown", () => { window.atPress = { tops: scrollers.map(el => el.scrollTop).join(), boxTop: Math.round($("#mapFloors").getBoundingClientRect().top) }; }, { capture: true, once: true });
          return { n: mapExitsOf(A).length, id: b.dataset.exitDel, tops: scrollers.map(el => el.scrollTop).join(), boxTop: Math.round($("#mapFloors").getBoundingClientRect().top), addOut: add.top > innerHeight || add.bottom < 0 }; }, [M.a, M.floor]);
        await dm.click(`#mapFloors [data-exit-del="${sc.id}"]`); await dm.waitForTimeout(150);
        const sc2 = await dm.evaluate(a => ({ n: mapExitsOf(Store.get(Portal.linkedTrackerId()).maps.find(m => m.id === a)).length, tops: scrollers.map(el => el.scrollTop).join(), boxTop: Math.round($("#mapFloors").getBoundingClientRect().top), addOut: (r => r.top > innerHeight || r.bottom < 0)($("#mapExitAdd").getBoundingClientRect()), focus: document.activeElement && document.activeElement.id, at: window.atPress }), M.a);
        if (sc2.at) { sc.tops = sc2.at.tops; sc.boxTop = sc2.at.boxTop; }
        check("review3 2: a mouse Delete near the top of a long list deletes it without scrolling down to Add an exit (which still gets the focus)", sc.n === 14 && sc.addOut && sc2.n === 13 && sc2.tops === sc.tops && Math.abs(sc2.boxTop - sc.boxTop) <= 2 && sc2.addOut && sc2.focus === "mapExitAdd", j([sc, sc2]));
      }
      // ---- adding with the mouse while the Linked maps box is scrolled out of view: nothing scrolls, and the name box is ready
      {
        const prep = () => dm.evaluate(([a, fl]) => {
          const c = Store.get(Portal.linkedTrackerId()), E = c.maps.find(m => m.id === a), d = currentMap, free = fl.find(q => !mapExitNo(E, d, q[0], q[1], ""));
          window.scrollers = []; for (let el = $("#mapFloors"); el; el = el.parentElement) scrollers.push(el);
          for (const s of scrollers) if (s !== document.documentElement && s !== document.body) s.scrollTop = 0;
          const snap = () => { const b = $("#mapFloors").getBoundingClientRect(); return { tops: scrollers.map(el => el.scrollTop).join(), boxTop: Math.round(b.top), cvTop: Math.round($("#mapCanvas").getBoundingClientRect().top), boxOut: b.top > innerHeight || b.bottom < 0 }; };
          window.exitSnap = snap; window.atPress = null; document.addEventListener("pointerdown", () => { window.atPress = snap(); }, { capture: true, once: true });
          return { free, n: mapExitsOf(E).length };
        }, [M.a, M.floor]);
        await dm.click("#mapExitAdd"); const L = await prep(); await toasts(); await clickCell(L.free[0], L.free[1]); await dm.waitForTimeout(200);
        const L2 = await dm.evaluate(a => { const E = mapExitsOf(Store.get(Portal.linkedTrackerId()).maps.find(m => m.id === a)), el = document.activeElement, r = el.getBoundingClientRect();
          return Object.assign(exitSnap(), { n: E.length, last: E[E.length - 1], at: window.atPress, name: el.dataset ? el.dataset.exitName || "" : "", all: el.tagName === "INPUT" && el.selectionStart === 0 && el.selectionEnd === el.value.length && el.value.length > 0, inView: r.top >= 0 && r.bottom <= innerHeight && r.height > 0 }); }, M.a), Lt = await toasts();
        check("review4: a mouse click adds the exit while the Linked maps box is out of view, and nothing scrolls", !!L2.at && L2.at.boxOut && L2.n === L.n + 1 && L2.last.x === L.free[0] && L2.last.y === L.free[1] && L2.tops === L2.at.tops && Math.abs(L2.cvTop - L2.at.cvTop) <= 4 && Math.abs(L2.boxTop - L2.at.boxTop) <= 4 && L2.boxOut, j([L, L2]));
        check("review4: with a mouse its name box still takes the focus with the name selected, ready to type over", L2.name === L2.last.id && L2.all, j(L2));
        check("review4: and the message says the exit was added and where to name it", new RegExp("^" + L2.last.name + " added\\. Name it in Linked maps\\.").test(Lt), Lt);
        /* the keyboard is unchanged: the name box is focused and scrolled into view */
        await dm.click("#mapExitAdd"); await dm.keyboard.press("ArrowRight"); const K = await prep();
        await dm.evaluate(q => { MAPEXIT.mode.cur = { x: q[0], y: q[1] }; }, K.free); await dm.keyboard.press("Enter"); await dm.waitForTimeout(200);
        const K2 = await dm.evaluate(a => { const E = mapExitsOf(Store.get(Portal.linkedTrackerId()).maps.find(m => m.id === a)), el = document.activeElement, r = el.getBoundingClientRect();
          return Object.assign(exitSnap(), { n: E.length, last: E[E.length - 1], name: el.dataset ? el.dataset.exitName || "" : "", all: el.tagName === "INPUT" && el.selectionStart === 0 && el.selectionEnd === el.value.length && el.value.length > 0, inView: r.top >= 0 && r.bottom <= innerHeight && r.height > 0 }); }, M.a);
        check("review4: an exit placed with the keyboard still gets its name box focused and scrolled into view", K2.n === K.n + 1 && K2.last.x === K.free[0] && K2.last.y === K.free[1] && K2.name === K2.last.id && K2.all && K2.inView, j([K, K2]));
      }
      await dm.waitForTimeout(900);
    });

    // ---- a phone with a touch screen: a tap on the map that moves an exit doesn't jump the page off the map
    await section("phone", async () => {
      const pc = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: "block" }), ph = await pc.newPage(); watch(ph, "phone");
      await signUp(ph, "Moe", "moe@example.com"); await ph.waitForSelector("#dmForm");
      await ph.fill("#dCamp", "Pocket"); await ph.click("#dmForm button[type=submit]");
      await ph.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 }); await ph.waitForTimeout(1500);
      const P = await ph.evaluate(() => { const c = Store.get(Portal.linkedTrackerId()); location.hash = "map"; $("#mapName").value = "Pocket halls"; $("#mapSeed").value = "EXITS1"; renderMap(); selectMapCampaign(c.id); mapMode("build"); $("#mapSave").click(); mapFloorsUi(); return { add: !!$("#mapExitAdd"), touch: navigator.maxTouchPoints > 0 }; });
      await ph.waitForTimeout(400);
      /* bring the map into view, pick a floor square that is really under the finger, and say where everything is scrolled */
      const aim = skip => ph.evaluate(skip => {
        const cv = $("#mapCanvas"), d = currentMap; cv.scrollIntoView({ block: "center" }); const r = cv.getBoundingClientRect(), c = Store.get(Portal.linkedTrackerId()), E = mapEntryFor(c, d);
        let pick = null;
        for (let y = 0; y < d.H && !pick; y++) for (let x = 0; x < d.W && !pick; x++) {
          if (!(d.grid[y * d.W + x] > 0) || mapExitNo(E, d, x, y, skip || "") || mapExitsOf(E).some(e => e.x === x && e.y === y)) continue;
          const px = r.left + (x + .5) * CS / (d.W * CS) * r.width, py = r.top + (TOP + (y + .5) * CS) / (d.H * CS + TOP) * r.height, el = px > 4 && py > 4 && px < innerWidth - 4 && py < innerHeight - 4 ? document.elementFromPoint(px, py) : null;
          if (el && (el.id === "mapCanvas" || el.id === "mapOverlay")) pick = { x, y, px, py };
        }
        window.scrollers = []; for (let el = $("#mapFloors"); el; el = el.parentElement) scrollers.push(el);
        const b = $("#mapFloors").getBoundingClientRect();
        return { pick, tops: [...scrollers.map(el => el.scrollTop)].join() + "|" + Math.round(cv.getBoundingClientRect().top), boxOut: b.top > innerHeight || b.top < -100 /* the box's buttons are off the screen (its last lines may show above the map) */, focus: document.activeElement && document.activeElement.id };
      }, skip);
      const after = () => ph.evaluate(() => { const c = Store.get(Portal.linkedTrackerId()), E = mapEntryFor(c, currentMap), cv = $("#mapCanvas").getBoundingClientRect(), el = document.activeElement; return { exits: mapExitsOf(E).map(e => [e.id, e.x, e.y]), tops: [...scrollers.map(s => s.scrollTop)].join() + "|" + Math.round(cv.top), mapIn: cv.bottom > 0 && cv.top < innerHeight, mode: !!MAPEXIT.mode, focus: el ? (el.id || "") + "|" + (el.dataset.exitMove || "") + "|" + (el.dataset.exitName || "") : "" }; });
      await ph.tap("#mapExitAdd"); await ph.waitForTimeout(100);
      const a0 = await aim(""); await ph.touchscreen.tap(a0.pick.px, a0.pick.py); await ph.waitForTimeout(300);
      const a1 = await after();
      const aSay = await ph.evaluate(() => { const t = $("#toast"); return { text: t.textContent, role: t.getAttribute("role"), kb: document.activeElement.tagName }; });
      check("phone: a tap on the map adds the exit on the tapped square", P.add && P.touch && a0.focus === "mapExitCancel" && a0.boxOut && a1.exits.length === 1 && a1.exits[0][1] === a0.pick.x && a1.exits[0][2] === a0.pick.y && !a1.mode, j([a0, a1]));
      check("phone: after that tap the map stays where it was on the screen", Math.abs(+a1.tops.split("|")[1] - +a0.tops.split("|")[1]) <= 4 && a1.mapIn, j([a0.tops, a1.tops]));
      check("phone: and the name box is not focused (no on-screen keyboard); the focus waits on the new exit's Move button", aSay.kb !== "INPUT" && a1.focus.split("|")[2] === "" && a1.focus.split("|")[1] === a1.exits[0][0], j([a1.focus, aSay]));
      check("phone: the status message says the exit was added and can be named in Linked maps", aSay.role === "status" && /^Exit 1 added\. Name it in Linked maps\./.test(aSay.text), j(aSay));
      const id = a1.exits[0][0];
      await ph.evaluate(() => document.activeElement && document.activeElement.blur());
      await ph.tap(`#mapFloors [data-exit-move="${id}"]`); await ph.waitForTimeout(100);
      const m0 = await aim(id); await ph.touchscreen.tap(m0.pick.px, m0.pick.py); await ph.waitForTimeout(300);
      const m1 = await after();
      check("phone: a tap on the map moves the exit", m0.focus === "mapExitCancel" && m0.boxOut && m1.exits.length === 1 && m1.exits[0][1] === m0.pick.x && m1.exits[0][2] === m0.pick.y && !m1.mode, j([m0, m1]));
      check("phone: and the map stays where it was on the screen: nothing scrolls to the Linked maps box (the focus still goes to the exit's Move button)", Math.abs(+m1.tops.split("|")[1] - +m0.tops.split("|")[1]) <= 4 && m1.mapIn && m1.focus.split("|")[1] === id, j([m0.tops, m1.tops, m1.focus]));
      // the hold keeps the map in place for a moment after a tap; the DM's own scroll in that moment is not undone
      await ph.evaluate(() => document.activeElement && document.activeElement.blur());
      await ph.tap("#mapExitAdd"); await ph.waitForTimeout(100);
      const s0 = await aim(""); await ph.touchscreen.tap(s0.pick.px, s0.pick.py);
      const sy1 = await ph.evaluate(() => { window.dispatchEvent(new Event("touchstart")); scrollBy(0, -90); return scrollY; });
      await ph.waitForTimeout(500);
      const sy2 = await ph.evaluate(() => ({ y: scrollY, n: mapExitsOf(mapEntryFor(Store.get(Portal.linkedTrackerId()), currentMap)).length }));
      check("phone: a scroll of the DM's own right after a tap places an exit is not undone", sy2.n === 2 && Math.abs(sy2.y - sy1) <= 2, j([sy1, sy2]));
      await pc.close();
    });

    check("no page errors", errs.length === 0, errs.join(" | "));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} FAILED` : "\nAll map exit checks passed"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

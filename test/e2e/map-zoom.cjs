// Zoom on the DM's Dungeon Map (2026-12-22): Ctrl + wheel, pinch, zooming out to the whole map, Fit, the readout,
// keys, and that fog, tokens, clicks and the TV are right at every zoom.
// Run with:  npm run test:mapzoom
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public"), PORT = 8874;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const j = v => JSON.stringify(v);
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
/* everything a check wants to know about the map on screen */
const st = p => p.evaluate(() => {
  const cv = $("#mapCanvas").getBoundingClientRect(), ov = $("#mapOverlay").getBoundingClientRect(), w = $("#mapWrap").getBoundingClientRect(), val = $("#mapZoomVal"), tools = $(".map-tools").getBoundingClientRect();
  const box = r => ({ l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
  return { z: MAPUI.zoom, fit: mapZoomFit(), rel: Math.round(MAPUI.zoom / mapZoomFit() * 100) + "%" /* the readout: against the whole-map fit */, cv: box(cv), ov: box(ov), wrap: box(w), tools: box(tools), val: val ? val.textContent : null, live: val ? val.getAttribute("aria-live") : null,
    out: $("#mapZoomOut").disabled, in: $("#mapZoomIn").disabled, px: $("#mapCanvas").width, pageW: document.documentElement.scrollWidth, vw: innerWidth, vh: innerHeight, sx: Math.round(scrollX) };
});
const cellAt = (p, x, y) => p.evaluate(([x, y]) => { const c = canvasCell({ clientX: x, clientY: y }); return c && { x: c.x, y: c.y, fx: c.fx, fy: c.fy }; }, [x, y]);
/* the middle of a map square on screen; brings it into view first */
const cellPt = (p, x, y) => p.evaluate(([x, y]) => {
  const cv = $("#mapCanvas"), d = currentMap, w = $("#mapWrap"), fx = (x + .5) * CS / (d.W * CS), fy = (TOP + (y + .5) * CS) / (d.H * CS + TOP);
  const r0 = cv.getBoundingClientRect(), wr = w.getBoundingClientRect(); w.scrollLeft += r0.left + fx * r0.width - (wr.left + wr.width / 2); w.scrollTop += r0.top + fy * r0.height - (wr.top + wr.height / 2);
  let r = cv.getBoundingClientRect(), py = r.top + fy * r.height;
  if (py < 140 || py > innerHeight - 20) { const sc = [...document.querySelectorAll("#view-map .layout")].find(el => el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY)); if (sc) sc.scrollTop += py - innerHeight / 2; else scrollBy(0, py - innerHeight / 2); r = cv.getBoundingClientRect(); }
  return [r.left + fx * r.width, r.top + fy * r.height];
}, [x, y]);
const settle = p => p.waitForTimeout(380);

(async () => {
  await new Promise(r => server.listen(PORT, r));
  const URL = `http://localhost:${PORT}/`;
  const browser = await chromium.launch();
  try {
    // ================= a laptop =================
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 600 }, serviceWorkers: "block" });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto(URL + "#map"); await p.waitForFunction(() => typeof mapMode === "function" && !!currentMap); await p.waitForTimeout(600);
    await p.evaluate(() => { const k = blankCampaign("Zoomers"); Store.save(k); renderCampList(); $("#mapCampaign").innerHTML = `<option value="${k.id}">Zoomers</option>`; $("#mapCampaign").value = k.id; $("#mapSeed").value = "ZOOM1"; renderMap(); $("#mapSave").click(); });
    await p.waitForTimeout(700);

    // ---- Build: the row
    const b0 = await st(p);
    check("the zoom row has a readout, announced politely; 100% means the whole map, so a tall map as wide as its area reads more", b0.z === 1 && b0.fit < .95 && b0.val === b0.rel && b0.val !== "100%" && b0.live === "polite", j(b0));
    const sizes = await p.evaluate(() => ["#mapZoomOut", "#mapZoomIn", "#mapFit"].map(s => { const r = $(s).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
    check("−, + and Fit are at least 36 px", sizes.every(s => s[0] >= 36 && s[1] >= 36), j(sizes));
    const titles = await p.evaluate(() => ["#mapZoomOut", "#mapZoomIn"].map(s => $(s).title + "|" + $(s).getAttribute("aria-label")));
    check("their titles mention Ctrl + wheel and pinch, and they keep their names", titles.every(t => /Ctrl/.test(t) && /pinch/i.test(t)) && /Zoom out/.test(titles[0]) && /Zoom in/.test(titles[1]), j(titles));
    check("the hint mentions Ctrl + wheel or pinch", /Ctrl/.test(await p.textContent("#mapToolsHint")) && /[Pp]inch/.test(await p.textContent("#mapToolsHint")));

    // ---- Build: the wheel
    const mid = async () => { const s = await st(p); await p.evaluate(() => $("#mapCanvas").scrollIntoView({ block: "center" })); const s2 = await st(p); return [Math.max(s2.wrap.l + 40, Math.min(s2.wrap.l + s2.wrap.w - 40, s2.cv.l + s2.cv.w * .3)), Math.max(s2.tools.t + s2.tools.h + 30, Math.min(s2.vh - 30, s2.cv.t + s2.cv.h * .4))]; };
    let [mx, my] = await mid(); await p.mouse.move(mx, my);
    const y0 = await p.evaluate(() => Math.round(scrollY)); await p.mouse.wheel(0, 120); await p.waitForTimeout(250);
    const w1 = await st(p), y1 = await p.evaluate(() => Math.round(scrollY));
    check("a plain wheel over the map doesn't zoom: it scrolls as before", w1.z === 1 && y1 !== y0, j([w1.z, y0, y1]));
    [mx, my] = await mid(); await p.mouse.move(mx, my);
    const c0 = await cellAt(p, mx, my);
    await p.keyboard.down("Control"); await p.mouse.wheel(0, -240); await p.waitForTimeout(60);
    const c1 = await cellAt(p, mx, my), w2 = await st(p);
    await p.mouse.wheel(0, -200); await p.keyboard.up("Control"); await settle(p);
    const c2 = await cellAt(p, mx, my), w3 = await st(p);
    check("Ctrl + wheel up zooms in, without stopping at the button steps", w2.z > 1.05 && w3.z > w2.z && w3.z < 3 && ![1, 1.5, 2, 3].includes(w3.z), j([w2.z, w3.z]));
    check("it zooms toward the pointer: the square under the pointer stays under it", !!c0 && !!c1 && !!c2 && Math.abs(c1.fx - c0.fx) < .012 && Math.abs(c1.fy - c0.fy) < .012 && Math.abs(c2.fx - c0.fx) < .012 && Math.abs(c2.fy - c0.fy) < .012, j([c0, c1, c2]));
    check("the readout follows, and the map is drawn again at the new size (sharp)", w3.val === w3.rel && w3.px >= w3.cv.w * .95, j(w3));
    check("the overlay stays exactly over the map", j(w3.cv) === j(w3.ov), j([w3.cv, w3.ov]));
    check("zooming in doesn't make the page scroll sideways", w3.pageW <= w3.vw + 1 && w3.sx === 0, j(w3));
    const dprevented = await p.evaluate(() => { const a = new WheelEvent("wheel", { deltaY: -50, ctrlKey: true, bubbles: true, cancelable: true }), b = new WheelEvent("wheel", { deltaY: -50, bubbles: true, cancelable: true }); $("#mapCanvas").dispatchEvent(a); $("#mapCanvas").dispatchEvent(b); return [a.defaultPrevented, b.defaultPrevented]; });
    check("only the zooming wheel is taken from the browser", dprevented[0] === true && dprevented[1] === false, j(dprevented));
    await p.keyboard.down("Control"); for (let i = 0; i < 12; i++) await p.mouse.wheel(0, -400); await p.keyboard.up("Control"); await settle(p);
    const top = await st(p);
    check("zooming in stops at three times the area's width, where + is switched off", top.z === 3 && top.val === top.rel && top.in === true && top.out === false, j(top));
    check("at 300% the zoom row is still in view under the header", top.tools.t >= 0 && top.tools.t + top.tools.h <= top.vh && top.tools.t < 200, j(top.tools));
    await p.evaluate(() => scrollBy(0, 500)); await p.waitForTimeout(150);
    const stuck = await p.evaluate(() => { const t = $(".map-tools").getBoundingClientRect(), h = document.querySelector("header").getBoundingClientRect(), el = document.elementFromPoint(t.left + 20, t.top + t.height / 2); return { t: Math.round(t.top), hb: Math.round(h.bottom), y: Math.round(scrollY), on: !!el && !!el.closest(".map-tools") }; });
    check("Build: the zoom row stays in view (under the header) while the zoomed map scrolls", stuck.y > 200 && stuck.t >= stuck.hb - 2 && stuck.t < stuck.hb + 30 && stuck.on, j(stuck));

    // ---- a click on a known square at 300%
    const room = await p.evaluate(() => { const o = currentMap.rooms[Math.min(2, currentMap.rooms.length - 1)]; return { num: o.num, cx: o.cx, cy: o.cy }; });
    const hit = async () => { const [x, y] = await cellPt(p, room.cx, room.cy); await p.mouse.move(x, y); await p.waitForTimeout(80); const c = await cellAt(p, x, y); await p.mouse.click(x, y); await p.waitForTimeout(120); return { c, hover: await p.evaluate(() => MAPUI.hover) }; };
    const h3 = await hit();
    check("at 300% a click on a room's square hits that square (its key entry lights up)", !!h3.c && h3.c.x === room.cx && h3.c.y === room.cy && h3.hover === room.num, j([room, h3]));
    // drag to pan still works when zoomed in
    const pan0 = await p.evaluate(() => $("#mapWrap").scrollLeft); const [dx, dy] = await cellPt(p, room.cx, room.cy);
    await p.mouse.move(dx, dy); await p.mouse.down(); await p.mouse.move(dx - 120, dy, { steps: 4 }); await p.mouse.up();
    const pan1 = await p.evaluate(() => $("#mapWrap").scrollLeft);
    check("drag to pan still works when zoomed in", Math.abs(pan1 - pan0) > 60, j([pan0, pan1]));

    // ---- zoom out to the whole map, the ends, Fit, the steps
    [mx, my] = await mid(); await p.mouse.move(mx, my);
    await p.keyboard.down("Control"); for (let i = 0; i < 14; i++) await p.mouse.wheel(0, 400); await p.keyboard.up("Control"); await settle(p);
    const low = await st(p), hdr = await p.evaluate(() => document.querySelector("header").offsetHeight); /* the room under the header and the zoom row */
    check("a map taller than the screen can be zoomed out below 100% until all of it fits, and no further", low.z < 1 && low.z >= .25 && low.cv.h <= low.vh - hdr - low.tools.h && low.cv.h > (low.vh - hdr - low.tools.h) * .8 && low.out === true && low.in === false, j([low, hdr]));
    check("zoomed out, the map sits in the middle of its area", Math.abs((low.cv.l + low.cv.w / 2) - (low.wrap.l + low.wrap.w / 2)) <= 4, j(low));
    check("and it is still drawn sharp and the overlay still fits", low.px >= low.cv.w * .95 && j(low.cv) === j(low.ov), j(low));
    const hLow = await hit();
    check("zoomed all the way out a click on a room's square still hits that square", !!hLow.c && hLow.c.x === room.cx && hLow.c.y === room.cy && hLow.hover === room.num, j([room, hLow]));
    const seq = [low.z]; for (let i = 0; i < 9; i++) { await p.click("#mapZoomIn", { force: true }).catch(() => {}); seq.push(await p.evaluate(() => MAPUI.zoom)); }
    const want = [...[1, 1.25, 1.5, 2, 3, 4, 6, 8].map(s => low.z * s).filter(z => z < 3 - .004), 3], near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
    const fitPlus = await p.evaluate(() => { mapZoomTo(mapZoomFit()); const a = $("#mapZoomVal").textContent, off = $("#mapZoomOut").disabled; $("#mapZoomIn").click(); const b = $("#mapZoomVal").textContent; mapZoomTo(MAP_ZOOM_MAX); return [a, off, b]; });
    check("Fit reads 100% with − switched off, and one + from there reads 125% (the same step as on the players' screen)", j(fitPlus) === j(["100%", true, "125%"]), j(fitPlus));
    check("+ steps up through 125, 150, 200, 300, 400, 600 and 800% of the whole map, as far as the sharpest zoom allows", near(seq.slice(0, want.length), want) && seq[seq.length - 1] === 3, j([seq, want]));
    const dn = []; for (let i = 0; i < 9; i++) { await p.click("#mapZoomOut", { force: true }).catch(() => {}); dn.push(await p.evaluate(() => MAPUI.zoom)); }
    check("− steps back down to the whole map", near(dn.slice(0, want.length - 1), want.slice(0, -1).reverse()) && dn[dn.length - 1] === low.z, j([dn, want]));
    await p.evaluate(() => { mapZoom(3); scrollBy(0, 900); }); await p.waitForTimeout(100); await p.click("#mapFit"); await settle(p);
    const fit = await st(p);
    check("Fit shows the whole map, its height included", Math.abs(fit.z - low.z) < .001 && fit.val === "100%" && fit.out === true, j(fit));
    check("and brings it into view under the zoom row, even from far down a zoomed map", fit.cv.t >= fit.tools.t + fit.tools.h - 1 && fit.cv.t + fit.cv.h <= fit.vh + 1, j(fit));
    /* a short window, so the whole map needs less than 50% */
    await p.setViewportSize({ width: 1280, height: 380 }); await p.waitForTimeout(200); await p.evaluate(() => mapZoom(.5)); await settle(p);
    const z5 = await st(p), h5 = await hit();
    check("at half the area's width a click on a room's square hits that square", z5.z === .5 && z5.val === z5.rel && !!h5.c && h5.c.x === room.cx && h5.c.y === room.cy && h5.hover === room.num, j([z5.z, h5]));
    await p.setViewportSize({ width: 1280, height: 600 }); await p.waitForTimeout(200);

    // ---- keys
    await p.evaluate(() => { mapZoom(1); $("#mapWrap").focus(); });
    await p.keyboard.press("+"); const k1 = await p.evaluate(() => MAPUI.zoom); await p.keyboard.press("-"); await p.keyboard.press("-"); const k2 = await p.evaluate(() => MAPUI.zoom);
    await p.keyboard.press("0"); const k3 = await p.evaluate(() => MAPUI.zoom);
    check("with the focus on the map area, + and − zoom and 0 fits", k1 > 1.01 && k1 < 1.5 && k2 < 1 && Math.abs(k3 - low.z) < .001, j([k1, k2, k3])); /* + from the area's width goes to the next stop above it (a multiple of the fit) */
    await p.evaluate(() => { mapZoom(1); $("#mapName").focus(); }); await p.keyboard.type("+-0"); const k4 = await p.evaluate(() => [MAPUI.zoom, $("#mapName").value]);
    check("typing + − 0 in a field types, and doesn't zoom", k4[0] === 1 && k4[1].includes("+-0"), j(k4));
    await p.evaluate(() => { $("#mapName").value = $("#mapName").value.replace("+-0", ""); document.activeElement.blur(); });
    await p.keyboard.press("+"); check("and with the focus elsewhere on the page the keys do nothing", await p.evaluate(() => MAPUI.zoom) === 1);

    // ---- Run: the area, Fit, fog and tokens at other zooms, the TV
    const obs = await ctx.newPage(); await obs.goto(URL + "observer-404");
    await obs.evaluate(() => { window.__msgs = []; new BroadcastChannel("dmforge.map").onmessage = e => window.__msgs.push({ t: e.data.t, size: e.data.blob ? e.data.blob.size : 0, keys: Object.keys(e.data).sort().join() }); });
    const [tv] = await Promise.all([ctx.waitForEvent("page"), p.evaluate(() => mapMode("run")).then(() => p.click("#hostStart"))]);
    await tv.waitForSelector("#tv"); await tv.waitForFunction(() => window.tvRect, null, { timeout: 8000 }).catch(() => {});
    await p.bringToFront(); await p.waitForTimeout(400);
    const frames = () => obs.evaluate(() => window.__msgs.filter(m => m.t === "frame"));
    const act = async fn => { const n = (await frames()).length; await fn(); await obs.waitForFunction(n => window.__msgs.filter(m => m.t === "frame").length > n, n, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(80); return (await frames()).slice(-1)[0]; };
    const r1 = await st(p);
    check("Run: at 100% this map is taller than its area (so it needs zooming out to see whole)", r1.z === 1 && r1.cv.h > r1.wrap.h, j(r1));
    await p.click("#mapFit"); await settle(p);
    const rf = await st(p);
    check("Run: Fit shows the whole map inside its area, centred, with nothing to scroll", rf.z < 1 && rf.cv.t >= rf.wrap.t && rf.cv.t + rf.cv.h <= rf.wrap.t + rf.wrap.h + 1 && rf.cv.l >= rf.wrap.l && rf.cv.l + rf.cv.w <= rf.wrap.l + rf.wrap.w + 1 && Math.abs((rf.cv.l + rf.cv.w / 2) - (rf.wrap.l + rf.wrap.w / 2)) <= 4 && Math.abs((rf.cv.t + rf.cv.h / 2) - (rf.wrap.t + rf.wrap.h / 2)) <= 4 && rf.out === true, j(rf));
    check("Run: the page doesn't scroll sideways", rf.pageW <= rf.vw + 1, j(rf));
    // the TV doesn't follow the DM's zoom
    const fA = await act(() => p.click("#fogAll"));
    await act(() => p.click("#fogNone"));
    const nBefore = (await obs.evaluate(() => window.__msgs.length));
    await p.evaluate(() => mapZoom(3)); await settle(p);
    await p.keyboard.down("Control"); const s3 = await st(p); await p.mouse.move(s3.wrap.l + s3.wrap.w / 2, s3.wrap.t + s3.wrap.h / 2); await p.mouse.wheel(0, 200); await p.keyboard.up("Control"); await settle(p); await p.waitForTimeout(500);
    const nAfter = (await obs.evaluate(() => window.__msgs.length));
    check("zooming sends nothing to the TV", nAfter === nBefore && (await p.evaluate(() => MAPUI.zoom)) > 1.5, j([nBefore, nAfter]));
    await p.evaluate(() => mapZoom(3)); await settle(p);
    const fB = await act(() => p.click("#fogAll")); await act(() => p.click("#fogNone"));
    check("the TV picture is the same at 100% and 300% (it is made from the map, not from the DM's screen)", !!fA && !!fB && fA.size > 1000 && fA.size === fB.size && (await obs.evaluate(() => window.__msgs.every(m => ["frame", "ping", "bye"].includes(m.t) && m.keys.split(",").every(k => ["t", "blob", "x", "y"].includes(k))))), j([fA, fB]));
    // fog at 300% and zoomed out
    const fogAt = (x, y) => p.evaluate(([x, y]) => HOST.fog[y * currentMap.W + x], [x, y]);
    const floor = await p.evaluate(() => { const d = currentMap, out = []; for (let y = 2; y < d.H - 2 && out.length < 40; y++) for (let x = 2; x < d.W - 2 && out.length < 40; x++) if (d.grid[y * d.W + x] > 0 && d.grid[y * d.W + x + 1] > 0) out.push([x, y]); return out; });
    await p.click("label.opt:has(input[name=fogTool][value=brush])"); await p.click("label.opt:has(input[name=fogVal][value=reveal])"); await p.evaluate(() => { $("#fogSize").value = "1"; });
    const A = floor[3], B = floor[25];
    let [fx, fy] = await cellPt(p, A[0], A[1]); await p.mouse.click(fx, fy); await p.waitForTimeout(150);
    check("at 300% the fog brush reveals the square that was pressed", (await fogAt(A[0], A[1])) === 1, j([A, await cellAt(p, fx, fy)]));
    await p.click("#mapFit"); await settle(p);
    [fx, fy] = await cellPt(p, B[0], B[1]); await p.mouse.click(fx, fy); await p.waitForTimeout(150);
    check("zoomed out to the whole map the fog brush reveals the square that was pressed", (await fogAt(B[0], B[1])) === 1, j([B, await cellAt(p, fx, fy)]));
    // a token dragged at 200%
    await p.evaluate(() => { mapZoom(2); tokAdd("Goblin", "foe"); }); await settle(p);
    await p.click("label.opt:has(input[name=fogTool][value=token])");
    const tk = await p.evaluate(() => { const t = HOST.tokens[HOST.tokens.length - 1], d = currentMap; const to = [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [0, 2]].map(v => [t.x + v[0], t.y + v[1]]).find(q => d.grid[q[1] * d.W + q[0]] > 0 && !HOST.tokens.some(o => o.x === q[0] && o.y === q[1])); return { id: t.id, x: t.x, y: t.y, to }; });
    const [t1x, t1y] = await cellPt(p, tk.x, tk.y); await p.mouse.move(t1x, t1y); await p.mouse.down(); const [t2x, t2y] = await p.evaluate(([a, b, to, x, y]) => { const r = $("#mapCanvas").getBoundingClientRect(), d = currentMap, k = r.width / (d.W * CS); return [a + (to[0] - x) * CS * k, b + (to[1] - y) * CS * k]; }, [t1x, t1y, tk.to, tk.x, tk.y]);
    await p.mouse.move((t1x + t2x) / 2, (t1y + t2y) / 2, { steps: 3 }); await p.mouse.move(t2x, t2y, { steps: 3 }); await p.mouse.up(); await p.waitForTimeout(150);
    const tk2 = await p.evaluate(id => { const t = HOST.tokens.find(o => o.id === id); return [t.x, t.y]; }, tk.id);
    check("at 200% a dragged token lands on the square it was dropped on", !!tk.to && j(tk2) === j(tk.to), j([tk, tk2]));
    // the zoom follows the room there is: after Fit in a short window, a taller window never leaves the map smaller than the whole map
    await p.evaluate(() => { liveToolSet && 0; }); await p.setViewportSize({ width: 1280, height: 380 }); await p.waitForTimeout(300); await p.click("#mapFit"); await settle(p);
    const small = await st(p); await p.setViewportSize({ width: 1280, height: 760 }); await p.waitForTimeout(600);
    const grown = await p.evaluate(() => ({ z: MAPUI.zoom, fit: mapZoomFit(), val: $("#mapZoomVal").textContent, out: $("#mapZoomOut").disabled }));
    check("when the window grows, a map zoomed out to fit is not left smaller than the whole map (and − never zooms in)", small.z < grown.fit - .05 && Math.abs(grown.z - grown.fit) < .005 && grown.val === "100%" && grown.out, j([small.z, grown]));
    // the readout is against the fit, so it follows the window even when the zoom itself does not change
    await p.evaluate(() => mapZoom(1)); await settle(p); const rA = await st(p);
    await p.setViewportSize({ width: 1280, height: 420 }); await p.waitForTimeout(600); const rB = await st(p);
    check("the readout follows a window resize: the same zoom reads more when less of the map fits", rA.z === 1 && rB.z === 1 && rB.fit < rA.fit - .05 && rA.val === rA.rel && rB.val === rB.rel && rA.val !== rB.val, j([rA.val, rA.fit, rB.val, rB.fit]));
    await p.setViewportSize({ width: 1280, height: 600 }); await p.waitForTimeout(400);
    // a draw while the map tab is hidden must not throw the zoom away (there is no map area to fit to)
    await p.click("#mapFit"); await settle(p); const hz0 = await p.evaluate(() => MAPUI.zoom);
    await p.evaluate(() => { location.hash = "spells"; }); await p.waitForTimeout(300); await p.setViewportSize({ width: 1280, height: 640 }); await p.waitForTimeout(300);
    const hid = await p.evaluate(() => { const w = $("#mapWrap").clientWidth; drawMapDM(); return w; });
    await p.setViewportSize({ width: 1280, height: 600 }); await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = "map"; mapShowBuild(); }); await p.waitForTimeout(400);
    const hz1 = await p.evaluate(() => { mapMode("build"); drawMapDM(); return { z: MAPUI.zoom, fit: mapZoomFit(), w: $("#mapWrap").clientWidth }; });
    check("a draw while the map tab is hidden leaves the zoom alone: back on the tab the map is still fitted", hid === 0 && hz0 < .95 && hz1.w > 0 && Math.abs(hz1.z - hz0) < .01, j([hid, hz0, hz1]));
    // Build: the fit moves with the header's height (it goes slim when the page scrolls); the readout follows by itself
    await p.evaluate(() => { mapMode("build"); scrollTo(0, 0); }); await p.waitForTimeout(500);
    const ob0 = await p.evaluate(() => { const r = $("#mapCanvas").getBoundingClientRect(); mapZoomTo(mapZoomFit(), { x: r.left + r.width / 2, y: r.top + r.height / 2 }); return { z: MAPUI.zoom, fit: mapZoomFit(), val: $("#mapZoomVal").textContent, hdr: document.querySelector("header").offsetHeight }; });
    await p.evaluate(() => scrollBy(0, 400)); await p.waitForTimeout(700);
    const ob1 = await p.evaluate(() => ({ z: MAPUI.zoom, fit: mapZoomFit(), val: $("#mapZoomVal").textContent, out: $("#mapZoomOut").disabled, hdr: document.querySelector("header").offsetHeight }));
    await p.click("#mapFit"); await settle(p); const ob2 = await st(p);
    check("Build: when the header goes slim the readout follows the bigger fit by itself (under 100%, − still off), and Fit reads 100% again", ob0.val === "100%" && ob1.hdr < ob0.hdr - 20 && ob1.z === ob0.z && ob1.fit > ob0.fit + .02 && ob1.val === Math.round(ob1.z / ob1.fit * 100) + "%" && parseInt(ob1.val) < 100 && ob1.out === true && ob2.val === "100%" && ob2.out === true, j([ob0, ob1, ob2.val, ob2.out]));
    check("the zoom is not saved anywhere", await p.evaluate(() => { for (const s of [localStorage, sessionStorage]) for (let i = 0; i < s.length; i++) if (/zoom/i.test(s.key(i)) || /"zoom"/.test(s.getItem(s.key(i)) || "")) return false; return true; }));
    check("no page errors on the laptop", errs.length === 0, errs.join(" | "));
    await ctx.close();

    // ================= a phone, with fingers =================
    const pctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
    await pctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const q = await pctx.newPage(), perrs = []; q.on("pageerror", e => perrs.push(e.message));
    await q.goto(URL + "#map"); await q.waitForFunction(() => typeof mapMode === "function" && !!currentMap); await q.waitForTimeout(600);
    await q.evaluate(() => { const k = blankCampaign("Pocket"); Store.save(k); renderCampList(); $("#mapCampaign").innerHTML = `<option value="${k.id}">Pocket</option>`; $("#mapCampaign").value = k.id; $("#mapSeed").value = "ZOOM1"; renderMap(); $("#mapSave").click(); mapMode("build"); });
    await q.waitForTimeout(700);
    const cdp = await pctx.newCDPSession(q);
    const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map((t, i) => ({ x: Math.round(t[0]), y: Math.round(t[1]), id: i })) });
    /* two fingers that start `from` px apart around (cx, cy) and end `to` px apart */
    const pinch = async (cx, cy, from, to) => {
      await touch("touchStart", [[cx - from / 2, cy]]); await q.waitForTimeout(30);
      await touch("touchStart", [[cx - from / 2, cy], [cx + from / 2, cy]]); await q.waitForTimeout(30);
      for (let i = 1; i <= 6; i++) { const d = from + (to - from) * i / 6; await touch("touchMove", [[cx - d / 2, cy], [cx + d / 2, cy]]); await q.waitForTimeout(25); }
      await touch("touchEnd", [[cx - to / 2, cy]]); await q.waitForTimeout(20); await touch("touchEnd", []); await settle(q);
    };
    const psizes = await q.evaluate(() => ["#mapZoomOut", "#mapZoomIn", "#mapFit"].map(s => { const r = $(s).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
    check("phone: −, + and Fit are at least 44 px", psizes.every(s => s[0] >= 44 && s[1] >= 44), j(psizes));
    await q.evaluate(() => $("#mapCanvas").scrollIntoView({ block: "center" })); await q.waitForTimeout(100);
    const q0 = await st(q), pcx = q0.cv.l + q0.cv.w * .45, pcy = q0.cv.t + q0.cv.h * .5, pc0 = await cellAt(q, pcx, pcy);
    await pinch(pcx, pcy, 80, 200);
    const q1 = await st(q), pc1 = await cellAt(q, pcx, pcy);
    check("phone, Build: two fingers moving apart zoom in", q1.z > 1.8 && q1.z <= 3 && q1.val === q1.rel, j([q0.z, q1]));
    check("phone: the pinch zooms toward the point between the fingers", !!pc0 && !!pc1 && Math.abs(pc1.fx - pc0.fx) < .02 && Math.abs(pc1.fy - pc0.fy) < .02, j([pc0, pc1]));
    check("phone: zoomed in, the page still doesn't scroll sideways, and the map is drawn sharp again", q1.pageW <= q1.vw + 1 && q1.sx === 0 && q1.px >= q1.cv.w * .95, j(q1));
    await pinch(pcx, pcy, 220, 60);
    const q2 = await st(q);
    check("phone: two fingers moving together zoom out again", q2.z < q1.z * .5, j([q1.z, q2.z]));
    await q.evaluate(() => { mapZoom(2); $("#mapCanvas").scrollIntoView({ block: "start" }); scrollBy(0, 400); }); await q.waitForTimeout(700);
    const prow = await q.evaluate(() => { const b = $("#mapZoomIn").getBoundingClientRect(), el = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2), cv = $("#mapCanvas").getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), on: el === $("#mapZoomIn"), cvTop: Math.round(cv.top), y: Math.round(scrollY) }; });
    check("phone, Build: scrolled down a zoomed map, the zoom buttons are still in view and not under the header", prow.cvTop < 0 && prow.t >= 0 && prow.b < 200 && prow.on, j(prow));
    await q.evaluate(() => mapZoom(1));

    // Run on a phone: a pinch paints no fog, one finger still does
    await q.evaluate(() => mapMode("run")); await q.waitForTimeout(500);
    await q.tap("label.opt:has(input[name=fogTool][value=brush])"); await q.tap("label.opt:has(input[name=fogVal][value=reveal])");
    await q.evaluate(() => { const l = document.querySelector("#view-map .layout"); $("#mapCanvas").scrollIntoView({ block: "center" }); void l; }); await q.waitForTimeout(150);
    const sum = () => q.evaluate(() => [HOST.fog.reduce((a, b) => a + b, 0), HOST.undo.length]);
    const r0 = await st(q), rcx = r0.wrap.l + r0.wrap.w / 2, rcy = Math.max(r0.wrap.t + 60, Math.min(r0.vh - 80, r0.wrap.t + r0.wrap.h / 2)), f0 = await sum();
    await pinch(rcx, rcy, 70, 190);
    const r2 = await st(q), f1 = await sum();
    check("phone, Run: a pinch zooms the hosted map", r2.z > r0.z * 1.6, j([r0.z, r2.z]));
    check("phone, Run: and paints no fog (what the first finger started is undone, nothing is left to Undo)", j(f1) === j(f0), j([f0, f1]));
    const tools = await q.evaluate(() => { const l = [...document.querySelectorAll("#view-map .layout")].find(el => el.scrollHeight > el.clientHeight + 4); if (l) l.scrollTop += 260; const t = $(".map-tools").getBoundingClientRect(), el = document.elementFromPoint(t.left + 24, t.top + t.height / 2); return { scrolled: l ? Math.round(l.scrollTop) : -1, t: Math.round(t.top), b: Math.round(t.bottom), vh: innerHeight, on: !!el && !!el.closest(".map-tools"), pageW: document.documentElement.scrollWidth, lw: l ? l.scrollWidth - l.clientWidth : 0 }; });
    check("phone, Run: the zoom row stays in view while the column scrolls", tools.scrolled > 100 && tools.t >= 0 && tools.b <= tools.vh && tools.on, j(tools));
    check("phone, Run: nothing scrolls sideways but the map itself", tools.pageW <= 391 && tools.lw <= 1, j(tools));
    // one finger still paints, at this zoom, on the square under it
    const one = await q.evaluate(() => { const d = currentMap, cv = $("#mapCanvas").getBoundingClientRect(), w = $("#mapWrap").getBoundingClientRect(), tb = $(".map-tools").getBoundingClientRect().bottom;
      for (let y = 1; y < d.H - 1; y++) for (let x = 1; x < d.W - 1; x++) { if (HOST.fog[y * d.W + x]) continue; const px = cv.left + (x + .5) * CS / (d.W * CS) * cv.width, py = cv.top + (TOP + (y + .5) * CS) / (d.H * CS + TOP) * cv.height;
        if (px > w.left + 12 && px < w.right - 12 && py > Math.max(w.top, tb) + 12 && py < Math.min(w.bottom, innerHeight) - 12 && document.elementFromPoint(px, py) === $("#mapCanvas")) return { x, y, px, py }; } return null; });
    await touch("touchStart", [[one.px, one.py]]); await q.waitForTimeout(40); await touch("touchEnd", []); await q.waitForTimeout(200);
    check("phone, Run: one finger still paints fog, on the square under it at this zoom", !!one && (await q.evaluate(([x, y]) => HOST.fog[y * currentMap.W + x], [one.x, one.y])) === 1, j([one, await sum()]));
    await q.tap("#mapFit"); await settle(q);
    const rfit = await st(q);
    check("phone, Run: Fit shows the whole map in its area", rfit.cv.w <= rfit.wrap.w && rfit.cv.h <= rfit.wrap.h + 1, j(rfit));
    // ---- review of the zoom work: a touch press waits for the finger, so a pinch does nothing a tap does
    {
      const obs2 = await pctx.newPage(); await obs2.goto(URL + "observer-404");
      await obs2.evaluate(() => { window.__n = 0; window.__p = 0; new BroadcastChannel("dmforge.map").onmessage = e => { if (e.data.t === "frame") window.__n++; if (e.data.t === "ping") window.__p++; }; });
      const [tv2] = await Promise.all([pctx.waitForEvent("page"), q.evaluate(() => $("#hostStart").click())]);
      await tv2.waitForSelector("#tv"); await tv2.waitForFunction(() => window.tvRect, null, { timeout: 8000 }).catch(() => {}); await q.bringToFront(); await q.waitForTimeout(600);
      const nf = () => obs2.evaluate(() => window.__n);
      const frame = async fn => { const n = await nf(); await fn(); await obs2.waitForFunction(n => window.__n > n, n, { timeout: 5000 }).catch(() => {}); await q.waitForTimeout(100); };
      /* the first finger lands on (x, y); a second lands beside it a moment later and they spread */
      const pinchAt = async (x, y) => { await touch("touchStart", [[x, y]]); await q.waitForTimeout(30); await touch("touchStart", [[x, y], [x + 60, y + 10]]); await q.waitForTimeout(30); for (let i = 1; i <= 5; i++) { await touch("touchMove", [[x - i * 3, y], [x + 60 + i * 12, y + 10]]); await q.waitForTimeout(25); } await touch("touchEnd", [[x - 15, y]]); await q.waitForTimeout(20); await touch("touchEnd", []); await q.waitForTimeout(500); };
      const tapAt = async (x, y) => { await touch("touchStart", [[x, y]]); await q.waitForTimeout(40); await touch("touchEnd", []); await q.waitForTimeout(250); };
      const fitPt = async (x, y) => { await q.evaluate(() => mapZoomTo(mapZoomFit())); await q.waitForTimeout(60); return cellPt(q, x, y); };
      /* a second finger's spot: on the map, in view, well away from the first */
      const other = (x, y) => q.evaluate(([x, y]) => { const cv = $("#mapCanvas"), r = cv.getBoundingClientRect(); for (const fy of [.5, .35, .65, .2, .8]) for (const fx of [.75, .25, .5, .9, .1]) { const px = r.left + r.width * fx, py = r.top + r.height * fy; if (Math.hypot(px - x, py - y) > 50 && px > 4 && py > 4 && px < innerWidth - 4 && py < innerHeight - 4 && document.elementFromPoint(px, py) === cv) return [px, py]; } return null; }, [x, y]);
      const host = await q.evaluate(() => HOST.on);
      // the Room tool
      await q.evaluate(() => { $("input[name=fogTool][value=room]").click(); $("input[name=fogVal][value=reveal]").click(); });
      const rm = await q.evaluate(() => { const d = currentMap, o = d.rooms.find(o => !HOST.fog[o.cy * d.W + o.cx]); return o && { x: o.cx, y: o.cy }; });
      let [x, y] = await fitPt(rm.x, rm.y); await q.waitForTimeout(500);
      const s0 = await sum(), n0 = await nf(), z0 = await q.evaluate(() => MAPUI.zoom); await pinchAt(x, y); await q.waitForTimeout(400);
      const s1 = await sum(), n1 = await nf(), z1 = await q.evaluate(() => MAPUI.zoom);
      check("touch: a pinch that starts on a hidden room with the Room tool reveals nothing, and nothing goes to the TV", host && !!rm && z1 > z0 * 1.3 && j(s1) === j(s0) && n1 === n0, j([host, rm, z0, z1, s0, s1, n0, n1]));
      [x, y] = await fitPt(rm.x, rm.y); await frame(() => tapAt(x, y));
      check("touch: a plain tap with the Room tool still reveals the room, and the TV gets it", (await q.evaluate(([x, y]) => HOST.fog[y * currentMap.W + x], [rm.x, rm.y])) === 1 && (await nf()) > n1, j([await sum(), await nf()]));
      // Shift + a finger (a touchscreen laptop) still pings, as a press did: it never reveals
      {
        const rm2 = await q.evaluate(() => { const d = currentMap, o = d.rooms.find(o => !HOST.fog[o.cy * d.W + o.cx]); return o && { x: o.cx, y: o.cy }; });
        const [sx, sy] = await fitPt(rm2.x, rm2.y); await q.waitForTimeout(500);
        const f0 = await sum(), fn0 = await nf(), p0 = await obs2.evaluate(() => window.__p), pt1 = [{ x: Math.round(sx), y: Math.round(sy), id: 0 }];
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt1, modifiers: 8 }); await q.waitForTimeout(40); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [], modifiers: 8 }); await q.waitForTimeout(600);
        const f1 = await sum(), fn1 = await nf(), p1 = await obs2.evaluate(() => window.__p);
        check("touch: Shift + a tap with the Room tool pings and reveals nothing; no picture goes to the TV", !!rm2 && j(f1) === j(f0) && fn1 === fn0 && p1 === p0 + 1, j([rm2, f0, f1, fn0, fn1, p0, p1]));
      }
      // the brush
      await q.evaluate(() => { $("input[name=fogTool][value=brush]").click(); $("#fogSize").value = "1"; });
      const dark = await q.evaluate(() => { const d = currentMap; for (let y = 2; y < d.H - 2; y++) for (let x = 2; x < d.W - 6; x++) if ([0, 1, 2, 3].every(i => !HOST.fog[y * d.W + x + i])) return [x, y]; return null; });
      [x, y] = await fitPt(dark[0], dark[1]); await q.waitForTimeout(400);
      const b0 = await sum(), bn0 = await nf(); await pinchAt(x, y); await q.waitForTimeout(400);
      check("touch: a pinch with the brush paints nothing and sends nothing to the TV", j(await sum()) === j(b0) && (await nf()) === bn0, j([b0, await sum(), bn0, await nf()]));
      [x, y] = await fitPt(dark[0], dark[1]); const sqw = await q.evaluate(() => $("#mapCanvas").getBoundingClientRect().width / currentMap.W);
      await touch("touchStart", [[x, y]]); await q.waitForTimeout(30); for (let i = 1; i <= 6; i++) { await touch("touchMove", [[x + sqw * 3 * i / 6, y]]); await q.waitForTimeout(30); }
      const mid = await q.evaluate(([x, y]) => [0, 1, 2].map(i => HOST.fog[y * currentMap.W + x + i]), dark); await touch("touchEnd", []); await q.waitForTimeout(250);
      check("touch: one finger dragged with the brush still paints as it moves, from the square it pressed", j(mid) === j([1, 1, 1]), j([dark, mid]));
      // a token being dragged goes back when a second finger lands
      await q.evaluate(() => { tokAdd("Goblin", "foe"); $("input[name=fogTool][value=token]").click(); }); await q.waitForTimeout(200);
      const tk = await q.evaluate(() => { const t = HOST.tokens[HOST.tokens.length - 1], d = currentMap, dir = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(v => [1, 2].every(k => d.grid[(t.y + v[1] * k) * d.W + t.x + v[0] * k] > 0 && !HOST.tokens.some(o => o.x === t.x + v[0] * k && o.y === t.y + v[1] * k))); return { id: t.id, x: t.x, y: t.y, dir, undo: HOST.undo.length }; });
      [x, y] = await fitPt(tk.x, tk.y); await q.waitForTimeout(300);
      await touch("touchStart", [[x, y]]); await q.waitForTimeout(30); for (let i = 1; i <= 6; i++) { await touch("touchMove", [[x + tk.dir[0] * sqw * 2 * i / 6, y + tk.dir[1] * sqw * 2 * i / 6]]); await q.waitForTimeout(30); }
      const tmid = await q.evaluate(id => { const t = HOST.tokens.find(o => o.id === id); return [t.x, t.y]; }, tk.id);
      await touch("touchStart", [[x + tk.dir[0] * sqw * 2, y + tk.dir[1] * sqw * 2], await other(x, y)]); await q.waitForTimeout(80); await touch("touchEnd", []); await q.waitForTimeout(300);
      const tend = await q.evaluate(id => { const t = HOST.tokens.find(o => o.id === id); return [t.x, t.y, HOST.undo.length, !!HOST.tokDrag]; }, tk.id);
      check("touch: a token one finger was dragging goes back to its square when a second finger lands", !!tk.dir && j(tmid) !== j([tk.x, tk.y]) && j(tend) === j([tk.x, tk.y, tk.undo, false]), j([tk, tmid, tend]));

      // Build: an exit being placed, and the map editor
      await q.evaluate(() => { hostStop(); mapMode("build"); mapZoomTo(1); }); await q.waitForTimeout(400);
      await q.evaluate(() => { mapFloorsUi(); $("#mapExitAdd").click(); }); await q.waitForTimeout(150);
      const ex = await q.evaluate(() => { const d = currentMap; $("#mapCanvas").scrollIntoView({ block: "center" }); const r = $("#mapCanvas").getBoundingClientRect(); for (let y = 2; y < d.H - 2; y++) for (let x = 2; x < d.W - 2; x++) { if (!(d.grid[y * d.W + x] > 0)) continue; const px = r.left + (x + .5) / d.W * r.width, py = r.top + (TOP + (y + .5) * CS) / (d.H * CS + TOP) * r.height; if (px > 30 && px < innerWidth - 110 && py > 200 && py < innerHeight - 120 && document.elementFromPoint(px, py) === $("#mapCanvas")) return { px, py, mode: !!MAPEXIT.mode }; } return null; });
      await pinchAt(ex.px, ex.py);
      const ex1 = await q.evaluate(() => ({ n: mapExitsOf(mapEntryFor(curCampForMap(), currentMap)).length, mode: !!MAPEXIT.mode, z: MAPUI.zoom }));
      check("touch: a pinch while an exit is being placed zooms and places no exit; the pick is still waiting", ex.mode && ex1.n === 0 && ex1.mode && ex1.z > 1.2, j([ex, ex1]));
      await q.evaluate(() => { mapExitDrop(); mapZoomTo(1); $("#medNew").click(); }); await q.waitForTimeout(400);
      const ed = await q.evaluate(() => { medChange(r => r.shapes.push({ op: "add", t: "rect", x: 2, y: 2, w: 8, h: 6 })); $("#mapCanvas").scrollIntoView({ block: "center" }); return { on: MED.on, kind: currentMap.kind }; }); await q.waitForTimeout(300);
      const mpt = (X, Y) => q.evaluate(([X, Y]) => { scrollBy(0, $("#mapCanvas").getBoundingClientRect().top - 240); const r = $("#mapCanvas").getBoundingClientRect(), d = currentMap; return [r.left + X / d.W * r.width, r.top + (TOP + Y * CS) / (d.H * CS + TOP) * r.height]; }, [X, Y]);
      const medTool = t => q.evaluate(t => { mapZoomTo(1); document.querySelector(`[data-medtool="${t}"]`).click(); $("#mapCanvas").scrollIntoView({ block: "center" }); }, t);
      const rec = () => q.evaluate(() => ({ shapes: currentMap.rec.shapes.length, doors: currentMap.rec.doors.length, undo: MED.undo.length, redo: MED.redo.length, poly: MED.poly.length, drag: !!MED.drag }));
      // a brush stroke
      await medTool("paint"); await q.waitForTimeout(200); [x, y] = await mpt(3.5, 4.5); const e0 = await rec();
      await touch("touchStart", [[x, y]]); await q.waitForTimeout(30); for (let i = 1; i <= 4; i++) { await touch("touchMove", [[x + i * 8, y]]); await q.waitForTimeout(25); }
      const e1 = await rec(); await touch("touchStart", [[x + 32, y], await other(x + 32, y)]); await q.waitForTimeout(80); const e2 = await rec(); await touch("touchEnd", []); await q.waitForTimeout(300); const e3 = await rec();
      check("touch: an editor stroke one finger began is dropped when a second finger lands", ed.on && ed.kind === "drawn" && e1.drag && !e2.drag && e3.shapes === e0.shapes && e3.undo === e0.undo, j([ed, e0, e1, e2, e3]));
      // a one-tap tool with the undo list full (80), and Redo kept
      await q.evaluate(() => { const s = JSON.stringify(currentMap.rec); MED.undo = Array.from({ length: 80 }, () => s); MED.redo = [s, s]; });
      await medTool("door"); await q.waitForTimeout(200); [x, y] = await mpt(2.05, 4.5); const g0 = await rec();
      await touch("touchStart", [[x, y]]); await q.waitForTimeout(40); const g1 = await rec(); await touch("touchStart", [[x, y], await other(x, y)]); await q.waitForTimeout(80); await touch("touchEnd", []); await q.waitForTimeout(300); const g2 = await rec();
      check("touch: with the editor's undo list full, the door a pinch's first finger placed is taken away again", g0.undo === 80 && g1.doors === g0.doors + 1 && g2.doors === g0.doors, j([g0, g1, g2]));
      check("touch: and Redo keeps what it held before the pinch", g2.redo === 2 && g2.undo === 80, j([g0, g2]));
      // the Shape tool: corners already placed are kept
      await medTool("shape"); await q.waitForTimeout(150); await q.evaluate(() => { MED.poly = [[14, 2], [18, 2], [18, 6]]; });
      [x, y] = await mpt(14, 2); const h0 = await rec();
      await touch("touchStart", [[x, y]]); await q.waitForTimeout(40); const h1 = await rec(); await touch("touchStart", [[x, y], await other(x, y)]); await q.waitForTimeout(80); await touch("touchEnd", []); await q.waitForTimeout(300); const h2 = await rec();
      check("touch: a pinch whose first finger closed a shape undoes the shape and keeps its corners", h0.poly === 3 && h1.shapes === h0.shapes + 1 && h2.shapes === h0.shapes && h2.poly === 3, j([h0, h1, h2]));
      await q.evaluate(() => mapZoomTo(1));
      const hint = await q.evaluate(() => { const h = $("#mapToolsHint"), t = $(".map-tools").getBoundingClientRect(); medStop(); return { h: Math.round(t.height) }; });
      const hint2 = await q.evaluate(() => { const h = $("#mapToolsHint"), r = h.getBoundingClientRect(), t = $(".map-tools").getBoundingClientRect(); return { hidden: h.hidden, shown: r.width > 0 && r.height > 0, row: Math.round(t.height), titles: !!$("#mapZoomIn").title }; });
      check("phone: the sticky zoom row is one line of buttons: the hint text is left out on a narrow screen", !hint2.hidden && !hint2.shown && hint2.row <= 64 && hint2.titles, j([hint, hint2]));
    }
    check("no page errors on the phone", perrs.length === 0, perrs.join(" | "));
    await pctx.close();
  } catch (e) { console.error(e); fails++; }
  await browser.close();
  // ================= with scrollbars that take room (Windows; headless Chromium hides them unless told not to) =================
  const b2 = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
  try {
    const c2 = await b2.newContext({ viewport: { width: 1280, height: 700 }, serviceWorkers: "block" });
    await c2.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const s2 = await c2.newPage(), e2 = []; s2.on("pageerror", e => e2.push(e.message));
    await s2.goto(URL + "#map"); await s2.waitForFunction(() => typeof mapMode === "function" && !!currentMap); await s2.waitForTimeout(600);
    await s2.evaluate(() => { const k = blankCampaign("Bars"); Store.save(k); renderCampList(); $("#mapCampaign").innerHTML = `<option value="${k.id}">Bars</option>`; $("#mapCampaign").value = k.id; $("#mapSeed").value = "ZOOM1"; renderMap(); $("#mapSave").click(); mapMode("run"); });
    await s2.waitForTimeout(500);
    const bars = () => s2.evaluate(() => { const w = $("#mapWrap"); return { x: w.scrollWidth > w.clientWidth, y: w.scrollHeight > w.clientHeight, thick: [w.offsetWidth - w.clientWidth, w.offsetHeight - w.clientHeight], val: $("#mapZoomVal").textContent, out: $("#mapZoomOut").disabled, in: $("#mapZoomIn").disabled, z: MAPUI.zoom, fit: mapZoomFit() }; });
    for (const [name, pre] of [["zoomed far in", () => mapZoom(3)], ["zoomed in one step", () => { mapZoomTo(mapZoomFit()); $("#mapZoomIn").click(); $("#mapZoomIn").click(); }]]) {
      await s2.evaluate(pre); await settle(s2); const in3 = await bars();
      await s2.click("#mapFit"); await settle(s2); await s2.waitForTimeout(300); const f = await bars();
      check(`scrollbars, Run, ${name}: both scrollbars show and take room`, in3.x && in3.y && in3.thick[0] >= 8 && in3.thick[1] >= 8, j(in3));
      check(`scrollbars, Run, ${name}: Fit reads exactly 100% with − off and + on, and the fitted map has no scrollbars`, f.val === "100%" && f.out === true && f.in === false && !f.x && !f.y && Math.abs(f.z - f.fit) < 1e-6, j(f));
    }
    const up = await s2.evaluate(() => { $("#mapZoomIn").click(); const a = $("#mapZoomVal").textContent; $("#mapZoomOut").click(); return [a, $("#mapZoomVal").textContent, $("#mapZoomOut").disabled]; });
    check("scrollbars, Run: + from Fit reads 125% and − comes back to exactly 100%", j(up) === j(["125%", "100%", true]), j(up));
    const near = await s2.evaluate(() => { const lo = mapZoomFit(), out = []; for (const k of [.996, 1.0045]) { MAPUI.zoom = lo * k; mapZoomUi(); out.push([$("#mapZoomVal").textContent, $("#mapZoomOut").disabled]); } mapZoomTo(lo); return out; });
    check("a zoom within rounding of the fit reads 100% with − off", j(near) === j([["100%", true], ["100%", true]]), j(near));
    // a scrollbar that appears must not make the other one appear: at the area's own width a tall map only scrolls down
    const side = () => s2.evaluate(() => { const w = $("#mapWrap"); return { z: MAPUI.zoom, fit: mapZoomFit(), x: w.scrollWidth > w.clientWidth, y: w.scrollHeight > w.clientHeight, sw: w.scrollWidth, cw: w.clientWidth, sh: w.scrollHeight, ch: w.clientHeight, val: $("#mapZoomVal").textContent, out: $("#mapZoomOut").disabled }; });
    for (const [vw, vh] of [[1280, 700], [1100, 560]]) {
      await s2.setViewportSize({ width: vw, height: vh }); await s2.waitForTimeout(400);
      await s2.evaluate(() => { location.reload(); }); await s2.waitForFunction(() => typeof mapMode === "function" && !!currentMap); await s2.waitForTimeout(600);
      await s2.evaluate(() => { $("#mapSeed").value = "ZOOM1"; renderMap(); mapMode("run"); }); await s2.waitForTimeout(600);
      const open = await side();
      check(`scrollbars ${vw}×${vh}, Run as it opens: a map taller than its area scrolls down only, with no sideways scrollbar`, open.z === 1 && open.y && !open.x, j(open));
      await s2.evaluate(() => mapZoomTo(mapZoomFit())); await settle(s2); await s2.evaluate(() => mapZoomTo(1)); await settle(s2); const one1 = await side();
      check(`scrollbars ${vw}×${vh}, Run: back at the area's width from Fit, still no sideways scrollbar`, one1.z === 1 && one1.y && !one1.x, j(one1));
      await s2.evaluate(() => mapZoomTo(mapZoomFit() * 1.04)); await settle(s2); const just = await side();
      check(`scrollbars ${vw}×${vh}, Run: a little over the fit scrolls down only`, just.y && !just.x && just.z < 1, j(just));
      await s2.evaluate(() => mapZoom(3)); await settle(s2); await s2.click("#mapFit"); await settle(s2); await s2.waitForTimeout(300); const fb = await side();
      check(`scrollbars ${vw}×${vh}, Run: Fit still reads exactly 100% with no scrollbars`, fb.val === "100%" && fb.out && !fb.x && !fb.y, j(fb));
      await s2.evaluate(() => { mapMode("build"); mapZoomTo(1); }); await settle(s2); const bd = await side();
      check(`scrollbars ${vw}×${vh}, Build at its opening zoom: no sideways scrollbar`, bd.z === 1 && !bd.x, j(bd));
    }
    // the mirror: an area much taller than the map (the whole map fits at the area's width), so no scrollbar at all, and Fit from far in leaves none
    await s2.setViewportSize({ width: 900, height: 1300 }); await s2.waitForTimeout(400);
    await s2.evaluate(() => { mapMode("run"); mapZoomTo(1); }); await settle(s2); await s2.waitForTimeout(300); const m1 = await side();
    await s2.evaluate(() => mapZoom(3)); await settle(s2); const m3 = await side(); await s2.click("#mapFit"); await settle(s2); await s2.waitForTimeout(300); const m2 = await side();
    check("scrollbars, an area taller than the map: the whole map shows at the area's width with no scrollbar; zoomed in both show; Fit leaves none and reads 100%", m1.fit === 1 && !m1.x && !m1.y && m1.val === "100%" && m3.x && m3.y && !m2.x && !m2.y && m2.val === "100%" && m2.out, j([m1, m3, m2]));
    // a slow trackpad pinch (tiny wheel steps) gets away from the fit
    await s2.setViewportSize({ width: 1280, height: 700 }); await s2.waitForTimeout(400); await s2.evaluate(() => mapZoomTo(mapZoomFit())); await settle(s2);
    const sp = await s2.evaluate(() => { const cv = $("#mapCanvas"), r = cv.getBoundingClientRect(), z0 = MAPUI.zoom; for (let i = 0; i < 10; i++) cv.dispatchEvent(new WheelEvent("wheel", { deltaY: -1, ctrlKey: true, bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); return [z0, MAPUI.zoom, mapZoomFit()]; });
    check("ten tiny Ctrl + wheel steps from Fit zoom in (a slow pinch is not snapped back to the fit)", sp[1] > sp[0] * 1.01, j(sp));
    await settle(s2);
    check("no page errors with scrollbars", e2.length === 0, e2.join(" | "));
  } catch (e) { console.error(e); fails++; }
  await b2.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll map zoom checks passed");
  process.exit(fails ? 1 : 0);
})();

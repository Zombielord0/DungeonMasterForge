// The campaign outline (Tracker -> Overview: entries under each chapter). Run with:  npm run test:outline
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const errs = [];
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof renderTracker === "function");
  await p.click("#newCamp"); await p.waitForTimeout(200);
  await p.evaluate(() => { const c = curCamp(); c.chapters.push({ id: "ch1", title: "Chapter 1", done: false, note: "" }); subTab = "overview"; Store.save(c); renderTracker(); });
  const tree = () => p.evaluate(() => JSON.parse(JSON.stringify(curCamp().chapters[0].outline || [])));
  const shape = l => l.map(n => n.title + (n.kids && n.kids.length ? "(" + shape(n.kids) + ")" : "")).join(",");
  check("an older chapter without an outline shows an empty outline", await p.isVisible('.ol-wrap[data-och="ch1"] .ol-empty'));

  await p.click('[data-oact="add"][data-och="ch1"]');
  check("+ Add entry adds an entry and puts the cursor in its title", await p.evaluate(() => document.activeElement.classList.contains("ol-title")));
  await p.keyboard.type("Track the Killer");
  await p.keyboard.press("Enter"); await p.keyboard.type("Find the thing");
  await p.keyboard.press("Shift+Enter"); await p.keyboard.type("Ask the miller");
  let t = await tree();
  check("Enter adds an entry below, Shift+Enter one under it", shape(t) === "Track the Killer,Find the thing(Ask the miller)", shape(t));
  const id = title => p.evaluate(x => outlineAll(curCamp()).find(a => a.n.title === x).n.id, title);
  const killer = await id("Track the Killer"), miller = await id("Ask the miller");

  await p.click(`[data-oact="child"][data-oid="${killer}"]`); await p.keyboard.type("Side Quest");
  t = await tree();
  check("+ Child adds an entry under that one, as an Objective", shape(t) === "Track the Killer(Side Quest),Find the thing(Ask the miller)" && t[0].kids[0].kind === "objective", shape(t));
  const side = await id("Side Quest");

  await p.click(`[data-oact="select"][data-oid="${side}"]`);
  check("the icon opens the entry's details", await p.isVisible(`.ol-detail [data-okey="note"][data-oid="${side}"]`));
  await p.selectOption(`[data-okey="kind"][data-oid="${side}"]`, "side");
  await p.fill(`[data-okey="note"][data-oid="${side}"]`, "Help the miller's daughter");
  t = await tree();
  check("the type and notes are saved", t[0].kids[0].kind === "side" && t[0].kids[0].note === "Help the miller's daughter");
  check("the row shows the type's icon", (await p.textContent(`[data-oact="select"][data-oid="${side}"]`)).includes("👑"));

  await p.click(`[data-oact="out"][data-oid="${side}"]`);
  t = await tree();
  check("Move out puts it after the entry it was under", shape(t) === "Track the Killer,Side Quest,Find the thing(Ask the miller)", shape(t));
  await p.click(`[data-oact="in"][data-oid="${side}"]`);
  t = await tree();
  check("Move in puts it under the entry above", shape(t) === "Track the Killer(Side Quest),Find the thing(Ask the miller)", shape(t));
  await p.click(`[data-oact="down"][data-oid="${killer}"]`);
  t = await tree();
  check("▼ moves an entry, with what's under it, below the next one", shape(t) === "Find the thing(Ask the miller),Track the Killer(Side Quest)", shape(t));
  check("the moved entry's button keeps the keyboard", await p.evaluate(k => document.activeElement.dataset.oid === k && document.activeElement.dataset.oact === "down", killer));
  await p.click(`[data-oact="up"][data-oid="${killer}"]`);
  t = await tree();
  check("▲ moves it back up", shape(t) === "Track the Killer(Side Quest),Find the thing(Ask the miller)", shape(t));
  await p.focus(`.ol-title[data-oid="${miller}"]`); await p.keyboard.press("Alt+ArrowLeft");
  t = await tree();
  check("Alt+← in a title moves it out a level", shape(t) === "Track the Killer(Side Quest),Find the thing,Ask the miller", shape(t));
  await p.keyboard.press("Alt+ArrowRight");
  t = await tree();
  check("Alt+→ moves it back in", shape(t) === "Track the Killer(Side Quest),Find the thing(Ask the miller)", shape(t));

  await p.click(`[data-oact="fold"][data-oid="${killer}"]`);
  check("folding hides the entries under it", !(await p.isVisible(`.ol-title[data-oid="${side}"]`)) && (await tree())[0].fold === true);
  await p.click(`[data-oact="fold"][data-oid="${killer}"]`);
  check("unfolding shows them again", await p.isVisible(`.ol-title[data-oid="${side}"]`));

  await p.check(`input[data-okey="done"][data-oid="${side}"]`);
  check("ticking an entry marks it done and counts it", (await tree())[0].kids[0].done === true && /1\/4 done/.test(await p.textContent('.ol-wrap[data-och="ch1"] .ol-head')));
  const recap = await p.evaluate(() => recapMake(curCamp()).text);
  check("done entries go into the next session recap", /Side quest done: Side Quest \(Chapter 1\)/.test(recap), recap);

  const deep = await p.evaluate(async () => {
    const c = curCamp(), top = c.chapters[0].outline[0]; let n = top;
    for (let i = 0; i < 5; i++) { const k = outlineNew(); n.kids.push(k); n = k; }
    const d = outlineFind(c, n.id).depth;
    await outlineAct(c, "child", n.id);
    const refused = n.kids.length === 0;
    top.kids = top.kids.slice(0, 1); Store.save(c); renderTracker();
    return { d, refused };
  });
  check("an outline stops at six levels deep", deep.d === 6 && deep.refused, JSON.stringify(deep));

  await p.click(`[data-oact="del"][data-oid="${killer}"]`);
  check("removing an entry with things under it asks first", await p.isVisible("#modal.open"));
  await p.click("#modalYes"); await p.waitForTimeout(200);
  t = await tree();
  check("then removes it with what's under it", !outlineHas(t, "Track the Killer") && !outlineHas(t, "Side Quest") && outlineHas(t, "Ask the miller"), shape(t));

  await p.evaluate(() => { const c = curCamp(); c.chapters[0].outline.push({ id: "x1", kind: "<img src=x onerror=alert(1)>", title: "<b>bold</b>", note: "", kids: "nope" }, null, 5); Store.save(c); renderTracker(); });
  check("odd saved entries don't break the outline, and text stays text", await p.evaluate(() => !document.querySelector(".ol-wrap img, .ol-wrap .ol-title b") && document.querySelector('.ol-title[data-oid="x1"]').value === "<b>bold</b>"));

  await p.waitForTimeout(700); await p.reload(); await p.waitForFunction(() => typeof renderTracker === "function");
  await p.evaluate(() => { subTab = "overview"; renderTracker(); });
  check("the outline is still there after a refresh", await p.isVisible(`.ol-title[data-oid="${miller}"]`));

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll outline checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
function outlineHas(list, title) { return (list || []).some(n => n && (n.title === title || outlineHas(n.kids, title))); }

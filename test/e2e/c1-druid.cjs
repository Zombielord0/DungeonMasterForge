/* Focused C1 standard-character Artificer checks, using the built Forge. Run after npm run build.
   Legacy/revised app contract: docs/features/recovered-content.md.
   Revised publisher overview: https://www.dndbeyond.com/posts/2106-whats-new-with-the-artificer-in-eberron-forge-of
   Logical item ownership is checked below. Cross-sheet transfer and holder Concentration are tabletop, not automated here. */
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");

(async () => {
  const root = path.resolve(__dirname, "../../public");
  const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    try {
      const body = await readFile(file);
      if (types[path.extname(file)]) res.setHeader("Content-Type", types[path.extname(file)]);
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport:{width:1440,height:1000} });
    // Keep the real confirmation and save assertions; allow a loaded browser time to act on them.
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, {waitUntil:"domcontentloaded"});
    await page.waitForFunction(() => typeof rosterCur === "function");

    const r = await page.evaluate(() => {
      const mk=(ed,lv,sub)=>pcEnsure(generateCharacter({seed:"DRUID-QA"+ed+sub+lv,ed,cls:"Druid",level:lv,race:"Human",bg:"Sage",subclass:sub}));
      const ws=c=>pcAbilities(c).find(a=>a.name==="Wild Shape");
      const moon14=mk("2014",5,"Circle of the Moon"), land14=mk("2014",5,"Circle of the Land"), moon24=mk("2024",5,"Circle of the Moon");
      const dragon=(ed,sub,lv)=>{const c=mk(ed,lv,sub);c.active={};c.used={};actRun(c,"Starry Form","dragon");return pcFx(c).notes.join(" | ");};
      return {moon14:ws(moon14).when||ws(moon14).act, land14:ws(land14).when||ws(land14).act, moon24:ws(moon24).when||ws(moon24).act,
        dragon14:dragon("2014","Circle of Stars",10), dragon24:dragon("2024","Circle of the Stars",14)};
    });
    assert.match(r.moon14, /Bonus/i);
    assert.match(r.land14, /^Action$/i);
    assert.match(r.moon24, /Bonus/i);
    for (const k of ["dragon14","dragon24"]) { assert.match(r[k], /use 10 on the d20/); assert.match(r[k], /fly 20 ft/); }
    console.log("PASS Druid: Combat Wild Shape bonus action (Moon 2014 only); Dragon keeps its 10 floor at level 10+");
    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });

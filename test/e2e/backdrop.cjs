// Realms Unbound painted fire: responsive crops, actual browser animation, no ghost flames.
const http = require("http"), fs = require("fs"), path = require("path"), assert = require("node:assert/strict");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".json":"application/json", ".css":"text/css", ".webp":"image/webp" };
const server = http.createServer((req,res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : u.pathname);
  if (!f.startsWith(ROOT + path.sep)) return res.writeHead(403).end();
  fs.readFile(f, (e,b) => e ? res.writeHead(404).end() : res.writeHead(200,{"content-type":TYPES[path.extname(f)] || "application/octet-stream"}).end(b));
});
const frame = (p, selector) => p.locator(selector).evaluate(el => {
  const layer = el.querySelector(".ru-fire-layer"), source = getComputedStyle(el.id === "ruHomeFire" ? document.body : el);
  return {
    width: layer.clientWidth, height: layer.clientHeight,
    image: source.backgroundImage, size: source.backgroundSize, posY: source.backgroundPositionY,
    patches: [...layer.children].map(x => {
      const cs = getComputedStyle(x);
      return { source: cs.backgroundImage, size: cs.backgroundSize.split(" ").map(parseFloat),
        xy: cs.backgroundPosition.split(" ").map(parseFloat), left: parseFloat(cs.left), top: parseFloat(cs.top),
        cx: parseFloat(cs.left) + parseFloat(cs.width)/2, cy: parseFloat(cs.top) + parseFloat(cs.height)/2,
        mask: cs.maskImage, state: x.getAnimations()[0]?.playState };
    })
  };
});
const align = (state, iw0, ih0, y = .5) => {
  assert(state.patches.length > 0, JSON.stringify(state));
  const k = Math.max(state.width / iw0, state.height / ih0), iw = iw0*k, ih = ih0*k;
  for (const a of state.patches) {
    assert(state.image.includes(a.source), "patch must use the actual picture underneath");
    const close = (x,v) => assert(Math.abs(x-v)<1, `${x} expected ${v}`);
    close(a.size[0],iw); close(a.size[1],ih);
    close(a.left+a.xy[0],(state.width-iw)/2); close(a.top+a.xy[1],(state.height-ih)*y);
    assert(a.mask.includes("radial-gradient"));
  }
};
(async () => {
  await new Promise(r => server.listen(0,r));
  const URL = `http://localhost:${server.address().port}/`, browser = await chromium.launch();
  try{
    const ctx = await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:"block"});
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline","1"));
    const p = await ctx.newPage(), errors = []; p.on("pageerror",e=>errors.push(e.message));
    await p.goto(URL+"#generate");
    await p.waitForSelector("#bgScene.ru-fire-in-view .ru-fire-patch");
    const wide = await frame(p,"#bgScene"); assert(wide.image.includes("warroom-wide"));
    align(wide,1672,941);
    const first = wide.patches[0], k = wide.height/941; // this viewport crops horizontally
    assert(Math.abs(first.cx-((wide.width-1672*k)/2+1672*k*.068))<1, "torch center");
    assert(Math.abs(first.cy-941*k*.182)<1, "torch center");
    assert(wide.patches.some(x=>x.state==="running"),"painted fire animates");
    const early = await p.locator("#bgScene .ru-fire-patch").first().evaluate(el=>el.getAnimations()[0].currentTime);
    await p.waitForFunction(t=>document.querySelector("#bgScene .ru-fire-patch").getAnimations()[0].currentTime>t+80,early);
    assert.equal(await p.locator("canvas#bgScene, .flame-cv").count(),0,"no duplicate particle flames");

    const banner = "#view-generate > .ru-collection-hero";
    assert.equal((await frame(p,banner)).patches.length,0,"no flame in a crop that excludes every painted fire");
    for (const [width,height,key,w,h] of [[320,740,"warroom-tall",1080,1920],[844,390,"warroom-wide",1672,941]]) {
      await p.setViewportSize({width,height});
      await p.waitForFunction(([width, key])=>document.querySelector("#bgScene").clientWidth===width &&
        document.querySelector("#bgScene .ru-fire-patch")?.style.backgroundImage.includes(key),[width,key]);
      align(await frame(p,"#bgScene"),w,h);
    }
    await p.evaluate(()=>location.hash="npc");
    await p.waitForFunction(()=>document.querySelector("#bgScene .ru-fire-patch")?.style.backgroundImage.includes("tavern-wide"));
    align(await frame(p,"#bgScene"),1672,941);
    await p.waitForFunction(() => {
      const hero = document.querySelector("#view-npc .ru-collection-hero");
      const layer = hero.querySelector(".ru-fire-layer"), patch = layer.firstElementChild;
      if (!patch) return false;
      const cs = getComputedStyle(patch), ih = parseFloat(cs.backgroundSize.split(" ")[1]);
      return Math.abs(parseFloat(cs.top) + parseFloat(cs.backgroundPositionY) - .48*(layer.clientHeight-ih)) < 1;
    });
    const tavernBanner = await frame(p,"#view-npc .ru-collection-hero");
    align(tavernBanner,1672,941,parseFloat(tavernBanner.posY.split(", ").at(-1))/100);
    await p.evaluate(()=>location.hash="home");
    await p.waitForSelector("#ruHomeFire.ru-fire-in-view .ru-fire-patch");
    const home = await frame(p,"#ruHomeFire"); assert(home.patches.every(x=>home.image.includes(x.source)));
    await p.setViewportSize({width:390,height:844});
    await p.waitForFunction(()=>document.querySelector("#ruHomeFire .ru-fire-patch")?.style.backgroundImage.includes("hero-tall-compact"));
    const small = await frame(p,"#ruHomeFire");
    assert(small.patches.every(x=>Math.abs(x.size[0]-small.width)<1),"phone background uses the width, not viewport height");

    await p.emulateMedia({reducedMotion:"reduce"});
    await p.waitForFunction(()=>!document.querySelector(".ru-fire-patch"));
    assert((await frame(p,"#ruHomeFire")).image.includes("hero-tall-compact"),"reduced motion keeps the artwork");
    await p.emulateMedia({reducedMotion:"no-preference",media:"print"});
    assert.equal(await p.locator("#ruHomeFire .ru-fire-layer").evaluate(el=>getComputedStyle(el).display),"none");
    assert.deepEqual(errors,[]);
    console.log("PASS Painted fire matches room and banner crops, moves in place, switches on phone rotation, and respects reduced motion and print");
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; }).finally(()=>server.close());

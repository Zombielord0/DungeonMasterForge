// The site's painted item pictures (2027-01-01): the default in a printed item's picture box on the Items tab and in
// the Compendium, replaced by the person's own image, and back again when that is removed. A custom item never gets
// one. The store is faked with page.route.
// Run with:  npm run test:item-site-art
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const WEBP = fs.readFileSync(path.join(__dirname, "..", "fixtures", "monster-art-lossy.webp"));
const SLUG = "bag-of-holding-2fbb6fec54f2"; // itemArtSlug("Bag of Holding"); test/item-art.test.mjs checks the key scheme
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const BASE = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const errs = [];
  async function page({ index = true } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block", reducedMotion: "reduce" });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const calls = { index: 0, monsterIndex: 0, art: [] };
    if (index) await ctx.route("**/item-art/v1/index", r => { calls.index++; r.fulfill({ contentType: "application/json", body: JSON.stringify({ count: 1, names: { "bag of holding": SLUG } }) }); });
    await ctx.route("**/monster-art/v1/index", r => { calls.monsterIndex++; r.fulfill({ contentType: "application/json", body: JSON.stringify({ count: 1, names: { "bag of holding": "bag-of-holding-000000000000" } }) }); });
    await ctx.route("**/item-art/v1/art/**", r => { calls.art.push(r.request().url()); r.fulfill({ contentType: "image/webp", body: WEBP }); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    p.setDefaultTimeout(15000);
    await p.goto(BASE + "#items");
    await p.locator("#itList .catalog-entry").first().waitFor();
    return { p, ctx, calls };
  }
  const art = p => p.locator('#characterReference .compendium-monster-art[data-art-kind="item"]');
  const ready = async p => {
    await art(p).locator("button:not([hidden])").first().waitFor();
    await p.waitForFunction(() => !document.querySelector("#characterReference .compendium-monster-art button").disabled);
  };
  const openItem = async (p, name) => {
    await p.locator("#itQ").fill(name);
    await p.locator("#itList .catalog-entry button").filter({ has: p.locator(".catalog-name", { hasText: new RegExp("^" + name + "$") }) }).first().click();
    await ready(p);
  };
  const openCompendium = async (p, name) => {
    await p.evaluate(() => { location.hash = "compendium"; });
    await p.locator("#compendiumResults [data-compendium-result]").first().waitFor();
    await p.locator("#compendiumType").selectOption("Item");
    await p.locator("#compendiumQuery").fill(name);
    await p.locator("#compendiumResults [data-compendium-result]").filter({ hasText: name }).first().click();
    await ready(p);
  };
  const button = (p, name) => art(p).getByRole("button", { name, exact: true });
  const src = p => art(p).locator("img").getAttribute("src");
  const own = async p => Buffer.from(await p.evaluate(() => {
    const c = document.createElement("canvas"); c.width = c.height = 300;
    const x = c.getContext("2d"); x.fillStyle = "#451e17"; x.fillRect(0, 0, 300, 300);
    return c.toDataURL("image/png").split(",")[1];
  }), "base64");
  const painted = new RegExp("/item-art/v1/art/" + SLUG + "$");

  try {
    const { p, ctx, calls } = await page();
    check("the Items tab asks for no picture list until an item is opened", calls.index === 0 && calls.art.length === 0, `${calls.index} ${calls.art.length}`);
    await openItem(p, "Bag of Holding");
    check("Items tab: a printed item with a painted picture opens with it", painted.test(await src(p) || "") && await art(p).locator("img").isVisible(), await src(p));
    await p.waitForFunction(() => document.querySelector("#characterReference .compendium-monster-art img")?.naturalWidth > 0);
    check("the picture is labelled as the site's, with a way to use your own",
      /Realms Unbound artwork/.test(await art(p).locator("[data-art-location]").innerText()) && await button(p, "Use my own image").isVisible() && !(await button(p, "Remove image").isVisible()));
    check("the picture loads lazily and has a description", await art(p).locator("img").evaluate(i => i.loading === "lazy" && i.decoding === "async" && /Bag of Holding/.test(i.alt)));
    check("items use the item pictures, never the monster ones", calls.index === 1 && calls.monsterIndex === 0, `${calls.index} ${calls.monsterIndex}`);

    await art(p).locator("input").setInputFiles({ name: "mine.png", mimeType: "image/png", buffer: await own(p) });
    await art(p).getByText("Image saved.", { exact: true }).waitFor();
    check("your own image replaces it", /^data:image\//.test(await src(p) || "") && await button(p, "Replace image").isVisible() && await button(p, "Remove image").isVisible());
    await button(p, "Remove image").click();
    await art(p).getByText("Image removed.", { exact: true }).waitFor();
    check("removing it brings the painted picture back", painted.test(await src(p) || "") && await button(p, "Use my own image").isVisible());

    await openItem(p, "Rope");
    check("an item with no painted picture shows Add image and no picture", await button(p, "Add image").isVisible() && !(await art(p).locator("img").isVisible()));
    check("the list of pictures is fetched once, and only items that have a picture are requested",
      calls.index === 1 && calls.art.length > 0 && calls.art.every(u => u.endsWith(SLUG)), `${calls.index} | ${calls.art.join(", ")}`);

    /* a DM's own custom item named like a printed one never gets the site's picture */
    await p.evaluate(() => {
      IT.custom.push({ id: "c-test-bag", kind: "custom", n: "Bag of Holding", cat: "Wondrous Item", type: "Wondrous item", r: "Rare", rk: 2, d: "Mine.", st: [] });
      itPersist();
    });
    await p.locator("#itQ").fill("Bag of Holding");
    await p.locator('#itList .catalog-entry button[data-id="c-test-bag"]').click();
    await ready(p);
    check("a custom item never shows the site's picture", await button(p, "Add image").isVisible() && !(await art(p).locator("img").isVisible()));

    const before = calls.index;
    await openCompendium(p, "Bag of Holding");
    check("Compendium: the item's entry opens with the painted picture", painted.test(await src(p) || "") && await art(p).locator("img").isVisible() && await button(p, "Use my own image").isVisible(), await src(p));
    check("the Compendium reuses the list already fetched", calls.index === before, `${before} then ${calls.index}`);
    await ctx.close();

    const off = await page({ index: false });
    let asked = 0; off.p.on("request", r => { if (r.url().includes("/item-art/v1/index")) asked++; });
    await openItem(off.p, "Bag of Holding");
    check("with no picture store (offline or local), items show Add image as before", await button(off.p, "Add image").isVisible() && !(await art(off.p).locator("img").isVisible()) && off.calls.art.length === 0);
    await openItem(off.p, "Rope");
    check("a picture list that fails isn't asked for again for every item", asked === 1, String(asked));
    await off.ctx.close();
  } catch (e) { check("no unexpected error", false, e.message.split("\n")[0]); }
  check("no page errors", errs.length === 0, errs.join(" | "));
  await browser.close(); server.close();
  if (fails) { console.log(fails + " check(s) failed"); process.exit(1); }
  console.log("All item site art checks passed.");
})();

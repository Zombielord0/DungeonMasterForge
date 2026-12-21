// The site's painted monster pictures (2026-12-20): the default on a printed monster's Compendium entry,
// replaced by the DM's own image, and back again when that is removed. The store is faked with page.route.
// Run with:  npm run test:monster-site-art
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const WEBP = fs.readFileSync(path.join(__dirname, "..", "fixtures", "monster-art-lossy.webp"));
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/#compendium`;
  const browser = await chromium.launch();
  const errs = [];
  async function page({ index = true } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block", reducedMotion: "reduce" });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const calls = { index: 0, art: [] };
    if (index) await ctx.route("**/monster-art/v1/index", r => { calls.index++; r.fulfill({ contentType: "application/json", body: JSON.stringify({ count: 1, names: { owlbear: "owlbear-a3574eed1c6b" } }) }); });
    await ctx.route("**/monster-art/v1/art/**", r => { calls.art.push(r.request().url()); r.fulfill({ contentType: "image/webp", body: WEBP }); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    p.setDefaultTimeout(15000);
    await p.goto(URL);
    await p.locator("#compendiumResults [data-compendium-result]").first().waitFor();
    return { p, ctx, calls };
  }
  const ref = p => p.locator("#characterReference[open]");
  const art = p => ref(p).locator(".compendium-monster-art");
  const choose = async (p, name, ed = "2024") => {
    await p.locator("#compendiumEdition").selectOption(ed);
    await p.locator("#compendiumType").selectOption("Monster");
    await p.locator("#compendiumQuery").fill(name);
    await p.locator("#compendiumResults [data-compendium-result]").filter({ hasText: ed === "2024" ? "SRD 5.2" : "SRD 5.1" }).first().click();
    await art(p).locator("button:not([hidden])").first().waitFor();
    await p.waitForFunction(() => !document.querySelector("#characterReference[open] .compendium-monster-art button").disabled);
  };
  const close = p => ref(p).getByRole("button", { name: "Close", exact: true }).click();
  const button = (p, name) => art(p).getByRole("button", { name, exact: true });
  const src = p => art(p).locator("img").getAttribute("src");
  const own = async p => Buffer.from(await p.evaluate(() => {
    const c = document.createElement("canvas"); c.width = c.height = 300;
    const x = c.getContext("2d"); x.fillStyle = "#451e17"; x.fillRect(0, 0, 300, 300);
    return c.toDataURL("image/png").split(",")[1];
  }), "base64");

  try {
    const { p, ctx, calls } = await page();
    await choose(p, "Owlbear");
    check("a printed monster with a painted picture opens with it", /\/monster-art\/v1\/art\/owlbear-a3574eed1c6b$/.test(await src(p) || "") && await art(p).locator("img").isVisible(), await src(p));
    await p.waitForFunction(() => document.querySelector(".compendium-monster-art img")?.naturalWidth > 0);
    check("the picture is labelled as the site's, with a way to use your own",
      /Realms Unbound artwork/.test(await art(p).locator("[data-art-location]").innerText()) && await button(p, "Use my own image").isVisible());
    check("the site's picture has no Remove button", !(await button(p, "Remove image").isVisible()));
    await art(p).locator("input").setInputFiles({ name: "mine.png", mimeType: "image/png", buffer: await own(p) });
    await art(p).getByText("Image saved.", { exact: true }).waitFor();
    check("the DM's own image replaces it", /^data:image\//.test(await src(p) || "") && await button(p, "Replace image").isVisible() && await button(p, "Remove image").isVisible());
    await close(p);
    await p.reload(); await p.locator("#compendiumResults [data-compendium-result]").first().waitFor();
    await choose(p, "Owlbear");
    check("the DM's own image stays after a reload", /^data:image\//.test(await src(p) || ""));
    await button(p, "Remove image").click();
    await art(p).getByText("Image removed.", { exact: true }).waitFor();
    check("removing it brings the painted picture back", /owlbear-a3574eed1c6b$/.test(await src(p) || "") && await button(p, "Use my own image").isVisible());
    await close(p);
    const before = calls.index;
    await choose(p, "Dire Wolf");
    check("a monster with no painted picture shows Add image and no picture", await button(p, "Add image").isVisible() && !(await art(p).locator("img").isVisible()));
    check("the list of pictures is fetched once per visit (page load), not per monster", before === 2 && calls.index === 2, `${before} then ${calls.index}`);
    check("pictures load lazily and decode off the main thread (2026-12-21)", await art(p).locator("img").evaluate(i => i.loading === "lazy" && i.decoding === "async"));
    check("only monsters that have a picture are requested", calls.art.length > 0 && calls.art.every(u => u.includes("owlbear")), calls.art.join(", "));
    await close(p);

    // The Monster Manual tab's list: an opened row shows the same picture and buttons; Expand all loads none.
    await p.evaluate(() => { location.hash = "monsters"; });
    await p.locator('label.opt:has(input[name="monMode"][value="srd"])').click();
    await p.locator('label.opt:has(input[name="bsEd"][value="2024"])').click();
    await p.locator("#bsQ").fill("Owlbear");
    const row = p.locator('#bsList .sp-row').filter({ has: p.locator(".sp-name", { hasText: /^Owlbear$/ }) }).first();
    await row.locator(".sp-head").click();
    const rowArt = p.locator("#bsList .sp-row.open .compendium-monster-art").first();
    await rowArt.getByRole("button", { name: "Use my own image", exact: true }).waitFor();
    check("an opened Monster Manual row shows the painted picture", /owlbear-a3574eed1c6b$/.test(await rowArt.locator("img").getAttribute("src") || "") && await rowArt.locator("img").isVisible());
    await rowArt.locator("input").setInputFiles({ name: "mine.png", mimeType: "image/png", buffer: await own(p) });
    await rowArt.getByText("Image saved.", { exact: true }).waitFor();
    check("the DM's own picture replaces it in the row", /^data:image\//.test(await rowArt.locator("img").getAttribute("src") || "") && await rowArt.getByRole("button", { name: "Replace image", exact: true }).isVisible());
    await p.evaluate(() => { location.hash = "compendium"; });
    await choose(p, "Owlbear");
    check("the row's own picture is the same one the Compendium entry shows", /^data:image\//.test(await src(p) || ""));
    await close(p);
    await p.evaluate(() => { location.hash = "monsters"; });
    await row.locator(".sp-head").click(); /* close it */
    await p.locator("#bsQ").fill("bear");
    await p.waitForTimeout(300);
    await p.locator("#bsExpand").click();
    await p.locator("#bsList .sp-row.open").first().waitFor();
    await p.waitForTimeout(300);
    check("Expand all doesn't load a picture for every monster", await p.locator("#bsList .compendium-monster-art").count() === 0);
    await ctx.close();

    const off = await page({ index: false });
    await choose(off.p, "Owlbear");
    check("with no picture store (offline or local), entries show Add image as before", await button(off.p, "Add image").isVisible() && !(await art(off.p).locator("img").isVisible()) && off.calls.art.length === 0);
    await off.ctx.close();
  } catch (e) { check("no unexpected error", false, e.message.split("\n")[0]); }
  check("no page errors", errs.length === 0, errs.join(" | "));
  await browser.close(); server.close();
  if (fails) { console.log(fails + " check(s) failed"); process.exit(1); }
  console.log("All monster site art checks passed.");
})();

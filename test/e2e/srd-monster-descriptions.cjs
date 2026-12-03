// Run after npm run build:app: node test/e2e/srd-monster-descriptions.cjs
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "../../public");
const types = {".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp"};
const server = http.createServer((req,res) => {
  const pathname = new URL(req.url,"http://localhost").pathname;
  const file = path.resolve(root,"."+(pathname === "/" ? "/index.html" : pathname));
  if (!file.startsWith(root+path.sep)) return res.writeHead(403).end();
  fs.readFile(file,(err, data) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"}).end(data);
  });
});
(async () => {
  await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
  let browser;
  try {
    browser = await chromium.launch();
    for (const width of [1280,390]) {
      const context = await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"});
      await context.addInitScript(() => localStorage.setItem("dmforge.offline","1"));
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const url = `http://127.0.0.1:${server.address().port}/`;
      await page.goto(url+"#monsters");
      await page.click('label:has(input[name="monMode"][value="srd"])');
      await page.check("#bsInText");
      await page.fill("#bsQ","high ledges");
      const row = page.locator("#bsList .sp-row").filter({hasText:"Adult Red Dragon"});
      await row.locator(".sp-head").click();
      let block = row.locator(".statblock");
      assert.match(await block.innerText(),/20,000 XP in its lair/);
      assert.match(await block.innerText(),/Command \(level 2 version\)/);
      await page.fill("#bsQ","Ancient Green Dragon");
      const green = page.locator("#bsList .sp-row").filter({hasText:"Ancient Green Dragon"}).filter({hasNotText:"Reference only"});
      await green.locator(".sp-head").click();
      assert.match(await green.locator(".statblock").innerText(),/Mind Spike \(level 5 version\)/);
      assert.match(await green.locator(".statblock").innerText(),/50,000 XP in its lair/);
      await page.fill("#bsQ","Ancient Gold Dragon");
      const gold = page.locator("#bsList .sp-row").filter({hasText:"Ancient Gold Dragon"}).filter({hasNotText:"Reference only"});
      await gold.locator(".sp-head").click();
      const goldText = await gold.locator(".statblock").innerText();
      assert.match(goldText,/Flame Strike \(level 6 version\)/);
      assert.match(goldText,/Shapechange \(Beast or Humanoid only/);
      assert.match(goldText,/75,000 XP in its lair/);
      await page.fill("#bsQ","high ledges");
      await page.click('label:has(input[name="bsEd"][value="2014"])');
      await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2014 monsters"));
      await row.locator(".sp-head").click();
      block = row.locator(".statblock");
      assert.match(await block.innerText(),/Frightful Presence/);
      assert.doesNotMatch(await block.innerText(),/20,000 XP in its lair/);
      await page.goto(url+"#compendium");
      await page.selectOption("#compendiumType","Monster");
      await page.fill("#compendiumQuery","Aboleth");
      const result = page.locator("#compendiumResults [data-compendium-result]").filter({hasText:"SRD 5.2"}).first();
      await result.click();
      const modalBlock = page.locator(".statblock:visible").filter({hasText:"Dominate Mind"});
      assert.match(await modalBlock.innerText(),/dark pool/);
      assert.match(await modalBlock.innerText(),/7,200 XP in its lair/);
      await page.keyboard.press("Escape");
      await page.locator("#characterReference").waitFor({state:"hidden"});
      await page.goto(url+"#monsters");
      await page.fill("#bsQ","Blob of Annihilation");
      await page.click('label:has(input[name="bsEd"][value="2024"])');
      await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2024 monsters"));
      const blob = page.locator("#bsList .sp-row").filter({hasText:"Blob of Annihilation"});
      await blob.locator(".sp-head").click();
      assert.match(await blob.locator(".statblock").innerText(),/rescue or evacuation/);
      assert.match(await blob.locator(".statblock").innerText(),/Reference only/);
      assert.equal(await blob.locator('[data-bs="addN"]').isDisabled(),true);
      assert.deepEqual(errors,[]);
      await context.close();
      console.log(`PASS ${width}px: lore search, both editions, revised casting, and Compendium detail`);
    }
  } finally { await browser?.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });

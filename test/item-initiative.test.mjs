import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const root = resolve(fileURLToPath(new URL("../public/", import.meta.url)));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

test("initiative advantage follows active item rules without trusting the 2014 DMG extraction", async () => {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const file = resolve(root, `.${decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname)}`);
    if (file !== root && !file.startsWith(root + "/")) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" }).end(body);
    } catch { res.writeHead(404).end("Not found"); }
  });
  await new Promise(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const result = await page.evaluate(() => {
      const make = ed => pcEnsure(generateCharacter({ seed: "ITEM-INIT", ed, cls: "Fighter", bg: "Soldier", level: 1 }));
      const prepare = c => { PCS.roster = [c]; RC.id = c.id; pcInvUpgrade(c); itLoad(); };
      const active = make("2024"); prepare(active);
      const warning = IT.data["2024"].find(x => x.n === "Weapon of Warning");
      const saved = { id: "warning", ref: warning.id, n: warning.n, qty: 1, eq: true, attuned: true };
      active.inv.push(saved);
      const equippedAndAttuned = rollState(active, "init", "dex").adv.some(x => x.includes("Weapon of Warning"));
      saved.eq = false;
      const unequipped = !rollState(active, "init", "dex").adv.some(x => x.includes("Weapon of Warning"));
      saved.eq = true; saved.attuned = false;
      const unattuned = !rollState(active, "init", "dex").adv.some(x => x.includes("Weapon of Warning"));

      const rod = IT.data["2024"].find(x => x.n === "Rod of Alertness");
      active.inv.push({ id: "alertness", ref: rod.id, n: rod.n, qty: 1, eq: true, attuned: true });
      const combinedWording = rollState(active, "init", "dex").adv.some(x => x.includes("Rod of Alertness"));
      const ioun = IT.data["2024"].find(x => x.n === "Ioun Stone");
      const stone = { id: "ioun", ref: ioun.id, n: "Ioun Stone", qty: 1, eq: true, attuned: true };
      active.inv.push(stone);
      const unselectedVariantIgnored = !rollState(active, "init", "dex").adv.some(x => x === "Ioun Stone (equipped)");
      stone.n = "Ioun Stone of Awareness";
      const selectedVariantApplied = rollState(active, "init", "dex").adv.some(x => x.includes("Ioun Stone of Awareness"));

      const legacy = make("2014"); prepare(legacy);
      const legacyWarning = IT.data["2014"].find(x => x.n === "Weapon of Warning");
      legacy.inv.push({ id: "legacy-warning", ref: legacyWarning.id, n: legacyWarning.n, qty: 1, eq: true, attuned: true });
      const uncertifiedLegacyBookTextIgnored = !rollState(legacy, "init", "dex").adv.some(x => x.includes("Weapon of Warning"));
      legacy.inv.push({ id: "homebrew-warning", n: "Homebrew Warning", qty: 1, eq: true,
        itemRules: { kind: "custom", n: "Homebrew Warning", d: "You have Advantage on your Initiative rolls." } });
      const explicitHomebrewWorks = rollState(legacy, "init", "dex").adv.some(x => x.includes("Homebrew Warning"));
      return { equippedAndAttuned, unequipped, unattuned, combinedWording, unselectedVariantIgnored,
        selectedVariantApplied, uncertifiedLegacyBookTextIgnored, explicitHomebrewWorks };
    });
    assert.deepEqual(result, {
      equippedAndAttuned: true,
      unequipped: true,
      unattuned: true,
      combinedWording: true,
      unselectedVariantIgnored: true,
      selectedVariantApplied: true,
      uncertifiedLegacyBookTextIgnored: true,
      explicitHomebrewWorks: true,
    });
  } finally {
    await browser.close();
    await new Promise(resolveClose => server.close(resolveClose));
  }
});

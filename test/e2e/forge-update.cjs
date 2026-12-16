// Exercise a deploy on the same origin, with a real service worker and the campaign API.
const assert = require("node:assert/strict");
const { spawn, execFileSync } = require("node:child_process");
const { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { chromium, devices } = require("playwright");

const ROOT = path.resolve(__dirname, "../.."), PUBLIC = path.join(ROOT, "public");
const PORT = 8827;
const versionFrom = dir => JSON.parse(readFileSync(path.join(dir, "forge-version.json"), "utf8")).build;

function nextBuild(dir) {
  for (const name of ["src", "tools", "data", "package-lock.json"]) cpSync(path.join(ROOT, name), path.join(dir, name), { recursive: true });
  /* the build bundles the shared rules with esbuild (Gestalt): the copy uses this checkout's packages */
  symlinkSync(path.join(ROOT, "node_modules"), path.join(dir, "node_modules"), "dir");
  mkdirSync(path.join(dir, "public"));
  for (const name of ["player.html", "manifest.webmanifest"]) cpSync(path.join(PUBLIC, name), path.join(dir, "public", name));
  const shell = path.join(dir, "src/index.html");
  writeFileSync(shell, readFileSync(shell, "utf8").replace("<body>", '<body data-update-test="new">'));
  execFileSync(process.execPath, ["tools/build.mjs", "--quiet"], { cwd: dir, env: { ...process.env, DMFORGE_BUILT: "0" } });
  return path.join(dir, "public");
}

(async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "forge-update-"));
  let api, server, browser;
  try {
    const next = nextBuild(dir), buildA = versionFrom(PUBLIC), buildB = versionFrom(next);
    assert.notEqual(buildA, buildB, "a shell-only release must get a new version");
    let staticRoot = PUBLIC, rejectWrites = false, heldWrite = null, holdNextWrite = false, versionReads = 0;
    require("esbuild").buildSync({
      absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm",
      alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-update.js", logLevel: "warning",
    });
    api = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-update.js", String(PORT)], { cwd: ROOT });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Campaign test server did not start")), 20000);
      api.stdout.on("data", data => { if (String(data).includes("running")) { clearTimeout(timer); resolve(); } });
      api.once("exit", code => { clearTimeout(timer); reject(new Error("Campaign test server exited: " + code)); });
    });
    const types = { ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".webmanifest": "application/manifest+json" };
    server = http.createServer((req, res) => {
      const url = new URL(req.url, "http://localhost");
      if (url.pathname.startsWith("/api/") || url.pathname === "/portal.js") {
        const forward = () => {
          const upstream = http.request({ hostname: "localhost", port: PORT, path: req.url, method: req.method, headers: req.headers }, body => {
            res.writeHead(body.statusCode, { ...body.headers, "cache-control": "no-store" }); body.pipe(res);
          });
          upstream.on("error", () => { res.writeHead(502); res.end(); });
          req.pipe(upstream);
        };
        if (req.method === "PUT" && /\/characters\/[^/]+$/.test(url.pathname)) {
          if (rejectWrites) { res.writeHead(503, { "content-type": "application/json" }); res.end("{}"); return; }
          if (holdNextWrite) { holdNextWrite = false; heldWrite = forward; return; }
        }
        forward(); return;
      }
      const page = url.pathname === "/" ? "/index.html" : url.pathname;
      const file = path.join(staticRoot, page);
      const fallback = path.join(PUBLIC, page);
      const target = existsSync(file) ? file : fallback;
      if (!existsSync(target)) { res.writeHead(404); res.end(); return; }
      if (page === "/forge-version.json") versionReads++;
      res.writeHead(200, { "content-type": types[path.extname(target)] || "text/html",
        "cache-control": page === "/sw.js" ? "no-cache" : "no-store" });
      res.end(readFileSync(target));
    });
    await new Promise(resolve => server.listen(0, resolve));
    const url = "http://localhost:" + server.address().port + "/";
    browser = await chromium.launch();
    const guest = await browser.newContext({ ...devices["iPhone 13"] });
    await guest.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const p = await guest.newPage();
    await p.goto(url + "#roster");
    await p.waitForFunction(() => navigator.serviceWorker.controller);
    assert.equal(await p.locator('meta[name="forge-build"]').getAttribute("content"), buildA);
    assert.equal(await p.locator("#forgeUpdate").isVisible(), false);
    assert.ok(versionReads > 0);
    staticRoot = next;
    await p.evaluate(() => {
      const c = blankCampaign("Queued Tracker edit");
      Store.save(c);
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await p.locator("#forgeUpdate").waitFor();
    assert.equal(await p.locator("body").getAttribute("data-update-test"), null);
    await p.getByRole("button", { name: "Reload", exact: true }).click();
    await p.waitForFunction(() => document.body.dataset.updateTest === "new" && typeof Store !== "undefined" && Store.list().some(c => c.name === "Queued Tracker edit"));
    assert.equal(await p.locator('meta[name="forge-build"]').getAttribute("content"), buildB);
    await guest.setOffline(true);
    await p.reload();
    await p.waitForFunction(() => typeof Store !== "undefined" && Store.list().some(c => c.name === "Queued Tracker edit"));
    assert.equal(await p.locator("#forgeUpdate").isVisible(), false);
    await guest.close();
    console.log("PASS update waits for a click, saves the local Tracker, and reopens offline");

    staticRoot = PUBLIC;
    const dm = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await dm.goto(url);
    await dm.click("#ruHomeSignIn");
    await dm.getByText("New here? Create an account").click();
    await dm.fill("#gName", "Kit");
    await dm.fill("#gEmail", "update@example.com");
    await dm.fill("#gPass", "password123");
    await dm.locator("#gateForm button[type=submit]").click();
    await dm.fill("#dCamp", "Update campaign");
    await dm.locator("#dmForm button[type=submit]").click();
    await dm.waitForFunction(() => Portal.cloud && Portal.linkedTrackerId());
    await dm.goto(url + "#roster");
    await dm.evaluate(() => {
      currentPC = pcEnsure(generateCharacter({ name: "Update Test", cls: "Fighter", level: 1, ed: "2024", seed: "update" }));
      renderPC();
    });
    await Promise.all([
      dm.waitForResponse(r => r.url().endsWith("/characters") && r.request().method() === "POST" && r.ok()),
      dm.locator('[data-draft="keep"]').click(),
    ]);
    staticRoot = next;
    await dm.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    const reload = dm.getByRole("button", { name: "Reload", exact: true });
    await reload.waitFor();
    rejectWrites = true;
    await dm.locator("#ruSheetSummary .ru-sheet-edit").click(); /* name, HP and AC sit behind the header's pencil */
    await dm.locator('[data-rf="name"]').fill("Waiting for retry");
    await reload.click();
    await dm.getByText("Some changes are still saving. Try Reload again.").waitFor();
    assert.equal(await dm.locator("body").getAttribute("data-update-test"), null);

    rejectWrites = false;
    holdNextWrite = true;
    await dm.locator('[data-rf="name"]').fill("First in-flight edit");
    await new Promise((resolve, reject) => {
      const timer = setInterval(() => { if (heldWrite) { clearInterval(timer); clearTimeout(deadline); resolve(); } }, 20);
      const deadline = setTimeout(() => { clearInterval(timer); reject(new Error("No in-flight character write")); }, 8000);
    });
    await dm.locator('[data-rf="name"]').fill("Latest character edit");
    await dm.evaluate(() => {
      const c = Store.get(Portal.linkedTrackerId());
      c.notes = "Latest account Tracker edit";
      Store.save(c);
    });
    await reload.click();
    await dm.getByText("Saving before reloading…").waitFor();
    assert.equal(await dm.locator("body").getAttribute("data-update-test"), null);
    heldWrite();
    await dm.waitForFunction(() => document.body.dataset.updateTest === "new" &&
      typeof rosterCur === "function" && rosterCur()?.name === "Latest character edit");
    await dm.waitForFunction(() => Store.get(Portal.linkedTrackerId())?.notes === "Latest account Tracker edit");
    const account = await dm.evaluate(async () => (await (await fetch("/api/me/docs")).json()).docs);
    assert.ok(account.some(d => d.data.notes === "Latest account Tracker edit"));
    console.log("PASS failed writes keep the page open, and Reload drains in-flight character and account Tracker saves");
  } finally {
    await browser?.close();
    server?.close();
    api?.kill();
    rmSync(dir, { recursive: true, force: true });
  }
})().catch(err => { console.error(err); process.exitCode = 1; });

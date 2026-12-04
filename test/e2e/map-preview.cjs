// Exercise the 3D preview through the map and world builders, using Chromium's software WebGL.
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { chromium, devices } = require("playwright");

const publicDir = path.resolve(__dirname, "../../public");
const types = { ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp" };
const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  const file = path.join(publicDir, url.pathname === "/" ? "/index.html" : url.pathname);
  try {
    const body = await readFile(file);
    response.writeHead(200, { "content-type": types[path.extname(file)] || "text/html" });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});

(async () => {
  let browser;
  try {
    await new Promise(resolve => server.listen(0, resolve));
    browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
    const url = "http://localhost:" + server.address().port + "/";
    const context = await browser.newContext({
      viewport: { width: 1024, height: 760 }, serviceWorkers: "block", reducedMotion: "reduce",
    });
    await context.route("https://fonts.googleapis.com/**", route => route.abort());
    await context.addInitScript(() => {
      localStorage.setItem("dmforge.offline", "1");
      const original = WebGL2RenderingContext.prototype.drawElements;
      window.previewDraws = 0;
      WebGL2RenderingContext.prototype.drawElements = function (...args) {
        window.previewDraws++;
        return original.apply(this, args);
      };
    });
    const p = await context.newPage(), errors = [];
    p.on("pageerror", error => errors.push(error.message));
    p.on("console", message => {
      if (message.type() === "error" && /Three\.js|WebGLProgram/.test(message.text())) errors.push(message.text());
    });
    const dialog = p.locator("#mapPreview");
    const center = trigger => trigger.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const open = async trigger => {
      await center(trigger);
      await trigger.click();
      await dialog.locator("#mapPreviewControls").waitFor({ timeout: 30000 });
      await p.waitForFunction(() => previewDraws > 0);
    };
    const frame = () => dialog.locator("canvas").screenshot();
    const imageDifference = (a, b) => p.evaluate(async frames => {
      const readPixels = async png => {
        const image = await createImageBitmap(await (await fetch("data:image/png;base64," + png)).blob());
        const cv = new OffscreenCanvas(image.width, image.height), g = cv.getContext("2d");
        g.drawImage(image, 0, 0);
        image.close();
        return g.getImageData(0, 0, cv.width, cv.height).data;
      };
      const [before, after] = await Promise.all(frames.map(readPixels));
      let sum = 0;
      for (let i = 0; i < before.length; i++) sum += Math.abs(before[i] - after[i]);
      return sum / before.length;
    }, [a.toString("base64"), b.toString("base64")]);
    const key = () => p.evaluate(() => JSON.stringify([currentMap.params, currentMap.grid, HOST.on, HOST.show]));
    await p.goto(url + "#map");
    await p.locator("#mapStyle").selectOption("torch");
    const original = await key();
    const launch = p.locator("#mapPreviewDungeon");
    await open(launch);
    const animation = dialog.getByRole("button", { name: "Animate", exact: true });
    assert.equal(await animation.getAttribute("aria-pressed"), "false");
    const startingFrame = await frame();
    assert.ok((await frame()).equals(startingFrame), "reduced motion starts with a still scene");

    await dialog.locator("canvas").press("ArrowRight");
    assert.ok(await imageDifference(await frame(), startingFrame) > .2, "keyboard can orbit a stationary scene");
    await dialog.getByRole("button", { name: "Reset view" }).click();
    const resetDifference = await imageDifference(await frame(), startingFrame);
    assert.ok(resetDifference < .2, "reset restores the camera, allowing subpixel differences: " + resetDifference);
    await dialog.getByRole("button", { name: "Zoom in" }).click();
    assert.ok(await imageDifference(await frame(), startingFrame) > .2, "zoom brings the same model closer");

    await animation.click();
    const before = await p.evaluate(() => previewDraws);
    await p.waitForFunction(before => previewDraws > before + 6, before);
    assert.equal(await animation.getAttribute("aria-pressed"), "true");
    await animation.click();
    const paused = await frame();
    assert.ok((await frame()).equals(paused), "pause stops the camera and scene together");
    await p.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await dialog.locator("canvas").waitFor({ state: "detached" });
    assert.equal(await key(), original, "a preview does not edit or host the map");
    assert.equal(await launch.evaluate(button => button === document.activeElement), true);
    console.log("PASS dungeon 3D preview, keyboard orbit, zoom, reset, playback and cleanup");

    await p.goto(url + "#world");
    await p.locator('#worldMain [data-w="build"]').click();
    await p.getByRole("tab", { name: "Region" }).click();
    await p.locator('[data-wb="shape"]').selectOption("island");
    await p.locator('[data-wb="land"]').selectOption("mountains");
    const draft = () => p.evaluate(() => JSON.stringify([W.build, wbDraft().atlas, W.places]));
    const originalDraft = await draft();
    await open(p.locator('[data-w="preview3d"]'));
    await animation.click();
    const atlasBefore = await p.evaluate(() => previewDraws);
    await p.waitForFunction(before => previewDraws > before + 6, atlasBefore);
    await dialog.locator("canvas").dispatchEvent("webglcontextlost", { cancelable: true });
    await dialog.getByRole("status").filter({ hasText: "unavailable" }).waitFor();
    await dialog.getByRole("button", { name: "Close" }).click();
    assert.equal(await draft(), originalDraft, "previewing a region does not save or re-roll its draft");
    assert.equal(await p.locator("#wbMapCv").isVisible(), true, "context loss leaves the original 2D atlas available");
    assert.deepEqual(errors, []);
    console.log("PASS animated atlas uses the generated draft and recovers from losing 3D rendering");

    const phone = await browser.newContext({ ...devices["iPhone 13"], serviceWorkers: "block", reducedMotion: "reduce" });
    await phone.route("https://fonts.googleapis.com/**", route => route.abort());
    await phone.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const mobile = await phone.newPage();
    await mobile.goto(url + "#map");
    const mobileLaunch = mobile.locator("#mapPreviewDungeon");
    await center(mobileLaunch);
    await mobileLaunch.tap();
    const mobileDialog = mobile.locator("#mapPreview");
    await mobileDialog.locator("#mapPreviewControls").waitFor();
    const bounds = await mobileDialog.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= devices["iPhone 13"].viewport.width);
    const mobileZoom = mobileDialog.getByRole("button", { name: "Zoom in" });
    await mobileZoom.tap();
    assert.ok((await mobileZoom.boundingBox()).height >= 44);
    await mobile.evaluate(() => { location.hash = "world"; });
    await mobileDialog.waitFor({ state: "hidden" });
    await mobileDialog.locator("canvas").waitFor({ state: "detached" });
    console.log("PASS touch controls fit an iPhone viewport and navigation closes the preview");

    await mobile.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === "webgl2" ? null : original.call(this, type, ...args);
      };
    });
    await mobile.goto(url + "#map");
    await mobile.reload();
    await center(mobileLaunch);
    await mobileLaunch.tap();
    await mobile.locator("#mapPreviewStatus").filter({ hasText: "unavailable" }).waitFor();
    await mobile.getByRole("button", { name: "Close", exact: true }).tap();
    assert.equal(await mobile.locator("#mapCanvas").isVisible(), true);
    console.log("PASS a phone without WebGL can close the preview and use the 2D map");
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

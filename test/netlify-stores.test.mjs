// Netlify Blobs stores carry a short-lived token, so a function must open them on every request.
// A store kept between requests (`x ??= getStore(...)`) failed with "Token expired" once a warm function
// outlived its token: about half of the live site's live-update checks were 503 (2026-12-20).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const dir = new URL("../netlify/functions/", import.meta.url);
for (const f of readdirSync(dir).filter(f => f.endsWith(".mjs"))) {
  test(`${f} opens its Blobs stores on every request`, () => {
    const src = readFileSync(new URL(f, dir), "utf8");
    assert.doesNotMatch(src, /\?\?=\s*(?:getStore|getDeployStore|pulseStore|liveStore)\s*\(/, "no Blobs store kept between requests");
  });
}

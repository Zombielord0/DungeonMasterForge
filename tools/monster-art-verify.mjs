// Checks the monster artwork store through a deployed site (works in PowerShell and Command Prompt).
//   npm run art:verify -- https://deploy-preview-NN--realmsunbound-rpg.netlify.app
//   npm run art:items:verify -- https://deploy-preview-NN--realmsunbound-rpg.netlify.app    the item artwork store
//     (its secret is ITEM_ART_WORKER_SECRET, or MONSTER_ART_WORKER_SECRET when that one is not set)
// Without MONSTER_ART_WORKER_SECRET in the environment it only reads /status (marker readback).
// With it, it also uploads a test image under a fresh __test/<uuid> key, reads it back, compares checksums
// and deletes only that test key. The secret is sent only to the given https origin and never printed.
import { readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";

const address = process.argv.slice(2).find(a => !a.startsWith("--")) || "";
if (!URL.canParse(address)) { console.error("Usage: npm run art:verify -- https://deploy-preview-NN--realmsunbound-rpg.netlify.app"); process.exit(2); }
const base = new URL(address);
if (base.protocol !== "https:" && base.hostname !== "localhost") throw new Error("Use an https:// site address");
const items = process.argv.includes("--items"), kind = items ? "item" : "monster", path = `${kind}-art`;
const origin = base.origin, secret = (items && process.env.ITEM_ART_WORKER_SECRET) || process.env.MONSTER_ART_WORKER_SECRET || "";
if (secret && (base.protocol !== "https:" || !/^deploy-preview-\d+--realmsunbound-rpg\.netlify\.app$/.test(base.hostname) || base.port)) {
  throw new Error("Refusing to send the worker secret anywhere except a Realms Unbound Deploy Preview.");
}
const sum = b => createHash("sha256").update(b).digest("hex");
let failed = false;
const check = (ok, label) => { console.log(`${ok ? "PASS" : "FAIL"}  ${label}`); if (!ok) failed = true; };

const st = await fetch(`${origin}/${path}/v1/status`);
const s = await st.json().catch(() => ({}));
check(st.status === 200 && s.store === `${kind}-artwork-v1`, `status ${st.status}, store ${s.store}, region ${s.region}`);
check(s.markerPresent === true, `reserved marker read back (created ${s.marker?.createdAt ?? "-"})`);
console.log(`      registry ${s.registryCount} ${kind}s, writes ${s.writes}`);

if (!secret) console.log("SKIP  upload test: the worker secret is not set in this shell");
else {
  const img = readFileSync(new URL("../test/fixtures/monster-art-lossless.webp", import.meta.url)), id = randomUUID();
  const auth = { authorization: `Bearer ${secret}` }, url = `${origin}/${path}/v1/test/${id}`;
  const put = await fetch(url, { method: "PUT", redirect: "error", headers: { ...auth, "content-type": "image/webp", "x-content-sha256": sum(img) }, body: img });
  const pj = await put.json().catch(() => ({}));
  check(put.status === 201 && pj.verified === true && pj.sha256 === sum(img), `upload __test/${id}.webp: ${put.status} ${pj.status ?? pj.error ?? ""}`);
  const get = await fetch(url, { redirect: "error", headers: auth }), back = Buffer.from(await get.arrayBuffer());
  check(get.status === 200 && back.equals(img), `read back ${get.status}, ${back.length} bytes, sha256 match ${sum(back) === sum(img)}`);
  const del = await fetch(url, { method: "DELETE", redirect: "error", headers: auth });
  check(del.status === 200, `deleted only the test key: ${del.status}`);
  const gone = await fetch(url, { redirect: "error", headers: auth });
  check(gone.status === 404, `test key gone: ${gone.status}`);
}
process.exit(failed ? 1 : 0);

# Monster artwork hosting and upload handoff

## Current hosting

- GitHub repository: `Zombielord0/DungeonMasterForge`
- Artwork queue and status branch: `artwork/monster-pipeline`
- Prompt shards: `data/monster-artwork/prompts-01.json` through `prompts-14.json`
- Existing Netlify project: `realmsunbound-rpg`
- Project ID: `46eb748d-c21c-4356-ab23-2bd191aa80b3`
- Existing integration preview: https://deploy-preview-50--realmsunbound-rpg.netlify.app
- Integration branch: `live/token-pictures` (PR #50, integration commit `3230f63040bd9e5c8cf100b0f6265648fa36fc09`)
- Site-wide Netlify Blobs store: `monster-artwork-v1`, region `us-east-2`. The store is shared across deploy contexts. Writes to it can be visible to other deploys that read this store. No deploy or merge is needed to upload artwork.

## Public endpoints

Base URL `https://deploy-preview-50--realmsunbound-rpg.netlify.app/monster-art/v1`

- `GET /status` reports the store marker, registry count and worker endpoint configuration. The verified response showed `markerPresent: true`, `registryCount: 3254` and `writes: configured`. This does not prove a worker credential matches.
- `GET /key?name=<URL-encoded name>` returns `name`, `slug` and `key`. Resolve each name here and reject unknown names.
- `HEAD /art/<slug>` checks existing artwork. `GET /art/<slug>` returns WebP and `X-Content-SHA256`. **Do not append .webp to the URL.** The blob key includes the extension.
- Example working image: https://deploy-preview-50--realmsunbound-rpg.netlify.app/monster-art/v1/art/a-mi-kuk-ced88fad12f4
- Example blob key: `art/a-mi-kuk-ced88fad12f4.webp`.

## Authenticated upload options

The verified route used the Netlify CLI login and official `@netlify/blobs` SDK. Authenticate on the machine that runs the uploader with `netlify login`, or use a securely injected Netlify personal access token for an account with access to this project. A login on one computer does not authenticate another worker. Never put tokens in chat, logs, prompts or Git. Prefer the OS credential store or a secret manager.

Open the store with `getStore("monster-artwork-v1", { siteID: "46eb748d-c21c-4356-ab23-2bd191aa80b3", region: "us-east-2", token: process.env.NETLIFY_AUTH_TOKEN, consistency: "strong" })`. Supply the token through the secure worker environment. The CLI's authenticated keychain session was also used successfully by the local Codex uploader. Check that the reserved `__meta/store-marker.json` has `store: "monster-artwork-v1"` and `reserved: true` before writing.

For each intended asset, inspect `getMetadata(key)` and skip any existing object. Validate the WebP, compute SHA-256, then use `store.set(key, arrayBuffer, { onlyIfNew: true, metadata })`. Include `sha256`, `bytes`, `width`, `height`, `contentType: "image/webp"`, `name`, `slug` and `uploadedAt` in metadata. Check `modified` and never overwrite an existing object. Read back with `getWithMetadata` and compare the actual bytes and metadata checksum. Fetch the public image and compare its checksum as well. Leave a mismatched object in place for investigation and do not mark it verified.

The preview also supports `PUT /art/<slug>` with bearer `MONSTER_ART_WORKER_SECRET`, `Content-Type: image/webp` and `X-Content-SHA256`. This requires the exact secret configured in that preview. The worker secret tested locally returned 401; the SDK login route succeeded. Never print or commit the secret. If using the worker route, test authentication with the isolated `PUT/GET/DELETE /test/<uuid-v4>` endpoint first. Never put test objects in the persistent artwork store.

## Production workflow for Claude

1. Read all 14 shards and reconcile the recorded statuses with public HEAD/GET or authenticated SDK reads. Normalize names consistently and generate one original illustration per normalized name across rulesets. Skip verified and custom artwork.
2. Use a single-flight lock shared by workers, adaptive batches and durable checkpoints. Respect actual provider limits and retry-after. No arbitrary daily or per-run cap. Aim for 500+ per day only when quota, time and storage permit. Do not incur new paid API charges without approval.
3. Use creature-specific anatomy and reliable descriptions in realistic painted dark fantasy style. Produce separate centered 16:9-safe banners without text or borders. Encode valid still WebP files at most 2 MiB. Validate identity and integrity.
4. Upload write-once as above. Only after successful readback, update the matching shard on `artwork/monster-pipeline` with `status: "verified"`, `assetKey` and `sha256`. Preserve other entries and use the latest file SHA when committing. Checkpoint in batches.
5. Report generated, stored, verified, remaining, hourly/daily throughput, quota and blockers. Resume on the existing hourly schedule until all 3,254 are verified. Do not claim unavailable quota or unverified uploads as completed.

## Verified example

A-mi-kuk was uploaded and verified via the SDK and public preview readback. Its SHA-256 is `2c41b79c1dc3944fbf34b67ffe6e46632f9d208a0705b753001aedb9cd8dc7fa`. The matching entry is recorded as verified in `prompts-01.json`. Other entries must be checked before generation.

Keep Preview #50 and its existing store. Do not create another PR or preview, run Netlify Agent Runner, use Netlify AI credits, merge to main, or publish production for this workflow.

## Latest production checkpoint

The Codex run verified and recorded 20 additional images after A-mi-kuk, bringing the queue to 21 verified and 3,233 pending. The shared single-flight lock uses `__meta/production-lock.json` with `onlyIfNew` and a unique owner ID. Release only the lock you own. If a worker crashes, confirm it has stopped before recovering a stale lock. All workers must honor the same lock.

Preview #50 began returning HTTP 503 for `/status` and existing artwork reads. Acid Ant was written with `onlyIfNew` and passed SDK checksum readback, but public readback failed during the outage. Its key is `art/acid-ant-906fc2f7b623.webp` and SHA-256 is `ab7181b15dd1a256ed255e3e6623b6147294a9b0fb12625018e8101dfc2d6510`. Its shard remains pending. Once the preview recovers, verify the existing public image against that checksum before recording it as verified. Do not regenerate or overwrite it.

Acolyte was generated and saved locally at `output/monster-artwork/acolyte.webp`, SHA-256 `4b8c340241c1d0ac5a4eb585641b8d773ff44567b2a42ce259150ef490235d8c`. Its registered key is `art/acolyte-e14137c7ebdc.webp`. It has not been uploaded. Check for existing artwork before uploading. The local file is on the Codex Windows machine and may need a secure file transfer to another worker.

The lock was released after checkpointing. Resume after `/status` and public readback recover. Do not deploy or change production to resolve this outage.

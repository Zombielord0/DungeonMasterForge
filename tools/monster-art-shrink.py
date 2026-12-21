#!/usr/bin/env python3
"""Copy the painted monster pictures into the small store (2026-12-21, owner's request).

monster-artwork-v1 keeps the full-size originals the upload worker sends (about 1536 x 864, 250 KB).
This makes a small copy of each one (longest side 768 px, WebP quality 82, about 50 KB) under the same
key in monster-artwork-v2, which is the store the site reads. Pictures already in v2 are skipped, so it
can be run again whenever new pictures arrive (the hourly scheduled task does). Nothing in v1 is changed.

Needs Pillow and curl. The Netlify token is never read here: requests go through curl, and in a cloud
session the network proxy adds the saved api.netlify.com token. Elsewhere set NETLIFY_AUTH_TOKEN.

  python3 tools/monster-art-shrink.py            copy every missing picture
  python3 tools/monster-art-shrink.py --limit 3  copy at most 3 (a trial run)
  python3 tools/monster-art-shrink.py --check    only count what's missing
"""
import base64, hashlib, io, json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from PIL import Image

SITE = "46eb748d-c21c-4356-ab23-2bd191aa80b3"
API = f"https://api.netlify.com/api/v1/blobs/{SITE}"
ORIGINALS, SMALL = "site:monster-artwork-v1", "site:monster-artwork-v2"
SIDE, QUALITY = 768, 82
KEY = re.compile(r"^art/[a-z0-9]+(?:-[a-z0-9]+)*-[0-9a-f]{12}\.webp$")
MARKER = "__meta/store-marker.json"


def curl(args, data=None):
    auth = os.environ.get("NETLIFY_AUTH_TOKEN")
    # the token goes only to the Netlify API, never to the signed storage address it hands back
    head = ["-H", f"authorization: Bearer {auth}"] if auth and any(a.startswith(API + "/") for a in args) else []
    r = subprocess.run(["curl", "-sS", "--fail-with-body", "--retry", "3", *head, *args], input=data, capture_output=True)
    if r.returncode: raise RuntimeError(f"curl {args[-1]}: {r.returncode} {r.stdout[:200]!r} {r.stderr[:200]!r}")
    return r.stdout


def keys(store):
    found, cursor = set(), None
    while True:
        extra = ["--data-urlencode", f"cursor={cursor}"] if cursor else []
        page = json.loads(curl(["-G", f"{API}/{store}", "--data-urlencode", "prefix=art/", *extra]))
        found |= {b["key"] for b in page.get("blobs", []) if KEY.match(b["key"])}
        cursor = page.get("next_cursor")
        if not cursor: return found


def put(store, key, body, metadata, content_type):
    meta = "b64;" + base64.b64encode(json.dumps(metadata).encode()).decode()
    signed = json.loads(curl(["-X", "PUT", "-H", "accept: application/json;type=signed-url",
                              "-H", f"netlify-blobs-metadata: {meta}", f"{API}/{store}/{key}"]))["url"]
    with tempfile.NamedTemporaryFile() as f:
        f.write(body); f.flush()
        curl(["-X", "PUT", "-H", f"x-amz-meta-user: {meta}", "-H", f"content-type: {content_type}",
              "--data-binary", f"@{f.name}", signed])


def shrink(data):
    im = Image.open(io.BytesIO(data))
    if getattr(im, "n_frames", 1) != 1: raise ValueError("animated picture")
    im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
    im.thumbnail((SIDE, SIDE), Image.LANCZOS)
    out = io.BytesIO(); im.save(out, "WEBP", quality=QUALITY, method=6)
    return out.getvalue(), im.size


def copy(key):
    original = curl([f"{API}/{ORIGINALS}/{key}"])
    small, (w, h) = shrink(original)
    digest = hashlib.sha256(small).hexdigest()
    put(SMALL, key, small, {"sha256": digest, "slug": key[4:-5], "width": w, "height": h, "bytes": len(small),
                            "from": ORIGINALS[5:], "fromSha256": hashlib.sha256(original).hexdigest()}, "image/webp")
    back = curl([f"{API}/{SMALL}/{key}"])
    if hashlib.sha256(back).hexdigest() != digest:
        curl(["-X", "DELETE", f"{API}/{SMALL}/{key}"])   # so the next run copies it again
        raise RuntimeError(f"{key}: read-back differs; removed")
    return len(original), len(small)


def main():
    limit = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
    have, want = keys(SMALL), keys(ORIGINALS)
    missing = sorted(want - have)
    print(f"originals {len(want)}, small copies {len(have)}, missing {len(missing)}")
    if "--check" in sys.argv: return
    marker = {"store": SMALL[5:], "reserved": True, "schema": 1, "smallCopiesOf": ORIGINALS[5:], "side": SIDE, "quality": QUALITY,
              "purpose": "Reserved metadata marker for Realms Unbound monster artwork. Holds no artwork.",
              "createdAt": datetime.now(timezone.utc).isoformat()}
    try: curl([f"{API}/{SMALL}/{MARKER}"])
    except RuntimeError: put(SMALL, MARKER, json.dumps(marker).encode(), {}, "application/json")
    todo, done, failed, before, after = missing[:limit] if limit else missing, 0, [], 0, 0
    with ThreadPoolExecutor(8) as pool:
        for key, res in zip(todo, pool.map(lambda k: _try(copy, k), todo)):
            if isinstance(res, Exception): failed.append(f"{key}: {res}"); continue
            done += 1; before += res[0]; after += res[1]
            if done % 100 == 0: print(f"  {done}/{len(todo)} copied", flush=True)
    print(f"copied {done}: {before/1e6:.1f} MB -> {after/1e6:.1f} MB; failed {len(failed)}")
    for f in failed[:20]: print("  FAILED", f)
    sys.exit(1 if failed else 0)


def _try(fn, k):
    try: return fn(k)
    except Exception as e: return e


if __name__ == "__main__": main()

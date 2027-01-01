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
  python3 tools/monster-art-shrink.py --items     the same for the item pictures (item-artwork-v1 -> item-artwork-v2);
                                                 works with every choice below
  python3 tools/monster-art-shrink.py --verify 3 copy what's missing, then re-check every picture whose original or
                                                 copy changed in the last 3 hours (any copy that fails is made again)
"""
import base64, hashlib, io, json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from PIL import Image

SITE = "46eb748d-c21c-4356-ab23-2bd191aa80b3"
API = f"https://api.netlify.com/api/v1/blobs/{SITE}"
KIND = "item" if "--items" in sys.argv else "monster"
ORIGINALS, SMALL = f"site:{KIND}-artwork-v1", f"site:{KIND}-artwork-v2"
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
    """key -> last_modified for every picture in the store"""
    found, cursor = {}, None
    while True:
        extra = ["--data-urlencode", f"cursor={cursor}"] if cursor else []
        page = json.loads(curl(["-G", f"{API}/{store}", "--data-urlencode", "prefix=art/", *extra]))
        found.update({b["key"]: b.get("last_modified", "") for b in page.get("blobs", []) if KEY.match(b["key"])})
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
    missing = sorted(set(want) - set(have))
    print(f"{KIND} pictures: originals {len(want)}, small copies {len(have)}, missing {len(missing)}")
    if "--check" in sys.argv: return
    marker = {"store": SMALL[5:], "reserved": True, "schema": 1, "smallCopiesOf": ORIGINALS[5:], "side": SIDE, "quality": QUALITY,
              "purpose": f"Reserved metadata marker for Realms Unbound {KIND} artwork. Holds no artwork.",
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
    if "--verify" in sys.argv: failed += verify(float(sys.argv[sys.argv.index("--verify") + 1]), want)
    sys.exit(1 if failed else 0)


def problem(key, original_sha):
    """what's wrong with a small copy, or None: read with its stored details through a signed address"""
    signed = json.loads(curl(["-H", "accept: application/json;type=signed-url", f"{API}/{SMALL}/{key}"]))["url"]
    with tempfile.NamedTemporaryFile() as head, tempfile.NamedTemporaryFile() as body:
        curl(["-D", head.name, "-o", body.name, signed])
        meta = next((l.split(":", 1)[1].strip() for l in open(head.name, errors="replace") if l.lower().startswith("x-amz-meta-user:")), "")
        data = open(body.name, "rb").read()
    try: m = json.loads(base64.b64decode(meta[4:])) if meta.startswith("b64;") else {}
    except ValueError: m = {}
    if not isinstance(m, dict): m = {}
    if m.get("sha256") != hashlib.sha256(data).hexdigest(): return "checksum doesn't match"
    if m.get("fromSha256") != original_sha: return "made from a different original"
    try: im = Image.open(io.BytesIO(data)); im.load()
    except Exception: return "not a readable picture"
    if im.format != "WEBP" or max(im.size) > SIDE or len(data) > 400_000: return f"wrong format or size ({im.format} {im.size} {len(data)} bytes)"
    return None


def verify(hours, originals):
    """Second look (owner, 2026-12-21): re-check recent pictures, make any bad copy again, list stray copies.
    Returns the problems that are still unresolved. A picture with a missing or unreadable timestamp is always checked."""
    since = datetime.now(timezone.utc).timestamp() - hours * 3600
    def recent_enough(*stamps):
        try: return max(datetime.fromisoformat(t.replace("Z", "+00:00")).timestamp() for t in stamps) >= since
        except (ValueError, AttributeError): return True
    copies = keys(SMALL)
    stray = sorted(set(copies) - set(originals))
    recent = sorted(k for k in originals if k in copies and recent_enough(originals[k], copies[k]))
    def one(key):
        """None if the copy is fine, else (note, still unresolved)"""
        try:
            bad = problem(key, hashlib.sha256(curl([f"{API}/{ORIGINALS}/{key}"])).hexdigest())
            if not bad: return None
            curl(["-X", "DELETE", f"{API}/{SMALL}/{key}"]); copy(key)
            again = problem(key, hashlib.sha256(curl([f"{API}/{ORIGINALS}/{key}"])).hexdigest())
            return (f"{key}: {bad}; still wrong after copying again: {again}", True) if again else (f"{key}: {bad}; fixed by copying again", False)
        except Exception as e:
            return (f"{key}: {e}", True)
    with ThreadPoolExecutor(8) as pool: notes = [n for n in pool.map(one, recent) if n]
    print(f"verified {len(recent)} pictures from the last {hours:g} h; problems {len(notes)}; copies with no original {len(stray)}")
    for note, _ in notes: print("  ", note)
    for k in stray[:20]: print("   NO ORIGINAL", k)
    return [note for note, unresolved in notes if unresolved]


def _try(fn, k):
    try: return fn(k)
    except Exception as e: return e


if __name__ == "__main__": main()

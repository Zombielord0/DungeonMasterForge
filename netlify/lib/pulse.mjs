// The change counter's storage (docs/superpowers/specs/2026-11-29-live-pulse-design.md). `store` is a Netlify Blobs store,
// or anything with the same getWithMetadata / setJSON (the tests use a stand-in). Updates are read-modify-write with the
// blob's ETag, retried when another write got in between, so two saves at the same moment can't hide each other's topic.
export function pulseFrom(store) {
  return {
    read: async cid => { const r = await store.getWithMetadata(cid, { type: "json" }); return r ? r.data : null; },
    update: async (cid, fn) => {
      for (let i = 0; i < 6; i++) {
        const cur = await store.getWithMetadata(cid, { type: "json" });
        const next = fn(cur ? cur.data : null);
        const r = await store.setJSON(cid, next, cur && cur.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true });
        if (r && r.modified) return true;
      }
      return false;
    },
  };
}
// An in-memory stand-in with the same rules (local server and tests). `gap` waits between steps, so tests can overlap writes.
export function memoryStore(gap = 0) {
  const m = new Map(); let n = 0;
  const wait = () => gap ? new Promise(r => setTimeout(r, gap)) : Promise.resolve();
  return {
    async getWithMetadata(k) { await wait(); const e = m.get(k); return e ? { data: JSON.parse(e.json), etag: e.etag } : null; },
    async setJSON(k, v, o = {}) {
      await wait(); const e = m.get(k);
      if (o.onlyIfNew && e) return { modified: false };
      if (o.onlyIfMatch && (!e || e.etag !== o.onlyIfMatch)) return { modified: false };
      const etag = "e" + (++n); m.set(k, { json: JSON.stringify(v), etag }); return { modified: true, etag };
    },
  };
}

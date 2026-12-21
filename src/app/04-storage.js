/* 04-storage.js: Downloads (saveFile), Backup and restore, Store (where Tracker campaigns are saved), and Cloud
   (signed-in DMs: the Tracker, World, NPCs, custom items and My monsters saved to their account). */

/* ======================= Downloads ======================= */
let downloads = null;
async function saveFile(filename, data) {
  if (!downloads) { // a normal website: hand the file to the browser
    const blob = data instanceof Blob ? data : new Blob([data], { type: /\.json$/i.test(filename) ? "application/json" : "application/octet-stream" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); return;
  }
  try { await downloads.save({ filename, data }); }
  catch (e) { if (e && e.code === "declined") return; toast("Download failed: " + ((e && e.message) || "unavailable")); }
}

/* ======================= Backup and restore (browser-only data) =======================
   A backup is {app:"dmforge-backup", v:2, made, data:{key: raw string}, images:{key: data URL}}: the keys in BACKUP_KEYS,
   plus the map and NPC pictures from the MAPIMG store (v1 backups have no images). Add new kinds of saved data to BACKUP_KEYS.
   Settings (offline mode, header, What's new) are left out on purpose. */
const BACKUP_KEYS = ["dmforge.pcs.v1", "dmforge.campaigns.v1", "dmforge.homebrew.v1", "dmforge.items.v1", "dmforge.mymonsters.v1", "dmforge.npclib.v1", "dmforge.world.v1", "dmforge.favspells", "dmforge.fog.v1", "dmforge.mapdraft.v1", "dmforge.campaignDefaults.v1"];
const BACKUP_LAST = "dmforge.lastBackup";
function backupData() { const data = {}; BACKUP_KEYS.forEach(k => { const v = localStorage.getItem(k); if (v !== null) data[k] = v; }); return data; }
const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
async function backupPictures() { try { return await MAPIMG.all(); } catch { return []; } }
async function backupMake() {
  const images = {};
  for (const [k, b] of await backupPictures()) { try { images[k] = await blobToDataURL(b); } catch { } }
  return { app: "dmforge-backup", v: 2, made: new Date().toISOString(), data: backupData(), images };
}
const sizeText = n => n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
function backupSummary(data, pics) {
  const n = (k, f) => { try { return f(JSON.parse(data[k] || "null")) || 0; } catch { return 0; } };
  const pcs = n("dmforge.pcs.v1", v => v && v.roster && v.roster.length), camps = n("dmforge.campaigns.v1", v => Array.isArray(v) && v.length);
  const plural = (x, w) => `${x} ${w}${x === 1 ? "" : "s"}`;
  return `${plural(pcs, "character")} · ${plural(camps, "campaign")}${pics ? ` · ${plural(pics.n, "picture")}${pics.size ? ` (${sizeText(pics.size)})` : ""}` : ""}`;
}
async function backupInfo() {
  const pics = await backupPictures(), size = pics.reduce((t, [, b]) => t + ((b && b.size) || 0), 0);
  // Read the live timestamp after picture storage resolves; a download may have finished meanwhile.
  const last = localStorage.getItem(BACKUP_LAST), d = last ? new Date(last) : null;
  const when = !d ? "never" : d.toDateString() === new Date().toDateString() ? "today" : d.toLocaleDateString();
  $("#backupInfo").textContent = `In this browser: ${backupSummary(backupData(), { n: pics.length, size })}. Last backup: ${when}.`;
}
function backupOpen() { backupInfo(); $("#backupModal").classList.add("open"); $("#backupDownload").focus(); }
function backupClose() { $("#backupModal").classList.remove("open"); $("#backupBtn").focus(); }
async function backupRestore(file) {
  let bk = null;
  try { bk = JSON.parse(await file.text()); } catch { /* not JSON */ }
  if (!bk || bk.app !== "dmforge-backup" || !bk.data || typeof bk.data !== "object" || Object.values(bk.data).some(v => typeof v !== "string")) {
    toast("That file isn't a Forge backup. Choose a file made with 💾 Backup."); return;
  }
  const images = bk.images && typeof bk.images === "object" ? Object.entries(bk.images).filter(([, v]) => typeof v === "string" && v.startsWith("data:image/")) : null;
  const made = bk.made ? new Date(bk.made).toLocaleString() : "an unknown date";
  backupClose();
  const pics = images ? { n: images.length } : null;
  if (!(await confirmBox("Restore backup?", `Replace everything saved in this browser with the backup from ${made} (${backupSummary(bk.data, pics)})? What's here now will be lost, so download a backup first if you might need it.${images ? "" : " This backup was made before backups held pictures, so the pictures here are kept."}`, "Replace"))) return;
  BACKUP_KEYS.forEach(k => { if (typeof bk.data[k] === "string") localStorage.setItem(k, bk.data[k]); else localStorage.removeItem(k); });
  if (images) { // pictures: replace them too
    toast("Restoring pictures…");
    try { await MAPIMG.clear(); for (const [k, url] of images) await MAPIMG.put(k, await (await fetch(url)).blob()); }
    catch { toast("Some pictures couldn't be restored"); await new Promise(r => setTimeout(r, 1500)); }
  }
  location.reload();
}
$("#backupBtn").addEventListener("click", backupOpen);
$("#backupClose").addEventListener("click", backupClose);
$("#backupModal").addEventListener("click", e => { if (e.target.id === "backupModal") backupClose(); });
$("#backupModal").addEventListener("keydown", e => { if (e.key === "Escape") backupClose(); });
$("#backupDownload").addEventListener("click", async () => {
  const t = new Date(), ymd = [t.getFullYear(), t.getMonth() + 1, t.getDate()].map(x => String(x).padStart(2, "0")).join("-");
  saveFile(`forge-backup-${ymd}.json`, JSON.stringify(await backupMake()));
  localStorage.setItem(BACKUP_LAST, new Date().toISOString()); backupInfo(); toast("Backup downloaded. Keep the file somewhere safe.");
});
$("#backupFile").addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (f) backupRestore(f); });

/* ======================= Storage ======================= */
const LS_KEY = "dmforge.campaigns.v1";
/* A campaign's lists hold objects only: a hand-edited or damaged file with a null entry would otherwise break every Tracker tab */
const CAMP_LISTS_NEEDED = ["chapters", "encounters", "sessions", "party", "npcs", "quests", "loot"];
const CAMP_LISTS = ["chapters", "encounters", "sessions", "party", "npcs", "lore", "quests", "loot", "maps"];
function campListsClean(c) {
  if (c && typeof c === "object") CAMP_LISTS.forEach(k => { if (Array.isArray(c[k])) c[k] = c[k].filter(x => x && typeof x === "object" && !Array.isArray(x)); else if (k in c || CAMP_LISTS_NEEDED.includes(k)) c[k] = []; }); /* QA 2026-12-17: the Tracker reads these without checking, so an old or hand-made campaign gets empty ones */
  return c;
}
const Store = {
  mode: "local", col: null, cache: new Map(), timers: {}, inflight: {}, dirty: {}, readOnly: false,
  lsRead() { try { const j = JSON.parse(localStorage.getItem(LS_KEY) || "[]"); return Array.isArray(j) ? j : []; } catch { return []; } },
  lsWrite() { try { localStorage.setItem(LS_KEY, JSON.stringify([...this.cache.values()])); return true; } catch { return false; } },
  async init() {
    let db = null, user = null;
    try {
      if (window.claude && typeof window.claude.use === "function") {
        const timeout = new Promise(r => setTimeout(() => r([null, null, null]), 10000));
        [db, user, downloads] = await Promise.race([Promise.all([claude.use("db"), claude.use("user"), claude.use("downloads")]), timeout]);
      }
    } catch { db = null; }
    let id = null; try { id = user ? await user.id() : null; } catch { id = null; }
    if (db && id) {
      try {
        this.col = db.collection("data/users/" + id);
        const snap = await Promise.race([this.col.get(), new Promise((_, j) => setTimeout(() => j(new Error("timeout")), 10000))]);
        snap.docs.forEach(d => { if (d.exists && d.id.startsWith("c-")) this.cache.set(d.id, JSON.parse(JSON.stringify(d.data()))); else if (d.exists && d.id === "pcs") pcRemote = JSON.parse(JSON.stringify(d.data())); else if (d.exists && d.id === "items") itemsRemote = JSON.parse(JSON.stringify(d.data())); });
        this.mode = "db";
        const local = this.lsRead().filter(c => !this.cache.has(c.id));
        for (const c of local) { this.cache.set(c.id, c); await this.write(c); }
        if (local.length) { try { localStorage.removeItem(LS_KEY); } catch { } toast(`Moved ${local.length} campaign(s) into your account`); }
      } catch (e) { this.col = null; this.mode = "local"; }
    }
    if (this.mode === "local") this.lsRead().forEach(c => c && c.id && this.cache.set(c.id, campListsClean(c)));
    setBadge();
  },
  list() { return [...this.cache.values()].sort((a, b) => (b.updated || 0) - (a.updated || 0)); },
  get(id) { return this.cache.get(id); },
  save(c) {
    c.updated = Date.now(); this.cache.set(c.id, c);
    this.dirty[c.id] = true;
    clearTimeout(this.timers[c.id]); this.timers[c.id] = setTimeout(() => this.flush(c.id), 600);
    setBadge("Saving…");
  },
  flush(id) {
    clearTimeout(this.timers[id]); delete this.timers[id];
    if (this.inflight[id]) return this.inflight[id];
    delete this.dirty[id];
    const task = this.flushOne(id).then(ok => {
      delete this.inflight[id];
      if (ok && this.dirty[id] && !this.timers[id]) this.flush(id);
      return ok;
    });
    this.inflight[id] = task;
    return task;
  },
  async flushOne(id) {
    try { const c = this.cache.get(id); if (c) await this.write(c); setBadge(); return true; }
    catch (e) {
      if (!this.cache.has(id)) return true;
      this.dirty[id] = true;
      const code = e && e.code;
      if (code === "invalid_argument") { this.readOnly = true; toast("Couldn't save — you may only have view access to this page"); }
      else if (code === "quota_exceeded") toast("Storage is full — delete an old campaign or trim long notes");
      else if (code === "unavailable" && !this.timers[id]) this.timers[id] = setTimeout(() => this.flush(id), 1500 + Math.random() * 1000);
      else toast("Couldn't save just now");
      setBadge("Not saved");
      return false;
    }
  },
  async flushForReload() {
    for (;;) {
      const ids = new Set([...Object.keys(this.dirty), ...Object.keys(this.inflight)]);
      if (!ids.size) return true;
      if ((await Promise.all([...ids].map(id => this.flush(id)))).includes(false)) return false;
    }
  },
  async write(c) {
    if (this.mode === "db") await this.col.doc(c.id).set(JSON.parse(JSON.stringify(c)));
    else {
      if (!this.lsWrite()) throw { code: "local" };
      if (this.mode === "cloud") Cloud.touch(c.id);
    }
  },
  async remove(id) {
    clearTimeout(this.timers[id]); delete this.timers[id]; delete this.dirty[id]; this.cache.delete(id);
    await this.inflight[id];
    try { if (this.mode === "db") await this.col.doc(id).delete(); else { this.lsWrite(); if (this.mode === "cloud") Cloud.remove(id); } } catch { toast("Couldn't delete just now"); }
  },
  reload() { this.cache.clear(); this.lsRead().forEach(c => c && c.id && this.cache.set(c.id, campListsClean(c))); }
};
function setBadge(state) {
  const b = $("#storeBadge");
  if (state) { b.textContent = state; return; }
  $("#backupBtn").hidden = Store.mode !== "local"; // signed in: it's all on the server already
  if (Store.mode === "db") { b.textContent = "✓ Saved to your account"; b.className = "badge ok"; b.title = "Campaigns are stored privately with your Claude account"; }
  else if (Store.mode === "cloud") {
    const n = Object.keys(Cloud.meta.dirty).length;
    const at = Cloud.meta.confirmedAt && new Date(Cloud.meta.confirmedAt);
    const time = at && at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    const offline = Cloud.offline || !navigator.onLine;
    if (n && Cloud.tooBig && Object.keys(Cloud.tooBig).some(k => Cloud.meta.dirty[k])) { b.textContent = "⚠ Too big to save to your account"; b.className = "badge"; b.title = "A campaign or list is over the 4 MB account limit. Remove long notes or pictures, or export it from the Tracker."; return; }
    b.textContent = n ? (offline ? "Saved on this device · will upload" : "Saving to your account…")
      : offline ? "On-device copy · offline" : time ? `✓ Saved to your account · ${time}` : "Checking account saves…";
    b.className = n || offline || !time ? "badge" : "badge ok";
    b.title = time ? `Last confirmed by your account: ${at.toLocaleString()}` : "Account sync has not yet been confirmed on this device";
  }
  else { b.textContent = "Saved in this browser only"; b.className = "badge"; b.title = "Use 💾 Backup to keep a copy somewhere safe"; }
}

/* ======================= Saved to your account (signed-in DMs) =======================
   Signed in as a DM (or with no campaign yet), the Campaign Tracker, World places, Your NPCs, custom items and My monsters
   are saved privately to the account (API: /api/me/docs), so they're on every device the DM signs in on. Players never see them.
   - This browser keeps a copy in the usual localStorage keys and saves there first; the account gets each change about
     2.5 seconds later (Cloud.touch), or as soon as it can be reached. Unsent changes are listed in SYNC_KEY, so a closed tab
     or a dropped connection catches up next time.
   - Docs: one per Tracker campaign (its id, "c-…"), plus "world", "npclib", "items" and "mymonsters" (CLOUD_LISTS).
   - The browser's own data (made without an account) is set aside in STASH_KEY while signed in, offered once to be added to
     the account, and put back on signing out, so it's never lost or mixed into someone else's account.
   - Two devices: a campaign changed on both asks which to keep; a list incorporates both devices' independent changes, including deletions. */
const SYNC_KEY = "dmforge.sync.v1", STASH_KEY = "dmforge.stash.v1", STASH_OFFERED = "dmforge.stashOffered.";
const CLOUD_LISTS = {
  /* the world doc also carries the world map (W.atlas): a merge keeps the first copy's */
  world: { key: "dmforge.world.v1", items: v => (v && Array.isArray(v.places) ? v.places : []), make: (l, ...from) => { const a = from.map(v => v && v.atlas).find(Boolean); return a ? { places: l, atlas: a } : { places: l }; }, reload: () => worldLoad() },
  npclib: { key: "dmforge.npclib.v1", items: v => (Array.isArray(v) ? v : []), make: l => l, reload: () => { } },
  items: { key: "dmforge.items.v1", items: v => (v && Array.isArray(v.list) ? v.list : []), make: l => ({ list: l, updated: Date.now() }), reload: () => { IT.custom = []; IT.updated = 0; itRestore(); } },
  mymonsters: { key: "dmforge.mymonsters.v1", items: v => (Array.isArray(v) ? v : []), make: l => l, reload: () => { mbLoadLib(); bsCustomRefresh(); } },
};
const CLOUD_KEYS = [LS_KEY, ...Object.values(CLOUD_LISTS).map(d => d.key)];
const lsJSON = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
/* both lists' entries; for the same id, `win`'s copy */
const listUnion = (win, other) => { const ids = new Set(win.map(x => x && x.id)); return [...win, ...other.filter(x => x && !ids.has(x.id))]; };

// A compact, order-independent fingerprint detects whether each record changed
// from the last server-confirmed version without copying full maps into sync metadata.
function cloudRecordHash(value) {
  const ordered = v => Array.isArray(v) ? v.map(ordered) : v && typeof v === "object"
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, ordered(v[k])])) : v;
  const str = JSON.stringify(ordered(value));
  let a = 2166136261, b = 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    a = Math.imul(a ^ str.charCodeAt(i), 16777619);
    b = Math.imul(b ^ str.charCodeAt(i), 0x85ebca6b);
  }
  return (a >>> 0).toString(36) + "." + (b >>> 0).toString(36);
}
const cloudRecordKey = x => x && typeof x.id === "string" && x.id;
function cloudListBase(def, data) {
  const out = Object.fromEntries(def.items(data).filter(cloudRecordKey).map(x => [x.id, cloudRecordHash(x)]));
  if (def === CLOUD_LISTS.world) out["\u0000atlas"] = data?.atlas ? cloudRecordHash(data.atlas) : null;
  return out;
}
function cloudListMerge(def, local, remote, base, preferLocal = true) {
  const lm = new Map(def.items(local).filter(cloudRecordKey).map(x => [x.id, x]));
  const rm = new Map(def.items(remote).filter(cloudRecordKey).map(x => [x.id, x]));
  const result = [], conflicts = [];
  for (const id of new Set([...lm.keys(), ...rm.keys()])) {
    const l = lm.get(id), r = rm.get(id);
    const lh = l ? cloudRecordHash(l) : null, rh = r ? cloudRecordHash(r) : null;
    const before = base && Object.hasOwn(base, id) ? base[id] : null;
    let keep;
    if (lh === rh) keep = l;
    else if (!base && (!l || !r)) keep = l || r; // legacy unknown history: never infer deletion
    else if (lh === before) keep = r;
    else if (rh === before) keep = l;
    else { conflicts.push(id); keep = preferLocal ? l : r; }
    if (keep) result.push(keep);
  }
  // Older/imported entries without IDs were never targetable by a named deletion.
  const extras = new Map([...def.items(remote), ...def.items(local)].filter(x => x && !cloudRecordKey(x)).map(x => [cloudRecordHash(x), x]));
  let sources = [local, remote];
  if (def === CLOUD_LISTS.world && base && Object.hasOwn(base, "\u0000atlas")) {
    const before = base["\u0000atlas"], l = local?.atlas, r = remote?.atlas;
    const lh = l ? cloudRecordHash(l) : null, rh = r ? cloudRecordHash(r) : null;
    if (lh !== rh && lh !== before && rh !== before) conflicts.push("\u0000atlas");
    sources = [{ atlas:lh === rh ? l : lh === before ? r : rh === before || preferLocal ? l : r }];
  }
  return { conflicts, data: def.make([...result, ...extras.values()], ...sources) };
}
const CLOUD_LIST_LABELS = { world:"World places", npclib:"NPCs", items:"custom items", mymonsters:"custom monsters" };

const Cloud = {
  on: false, uid: null, api: null, offline: false, timers: {}, busy: {}, again: {}, retry: null,
  meta: { owner: null, v: {}, dirty: {}, gone: {}, listBase: {}, confirmedAt: null },
  readMeta() { const m = lsJSON(SYNC_KEY) || {}; return { owner: m.owner || null, v: m.v || {}, dirty: m.dirty || {}, gone: m.gone || {}, listBase: m.listBase || {}, confirmedAt: m.confirmedAt || null }; },
  saveMeta() { try { localStorage.setItem(SYNC_KEY, JSON.stringify(this.meta)); } catch { } },
  local(id) { return id.startsWith("c-") ? Store.cache.get(id) : (lsJSON(CLOUD_LISTS[id].key) || CLOUD_LISTS[id].make([])); },
  setLocal(id, data) {
    if (id.startsWith("c-")) { if (data) Store.cache.set(id, data); else Store.cache.delete(id); return; }
    try { localStorage.setItem(CLOUD_LISTS[id].key, JSON.stringify(data)); return true; } catch { toast("This browser's storage is full; your account still has everything"); return false; }
  },
  /* after this browser's copy changed: redraw what's on screen */
  reloadAll() {
    Store.reload(); Object.values(CLOUD_LISTS).forEach(d => { try { d.reload(); } catch (e) { console.warn(e); } });
    if (activeId && !Store.get(activeId)) activeId = null;
    try { renderCampList(); route(); } catch (e) { console.warn(e); }
    setBadge();
  },

  /* Signed in (portal): load the account's data and switch this browser over to it. api(path, {method, body}) -> {ok, status, data} */
  async start(userId, api) {
    if (this.on && this.uid === userId && !this.offline) return;
    this.api = api;
    let r; try { r = await api("me/docs"); } catch { r = { ok: false, status: 0, data: {} }; }
    let meta = this.readMeta();
    if (!r.ok) {
      if (meta.owner === userId) { // this browser has this account's copy: keep working from it and upload later
        Object.assign(this, { on: true, uid: userId, offline: true, meta }); Store.mode = "cloud"; setBadge();
        clearTimeout(this.retry); this.retry = setTimeout(() => this.start(userId, api), 30000);
        return;
      }
      if (r.status !== 401) toast("Couldn't reach your account, so the Tracker is saving in this browser for now");
      return;
    }
    clearTimeout(this.retry);
    if (meta.owner !== userId) {
      // the browser's own data is set aside (put back on signing out); another account's leftover copy is dropped
      if (!meta.owner) this.stashAdd();
      CLOUD_KEYS.forEach(k => localStorage.removeItem(k));
      meta = { owner: userId, v: {}, dirty: {}, gone: {}, listBase: {}, confirmedAt: null };
    }
    this.meta = meta; Object.assign(this, { on: true, uid: userId, offline: false });
    Store.mode = "cloud"; Store.reload();

    // merge the account with this browser's copy
    const server = new Map(r.data.docs.map(d => [d.id, d])), deleted = new Set(r.data.deleted);
    meta.confirmedAt = Date.now();
    for (const id of Object.keys(meta.gone)) { if (server.has(id)) this.remove(id); else delete meta.gone[id]; server.delete(id); }
    const ids = new Set([...server.keys(), ...Store.cache.keys(), ...Object.keys(CLOUD_LISTS)]);
    let copies = 0;
    for (const id of ids) {
      if (!id.startsWith("c-") && !CLOUD_LISTS[id]) continue;
      const S = server.get(id), L = id.startsWith("c-") ? Store.cache.get(id) : lsJSON(CLOUD_LISTS[id].key), dirty = !!meta.dirty[id];
      if (deleted.has(id) && !S) { if (L) this.setLocal(id, null); delete meta.v[id]; delete meta.dirty[id]; delete meta.listBase[id]; continue; }
      if (!S) { if (L && (id.startsWith("c-") || CLOUD_LISTS[id].items(L).length)) { meta.dirty[id] = true; delete meta.v[id]; } continue; }
      if (!L || !dirty || meta.v[id] === S.version) {
        if (!L || !dirty) {
          if (this.setLocal(id, S.data) === false) continue;
          delete meta.dirty[id];
        }
        if (CLOUD_LISTS[id]) meta.listBase[id] = cloudListBase(CLOUD_LISTS[id], S.data);
        meta.v[id] = S.version; continue;
      }
      // changed here and on another device since this browser last saved
      if (id.startsWith("c-")) {
        meta.v[id] = S.version;
        const copy = { ...L, id: uid("c"), name: `${L.name || "Campaign"} (copy from this device)` };
        this.setLocal(id, S.data); this.setLocal(copy.id, copy); meta.dirty[copy.id] = true; delete meta.dirty[id]; copies++;
      } else if (!await this.mergeList(id, S, meta) && this.meta !== meta) return;
    }
    Store.lsWrite(); this.saveMeta(); this.reloadAll();
    if (copies) toast(`${copies} campaign${copies > 1 ? "s were" : " was"} changed on another device too; this device's version was kept as a copy`);
    Object.keys(meta.dirty).forEach(id => this.push(id));
    await this.offerStash();
  },

  /* signing out: send what's left, then put the browser's own data back. Anything that couldn't be sent stays here
     (still this account's copy) and goes up next time this account signs in. */
  async stop() {
    if (!this.on && !this.readMeta().owner) return;
    if (this.on && !this.offline) await this.flushAll(5000);
    this.saveMeta();
    if (Object.keys(this.readMeta().dirty).length) toast("Some changes couldn't reach your account yet. They're kept here and upload when you next sign in.");
    this.release(false);
  },
  /* back to browser-only data. Without `force`, unsent changes keep this account's copy here until it signs in again. */
  release(force) {
    const meta = this.readMeta();
    if (!meta.owner) return;
    if (!force && Object.keys(meta.dirty).length) return;
    Object.values(this.timers).forEach(clearTimeout); clearTimeout(this.retry);
    CLOUD_KEYS.forEach(k => localStorage.removeItem(k));
    try { const dr = JSON.parse(localStorage.getItem("dmforge.mapdraft.v1") || "null"); if (dr && dr.owner) localStorage.removeItem("dmforge.mapdraft.v1"); } catch { localStorage.removeItem("dmforge.mapdraft.v1"); } // an account's map drawing in progress (03d-map-editor-ui.js)
    const stash = lsJSON(STASH_KEY) || {};
    for (const [k, raw] of Object.entries(stash)) { try { localStorage.setItem(k, raw); } catch { } }
    localStorage.removeItem(STASH_KEY); localStorage.removeItem(SYNC_KEY);
    Object.assign(this, { on: false, uid: null, offline: false, timers: {}, busy: {}, again: {}, meta: { owner: null, v: {}, dirty: {}, gone: {}, listBase: {}, confirmedAt: null } });
    Store.mode = "local"; this.reloadAll();
  },
  /* set the browser's own data aside (added to anything already set aside) */
  stashAdd() {
    const stash = lsJSON(STASH_KEY) || {};
    for (const k of CLOUD_KEYS) {
      const raw = localStorage.getItem(k); if (raw == null) continue;
      if (stash[k] == null) { stash[k] = raw; continue; }
      try {
        const now = JSON.parse(raw), old = JSON.parse(stash[k]);
        const D = k === LS_KEY ? { items: v => v || [], make: l => l } : Object.values(CLOUD_LISTS).find(d => d.key === k);
        stash[k] = JSON.stringify(D.make(listUnion(D.items(old), D.items(now)), old, now));
      } catch { }
    }
    try { localStorage.setItem(STASH_KEY, JSON.stringify(stash)); } catch { toast("This browser is full, so its own campaigns couldn't be set aside"); }
  },
  /* once per account: add the browser's own data to the account (it also stays set aside for signing out) */
  async offerStash() {
    const stash = lsJSON(STASH_KEY); if (!stash || localStorage.getItem(STASH_OFFERED + this.uid)) return;
    const get = k => { try { return JSON.parse(stash[k] || "null"); } catch { return null; } };
    const camps = (get(LS_KEY) || []).filter(c => c && c.id), lists = Object.entries(CLOUD_LISTS).map(([id, D]) => [id, D.items(get(D.key))]);
    const count = { camps: camps.length, places: lists[0][1].length, npcs: lists[1][1].length, other: lists[2][1].length + lists[3][1].length };
    if (!count.camps && !count.places && !count.npcs && !count.other) return;
    localStorage.setItem(STASH_OFFERED + this.uid, "1");
    const what = [count.camps && `${count.camps} Tracker campaign${count.camps > 1 ? "s" : ""}`, count.places && `${count.places} World place${count.places > 1 ? "s" : ""}`,
      count.npcs && `${count.npcs} NPC${count.npcs > 1 ? "s" : ""}`, count.other && `${count.other} custom item${count.other > 1 ? "s" : ""} and monster${count.other > 1 ? "s" : ""}`].filter(Boolean).join(", ");
    const yes = await confirmBox("Add this browser's work to your account?",
      `This browser has ${what} saved without an account. Add them to your account, so they're on every device you sign in on? They also stay in this browser for when you're signed out.`, "Add them", { tone: "primary" });
    if (!yes) return;
    for (const c of camps) if (!Store.get(c.id)) { Store.cache.set(c.id, c); this.meta.dirty[c.id] = true; }
    for (const [id, items] of lists) { if (!items.length) continue; const D = CLOUD_LISTS[id], here = this.local(id); this.setLocal(id, D.make(listUnion(D.items(here), items), here, get(D.key))); this.meta.dirty[id] = true; }
    Store.lsWrite(); this.saveMeta(); this.reloadAll();
    Object.keys(this.meta.dirty).forEach(id => this.push(id));
    toast(`Added ${what} to your account`);
  },

  /* this browser's copy changed: send it to the account shortly */
  touch(id) {
    if (!this.on) return;
    this.meta.dirty[id] = true; this.saveMeta(); setBadge();
    if (this.busy[id]) this.again[id] = true; // an upload is on its way with the older copy: send again after it, and keep this marked unsent
    clearTimeout(this.timers[id]); this.timers[id] = setTimeout(() => this.push(id), 2500);
  },
  push(id) {
    clearTimeout(this.timers[id]); delete this.timers[id];
    if (!this.on || this.offline) return false;
    if (this.busy[id]) return this.busy[id];
    const meta = this.meta;
    const task = this.pushOne(id, meta).finally(() => {
      if (this.busy[id] !== task) return;
      delete this.busy[id];
      if (this.again[id]) {
        delete this.again[id];
        if (this.meta === meta && meta.dirty[id]) this.push(id);
      }
    });
    this.busy[id] = task;
    return task;
  },
  async pushOne(id, meta) {
    const data = this.local(id);
    if (!data) { delete meta.dirty[id]; this.saveMeta(); return true; }
    let r;
    try { r = await this.api("me/docs/" + id, { method: "PUT", body: { data, baseVersion: this.meta.v[id] || 0 } }); }
    catch { r = { ok: false, status: 0, data: {} }; }
    if (this.meta !== meta) return false;
    this.tooBig = this.tooBig || {};
    if (r.status === 413) this.tooBig[id] = 1; else delete this.tooBig[id];
    if (r.ok) {
      this.meta.v[id] = r.data.version;
      if (CLOUD_LISTS[id]) meta.listBase[id] = cloudListBase(CLOUD_LISTS[id], data);
      meta.confirmedAt = Date.now();
      if (!this.again[id]) delete this.meta.dirty[id];
    } else if (r.status === 409 && r.data.current) await this.clash(id, r.data.current, meta);
    else if (r.status === 413) toast(r.data.error || "Too large to save to your account");
    else if (r.status === 401 || r.status === 403) { /* signed out elsewhere: kept here until the next sign-in */ }
    else { this.timers[id] = setTimeout(() => this.push(id), 15000); } // offline or a server hiccup: try again
    if (this.meta !== meta) return false;
    this.saveMeta(); setBadge();
    return r.ok || !meta.dirty[id] || !!this.again[id];
  },
  async mergeList(id, current, meta) {
    const def = CLOUD_LISTS[id], here = this.local(id), base = meta.listBase[id];
    let merge = cloudListMerge(def, here, current.data, base);
    if (merge.conflicts.length) {
      const keep = await confirmBox(`${CLOUD_LIST_LABELS[id]} changed on another device`,
        `Keep this device's version of the ${merge.conflicts.length} conflicting record(s)? Cancel uses the account versions. Changes to different records are kept either way.`, "Keep this device's");
      if (this.meta !== meta) return false;
      const latest = this.local(id);
      // Don't apply a choice to records that changed while this prompt was open.
      if (JSON.stringify(latest) !== JSON.stringify(here)) return false;
      merge = cloudListMerge(def, here, current.data, base, keep);
    }
    if (!this.setLocal(id, merge.data)) return false;
    meta.v[id] = current.version;
    meta.listBase[id] = cloudListBase(def, current.data);
    return true;
  },
  /* another device saved since this one loaded it */
  async clash(id, current, meta) {
    if (!id.startsWith("c-")) {
      const D = CLOUD_LISTS[id];
      if (!await this.mergeList(id, current, meta)) { if (this.meta === meta) delete this.again[id]; return; }
      try { D.reload(); } catch { }
      this.again[id] = true; return;
    }
    meta.v[id] = current.version;
    const mine = Store.get(id), name = (mine && mine.name) || (current.data && current.data.name) || "This campaign";
    const keep = await confirmBox(`“${name}” was changed on another device`,
      "Keep the version on this device and replace the other one? Cancel loads the other device's version here instead.", "Keep this device's");
    if (this.meta !== meta) return;
    if (keep) { this.again[id] = true; return; }
    this.setLocal(id, current.data); Store.lsWrite(); delete this.meta.dirty[id];
    if (activeId === id && location.hash === "#tracker") renderTracker(); else renderCampList();
  },
  remove(id) {
    if (!this.on) return;
    clearTimeout(this.timers[id]); delete this.meta.dirty[id]; delete this.meta.v[id]; this.meta.gone[id] = true; this.saveMeta();
    if (this.offline) return;
    Promise.resolve(this.api("me/docs/" + id, { method: "DELETE" })).then(r => { if (r && r.ok) { delete this.meta.gone[id]; this.saveMeta(); } }).catch(() => { });
  },
  async flushAll(ms) {
    const ids = Object.keys(this.meta.dirty);
    await Promise.race([Promise.all(ids.map(id => this.push(id))), new Promise(r => setTimeout(r, ms))]);
  },
  async flushDocs(docIds) {
    const meta = this.meta;
    for (;;) {
      if (!this.on || this.meta !== meta) return false;
      const ids = [...new Set(docIds)].filter(id => meta.dirty[id] || this.busy[id]);
      if (!ids.length) return true;
      if ((await Promise.all(ids.map(id => this.push(id)))).includes(false)) return false;
    }
  },
  async flushForReload() {
    const meta = this.meta;
    while (this.on && this.meta === meta) {
      const ids = new Set([...Object.keys(meta.dirty), ...Object.keys(this.busy)]);
      if (!ids.size) return true;
      if ((await Promise.all([...ids].map(id => this.push(id)))).includes(false)) return false;
    }
    return this.meta === meta;
  },
};
/* leaving or hiding the page: a Tracker change still inside Store.save's 600 ms wait is written to this browser now,
   synchronously, so text typed just before a refresh or a closed tab isn't lost (QA, 2026-12-17). Registered before
   Cloud's own handler below, so a signed-in DM's change is also marked unsent and pushed. */
function storeFlushNow() {
  if (Store.mode === "db" || Store.readOnly) return;
  const ids = Object.keys(Store.timers).filter(id => Store.dirty[id]); if (!ids.length) return;
  try { if (!Store.lsWrite()) return; } catch { return; }
  for (const id of ids) { clearTimeout(Store.timers[id]); delete Store.timers[id]; delete Store.dirty[id]; if (Store.mode === "cloud") Cloud.touch(id); }
  setBadge();
}
addEventListener("pagehide", storeFlushNow);
document.addEventListener("visibilitychange", () => { if (document.hidden) storeFlushNow(); });
/* leaving the page or switching apps: send unsent changes now */
document.addEventListener("visibilitychange", () => { if (document.hidden && Cloud.on) Object.keys(Cloud.meta.dirty).forEach(id => Cloud.push(id)); });

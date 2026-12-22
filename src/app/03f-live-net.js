/* The Live table's connection layer (2026-12-08, docs/superpowers/specs/2026-12-08-live-table-design.md).
   The DM's browser hosts; each signed-in player's browser connects over one WebRTC data channel ("table", ordered, reliable).
   Introductions go through the campaign's /live routes: the player sends an offer and checks for the answer once a second for
   at most 30 s; nothing polls during play. Messages are JSON strings; pictures are a { t:"pic" } header then binary chunks. */
const LIVE = { role: null, sid: null, peers: new Map(), handlers: Object.create(null), ice: null, busy: new Set(), blobs: new Map(), dropped: new Set(), joining: false, auto: false, locked: false, beat: 0, sawOn: false, why: null, quiet: false, selfLeave: false, ending: false, rejoin: null };
const LIVE_RESERVED = ["peer", "leave", "blob", "unsteady", "steady"], LIVE_PIC_TYPES = ["image/webp", "image/png", "image/jpeg"], LIVE_PIC_MAX = 8 * 1024 * 1024;
const LIVE_CHUNK = 16 * 1024, LIVE_GATHER_MS = 3000, LIVE_ANSWER_MS = 30000, LIVE_BEAT_EVERY = 60000;
/* stage 2: a connection that goes "disconnected" gets 8 s to come back before it counts as dropped; after an unplanned
   drop a player tries to rejoin 2, 6, 20 and 60 s later, then waits for the change counter (nothing polls) */
const LIVE_GRACE_MS = 8000, LIVE_REJOIN_MS = [2000, 6000, 20000, 60000];
/* LIVE.why, the player's state for the cover over the map: "joining", "dropped" (the DM left, waiting), "off" (the table
   closed), "removed", "replaced" (open on another screen), or null (connected, or never live). Stage 5B: a join that fails says
   why as far as this page can tell: "notin" (not in this campaign), "noanswer" (the DM's browser never answered), "failed" (it
   answered but the link never opened: a blocked network), "nosite" (a request to the site failed: no cause is guessed), "nortc" (this browser can't make the connection at all) */
const LIVE_WHY_STOP = ["off", "removed", "replaced"];
const livePath = (x, cid = LIVE.camp ?? Portal.campId()) => `campaigns/${cid}/live${x || ""}`;
function liveHostCurrent() {
  return LIVE.role === "dm" && LIVE.camp === Portal.campId() &&
    LIVE.tracker === Portal.linkedTrackerId() && curCampForMap()?.id === LIVE.tracker && liveOnLiveMap();
}
/* the map that went live stays the players' map: a map shown in Run becomes it, but building, generating or opening
   another map outside Run pauses the table (the players keep the last scene) until the DM runs it (QA, 2026-12-17) */
function liveOnLiveMap() {
  if (typeof currentMap === "undefined" || !currentMap) return true;
  const id = liveMapId(currentMap);
  if (typeof MAPMODE !== "undefined" && MAPMODE.m === "run") LIVE.mapId = id;
  return !LIVE.mapId || LIVE.mapId === id;
}
/* The channel guard (stage 2): on the DM's page every player message is checked before any handler sees it.
   A string over LIVE_IN_MAX is dropped unread, the DM's own types are refused, and each type has a token bucket,
   [burst, ms per token], with "any" covering every message (liveRate). Handlers call liveRate(uid, m.t) themselves. */
const LIVE_IN_MAX = 2048;
const LIVE_DM_ONLY = ["scene", "map", "patch", "nope", "pulse", "replaced", "removed", "bubble", "rulers", "look", "dark", "marks"];
const LIVE_LIMITS = { hello: [2, 2000], move: [8, 125], ping: [1, 400], ruler: [15, 67], area: [3, 2000], areaDel: [5, 500], roll: [3, 1000], dash: [2, 1000], endTurn: [1, 1500], door: [2, 1000], draw: [6, 700], any: [60, 17] };
const LIVE_RATE = new Map(); /* uid -> Map<type, { n, at }> */
const LIVE_NOPE_AT = new Map(); /* uid -> when a rate-limited move last got its "nope" (at most one a second) */
function liveRate(uid, type) {
  if (!LIVE_LIMITS[type]) return false;
  let m = LIVE_RATE.get(uid); if (!m) LIVE_RATE.set(uid, m = new Map());
  const now = Date.now(), fill = k => {
    const [burst, ms] = LIVE_LIMITS[k]; let b = m.get(k);
    if (!b) m.set(k, b = { n: burst, at: now });
    else { b.n = Math.min(burst, b.n + (now - b.at) / ms); b.at = now; }
    return b;
  };
  const b = fill(type), any = type === "any" ? b : fill("any");
  if (b.n < 1 || any.n < 1) return false;
  b.n--; if (any !== b) any.n--;
  return true;
}
/* handlers are looked up as own keys only: a message type like "constructor" or "__proto__" finds nothing */
const liveHandlersOf = type => Object.prototype.hasOwnProperty.call(LIVE.handlers, type) ? LIVE.handlers[type] : null;
function liveOn(type, fn) { (liveHandlersOf(type) || (LIVE.handlers[type] = [])).push(fn); }
function liveFire(type, msg, uid) { for (const fn of (liveHandlersOf(type) || []).slice()) { try { fn(msg, uid); } catch (e) { console.error("live handler", e); } } }
async function liveIceServers() {
  if (LIVE.ice) { if (LIVE.iceKnown === undefined) LIVE.iceKnown = false; return LIVE.ice; }
  const r = await Portal.api("live/ice");
  const known = !!(r.ok && r.data && Array.isArray(r.data.iceServers));
  LIVE.ice = known ? r.data.iceServers : [{ urls: "stun:stun.l.google.com:19302" }];
  LIVE.iceKnown = known; /* stage 5B: the cover only speaks of the site's relay when the site's own list arrived */
  return LIVE.ice;
}
/* a description with every candidate in it (no trickle), after at most 3 s of gathering */
function liveGathered(pc) {
  return new Promise(res => {
    if (pc.iceGatheringState === "complete") return res();
    const done = () => { clearTimeout(t); pc.removeEventListener("icegatheringstatechange", on); res(); };
    const on = () => { if (pc.iceGatheringState === "complete") done(); };
    const t = setTimeout(done, LIVE_GATHER_MS);
    pc.addEventListener("icegatheringstatechange", on);
  });
}
function liveWire(uid, peer, dc) {
  peer.dc = dc; dc.binaryType = "arraybuffer";
  let head = null, parts = [];
  dc.onopen = () => { peer.state = "open"; liveFire("peer", { t: "peer", uid, name: peer.name }, uid); };
  dc.onclose = () => liveDrop(uid, peer);
  dc.onmessage = ev => {
    if (typeof ev.data === "string") {
      const dm = LIVE.role === "dm";
      if (dm && ev.data.length > LIVE_IN_MAX) return; /* a player's message is small: drop a big one unread */
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (!m || typeof m.t !== "string" || m.t.length > 32 || LIVE_RESERVED.includes(m.t)) return; /* the sender can't pose as the built-in events */
      if (m.t === "pic") { if (!dm) head = m; return; } /* players never send pictures: on the DM's page a header starts nothing */
      if (dm && (peer.state !== "open" || LIVE_DM_ONLY.includes(m.t) || !liveRate(uid, "any"))) return; /* nothing from a player being removed; no DM-only types; no flood */
      liveFire(m.t, m, uid); return;
    }
    if (LIVE.role === "dm" || !head) return; /* binary chunks only come from the DM */
    const h = head; head = null;
    if (typeof h.id !== "string" || h.id.length > 64) return;
    const key = uid + "|" + h.id;
    if (LIVE.dropped.has(key)) { if (h.last) LIVE.dropped.delete(key); return; }
    const type = typeof h.type === "string" ? h.type : "";
    const acc = LIVE.blobs.get(key) || { parts: [], bytes: 0, type, uid };
    acc.parts.push(ev.data); acc.bytes += ev.data.byteLength; LIVE.blobs.set(key, acc);
    if (!LIVE_PIC_TYPES.includes(acc.type) || acc.bytes > LIVE_PIC_MAX) { LIVE.blobs.delete(key); if (!h.last) LIVE.dropped.add(key); return; }
    if (h.last) { LIVE.blobs.delete(key); liveFire("blob", { t: "blob", id: h.id, blob: new Blob(acc.parts, { type: acc.type }) }, uid); }
  };
}
function liveDrop(uid, peer) {
  clearTimeout(peer.grace); peer.grace = 0;
  if (peer.state !== "closed") {
    peer.state = "closed";
    try { peer.dc && peer.dc.close(); } catch { }
    try { peer.pc.close(); } catch { }
    for (const k of [...LIVE.blobs.keys()]) if (k.startsWith(uid + "|")) LIVE.blobs.delete(k);
    for (const k of [...LIVE.dropped]) if (k.startsWith(uid + "|")) LIVE.dropped.delete(k);
    if (LIVE.peers.get(uid) === peer) { LIVE.peers.delete(uid); LIVE_RATE.delete(uid); LIVE_NOPE_AT.delete(uid); liveFire("leave", { t: "leave", uid }, uid); }
  }
}
/* both sides' onconnectionstatechange: ride out a short "disconnected" (Wi-Fi blips), drop at once on failed or closed */
function livePeerState(uid, peer, state) {
  if (!peer || peer.state === "closed") return;
  if (state === "disconnected") {
    if (peer.grace) return;
    peer.unsteady = true; liveFire("unsteady", { t: "unsteady", uid }, uid);
    peer.grace = setTimeout(() => { peer.grace = 0; liveDrop(uid, peer); }, LIVE_GRACE_MS);
  } else if (state === "connected") {
    clearTimeout(peer.grace); peer.grace = 0;
    if (peer.unsteady) { peer.unsteady = false; liveFire("steady", { t: "steady", uid }, uid); }
  } else if (state === "failed" || state === "closed") liveDrop(uid, peer);
}
async function liveHostStart() {
  const cid=Portal.campId(), tracker=Portal.linkedTrackerId();
  const r = await Portal.api(livePath("",cid), { method: "POST" });
  if (!r.ok) throw new Error((r.data && r.data.error) || "Couldn't start the live table");
  if (Portal.campId() !== cid) {
    await Portal.api(livePath("",cid),{method:"DELETE"});
    throw new Error("The active campaign changed. Open this campaign again to host it.");
  }
  LIVE.role = "dm"; LIVE.sid = r.data.sid; LIVE.camp=cid; LIVE.tracker=tracker; LIVE.mapId = currentMap ? liveMapId(currentMap) : null; LIVE.pauseSaid = false;
  liveBeatStart(); liveWakeSync();
  /* stage 5A: a resumed table tells the new session who was removed before any waiting offer is answered */
  if (typeof liveBlockSync === "function") await liveBlockSync();
  if (LIVE.role !== "dm" || LIVE.sid !== r.data.sid) return;
  await liveFetchOffers();
}
async function liveHostStop() {
  liveDropAll();
  LIVE.busy.clear(); const was = LIVE.role === "dm", cid=LIVE.camp, sid=LIVE.sid;
  LIVE.role = null; LIVE.sid = null; LIVE.camp=null; LIVE.tracker=null; LIVE.mapId = null; liveBeatStop(); liveWakeSync();
  if (typeof liveResumeClear === "function") liveResumeClear(); /* the DM's own End (or a campaign switch): nothing to resume */
  if (typeof liveMoveReset === "function") liveMoveReset();
  if (was && cid) await Portal.api(livePath(sid ? "?sid=" + encodeURIComponent(sid) : "",cid), { method: "DELETE" });
}
/* the DM's own End (or losing the table): every player drops, with no "left the table" notices */
function liveDropAll() {
  LIVE.ending = true;
  try { for (const [uid, p] of [...LIVE.peers]) liveDrop(uid, p); } finally { LIVE.ending = false; }
}
/* Stage 5A (2026-12-21): the hosting screen stays awake. While this tab hosts and is visible it holds a screen wake lock; the
   browser drops the lock when the tab is hidden, so it is asked for again when the tab shows. End, a closed table and a
   takeover release it. Browsers without wake locks do nothing here (Go live keeps its phone warning for them). */
let LIVE_WAKE = null, liveWakeBusy = false;
const liveWakeCan = () => !!(navigator.wakeLock && typeof navigator.wakeLock.request === "function");
async function liveWakeSync() {
  if (!liveWakeCan()) return;
  if (LIVE.role !== "dm") { const w = LIVE_WAKE; LIVE_WAKE = null; if (w) { try { await w.release(); } catch { } } return; }
  if (LIVE_WAKE || liveWakeBusy || document.visibilityState !== "visible") return;
  liveWakeBusy = true;
  try {
    const w = await navigator.wakeLock.request("screen");
    if (LIVE.role !== "dm") { try { await w.release(); } catch { } }
    else { LIVE_WAKE = w; if (w && w.addEventListener) w.addEventListener("release", () => { if (LIVE_WAKE === w) LIVE_WAKE = null; }); }
  } catch { /* refused (battery saver, no permission): the table still works */ }
  finally { liveWakeBusy = false; }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") liveWakeSync(); });
/* The hosting tab's heartbeat: about once a minute, so a table whose tab crashed or lost its connection (no pagehide)
   counts as off on the server after 3 minutes. A refusal means the table closed (or another tab took it over). */
function liveBeatStart() { liveBeatStop(); LIVE.beat = setInterval(liveBeat, LIVE_BEAT_EVERY); }
function liveBeatStop() { clearInterval(LIVE.beat); LIVE.beat = 0; }
async function liveBeat() {
  if (LIVE.role !== "dm" || !LIVE.sid || !LIVE.camp) { liveBeatStop(); return; }
  const sid = LIVE.sid, cid = LIVE.camp;
  if (typeof liveResumeSave === "function") liveResumeSave(true); /* keeps the reload snapshot's time fresh */
  if (typeof liveBlockSync === "function") liveBlockSync(); /* a removal the server hasn't heard yet is told again */
  const r = await Portal.api(livePath("/beat", cid), { method: "PUT", body: { sid } });
  if (r.status !== 409 || LIVE.role !== "dm" || LIVE.sid !== sid) return;
  const g = await Portal.api(livePath("", cid));
  if (LIVE.role !== "dm" || LIVE.sid !== sid) return;
  if (g.ok && g.data && g.data.on && g.data.sid !== sid) liveTakenOver(); else liveHostClosed();
}
/* The hosting tab goes away (closed, reloaded, navigated): end its table on the server, so players aren't told the DM
   is live. Only this tab's own session: the server ignores an end for a session id that isn't current (a takeover). */
window.addEventListener("pagehide", () => {
  if (LIVE.role !== "dm" || !LIVE.sid || !LIVE.camp) return;
  if (typeof liveResumeSave === "function") liveResumeSave(true); /* stage 5A: a reload within 3 minutes goes live again by itself */
  try { fetch("/api/" + livePath("?sid=" + encodeURIComponent(LIVE.sid), LIVE.camp), { method: "DELETE", keepalive: true, credentials: "same-origin" }).catch(() => { }); } catch { }
});
/* back from the back/forward cache: that pagehide ended the table, so find out at once */
window.addEventListener("pageshow", e => { if (e.persisted && LIVE.role === "dm") liveBeat(); });
async function liveFetchOffers() {
  if (LIVE.role !== "dm") return;
  const r = await Portal.api(livePath("/offers"));
  if (!r.ok || !r.data || !Array.isArray(r.data.offers)) return;
  for (const o of r.data.offers) {
    const key = o.uid + "|" + o.sdp;
    if (LIVE.busy.has(key)) continue;
    if (typeof LIVE_REMOVED !== "undefined" && LIVE_REMOVED.has(o.uid)) continue; /* a removed player is never answered, whatever the server's list says */
    LIVE.busy.add(key);
    try { await liveAnswer(o); } catch (e) { console.error("live answer", e); }
  }
}
async function liveAnswer(o) {
  if (typeof LIVE_REMOVED !== "undefined" && LIVE_REMOVED.has(o.uid)) return;
  const old = LIVE.peers.get(o.uid);
  if (old) {
    /* The server permits one peer per member. Tell a displaced player's other tab/device
       to stop its automatic reconnect loop before closing it, or it can race the new offer. */
    liveSend(o.uid, { t: "replaced" });
    LIVE.quiet = true; try { liveDrop(o.uid, old); } finally { LIVE.quiet = false; } /* the same player again: no "left" and "back" notices */
  }
  const pc = new RTCPeerConnection({ iceServers: await liveIceServers() });
  const peer = { pc, dc: null, name: String(o.name || "Player"), state: "connecting", swap: !!old };
  LIVE.peers.set(o.uid, peer);
  pc.ondatachannel = ev => liveWire(o.uid, peer, ev.channel);
  pc.onconnectionstatechange = () => livePeerState(o.uid, peer, pc.connectionState);
  await pc.setRemoteDescription({ type: "offer", sdp: o.sdp });
  await pc.setLocalDescription(await pc.createAnswer());
  await liveGathered(pc);
  if (LIVE.peers.get(o.uid) !== peer) return;
  await Portal.api(livePath("/answer"), { method: "PUT", body: { uid: o.uid, sdp: pc.localDescription.sdp } });
  /* the DM hears about a player whose link never opens (free STUN can't cross every network), instead of silence (QA 2026-12-19) */
  setTimeout(() => { if (LIVE.role === "dm" && LIVE.peers.get(o.uid) === peer && peer.state !== "open" && peer.state !== "closed" && typeof toast === "function") { toast(`${peer.name} couldn't connect to the table. Their network may block a direct link: Wi-Fi often works where phone data doesn't.`); liveDrop(o.uid, peer); } }, 25000);
}
async function liveJoin() {
  if (LIVE.joining) return false;
  LIVE.joining = true; LIVE.joinAt = Date.now(); LIVE.joinStep = "start";
  /* stage 5B: a join that takes long says what it is waiting for (liveOverlay reads joinAt and joinStep) */
  const slow = setTimeout(() => { if (LIVE.joining && typeof liveOverlay === "function") liveOverlay(); }, LIVE_SLOW_MS + 50);
  const was = LIVE.why === "dropped"; /* a rejoin after a drop keeps "The DM left, waiting…" even when it fails */
  if (LIVE.why !== "dropped" && LIVE.why !== "removed") LIVE.why = "joining"; /* a rejoin after a drop keeps "The DM left, waiting…" */
  try {
    LIVE.selfLeave = true; try { liveLeave(); } finally { LIVE.selfLeave = false; } /* a clean start: not the player's own Leave */
    const cid=Portal.campId();
    const s = await Portal.api(livePath("",cid));
    if (s.status === 403 && !was) LIVE.why = "notin"; /* stage 5B: not a member of this campaign */
    else if (!s.ok && !was) LIVE.why = "nosite"; /* the site answered with an error: no cause is guessed */
    if (s.ok && s.data && !s.data.on) { LIVE.why = LIVE.sawOn ? "off" : null; liveBanner(false); } /* the table went while we weren't looking */
    if (s.ok && s.data && s.data.removed) { LIVE.why = "removed"; LIVE.auto = false; liveBanner(false); return false; } /* the DM removed us: no offer */
    if (s.ok && s.data && LIVE.why === "removed") LIVE.why = "joining"; /* a new Go live (or Let back in) */
    if (!s.ok || !s.data.on || Portal.campId()!==cid) return false;
    LIVE.sawOn = true;
    if (typeof RTCPeerConnection !== "function") { if (!was) LIVE.why = "nortc"; return false; }
    const pc = new RTCPeerConnection({ iceServers: await liveIceServers() });
    const peer = { pc, dc: null, name: "DM", state: "connecting" };
    LIVE.peers.set("dm", peer); LIVE.role = "player"; LIVE.sid = s.data.sid; LIVE.camp=cid;
    pc.onconnectionstatechange = () => livePeerState("dm", peer, pc.connectionState);
    const opened = new Promise(res => { const dc = pc.createDataChannel("table", { ordered: true }); liveWire("dm", peer, dc); const prev = dc.onopen; dc.onopen = () => { prev(); res(true); }; });
    await pc.setLocalDescription(await pc.createOffer());
    await liveGathered(pc);
    /* no way out of this browser at all (WebRTC switched off, a blocking extension): the DM could never reach it. Only when
       gathering really finished with nothing; one that is still going (a slow network) sends its offer as before */
    if (pc.iceGatheringState === "complete" && !/^a=candidate:/m.test(pc.localDescription.sdp || "")) { if (!was) LIVE.why = "nortc"; liveDrop("dm", peer); return false; }
    LIVE.joinStep = "answer";
    const put = await Portal.api(livePath("/offer",cid), { method: "PUT", body: { sid: s.data.sid, sdp: pc.localDescription.sdp } });
    if (!put.ok) {
      if (put.status === 403 && put.data && put.data.removed) { LIVE.why = "removed"; LIVE.auto = false; }
      else if (put.status === 409 && !was) LIVE.why = "off"; /* the table closed or started again while we were getting ready */
      else if (!was) LIVE.why = "nosite";
      liveDrop("dm", peer); return false;
    }
    const t0 = Date.now(); let sdp = null;
    while (!sdp && Date.now() - t0 < LIVE_ANSWER_MS && peer.state !== "closed") {
      await new Promise(r => setTimeout(r, 1000));
      const a = await Portal.api(livePath("/answer",cid));
      if (a.ok && a.data && a.data.sdp) sdp = a.data.sdp;
      else if (a.ok && a.data && a.data.closed) { LIVE.why = "off"; break; } /* the table closed: don't wait out the 30 s */
    }
    if (!sdp || Portal.campId()!==cid || LIVE.peers.get("dm")!==peer) { if (!sdp && LIVE.why === "joining" && !was && Portal.campId() === cid) LIVE.why = "noanswer"; liveDrop("dm", peer); return false; }
    LIVE.joinStep = "link";
    await pc.setRemoteDescription({ type: "answer", sdp });
    const ok = await Promise.race([opened, new Promise(r => setTimeout(() => r(false), 15000))]);
    if (!ok) { if (!was) LIVE.why = "failed"; liveDrop("dm", peer); return false; }
    liveBanner(false); LIVE.auto = true; LIVE.why = null; liveRejoinStop(); /* from now on the table is rejoined by itself when the DM comes back */
    return true;
  } catch (e) {
    /* before the DM's answer arrived nothing is known about the link: a request that threw (offline, the site down) gets a
       neutral reason. Only a failure while linking to the DM's browser is "failed" */
    console.error("live join", e); if (LIVE.why === "joining" && !was) LIVE.why = LIVE.joinStep === "link" ? "failed" : "nosite"; return false;
  }
  finally { clearTimeout(slow); LIVE.joining = false; LIVE.joinStep = null; if (LIVE.why === "joining") LIVE.why = null; }
}
/* ---- stage 5B (2026-12-22): connection help ----
   Whether the site handed out a relay (a TURN server) with its connection servers: a yes or no, never an address or a key. */
const LIVE_SLOW_MS = 8000;
const liveHasRelay = list => (Array.isArray(list) ? list : []).some(sv => [].concat(sv && sv.urls || []).some(u => typeof u === "string" && /^turns?:/i.test(u)));
/* Test my connection (the DM's button; it starts no table). Asks the site for its connection servers, then lets a throwaway
   connection gather its own ways in for at most 5 s and sorts them: "host" (this network only), "srflx" (reachable directly
   from outside) and "relay" (through the site's relay). Returns { ok, direct: "yes" | "lan" | "no", relay: "ok" | "unreachable" | "none" }
   or { ok: false, why: "site" | "rtc" }. */
async function liveConnTest() {
  let r; try { r = await Portal.api("live/ice"); } catch { r = null; }
  if (!r || !r.ok || !r.data || !Array.isArray(r.data.iceServers)) return { ok: false, why: "site" };
  if (typeof RTCPeerConnection !== "function") return { ok: false, why: "rtc" };
  const servers = r.data.iceServers, hasRelay = liveHasRelay(servers), seen = new Set();
  let pc = null;
  try {
    pc = new RTCPeerConnection({ iceServers: servers });
    const done = new Promise(res => {
      const t = setTimeout(res, 5000);
      pc.onicecandidate = ev => {
        const c = ev && ev.candidate;
        if (!c || !c.candidate) { if (!c) { clearTimeout(t); res(); } return; }
        const m = / typ (host|srflx|prflx|relay)\b/.exec(String(c.candidate)); if (m) seen.add(m[1]);
        if (seen.has("srflx") && (seen.has("relay") || !hasRelay)) { clearTimeout(t); res(); } /* everything there is to learn */
      };
    });
    pc.createDataChannel("test");
    await pc.setLocalDescription(await pc.createOffer());
    await done;
  } catch { return { ok: false, why: "rtc" }; }
  finally { try { if (pc) { pc.onicecandidate = null; pc.close(); } } catch { } }
  return { ok: true, direct: seen.has("srflx") || seen.has("prflx") ? "yes" : seen.has("host") ? "lan" : "no", relay: !hasRelay ? "none" : seen.has("relay") ? "ok" : "unreachable" };
}
/* the result in plain words: [line, line] for the DM */
function liveConnTestText(t) {
  if (!t || !t.ok) return [t && t.why === "rtc" ? "This browser can't make the connections a live table needs (WebRTC is switched off or blocked). Try another browser, or turn off any extension or VPN that blocks it." : "Couldn't reach the site to check. Make sure you're online and signed in, then try again."];
  const direct = t.direct === "yes" ? "Direct connections: yes. Players on most home Wi-Fi can connect to this browser."
    : t.direct === "lan" ? "Direct connections: only on this network. Players on the same Wi-Fi can connect; players elsewhere need the relay."
    : "Direct connections: no. This browser or network blocks them (a VPN, a privacy extension or a strict firewall can do that).";
  const relay = t.relay === "ok" ? "Relay: working. Players on phone data or strict networks can connect through it."
    : t.relay === "unreachable" ? "Relay: set up on this site, but this network couldn't reach it. Try another network."
    : "Relay: not set up on this site. Players on phone data or strict school and office networks may not be able to connect: ask them to use Wi-Fi. The site's owner can add a relay in the site's settings.";
  return [direct, relay];
}
/* the bounded rejoin after an unplanned drop: one schedule at a time, tries at LIVE_REJOIN_MS after the drop, each starting
   with liveJoin's one GET live; it stops on success, when the table is off, or when the player was removed or replaced */
function liveRejoin() {
  if (LIVE.rejoin) return;
  const r = LIVE.rejoin = { i: 0, t: 0, at: Date.now() };
  const next = () => {
    if (LIVE.rejoin !== r) return;
    if (r.i >= LIVE_REJOIN_MS.length || LIVE_WHY_STOP.includes(LIVE.why) || !LIVE.auto) { LIVE.rejoin = null; return; }
    r.t = setTimeout(async () => {
      if (LIVE.rejoin !== r) return;
      r.i++;
      const p = LIVE.peers.get("dm");
      if (p && p.state === "open") { LIVE.rejoin = null; return; }
      if (!LIVE.joining) {
        const ok = await liveJoin();
        if (LIVE.rejoin !== r) return;
        if (typeof liveOverlay === "function") liveOverlay();
        if (ok) { LIVE.rejoin = null; return; }
      }
      next();
    }, Math.max(0, r.at + LIVE_REJOIN_MS[r.i] - Date.now()));
  };
  next();
}
function liveRejoinStop() { if (LIVE.rejoin) { clearTimeout(LIVE.rejoin.t); LIVE.rejoin = null; } }
/* a planned leave (the player's own, a new join replacing the old peer, replaced, removed): LIVE.quiet while it runs */
function liveLeave() {
  if (!LIVE.selfLeave) liveRejoinStop(); /* a join's own clean start doesn't end the schedule it belongs to; any other leave does */
  LIVE.quiet = true;
  try { for (const [uid, p] of [...LIVE.peers]) liveDrop(uid, p); } finally { LIVE.quiet = false; }
  if (LIVE.role === "player") { LIVE.role = null; LIVE.sid=null; LIVE.camp=null; }
}
liveOn("replaced", (m, uid) => {
  if (LIVE.role !== "player" || uid !== "dm") return;
  LIVE.auto = false; LIVE.why = "replaced"; liveRejoinStop();
  liveLeave();
  if (typeof liveOverlay === "function") liveOverlay();
});
/* the DM removed this player: leave, and don't come back by yourself until the DM's next Go live */
liveOn("removed", (m, uid) => {
  if (LIVE.role !== "player" || uid !== "dm") return;
  LIVE.auto = false; LIVE.why = "removed"; liveRejoinStop();
  liveLeave(); liveBanner(false);
  if (typeof liveOverlay === "function") liveOverlay();
});
/* the "The DM is live" banner (players): text only, no HTML from outside */
function liveBanner(on) {
  let b = document.getElementById("liveBanner");
  if (!on) { if (b) b.remove(); return; }
  if (b) return;
  b = document.createElement("div"); b.id = "liveBanner";
  b.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:60;background:#2a2118;color:#f3e3b8;border:1px solid #c9a24b;border-radius:8px;padding:8px 14px;display:flex;gap:10px;align-items:center;width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box";
  const s = document.createElement("span"); s.textContent = "The DM is live";
  const j = document.createElement("button"); j.type = "button"; j.className = "btn primary"; j.textContent = "Join the table"; /* the app's main button, not the browser's grey */
  j.addEventListener("click", () => { if (location.hash === "#live") route(); else location.hash = "live"; }); /* the table view joins */
  b.append(s, j); document.body.appendChild(b);
}
async function liveOnPulse() {
  if (LIVE.camp && LIVE.camp !== Portal.campId()) {
    if (LIVE.role === "dm") { await liveHostStop(); liveUi(); }
    else { liveLeave(); LIVE.auto=false; liveBanner(false); }
  }
  if (!Portal.campId()) return;
  if (Portal.isDM()) liveBanner(false); /* a banner left from another campaign */
  if (LIVE.role === "dm") {
    const g = await Portal.api(livePath());
    if (g.ok && g.data && g.data.on && g.data.sid !== LIVE.sid) { liveTakenOver(); return; } /* another tab started hosting */
    if (g.ok && g.data && !g.data.on && LIVE.role === "dm") { liveHostClosed(); return; } /* ended elsewhere, or went quiet */
    await liveFetchOffers(); return;
  }
  if (Portal.isDM()) { liveBanner(false); return; } /* a banner left from another campaign */
  const connected = LIVE.peers.get("dm");
  if (LIVE.role === "player" && connected && connected.state === "open" && LIVE.sid) { liveBanner(false); return; }
  const r = await Portal.api(livePath());
  if (!r.ok) return;
  if (r.data.removed) { LIVE.why = "removed"; LIVE.auto = false; liveRejoinStop(); liveBanner(false); if (typeof liveOverlay === "function") liveOverlay(); return; } /* no banner, no auto-join */
  if (LIVE.why === "removed") LIVE.why = null; /* the DM went live again, or let us back in */
  if (r.data.on) { LIVE.sawOn = true; if (LIVE.why === "off") LIVE.why = null; } else if (LIVE.sawOn && !LIVE.joining) LIVE.why = "off";
  const mine = LIVE.peers.get("dm"), isConnected = mine && mine.state === "open";
  if (r.data.on && LIVE.auto && !LIVE.joining && (!isConnected || (LIVE.sid && r.data.sid !== LIVE.sid))) { liveJoin(); return; } /* the DM came back (or started again): rejoin without a click */
  const onTable = !!document.querySelector("#view-live.active"); /* sitting on the table: join without a click, no banner over its bar */
  if (r.data.on && !isConnected && onTable && !LIVE.joining && LIVE.why !== "replaced") { liveBanner(false); const j = liveJoin(); if (typeof liveOverlay === "function") { liveOverlay(); j.then(liveOverlay); } return; }
  if (r.data.on && !isConnected && !onTable) liveBanner(true);
  else liveBanner(false);
  if (!r.data.on && LIVE.role === "player") liveLeave();
  if (typeof liveOverlay === "function") liveOverlay();
}
/* a player being removed ("removing", set right after their "removed" goes out) is sent nothing more */
function liveSend(uid, msg) {
  const p = LIVE.peers.get(LIVE.role === "player" ? "dm" : uid);
  if (p && p.state !== "removing" && p.dc && p.dc.readyState === "open") { try { p.dc.send(JSON.stringify(msg)); } catch { } }
}
function liveSendAll(fn) {
  for (const uid of LIVE.peers.keys()) { const m = fn(uid); if (m) liveSend(uid, m); }
}
async function liveSendBlob(uid, id, blob) {
  const p = LIVE.peers.get(LIVE.role === "player" ? "dm" : uid);
  if (!p || p.state === "removing" || !p.dc || p.dc.readyState !== "open") return;
  const dc = p.dc, buf = await blob.arrayBuffer(), n = Math.max(1, Math.ceil(buf.byteLength / LIVE_CHUNK));
  dc.bufferedAmountLowThreshold = 256 * 1024;
  for (let i = 0; i < n; i++) {
    if (dc.readyState !== "open" || p.state === "removing") return;
    if (dc.bufferedAmount > 1024 * 1024) await new Promise(res => { dc.addEventListener("bufferedamountlow", res, { once: true }); setTimeout(res, 2000); });
    dc.send(JSON.stringify({ t: "pic", id, n, i, last: i === n - 1, type: blob.type }));
    dc.send(buf.slice(i * LIVE_CHUNK, (i + 1) * LIVE_CHUNK));
  }
}

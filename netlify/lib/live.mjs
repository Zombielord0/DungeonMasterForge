// The live table's introductions (docs/superpowers/specs/2026-12-08-live-table-design.md). The DM's browser hosts a WebRTC
// table; the server only passes the first handshake messages (offers and answers) and tells pages whether a table is open.
export const LIVE_MAX_SDP = 20000;
export const LIVE_HANDSHAKE_MS = 2 * 60 * 1000; /* an unanswered offer, or an unfetched answer, goes stale after this */
export const LIVE_SESSION_MS = 12 * 60 * 60 * 1000;
/* the hosting DM's tab stamps `beat` about once a minute; a table with no heartbeat for this long counts as off
   (a crashed tab or a lost connection, where pagehide never ran) */
export const LIVE_BEAT_MS = 3 * 60 * 1000;
export const LIVE_MAX_BLOCKED = 100;
export const liveIsOn = (r, now) => !!(r && r.sid && now - r.at < LIVE_SESSION_MS && now - (r.beat || r.at) < LIVE_BEAT_MS);
const STUN = { urls: "stun:stun.cloudflare.com:3478" };

/* a session description is text from the browser: only accept the plain shape, and never very big */
export const liveSdpOk = s => typeof s === "string" && s.startsWith("v=0") && s.length <= LIVE_MAX_SDP;

export const liveBlank = () => ({ sid: null, dm: null, at: 0, beat: 0, blocked: [], offers: {}, answers: {} });

/* drops offers and answers older than two minutes (every entry carries `at`) */
export function livePrune(rec, now) {
  const keep = o => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v && now - v.at < LIVE_HANDSHAKE_MS));
  return { ...rec, offers: keep(rec.offers), answers: keep(rec.answers) };
}

/* ICE servers for the players' and DM's browsers. Cloudflare's TURN service when both keys are set (the provider call is
   only here, so another provider can replace it); otherwise, or on any failure, STUN only. */
export async function liveIce(env, fetchFn) {
  const id = env && env.FORGE_TURN_KEY_ID, token = env && env.FORGE_TURN_API_TOKEN;
  if (id && token) {
    try {
      const r = await fetchFn(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`, {
        method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ ttl: 86400 }), signal: AbortSignal.timeout(5000),
      });
      if (r && r.ok) {
        const d = await r.json();
        const list = Array.isArray(d && d.iceServers) ? d.iceServers : d && d.iceServers ? [d.iceServers] : [];
        /* port 53 URLs are blocked by browsers and, without trickle ICE, stall gathering until it times out */
        const ok = list.map(sv => ({ ...sv, urls: [].concat(sv && sv.urls || []).filter(u => typeof u === "string" && !/:53(\?|$)/.test(u)) })).filter(sv => sv.urls.length);
        if (ok.length) return { iceServers: ok };
      }
    } catch { /* fall through to STUN */ }
  }
  return { iceServers: [STUN] };
}

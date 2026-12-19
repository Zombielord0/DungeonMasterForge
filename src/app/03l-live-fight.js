/* The Live table, stage 4 (2026-12-17): the fight and the DM's handout on every player's table. Docs: docs/features/live-table.md, "Fights on the table".
   What a player is sent is built here from the same turn order the TV shows (tvInitRows), but made player-safe for that one player:
   a foe's name and Bloodied/Down are given only while a token of it is in that player's scene (an aliased one by its alias),
   a hidden hero's row goes only to its own player, and a foe's notes, HP and conditions never leave the DM's browser. */
const LIVE_HANDOUT = { rev: 0, p: null, id: "" }; /* the picture being shown: its id, and the encoded blob (Promise) */

/* the turn order for one player: { round, rows: [{ n (name), cur, s (Bloodied/Down), c (condition names), u (not seen) }] } or null outside a fight.
   sent: that player's scene tokens, by id; tokens: every token on the DM's map. */
function liveFightFor(uid, f, tokens, sent) {
  if (!f) return null;
  const rows = [], taken = new Set();
  for (const r of tvInitRows(f.c, f.e, { conds: true, keys: true })) {
    if (rows.length >= 40) break;
    const key = r.key; let own = tokens.find(t => r.foe || r.ally ? t.foeId === key : t.partyId === key);
    /* QA 2026-12-19: a foe token placed by hand (no link to the fight) counts by its name, one token per foe */
    if (!own && (r.foe || r.ally)) { own = tokens.find(t => t.foeId === undefined && !taken.has(t) && String(t.name || "").trim().toLowerCase() === String(r.name || "").trim().toLowerCase()); if (own) taken.add(own); }
    if (!r.foe && !r.ally) {
      /* a hero: a hidden hero's row only goes to the hero's own player (the token is in their scene) */
      if (own && own.hidden && !sent.has(String(own.id))) continue;
      rows.push({ n: liveCleanLabel(r.name, 60), cur: !!r.cur, s: "", c: (r.conds || []).slice(0, 6).map(x => liveCleanLabel(x, 24)) });
      continue;
    }
    const seen = own && sent.get(String(own.id));
    if (!seen) continue; /* a foe this player can't see isn't in their turn order at all, not even as a blank row (owner, 2026-12-17) */
    rows.push({ n: liveCleanLabel(seen.name, 60), cur: !!r.cur, s: seen.state === "Bloodied" || seen.state === "Down" ? seen.state : "", c: [] });
  }
  return { round: Math.max(0, Math.min(999, +f.e.round || 0)), rows };
}
function liveCleanLabel(s, n) { return String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f-\u009f]/g, "").slice(0, n); }
/* the key of whoever's turn it is (a party entry's id or a foe's id), or "" */
function liveFightTurnKey(f) { return f && f.e && f.e.turn != null ? String(f.e.turn) : ""; }

/* ---- the DM's handout (HOST.show === "handout"): shown to every player as a pop-up over the table ---- */
function liveHandoutNow() { return HOST.show === "handout" && HOST.handout && HOST.handout.width ? HOST.handout : null; }
/* { id, w, h } for the scene, or null. The id changes with every new handout (HOST.handoutRev) */
function liveHandoutScene() {
  const cv = liveHandoutNow(); if (!cv) return null;
  const k = Math.min(1, 2000 / Math.max(cv.width, cv.height));
  return { id: "h" + (HOST.handoutRev || 0), w: Math.round(cv.width * k), h: Math.round(cv.height * k) };
}
/* the encoded handout, made once per handout and kept for the players who still need it */
function liveHandoutBlob(id) {
  if (LIVE_HANDOUT.id !== id || !LIVE_HANDOUT.p) {
    const cv = liveHandoutNow(), sc = liveHandoutScene(); if (!cv || !sc || sc.id !== id) return null;
    const out = document.createElement("canvas"); out.width = sc.w; out.height = sc.h; out.getContext("2d").drawImage(cv, 0, 0, sc.w, sc.h);
    LIVE_HANDOUT.id = id; LIVE_HANDOUT.p = liveEncodePicture(out);
  }
  return LIVE_HANDOUT.p;
}

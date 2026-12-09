/* The Live table: what each player is sent (2026-12-08, docs/superpowers/specs/2026-12-08-live-table-design.md).
   Only this file decides what leaves the DM's browser for a player. A scene holds the map's size, the fog, and tokens with
   their name (or alias), place, size, facing, picture id, "Bloodied"/"Down", and whether the token is the player's own.
   Never added here: room key text, HP, AC, notes, foes on hidden squares, secret doors, traps. */
const LIVE_PICS = new Map(); /* picture id -> data URL, filled as scenes are built, for the sender to ship */
function liveMapId(d) { return fogKey(d.params); }
function livePicId(s) { /* a short hash of the data URL: the same picture always gets the same id */
  let h = 0x811c9dc5, g = 0x01000193 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); g = Math.imul(g + s.charCodeAt(i), 0x85ebca6b) ^ (g >>> 13); }
  return (h >>> 0).toString(36) + (g >>> 0).toString(36) + s.length.toString(36);
}
function liveMapPpg(d) { return Math.min(70, Math.floor(4096 / Math.max(d.W, d.H))); }
async function liveMapPicture(d) {
  const ppg = liveMapPpg(d), cv = mapVttPicture(d, ppg);
  let blob = await new Promise(r => cv.toBlob(r, "image/webp", 0.85));
  if (!blob || blob.type !== "image/webp") blob = await new Promise(r => cv.toBlob(r, "image/jpeg", 0.85));
  return { blob, ppg };
}
function liveSceneFor(uid) {
  const d = currentMap, c = curCampForMap(); if (!d) return null;
  const ppg = liveMapPpg(d);
  /* fail closed: the DM's fog counts only when it is this map's; otherwise every square is hidden (party tokens still go) */
  const fog = HOST.fog && HOST.fog.length === d.W * d.H && HOST.key === liveMapId(d) ? HOST.fog : new Uint8Array(d.W * d.H);
  const tokens = [];
  for (const t of tokenView()) {
    const seen = t.kind === "pc" || fog[t.y * d.W + t.x] === 1;
    if (!seen) continue;
    const p = t.kind === "pc" && c ? (t.partyId ? (c.party || []).find(x => x.id === t.partyId) : (c.party || []).find(x => x.name === t.name || x.name === tokBase(t.name))) : null;
    /* an aliased token's real picture would give it away */
    const url = typeof t.alias === "string" ? null : tokPic(t), pic = url ? livePicId(url) : null;
    if (pic) LIVE_PICS.set(pic, url);
    tokens.push({
      id: String(t.id), name: typeof t.alias === "string" ? (t.alias || "???") : String(t.name), kind: t.kind, x: t.x, y: t.y,
      size: t.size || 1, facing: t.facing || 0, pic, state: t.state === "Bloodied" || t.state === "Down" ? t.state : "",
      mine: !!(p && p.pcId && window.Portal && Portal.ownerOf && Portal.ownerOf(p.pcId) === uid)
    });
  }
  return { t: "scene", map: { id: liveMapId(d), name: String(d.params.name || ""), W: d.W, H: d.H, ppg }, fog: fogEncode(fog), tokens, locked: !!LIVE.locked };
}

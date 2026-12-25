// The Forge's shared-campaign API. Kept free of Netlify globals so it can be tested
// against a plain Postgres: `db` only needs `query(text, params) -> { rows }`, and
// `user` is the signed-in Identity user ({ id, email, name }) or null.
import { accountArt } from "./account-art.mjs";
import { createHash, randomUUID } from "node:crypto";
import { LOAN_FIELD, StoredSpellError, currentLoan, loanSpell, stripClientLoan, preserveLoanOnSheetSave, loanView, changeLoan } from "./stored-spell-loan.mjs";
import { liveSdpOk, livePrune, liveBlank, liveIce, liveIsOn, LIVE_MAX_BLOCKED } from "./live.mjs";
import optionsCatalog from "../../data/extra-options.json" with { type: "json" };
import booksCatalog from "../../data/extra-books.json" with { type: "json" };
const bookEdition = src => booksCatalog.books[src]?.ed || (/-2024$/.test(src) ? "2024" : "2014");
const compatibleLegacySpecies = optionsCatalog.filter(x => x.kind === "species" && x.book &&
  x.ed === "both" && !x.referenceOnly && !x.pend && x.src && bookEdition(x.src) === "2014");
const legacyIds = new Set(compatibleLegacySpecies.map(x => x.id));
function liveEditionError(rules, data, existing = null) {
  if (!rules?.strict) return "";
  // Existing character identity is grandfathered, but a new edition or species choice is not.
  if (existing && existing.ed === data.ed && existing.race === data.race && existing.sub === data.sub) return "";
  if ((data.ed || "2014") !== rules.edition) return `This campaign uses the ${rules.edition} rules. Existing sheets are not converted.`;
  if (rules.edition !== "2024") return "";
  if (["Half-Elf","Half-Orc"].includes(data.race)) return "This legacy race does not have a compatible 2024 build in the Forge.";
  const core = ["Aasimar","Dragonborn","Dwarf","Elf","Gnome","Goliath","Halfling","Human","Orc","Tiefling"];
  const known = compatibleLegacySpecies.find(row => (!core.includes(data.race) && row.name === data.race) || ("species-print:" + row.id) === data.race);
  if (known && !rules.legacySpecies.includes(known.id)) return `${known.name} needs legacy species approval in DM Settings.`;
  return "";
}

import { describeChange } from "./diff.mjs";
import { gestaltRecordError, isGestalt, GESTALT_MODES, GESTALT_VARIANTS, normalizeCampaignDefaults, normalizeGestaltRules, gestaltCampaignError, gestaltRulesChanges, classDefFromHomebrew, sameClassDef } from "../../src/character-progression.mjs";

const MAX_SHEET_BYTES = 300_000;
const PRIVATE_SHEET_PREFIX = "pc-private.";
const privateSheetId = id => typeof id === "string" && /^[\w-]{1,64}$/.test(id);
const MAX_WHISPER = 2000;
const MAX_HOMEBREW_BYTES = 50_000;
const MAX_HB_REQUESTS = 30;       // homebrew one player can have waiting for the DM
const HOMEBREW_KINDS = ["class", "subclass", "background", "feat", "species", "spell"];
const SHARED_IDS = ["journal", "turns"];
const MAX_SHARED_BYTES = 1_000_000;
const MAX_ROLL = 200;
const CAMPAIGN_DEFAULTS_DOC = "campaign-defaults";
const MAX_DOC_BYTES = 4_000_000;     // one saved Tracker campaign or list (a big MythWeaver campaign is about 1.4 MB)
const MAX_USER_BYTES = 40_000_000;   // everything one account keeps
const MERGE_WINDOW = "60 seconds";
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
// ---- feature requests (the Requests tab) ----
const REQ_KINDS = ["feature", "change", "bug"];
const REQ_AREAS = ["generate", "npc", "world", "monsters", "characters", "spells", "feats", "items", "map", "tv", "tracker", "homebrew", "party", "journal", "import", "accounts", "phone", "other"];
const REQ_WHO = ["players", "dm", "both"];
const REQ_EDITIONS = ["2014", "2024", "both", "none"];
const REQ_OFTEN = ["every-session", "sometimes", "rarely"];
const REQ_DEVICES = ["phone", "tablet", "laptop", "tv"];
const REQ_STATUS = ["new", "planned", "in-progress", "done", "declined"];
const MAX_REQ_IMAGE = 700_000;   // one screenshot, shrunk in the browser first (a data: URL)
const MAX_REQ_PER_DAY = 20;
// The app's owner: emails in the FORGE_OWNER_EMAILS setting (comma-separated), set in Netlify's environment variables.
const isOwner = user => !!(user && user.email) && String(process.env.FORGE_OWNER_EMAILS || "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean).includes(String(user.email).toLowerCase());
/* Admins: the root admins above, plus anyone in the admins table. Always checked on the server. Being an admin adds the
   Administrative tab and nothing else: the account still plays, hosts and joins campaigns like any other. */
const isAdmin = async (user, db) => {
  if (!user || !user.email) return false;
  if (isOwner(user)) return true;
  const { rows } = await db.query("SELECT 1 FROM admins WHERE email = $1", [String(user.email).toLowerCase()]);
  return rows.length > 0;
};
const rootAdmins = () => String(process.env.FORGE_OWNER_EMAILS || "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean);
const auditLog = (db, user, action, target) => db.query("INSERT INTO admin_audit (actor_id, actor_email, action, target) VALUES ($1, $2, $3, $4)",
  [user.id, String(user.email || ""), action, clean(target, 200)]);
const text = (s, max) => String(s ?? "").replace(/\r/g, "").trim().slice(0, max); // keeps line breaks, unlike clean()
function requestData(p) {
  if (!p || typeof p !== "object") throw new HttpError(400, "Expected a request");
  const pickOne = (v, list, dflt) => list.includes(v) ? v : dflt;
  const d = {
    title: clean(p.title, 120), kind: pickOne(p.kind, REQ_KINDS, "feature"), area: pickOne(p.area, REQ_AREAS, "other"),
    who: pickOne(p.who, REQ_WHO, "both"), problem: text(p.problem, 4000), idea: text(p.idea, 4000), steps: text(p.steps, 4000),
    example: text(p.example, 2000), rules: text(p.rules, 1000), edition: pickOne(p.edition, REQ_EDITIONS, "none"),
    often: pickOne(p.often, REQ_OFTEN, "sometimes"), devices: (Array.isArray(p.devices) ? p.devices : []).filter(v => REQ_DEVICES.includes(v)).slice(0, 4),
  };
  if (!d.title) throw new HttpError(400, "Give your request a short title");
  if (d.problem.length < 10) throw new HttpError(400, "Say what you're trying to do, or what's wrong");
  if (d.idea.length < 10) throw new HttpError(400, "Say how you'd like it to work");
  return d;
}
function requestImage(img) {
  if (img === undefined || img === null || img === "") return null;
  if (typeof img !== "string" || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img)) throw new HttpError(400, "The screenshot must be a picture");
  if (img.length > MAX_REQ_IMAGE) throw new HttpError(413, "The screenshot is too large");
  return img;
}
const reqRow = (r, owner) => ({ id: r.id, data: r.data, image: r.image || null, status: r.status, reply: r.reply, createdAt: r.created_at, updatedAt: r.updated_at,
  ...(owner ? { userName: r.user_name, userEmail: r.user_email } : {}) });

class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}
const json = (body, status = 200) => Response.json(body, { status });
const clean = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function newCode() {
  const pick = () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return `${pick()}${pick()}${pick()}-${pick()}${pick()}${pick()}`;
}

async function body(req) {
  try { return await req.json(); } catch { throw new HttpError(400, "Expected a JSON body"); }
}

async function roleIn(db, cid, uid) {
  if (!/^[0-9a-f-]{36}$/i.test(cid)) throw new HttpError(404, "Campaign not found");
  const { rows } = await db.query("SELECT role FROM members WHERE campaign_id = $1 AND user_id = $2", [cid, uid]);
  if (!rows.length) throw new HttpError(403, "You're not in this campaign");
  return rows[0].role;
}

function charRow(r) {
  const loan = currentLoan(r.data);
  let data = r.data;
  if (data && Object.hasOwn(data, LOAN_FIELD)) {
    data = { ...data }; delete data[LOAN_FIELD];
    if (loan) data[LOAN_FIELD] = { phase: loan.mark.phase };
  }
  return {
    id: r.id, ownerId: r.owner_id, ownerName: r.owner_name, data, version: r.version,
    updatedAt: r.updated_at, updatedByName: r.updated_by_name, inParty: r.in_party,
  };
}

const canReadSheet = (r, user, isDM) => r.owner_id === user.id || (isDM && r.in_party);

async function logActivity(db, cid, charId, actorId, before, after) {
  // Fold rapid edits by the same person to the same sheet into one line, as long
  // as nobody else changed that sheet in between.
  const { rows } = await db.query(
    `SELECT id, before, actor_id, updated_at > now() - interval '${MERGE_WINDOW}' AS recent
       FROM activity WHERE campaign_id = $1 AND character_id = $2
      ORDER BY updated_at DESC, id DESC LIMIT 1`, [cid, charId]);
  const last = rows[0];
  if (last && last.recent && last.actor_id === actorId && last.before && before && after) {
    const summary = describeChange(last.before, after);
    if (summary) await db.query("UPDATE activity SET summary = $1, updated_at = now() WHERE id = $2", [summary, last.id]);
    else await db.query("DELETE FROM activity WHERE id = $1", [last.id]);
    return;
  }
  const summary = describeChange(before, after);
  if (!summary) return;
  await db.query(
    "INSERT INTO activity (campaign_id, character_id, actor_id, summary, before) VALUES ($1, $2, $3, $4, $5)",
    [cid, charId, actorId, summary, before && after ? before : null]);
}

const SELECT_CHAR = `
  SELECT c.*, o.display_name AS owner_name, u.display_name AS updated_by_name
    FROM characters c
    LEFT JOIN members o ON o.campaign_id = c.campaign_id AND o.user_id = c.owner_id
    LEFT JOIN members u ON u.campaign_id = c.campaign_id AND u.user_id = c.updated_by`;

async function recallStoredLoans(db, campaign, sheetId, holderOnly = false) {
  // Never reset charges. A returning character must be offered the spell again.
  await db.query(
    `UPDATE characters SET data=jsonb_set(data,'{campaignStoredSpellLoan,phase}','"recalled"'::jsonb),
                            version=version+1, updated_at=now()
      WHERE campaign_id=$1 AND data->'campaignStoredSpellLoan'->>'phase' IN ('offered','accepted')
        AND ((NOT $3 AND id=$2) OR (id<>$2 AND data->'campaignStoredSpellLoan'->>'holderId'=$2))`,
    [campaign,sheetId,holderOnly]);
}

async function getChar(db, cid, id) {
  const { rows } = await db.query(`${SELECT_CHAR} WHERE c.campaign_id = $1 AND c.id = $2`, [cid, id]);
  return rows[0] || null;
}

/* What the DM shares with players, rebuilt field by field: only the expected fields, as plain strings, numbers and booleans.
   Players' browsers draw these, so nothing else (and never quest notes or DM-only sections) is passed on. */
const str = (v, n) => typeof v === "string" ? v.slice(0, n) : typeof v === "number" ? String(v).slice(0, n) : "";
const num = v => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(99999, Math.floor(v))) : 0);
const arr = (v, n) => (Array.isArray(v) ? v.slice(0, n).filter(x => x && typeof x === "object" && !Array.isArray(x)) : []);
function sharedClean(id, d) {
  if (id === "turns") return {
    name: str(d.name, 120), round: num(d.round),
    rows: arr(d.rows, 80).map(r => ({ name: str(r.name, 80), foe: !!r.foe, cur: !!r.cur, state: ["Bloodied", "Down"].includes(r.state) ? r.state : "" })),
  };
  const cal = d.cal && typeof d.cal === "object" ? { day: num(d.cal.day), season: str(d.cal.season, 20), weather: str(d.cal.weather, 300) } : null;
  return {
    name: str(d.name, 120), cal,
    /* the campaign's Gestalt rules (Phase 10); its change log is kept by the server, never taken from the request */
    gestaltRules: normalizeGestaltRules(d.gestaltRules),
    sourceRules: ["2014", "2024"].includes(d.sourceRules?.edition) ? {
      edition: d.sourceRules.edition, homebrew: d.sourceRules.homebrew === true,
      books: Array.isArray(d.sourceRules.books) ? [...new Set(d.sourceRules.books.filter(x => typeof x === "string" && /^[a-z0-9-]{1,40}$/.test(x)))].slice(0, 100) : [],
      ...(d.sourceRules.strict === true ? { strict: true, legacySpecies: d.sourceRules.edition === "2024" && Array.isArray(d.sourceRules.legacySpecies)
        ? [...new Set(d.sourceRules.legacySpecies.filter(v => legacyIds.has(v)))].slice(0, 150) : [] } : {}),
    } : null,
    handouts: arr(d.handouts, 6).map(x => ({
      id: str(x.id, 64), title: str(x.title, 100), notes: str(x.notes, 4000),
      ...(typeof x.picture === "string" && x.picture.length <= 95000 && /^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(x.picture) ? { picture: x.picture } : {}),
      ...(typeof x.url === "string" && x.url.length <= 500 && /^https:\/\/[^\s"'<>]+$/i.test(x.url) ? { url: x.url } : {}),
    })),
    quests: arr(d.quests, 300).map(q => ({ id: str(q.id, 64), title: str(q.title, 200), status: ["Active", "On hold", "Completed", "Failed"].includes(q.status) ? q.status : "Active", giver: str(q.giver, 120) })),
    sessions: arr(d.sessions, 300).map(x => ({ id: str(x.id, 64), title: str(x.title, 200), num: str(x.num, 10), date: str(x.date, 20), summary: str(x.summary, 20000) })),
    lore: arr(d.lore, 500).map(x => ({
      id: str(x.id, 64), name: str(x.name, 120), type: ["place", "item", "monster", "encounter", "other"].includes(x.type) ? x.type : "other",
      tags: (Array.isArray(x.tags) ? x.tags : []).filter(t => typeof t === "string").slice(0, 30).map(t => t.slice(0, 60)),
      ...(typeof x.imgUrl === "string" && /^https:\/\/[^\s"'<>]+$/i.test(x.imgUrl) && x.imgUrl.length <= 500 ? { imgUrl: x.imgUrl } : {}),
      desc: str(x.desc, 8000), sections: arr(x.sections, 40).map(z => ({ t: str(z.t, 120), x: str(z.x, 12000) })),
    })),
  };
}

/* the campaign's Gestalt rules, from the DM's journal record (no record: Standard characters only) */
async function campaignRules(db, cid) {
  const { rows } = await db.query("SELECT data FROM campaign_shared WHERE campaign_id = $1 AND id = 'journal'", [cid]);
  return rows[0]?.data || {};
}

/* Phase 12: a player's Gestalt character carries a copy of each homebrew class's rules (gestaltClasses). It must be the
   rules of this campaign's homebrew class of that name, or the copy the stored character already had (made before the
   DM edited the class). The DM may save anything. */
async function gestaltHomebrewError(db, cid, data, { existing = null, isDM = false } = {}) {
  if (isDM || !isGestalt(data) || !data.gestaltClasses) return "";
  for (const [name, def] of Object.entries(data.gestaltClasses)) {
    if (existing?.gestaltClasses && Object.hasOwn(existing.gestaltClasses, name) && sameClassDef(existing.gestaltClasses[name], def)) continue;
    const { rows } = await db.query("SELECT data FROM homebrew WHERE campaign_id = $1 AND data->>'kind' = 'class' AND data->>'name' = $2", [cid, name]);
    if (!rows.length) return `${name} isn't one of this campaign's homebrew classes.`;
    if (!rows.some(r => sameClassDef(classDefFromHomebrew(r.data), def))) return `${name}'s Gestalt rules don't match this campaign's homebrew class. Open Change build to bring them up to date.`;
  }
  return "";
}

function sheet(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new HttpError(400, "Character data is missing");
  if (JSON.stringify(data).length > MAX_SHEET_BYTES) throw new HttpError(413, "This character sheet is too large to save");
  if (isGestalt(data)) {
    /* whether this campaign allows it is checked by gestaltCampaignError at the save (Phase 10) */
    const error = gestaltRecordError(data);
    if (error) throw new HttpError(400, error);
  }
  return stripClientLoan(data);
}

function homebrewItem(id, data) {
  if (!/^[\w-]{1,64}$/.test(id)) throw new HttpError(400, "Bad homebrew id");
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new HttpError(400, "Homebrew data is missing");
  if (!HOMEBREW_KINDS.includes(data.kind)) throw new HttpError(400, "Unknown kind of homebrew");
  if (!clean(data.name, 80)) throw new HttpError(400, "Give it a name");
  if (JSON.stringify(data).length > (data.kind === "class" ? MAX_HOMEBREW_BYTES * 6 : MAX_HOMEBREW_BYTES)) throw new HttpError(413, "This homebrew entry is too large to save"); // a class carries 20 levels of features
  return { ...data, id };
}

/* ---- the change counter (2026-11-29, docs/superpowers/specs/2026-11-29-live-pulse-design.md) ----
   Pages ask GET /api/campaigns/:id/pulse every few seconds instead of asking the database. `pulse` stores one small record
   per campaign ({ v, t: { chars, chat, hb, shared, members } }) in Netlify Blobs; every successful write bumps the topics it
   touched, and v. Reading it never touches the database. A failed bump never fails the write. */
const PULSE_TOPIC = { characters: "chars", "stored-spell-loans": "chars", activity: "chars", rolls: "chars", whispers: "chat", homebrew: "hb", hbrequests: "hb", shared: "shared", members: "members" };
const stamp = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
async function bump(pulse, cid, topic) {
  try {
    const s = stamp(); /* pulse.update retries on a clash, so two saves at once can't hide each other (netlify/lib/pulse.mjs) */
    await pulse.update(cid.toLowerCase(), cur => ({ v: s, t: { ...((cur && cur.t) || {}), [topic]: s } }));
  } catch (e) { console.error("pulse bump failed", e && e.message); }
}
/* ---- the live table's introductions (netlify/lib/live.mjs). One record per campaign in the `live` store:
   { sid, dm, at, beat, blocked: [uid, ...], offers: { uid: { sdp, name, at } }, answers: { uid: { sdp, at } } }. uid and name are always stamped here
   from the sign-in and the members table, never taken from a body. The live routes bump the `live` topic themselves
   (only a new, closed or offered session; answers and reads don't) and return before the generic bump below. */
async function liveRoute(req, user, db, pulse, live, cid, sub) {
  try {
    if (!user) throw new HttpError(401, "Please sign in");
    if (!/^[0-9a-f-]{36}$/i.test(cid)) throw new HttpError(404, "Campaign not found");
    if (!live) throw new HttpError(503, "Live table isn't available");
    const m = req.method, key = cid.toLowerCase();
    const role = await roleIn(db, cid, user.id), isDM = role === "dm";
    const needDM = () => { if (!isDM) throw new HttpError(403, "Only the DM can do that"); };
    const needPlayer = () => { if (isDM) throw new HttpError(403, "Only players send offers"); };
    const read = async () => {
      let r;
      try { r = await live.read(key); } catch { throw new HttpError(503, "Live table isn't available"); }
      return livePrune(r && typeof r === "object" ? r : liveBlank(), Date.now());
    };
    const write = async fn => {
      let ok = false;
      try { ok = await live.update(key, cur => livePrune(fn(cur && typeof cur === "object" ? cur : liveBlank()), Date.now())); } catch (e) { console.error("live update failed", e && e.message); }
      if (!ok) throw new HttpError(503, "Live table is busy, try again");
    };
    const isOn = r => liveIsOn(r, Date.now());
    const isBlocked = r => Array.isArray(r.blocked) && r.blocked.includes(user.id);
    const ring = async () => { if (pulse) await bump(pulse, cid, "live"); };

    if (!sub) {
      if (m === "GET") {
        const r = await read(); const on = isOn(r);
        return json({ on, sid: on ? r.sid : null, removed: on && isBlocked(r) });
      }
      if (m === "POST") {
        needDM();
        const sid = stamp() + stamp();
        await write(() => ({ sid, dm: user.id, at: Date.now(), beat: Date.now(), blocked: [], offers: {}, answers: {} }));
        await ring(); return json({ sid }, 201);
      }
      if (m === "DELETE") {
        /* with ?sid=, only that session ends: a tab that was taken over (its pagehide) can't end the newer table */
        needDM();
        const only = new URL(req.url).searchParams.get("sid");
        let ended = false;
        await write(r => { if (only && r.sid !== only) return r; ended = true; return liveBlank(); });
        if (ended) await ring();
        return json({ ok: true, ended });
      }
    }
    if (sub === "beat" && m === "PUT") {
      /* the hosting tab's heartbeat (about once a minute); doesn't ring the topic */
      needDM();
      const b = await body(req);
      if (typeof b.sid !== "string") throw new HttpError(400, "That heartbeat isn't valid");
      let stale = false;
      await write(r => { if (!isOn(r) || r.sid !== b.sid || r.dm !== user.id) { stale = true; return r; } return { ...r, beat: Date.now() }; });
      if (stale) throw new HttpError(409, "The table has closed");
      return json({ ok: true });
    }
    if (sub === "block" && m === "PUT") {
      /* the DM removes (or lets back in) one player for this session; Go live and End start a fresh list */
      needDM();
      const b = await body(req);
      if (typeof b.sid !== "string" || typeof b.uid !== "string" || b.uid.length < 1 || b.uid.length > 64 || typeof b.on !== "boolean") throw new HttpError(400, "That isn't valid");
      const cur = await read();
      if (!isOn(cur) || cur.sid !== b.sid) throw new HttpError(409, "The table has changed, try again");
      if (b.on && !(cur.blocked || []).includes(b.uid) && (cur.blocked || []).length >= LIVE_MAX_BLOCKED) throw new HttpError(400, "Too many removed players");
      let stale = false, full = false;
      await write(r => {
        if (!isOn(r) || r.sid !== b.sid) { stale = true; return r; }
        const list = (r.blocked || []).filter(u => u !== b.uid);
        if (!b.on) return { ...r, blocked: list };
        if (list.length >= LIVE_MAX_BLOCKED) { full = true; return r; }
        const offers = { ...r.offers }, answers = { ...r.answers };
        delete offers[b.uid]; delete answers[b.uid];
        return { ...r, blocked: [...list, b.uid], offers, answers };
      });
      if (stale) throw new HttpError(409, "The table has changed, try again");
      if (full) throw new HttpError(400, "Too many removed players");
      return json({ ok: true });
    }
    if (sub === "offer" && m === "PUT") {
      needPlayer();
      const b = await body(req);
      if (typeof b.sid !== "string" || !liveSdpOk(b.sdp)) throw new HttpError(400, "That offer isn't valid");
      const cur = await read();
      if (!isOn(cur) || cur.sid !== b.sid) throw new HttpError(409, "The table has changed, try again");
      if (isBlocked(cur)) throw new HttpError(403, "The DM has removed you from this table", { removed: true });
      const { rows } = await db.query("SELECT display_name FROM members WHERE campaign_id = $1 AND user_id = $2", [cid, user.id]);
      const name = clean(rows[0] && rows[0].display_name, 40) || "Player";
      let stale = false, removed = false;
      await write(r => {
        if (!isOn(r) || r.sid !== b.sid) { stale = true; return r; }
        if (isBlocked(r)) { removed = true; return r; }
        const answers = { ...r.answers }; delete answers[user.id];
        return { ...r, offers: { ...r.offers, [user.id]: { sdp: b.sdp, name, at: Date.now() } }, answers };
      });
      if (stale) throw new HttpError(409, "The table has changed, try again");
      if (removed) throw new HttpError(403, "The DM has removed you from this table", { removed: true });
      await ring(); return json({ ok: true });
    }
    if (sub === "offers" && m === "GET") {
      needDM();
      const r = await read();
      return json({ offers: Object.entries(r.offers).filter(([uid]) => !Object.hasOwn(r.answers, uid)).map(([uid, o]) => ({ uid, name: o.name, sdp: o.sdp })) });
    }
    if (sub === "answer" && m === "PUT") {
      needDM();
      const b = await body(req);
      if (typeof b.uid !== "string" || !liveSdpOk(b.sdp)) throw new HttpError(400, "That answer isn't valid");
      const cur = await read();
      if (!isOn(cur) || cur.dm !== user.id) throw new HttpError(409, "The table has changed, try again");
      if (!Object.hasOwn(cur.offers, b.uid)) throw new HttpError(404, "No offer from that player");
      await write(r => {
        if (!Object.hasOwn(r.offers, b.uid)) return r;
        const offers = { ...r.offers }; delete offers[b.uid];
        return { ...r, offers, answers: { ...r.answers, [b.uid]: { sdp: b.sdp, at: Date.now() } } };
      });
      return json({ ok: true });
    }
    if (sub === "answer" && m === "GET") {
      const r = await read();
      /* `closed` lets a joining player stop waiting at once when the table has gone */
      return json({ sdp: !isBlocked(r) && Object.hasOwn(r.answers, user.id) ? r.answers[user.id].sdp : null, ...(isOn(r) ? {} : { closed: true }) });
    }
    throw new HttpError(404, "Not found");
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message, ...(e.extra || {}) }, e.status);
    console.error(e);
    return json({ error: "Something went wrong on the server" }, 500);
  }
}
export async function handle(req, user, db, pulse, artwork, live) {
  const url = new URL(req.url), m = req.method;
  if (url.pathname.startsWith("/api/me/art/")) return accountArt(req,user,db,artwork);
  const [a, cid, b, id] = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "").split("/").filter(Boolean);
  if (a === "live" && cid === "ice" && !b && m === "GET") {
    if (!user) return json({ error: "Please sign in" }, 401);
    return json(await liveIce(globalThis.process?.env, (u, o) => fetch(u, o)));
  }
  if (a === "campaigns" && cid && b === "live" && (!id || ["offer", "offers", "answer", "beat", "block"].includes(id))) return liveRoute(req, user, db, pulse, live, cid, id);
  if (a === "campaigns" && cid && b === "pulse" && !id && m === "GET") {
    if (!user) return json({ error: "Please sign in" }, 401);
    if (!/^[0-9a-f-]{36}$/i.test(cid)) return json({ error: "Campaign not found" }, 404);
    if (!pulse) return json({ error: "Live updates aren't available" }, 503);
    try { const p = await pulse.read(cid.toLowerCase()); return json({ v: (p && p.v) || "", t: (p && p.t) || {} }); }
    catch { return json({ error: "Live updates aren't available" }, 503); }
  }
  const res = await route(req, user, db);
  if (pulse && m !== "GET" && res.status < 300) {
    if (a === "join" || a === "join-with-character") {
      try {
        const k = await res.clone().json();
        if (k?.id) {
          await bump(pulse, k.id, "members");
          if (a === "join-with-character") await bump(pulse, k.id, "chars");
        }
      } catch { }
    }
    else if (a === "campaigns" && cid && /^[0-9a-f-]{36}$/i.test(cid) && !(b === "whispers" && id === "read")) {
      const topic = b ? PULSE_TOPIC[b] : "members"; if (topic) await bump(pulse, cid, topic);
    }
  }
  return res;
}
async function route(req, user, db) {
  try {
    if (!user) throw new HttpError(401, "Please sign in");
    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "").split("/").filter(Boolean);
    const m = req.method;
    const [a, cid, b, id, c] = path;

    // ---- who am I, which campaigns ----
    if (a === "me" && !cid && m === "GET") {
      const { rows } = await db.query(
        `SELECT k.id, k.name, k.code, m.role, m.display_name,
                CASE WHEN j.data->'trackerSetup' = 'true'::jsonb THEN
                  jsonb_build_object('sourceRules', j.data->'sourceRules', 'gestaltRules', j.data->'gestaltRules')
                END AS tracker_setup
           FROM members m JOIN campaigns k ON k.id = m.campaign_id
           LEFT JOIN campaign_shared j ON j.campaign_id = k.id AND j.id = 'journal' AND m.role = 'dm'
          WHERE m.user_id = $1 ORDER BY m.joined_at`, [user.id]);
      const { rows: [campaignDefaults] } = await db.query(
        "SELECT data, version FROM user_docs WHERE user_id = $1 AND id = $2 AND deleted_at IS NULL", [user.id, CAMPAIGN_DEFAULTS_DOC]);
      return json({
        user: { id: user.id, email: user.email, name: user.name }, owner: isOwner(user), admin: await isAdmin(user, db), campaignDefaults: campaignDefaults || null,
        campaigns: rows.map(r => ({ id: r.id, name: r.name, role: r.role, displayName: r.display_name, code: r.role === "dm" ? r.code : undefined, trackerSetup: r.tracker_setup || undefined })),
      });
    }

    // Inbox only contains current pending rows in campaigns this user DMs.
    if (a === "me" && cid === "approvals" && path.length === 2 && m === "GET") {
      const {rows} = await db.query(
        `SELECT r.id,r.campaign_id,r.user_id,r.updated_at,left(r.data->>'name',80) AS name,
                r.data->>'kind' AS kind,k.name AS campaign_name,submitter.display_name,
                count(*) over() AS total
           FROM homebrew_requests r
           JOIN members dm ON dm.campaign_id=r.campaign_id AND dm.user_id=$1 AND dm.role='dm'
           JOIN campaigns k ON k.id=r.campaign_id
           LEFT JOIN members submitter ON submitter.campaign_id=r.campaign_id AND submitter.user_id=r.user_id
          ORDER BY r.updated_at DESC,r.campaign_id,r.user_id,r.id LIMIT 100`,[user.id]);
      return json({ count:Number(rows[0]?.total ?? 0), pending:rows.map(r=>({ id:r.id, campaignId:r.campaign_id,
        campaign:r.campaign_name, submitterId:r.user_id, submitter:r.display_name || "A player", name:r.name,
        kind:r.kind, updatedAt:r.updated_at })) });
    }
    if (a === "me" && cid === "approval-preferences" && path.length === 2 && ["GET","PUT"].includes(m)) {
      const {rows:membership}=await db.query("SELECT 1 FROM members WHERE user_id=$1 AND role='dm' LIMIT 1",[user.id]);
      if (!membership.length) throw new HttpError(403,"Only a campaign DM can set approval notifications.");
      if (m === "GET") {
        const {rows:[pref]}=await db.query("SELECT email_mode FROM approval_preferences WHERE user_id=$1",[user.id]);
        return json({ emailMode:pref?.email_mode ?? "off", emailDelivery:false });
      }
      const p=await body(req);
      if (!["off","immediate","daily"].includes(p?.emailMode)) throw new HttpError(400,"Choose Off, Immediate, or Daily digest.");
      await db.query(`INSERT INTO approval_preferences (user_id,email_mode) VALUES ($1,$2)
        ON CONFLICT (user_id) DO UPDATE SET email_mode=EXCLUDED.email_mode,updated_at=now()`,[user.id,p.emailMode]);
      return json({ emailMode:p.emailMode, emailDelivery:false });
    }

    // ---- the Administrative tab (admins only; checked here on the server). Read-only for other people's data. ----
    if (a === "admin") {
      if (!(await isAdmin(user, db))) throw new HttpError(403, "Admins only");
      const UUID = /^[0-9a-f-]{36}$/i;
      if (cid === "overview" && m === "GET") {
        const q = async sql => (await db.query(sql)).rows[0].n;
        const { rows: st } = await db.query("SELECT status, count(*)::int AS n FROM feature_requests GROUP BY status");
        const { rows: kinds } = await db.query("SELECT data->>'kind' AS kind, count(*)::int AS n FROM feature_requests WHERE status IN ('new','planned','in-progress') GROUP BY 1");
        return json({
          campaigns: await q("SELECT count(*)::int AS n FROM campaigns"),
          people: await q("SELECT count(DISTINCT user_id)::int AS n FROM members"),
          characters: await q("SELECT count(*)::int AS n FROM characters WHERE deleted_at IS NULL"),
          pendingHomebrew: await q("SELECT count(*)::int AS n FROM homebrew_requests"),
          requestsByStatus: Object.fromEntries(st.map(r => [r.status, r.n])),
          openByKind: Object.fromEntries(kinds.map(r => [r.kind || "feature", r.n])),
          admins: rootAdmins().length + await q("SELECT count(*)::int AS n FROM admins"),
        });
      }
      if (cid === "campaigns" && !b && m === "GET") {
        const { rows } = await db.query(
          `SELECT k.id, k.name, k.created_at,
                  dm.display_name AS dm_name, dm.email AS dm_email,
                  (SELECT count(*)::int FROM members x WHERE x.campaign_id = k.id) AS members,
                  (SELECT count(*)::int FROM characters c WHERE c.campaign_id = k.id AND c.deleted_at IS NULL) AS characters,
                  (SELECT max(c.updated_at) FROM characters c WHERE c.campaign_id = k.id) AS last_active,
                  (SELECT count(*)::int FROM homebrew_requests h WHERE h.campaign_id = k.id) AS pending_homebrew
             FROM campaigns k LEFT JOIN members dm ON dm.campaign_id = k.id AND dm.role = 'dm'
            ORDER BY last_active DESC NULLS LAST, k.created_at DESC LIMIT 500`);
        return json({ campaigns: rows.map(r => ({ id: r.id, name: r.name, createdAt: r.created_at, dmName: r.dm_name || "", dmEmail: r.dm_email || "",
          members: r.members, characters: r.characters, lastActive: r.last_active, pendingHomebrew: r.pending_homebrew })) });
      }
      if (cid === "campaigns" && b && UUID.test(b) && !id && m === "GET") {
        const { rows: [k] } = await db.query("SELECT id, name, created_at FROM campaigns WHERE id = $1", [b]);
        if (!k) throw new HttpError(404, "That campaign no longer exists");
        const { rows: members } = await db.query("SELECT user_id, email, display_name, role, joined_at FROM members WHERE campaign_id = $1 ORDER BY role, joined_at", [b]);
        const { rows: chars } = await db.query(
          "SELECT id, owner_id, data, version, updated_at FROM characters WHERE campaign_id = $1 AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT 200", [b]);
        const names = new Map(members.map(x => [x.user_id, x.display_name]));
        await auditLog(db, user, "viewed campaign", `${k.name} (${k.id})`);
        return json({ campaign: { id: k.id, name: k.name, createdAt: k.created_at },
          members: members.map(x => ({ userId: x.user_id, email: x.email || "", name: x.display_name, role: x.role, joinedAt: x.joined_at })),
          characters: chars.map(x => { const d = x.data || {}; return { id: x.id, owner: names.get(x.owner_id) || "", name: clean(d.name, 80), race: clean(d.race, 60), cls: clean(d.cls, 60),
            level: num(d.level), updatedAt: x.updated_at, version: x.version }; }) });
      }
      if (cid === "campaigns" && b && UUID.test(b) && id === "characters" && c && m === "GET") {
        const { rows: [x] } = await db.query("SELECT id, owner_id, data, version, updated_at FROM characters WHERE campaign_id = $1 AND id = $2 AND deleted_at IS NULL", [b, c]);
        if (!x) throw new HttpError(404, "That character no longer exists");
        const { rows: [o] } = await db.query("SELECT display_name FROM members WHERE campaign_id = $1 AND user_id = $2", [b, x.owner_id]);
        const d = x.data || {};
        await auditLog(db, user, "viewed character", `${clean(d.name, 80)} (${b}/${x.id})`);
        /* read-only: the sheet's plain facts, never sent back anywhere */
        return json({ character: { id: x.id, owner: o ? o.display_name : "", updatedAt: x.updated_at, version: x.version, data: d } });
      }
      if (cid === "admins" && !b && m === "GET") {
        const { rows } = await db.query("SELECT email, added_by, added_at FROM admins ORDER BY added_at");
        return json({ root: rootAdmins(), admins: rows.map(r => ({ email: r.email, addedBy: r.added_by, addedAt: r.added_at })) });
      }
      if (cid === "admins" && !b && m === "POST") {
        const email = clean((await body(req)).email, 200).toLowerCase();
        if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email)) throw new HttpError(400, "Enter the person's email address");
        await db.query("INSERT INTO admins (email, added_by) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING", [email, String(user.email).toLowerCase()]);
        await auditLog(db, user, "made admin", email);
        return json({ ok: true }, 201);
      }
      if (cid === "admins" && b && m === "DELETE") {
        let email; try { email = clean(decodeURIComponent(b), 200).toLowerCase(); } catch { throw new HttpError(400, "That isn't a valid email"); }
        if (rootAdmins().includes(email)) throw new HttpError(400, "That's a permanent admin (set in Netlify), so it can't be removed here");
        if (email === String(user.email).toLowerCase()) throw new HttpError(400, "You can't remove your own admin access");
        const { rowCount } = await db.query("DELETE FROM admins WHERE email = $1", [email]);
        if (!rowCount) throw new HttpError(404, "That person isn't an admin");
        await auditLog(db, user, "removed admin", email);
        return json({ ok: true });
      }
      if (cid === "audit" && m === "GET") {
        const { rows } = await db.query("SELECT actor_email, action, target, created_at FROM admin_audit ORDER BY created_at DESC, id DESC LIMIT 200");
        return json({ entries: rows.map(r => ({ who: r.actor_email, action: r.action, target: r.target, at: r.created_at })) });
      }
      throw new HttpError(404, "Not found");
    }

    // ---- feature requests: anyone signed in sends them and sees their own; the owner sees all and sets the status ----
    if (a === "requests") {
      const owner = await isAdmin(user, db), rid = cid;
      if (rid && !/^[0-9a-f-]{36}$/i.test(rid)) throw new HttpError(404, "Not found");
      if (!rid && m === "GET") {
        const { rows } = owner
          ? await db.query("SELECT * FROM feature_requests ORDER BY created_at DESC LIMIT 500")
          : await db.query("SELECT * FROM feature_requests WHERE user_id = $1 ORDER BY created_at DESC LIMIT 200", [user.id]);
        return json({ owner, requests: rows.map(r => ({ ...reqRow(r, owner), mine: r.user_id === user.id })) });
      }
      if (!rid && m === "POST") {
        const p = await body(req), data = requestData(p), image = requestImage(p.image);
        const { rows: n } = await db.query("SELECT count(*)::int AS n FROM feature_requests WHERE user_id = $1 AND created_at > now() - interval '1 day'", [user.id]);
        if (n[0].n >= MAX_REQ_PER_DAY) throw new HttpError(429, "That's a lot of requests for one day. Please try again tomorrow");
        const { rows } = await db.query(
          "INSERT INTO feature_requests (user_id, user_name, user_email, data, image) VALUES ($1, $2, $3, $4, $5) RETURNING *",
          [user.id, clean(p.displayName || user.name, 60), String(user.email || ""), JSON.stringify(data), image]);
        return json({ request: { ...reqRow(rows[0], owner), mine: true } }, 201);
      }
      if (rid && m === "PATCH") {
        if (!owner) throw new HttpError(403, "Only the app's owner can change a request's status");
        const p = await body(req);
        if (!p || typeof p !== "object") throw new HttpError(400, "Expected a change");
        if (p.status !== undefined && !REQ_STATUS.includes(p.status)) throw new HttpError(400, "Unknown status");
        const { rows } = await db.query(
          `UPDATE feature_requests SET status = COALESCE($2, status), reply = COALESCE($3, reply), updated_at = now() WHERE id = $1 RETURNING *`,
          [rid, p.status ?? null, p.reply === undefined ? null : text(p.reply, 2000)]);
        if (!rows.length) throw new HttpError(404, "That request no longer exists");
        await auditLog(db, user, "updated request", `${clean(rows[0].data && rows[0].data.title, 80)} → ${rows[0].status}`);
        return json({ request: { ...reqRow(rows[0], owner), mine: rows[0].user_id === user.id } });
      }
      if (rid && m === "DELETE") {
        const { rows } = await db.query("SELECT user_id, status FROM feature_requests WHERE id = $1", [rid]);
        if (!rows.length) throw new HttpError(404, "That request no longer exists");
        if (!owner && (rows[0].user_id !== user.id || rows[0].status !== "new")) throw new HttpError(403, "You can only take back your own requests that haven't been looked at yet");
        await db.query("DELETE FROM feature_requests WHERE id = $1", [rid]);
        if (owner && rows[0].user_id !== user.id) await auditLog(db, user, "deleted request", rid);
        return json({ ok: true });
      }
      throw new HttpError(404, "Not found");
    }

    // ---- this account's own saved data (private: the Tracker, World, NPCs, custom items, My monsters) ----
    if (a === "me" && cid === "docs") {
      const docId = b;
      if (!docId && m === "GET") {
        const privateOnly = url.searchParams.get("scope") === "private-characters";
        const { rows } = await db.query(
          `SELECT id, data, version, updated_at, deleted_at FROM user_docs
             WHERE user_id = $1 AND (left(id, $2) = $3) = $4 ORDER BY id`,
          [user.id, PRIVATE_SHEET_PREFIX.length, PRIVATE_SHEET_PREFIX, privateOnly]);
        return json({
          docs: rows.filter(r => !r.deleted_at).map(r => ({ id: r.id, data: r.data, version: r.version, updatedAt: r.updated_at })),
          deleted: rows.filter(r => r.deleted_at).map(r => r.id),
        });
      }
      if (!docId || id) throw new HttpError(404, "Not found");
      if (!/^[\w.-]{1,80}$/.test(docId)) throw new HttpError(400, "Bad id");
      const { rows: [cur] } = await db.query(
        "SELECT data, version, updated_at, deleted_at FROM user_docs WHERE user_id = $1 AND id = $2", [user.id, docId]);
      const live = cur && !cur.deleted_at;
      if (m === "DELETE") {
        if (live && docId.startsWith(PRIVATE_SHEET_PREFIX)) {
          const {baseVersion} = await body(req);
          if (!Number.isInteger(baseVersion)) throw new HttpError(400,"A private character version is required");
          const {rows} = await db.query(
            `UPDATE user_docs SET data = NULL, deleted_at = now(), updated_at = now(), version = version + 1
              WHERE user_id = $1 AND id = $2 AND version = $3 AND deleted_at IS NULL RETURNING id`,
            [user.id,docId,baseVersion]);
          if (!rows.length) throw new HttpError(409,"Private character changed on another device.");
        } else if (live) await db.query(
          "UPDATE user_docs SET data = NULL, deleted_at = now(), updated_at = now(), version = version + 1 WHERE user_id = $1 AND id = $2",
          [user.id, docId]);
        return json({ ok: true });
      }
      if (m !== "PUT") throw new HttpError(404, "Not found");
      const p = await body(req);
      if (!p.data || typeof p.data !== "object") throw new HttpError(400, "Nothing to save");
      if (docId.startsWith(PRIVATE_SHEET_PREFIX)) {
        const privateId = docId.slice(PRIVATE_SHEET_PREFIX.length);
        if (!privateSheetId(privateId)) throw new HttpError(400,"Bad character id");
        p.data = {...sheet(p.data), id:privateId};
        if (!clean(p.data.name,80)) throw new HttpError(400,"Give this character a name");
      }
      if (docId === CAMPAIGN_DEFAULTS_DOC) p.data = normalizeCampaignDefaults(p.data);
      const size = JSON.stringify(p.data).length;
      if (size > MAX_DOC_BYTES) throw new HttpError(413, "This is too large to save to your account (over 4 MB). Trim long notes or split the campaign.");
      const { rows: [{ total }] } = await db.query(
        "SELECT COALESCE(SUM(octet_length(data::text)), 0)::bigint AS total FROM user_docs WHERE user_id = $1 AND id <> $2 AND deleted_at IS NULL",
        [user.id, docId]);
      if (Number(total) + size > MAX_USER_BYTES) throw new HttpError(413, "Your account's storage is full (40 MB). Delete an old campaign to make room.");
      // Save only if nobody saved since this copy was loaded (or the caller chose to overwrite). The check is part of the
      // same statement, so two devices saving at the same moment can't both pass it.
      const text = JSON.stringify(p.data); // as text: pg would send a JS array as a Postgres array
      const { rows } = cur
        ? await db.query(
          `UPDATE user_docs SET data = $3::jsonb, version = version + 1, updated_at = now(), deleted_at = NULL
            WHERE user_id = $1 AND id = $2 AND ($4 OR deleted_at IS NOT NULL OR version = $5) RETURNING version`,
          [user.id, docId, text, !!p.force, Number.isInteger(Number(p.baseVersion)) ? Number(p.baseVersion) : 0])
        : await db.query(
          `INSERT INTO user_docs (user_id, id, data) VALUES ($1, $2, $3::jsonb) ON CONFLICT (user_id, id) DO NOTHING RETURNING version`,
          [user.id, docId, text]);
      if (!rows.length) { // another device got there first: hand back its version
        const { rows: [now] } = await db.query("SELECT data, version, updated_at FROM user_docs WHERE user_id = $1 AND id = $2", [user.id, docId]);
        throw new HttpError(409, "Changed on another device", { current: { data: now.data, version: now.version, updatedAt: now.updated_at } });
      }
      return json({ version: rows[0].version });
    }

    if (a === "campaigns" && !cid && m === "POST") {
      const p = await body(req);
      const name = clean(p.name, 80) || "New Campaign";
      const displayName = clean(p.displayName, 40) || "DM";
      const edition = p.sourceRules?.edition ?? null, mode = p.gestaltRules?.mode ?? "standard";
      if (edition !== null && !["2014", "2024"].includes(edition)) throw new HttpError(400, "Choose an available rules edition");
      if (!GESTALT_MODES.includes(mode)) throw new HttpError(400, "Choose available character rules");
      if (mode !== "standard" && edition !== "2024") throw new HttpError(400, "Gestalt requires the 2024 rules");
      const variants = mode === "standard" ? undefined : p.gestaltRules?.variants;
      if (variants !== undefined && (!Array.isArray(variants) || !variants.every(v => typeof v === "string" && Object.hasOwn(GESTALT_VARIANTS,v))))
        throw new HttpError(400,"Choose an available Gestalt variant");
      // Seed campaign rules in the same statement that makes the code usable. No DM browser sync is needed before a player joins.
      // Explicit Open selection is still a choice: seed an independent Tracker rather than matching one by name.
      const initialJournal = Object.hasOwn(p, "sourceRules") ? sharedClean("journal", { name, sourceRules: p.sourceRules, gestaltRules: { mode, variants } }) : null;
      if (initialJournal) {
        initialJournal.trackerSetup = true;
        initialJournal.gestaltLog = gestaltRulesChanges(undefined, initialJournal.gestaltRules).map(text => ({ at: new Date().toISOString(), text }));
      }
      for (let tries = 0; tries < 8; tries++) {
        try {
          const { rows } = await db.query(
            `WITH created AS (
               INSERT INTO campaigns (name, code, dm_user_id) VALUES ($1, $2, $3) RETURNING id, name, code
             ), dm AS (
               INSERT INTO members (campaign_id, user_id, email, display_name, role)
                 SELECT id, $3, $4, $5, 'dm' FROM created
             ), journal AS (
               INSERT INTO campaign_shared (campaign_id, id, data)
                 SELECT id, 'journal', $6::jsonb FROM created WHERE $6::jsonb IS NOT NULL
             ) SELECT id, name, code FROM created`,
            [name, newCode(), user.id, user.email, displayName, initialJournal ? JSON.stringify(initialJournal) : null]);
          return json({ ...rows[0], role: "dm", displayName }, 201);
        } catch (e) { if (e.code !== "23505") throw e; } // code collision, try another
      }
      throw new HttpError(500, "Couldn't create a join code, please try again");
    }

    // Copy just one account-owned sheet into a party. Private storage never grants access to the original.
    if (a === "join-with-character" && !cid && m === "POST") {
      const p = await body(req);
      if (!privateSheetId(p.characterId)) throw new HttpError(400,"Choose a saved private character");
      const code = clean(p.code,12).toUpperCase().replace(/[^A-Z0-9]/g,"");
      const displayName = clean(p.displayName,40);
      if (!displayName) throw new HttpError(400,"Enter the name the DM should see");
      const { rows: [saved] } = await db.query(
        "SELECT data FROM user_docs WHERE user_id = $1 AND id = $2 AND deleted_at IS NULL",
        [user.id, PRIVATE_SHEET_PREFIX+p.characterId]);
      if (!saved) throw new HttpError(404,"That private character is not saved in this account.");
      const { rows: [k] } = await db.query(
        "SELECT id, name FROM campaigns WHERE replace(code, '-', '') = $1",[code]);
      if (!k) throw new HttpError(404,"No campaign has that code. Check it with your DM.");
      const { rows: banned } = await db.query("SELECT 1 FROM campaign_bans WHERE campaign_id = $1 AND user_id = $2",[k.id,user.id]);
      if (banned.length) throw new HttpError(403,"The DM has blocked you from this campaign.");
      const { rows: [member] } = await db.query("SELECT role FROM members WHERE campaign_id = $1 AND user_id = $2",[k.id,user.id]);
      const isDM = member?.role === "dm";
      const charId = "pc-from-" + createHash("sha256").update(JSON.stringify([user.id,p.characterId])).digest("hex").slice(0,40);
      const existing = await getChar(db,k.id,charId);
      if (existing && !existing.deleted_at) {
        if (existing.owner_id === user.id && member && existing.in_party)
          return json({id:k.id,name:k.name,characterId:charId,alreadyAdded:true});
        throw new HttpError(409,"A copy already exists in that campaign. Open its sheet there to add it back to the party.");
      }
      const data = {...sheet(saved.data),id:charId};
      const shared = await campaignRules(db,k.id);
      const ruleError = liveEditionError(shared.sourceRules,data) || gestaltCampaignError(shared.gestaltRules,data,{isDM,id:charId}) ||
        await gestaltHomebrewError(db,k.id,data,{isDM});
      if (ruleError) throw new HttpError(403,ruleError);
      const { rows } = await db.query(
        `WITH copied AS (
           INSERT INTO characters (campaign_id,id,owner_id,data,updated_by,in_party)
           VALUES ($1,$2,$3,$4::jsonb,$3,true)
           ON CONFLICT (campaign_id,id) DO UPDATE
             SET data = EXCLUDED.data, updated_by = EXCLUDED.updated_by, in_party = true,
                 deleted_at = NULL, party_left_at = NULL, updated_at = now(), version = characters.version + 1
             WHERE characters.owner_id = $3 AND characters.deleted_at IS NOT NULL AND characters.version = $7
           RETURNING id
         ), joined AS (
           INSERT INTO members (campaign_id,user_id,email,display_name,role)
           SELECT $1,$3,$5,$6,'player' FROM copied
           ON CONFLICT (campaign_id,user_id) DO NOTHING
         )
         SELECT id FROM copied`,[k.id,charId,user.id,JSON.stringify(data),user.email,displayName,existing?.version??0]);
      if (!rows.length) {
        const now = await getChar(db,k.id,charId);
        if (now && !now.deleted_at && now.owner_id === user.id && now.in_party)
          return json({id:k.id,name:k.name,characterId:charId,alreadyAdded:true});
        throw new HttpError(409,"The campaign copy changed. Open the campaign before trying again.");
      }
      await logActivity(db,k.id,charId,user.id,null,data);
      return json({id:k.id,name:k.name,characterId:charId},201);
    }

    if (a === "join" && m === "POST") {
      const p = await body(req);
      const code = clean(p.code, 12).toUpperCase().replace(/[^A-Z0-9]/g, "");
      const displayName = clean(p.displayName, 40);
      if (!displayName) throw new HttpError(400, "Enter the name the DM should see");
      const { rows } = await db.query(
        "SELECT id, name FROM campaigns WHERE replace(code, '-', '') = $1", [code]);
      if (!rows.length) throw new HttpError(404, "No campaign has that code. Check it with your DM.");
      const k = rows[0];
      const { rows: banned } = await db.query("SELECT 1 FROM campaign_bans WHERE campaign_id = $1 AND user_id = $2", [k.id, user.id]);
      if (banned.length) throw new HttpError(403, "The DM has blocked you from this campaign.");
      const { rows: ex } = await db.query("SELECT role, display_name FROM members WHERE campaign_id = $1 AND user_id = $2", [k.id, user.id]);
      if (!ex.length) {
        await db.query(
          "INSERT INTO members (campaign_id, user_id, email, display_name, role) VALUES ($1, $2, $3, $4, 'player')",
          [k.id, user.id, user.email, displayName]);
      }
      /* joined: this account wasn't in the campaign before, so the page offers to bring a character to the party */
      return json({ id: k.id, name: k.name, role: ex.length ? ex[0].role : "player", displayName: ex.length ? ex[0].display_name : displayName, joined: !ex.length });
    }

    if (a !== "campaigns" || !cid) throw new HttpError(404, "Not found");
    const role = await roleIn(db, cid, user.id);
    const isDM = role === "dm";
    const dmOnly = () => { if (!isDM) throw new HttpError(403, "Only the DM can do that"); };

    // ---- the campaign itself: the DM can rename it ----
    if (!b && m === "PUT") {
      dmOnly();
      const p = await body(req), name = clean(p.name, 80);
      if (!name) throw new HttpError(400, "Give the campaign a name");
      await db.query("UPDATE campaigns SET name = $2 WHERE id = $1", [cid, name]);
      return json({ id: cid, name });
    }

    // ---- delete the campaign (DM) or leave it (player); new join code; hand over the DM role (2026-12-20) ----
    if (!b && m === "DELETE") {
      dmOnly();
      await db.query("DELETE FROM campaigns WHERE id = $1 AND dm_user_id = $2", [cid, user.id]);
      return json({ ok: true });
    }
    if (b === "code" && !id && m === "POST") {
      dmOnly();
      for (let tries = 0; tries < 8; tries++) {
        try { const { rows } = await db.query("UPDATE campaigns SET code = $2 WHERE id = $1 RETURNING code", [cid, newCode()]); return json({ code: rows[0].code }); }
        catch (e) { if (e.code !== "23505") throw e; }
      }
      throw new HttpError(500, "Couldn't make a new code, try again");
    }
    if (b === "transfer" && !id && m === "POST") {
      dmOnly();
      const p = await body(req), to = clean(p.userId, 200);
      const { rows: tm } = await db.query("SELECT user_id FROM members WHERE campaign_id = $1 AND user_id = $2 AND role = 'player'", [cid, to]);
      if (!tm.length) throw new HttpError(400, "Pick one of the players in this campaign");
      await db.query(
        `WITH a AS (UPDATE campaigns SET dm_user_id = $2 WHERE id = $1 AND dm_user_id = $3 RETURNING id),
              b AS (UPDATE members SET role = 'dm' WHERE campaign_id = $1 AND user_id = $2 AND EXISTS (SELECT 1 FROM a))
         UPDATE members SET role = 'player' WHERE campaign_id = $1 AND user_id = $3 AND EXISTS (SELECT 1 FROM a)`, [cid, to, user.id]);
      return json({ ok: true });
    }
    if (b === "bans" && !id && m === "GET") {
      dmOnly();
      const { rows } = await db.query("SELECT user_id, banned_at FROM campaign_bans WHERE campaign_id = $1 ORDER BY banned_at", [cid]);
      return json(rows.map(r => ({ id: r.user_id, at: r.banned_at })));
    }
    if (b === "bans" && id && m === "DELETE") {
      dmOnly();
      await db.query("DELETE FROM campaign_bans WHERE campaign_id = $1 AND user_id = $2", [cid, id]);
      return json({ ok: true });
    }

    // ---- members ----
    if (b === "members" && !id && m === "GET") {
      dmOnly();
      const { rows } = await db.query(
        "SELECT user_id, display_name, email, role, joined_at FROM members WHERE campaign_id = $1 ORDER BY role, display_name", [cid]);
      return json(rows.map(r => ({ id: r.user_id, name: r.display_name, email: r.email, role: r.role, joinedAt: r.joined_at })));
    }
    if (b === "members" && id && m === "DELETE") {
      if (!isDM && id !== user.id) throw new HttpError(403, "Only the DM can do that");
      if (isDM && id === user.id) throw new HttpError(400, "You can't remove yourself as DM. Hand the DM role to a player first, or delete the campaign.");
      if (isDM && new URL(req.url).searchParams.get("block") === "1")
        await db.query("INSERT INTO campaign_bans (campaign_id, user_id) SELECT $1, $2 WHERE EXISTS (SELECT 1 FROM members WHERE campaign_id = $1 AND user_id = $2 AND role = 'player') ON CONFLICT DO NOTHING", [cid, id]);
      await db.query(
        `WITH removed AS (DELETE FROM members WHERE campaign_id=$1 AND user_id=$2 AND role='player' RETURNING user_id)
         UPDATE characters SET data=jsonb_set(data,'{campaignStoredSpellLoan,phase}','"recalled"'::jsonb),
                               version=version+1,updated_at=now()
          WHERE campaign_id=$1 AND EXISTS (SELECT 1 FROM removed)
            AND data->'campaignStoredSpellLoan'->>'phase' IN ('offered','accepted')
            AND (owner_id=$2 OR data->'campaignStoredSpellLoan'->>'holderOwner'=$2)`,[cid,id]);
      return json({ ok: true });
    }

    // ---- stored-spell handoff: users never receive a copy of another sheet ----
    if (b === "stored-spell-loans" && !id && m === "GET") {
      const { rows } = await db.query(
        `SELECT c.id,c.owner_id,c.in_party,c.deleted_at,c.version,c.data,true AS is_member
           FROM characters c JOIN members u ON u.campaign_id=c.campaign_id AND u.user_id=c.owner_id
          WHERE c.campaign_id=$1 AND c.in_party AND c.deleted_at IS NULL
          ORDER BY c.id`, [cid]);
      const registry=new Map(rows.map(row=>[row.id,row]));
      const loans=rows.flatMap(source=>{
        const loan=currentLoan(source.data);
        const view=loan&&loanView(source,registry.get(loan.mark.holderId),user.id);
        return view?[view]:[];
      });
      const sources=rows.flatMap(row=>{
        if(row.owner_id!==user.id)return [];
        const s=loanSpell(row.data);
        return s?[{id:row.id,version:row.version,remaining:s.max-s.spent,spell:s.name,item:s.item}]:[];
      });
      return json({loans, sources, targets:sources.length?rows.filter(row=>!isGestalt(row.data)).map(row=>({id:row.id,name:str(row.data?.name,120)||"Character"})):[]});
    }

    if (b === "stored-spell-loans" && id && !c && m === "POST") {
      const command=await body(req);
      if(!/^[\w-]{1,64}$/.test(id))throw new HttpError(404,"Stored-spell source not found.");
      const load=async key=>{
        const {rows}=await db.query(
          `SELECT c.*, EXISTS(SELECT 1 FROM members m WHERE m.campaign_id=c.campaign_id AND m.user_id=c.owner_id) AS is_member
             FROM characters c WHERE c.campaign_id=$1 AND c.id=$2`, [cid,key]);
        return rows[0]||null;
      };
      const source=await load(id), existing=currentLoan(source?.data);
      const holderId=command?.action==="offer"?command.holderId:existing?.mark.holderId;
      const holder=typeof holderId==="string"&&/^[\w-]{1,64}$/.test(holderId)?await load(holderId):null;
      const result=changeLoan({source,holder,actor:user.id,command,makeId:randomUUID});
      if(JSON.stringify(result.data).length>MAX_SHEET_BYTES)throw new HttpError(413,"This character sheet is too large to save");
      const {rows}=await db.query(
        `UPDATE characters c SET data=$4, version=c.version+1, updated_at=now(), updated_by=$5
           WHERE c.campaign_id=$1 AND c.id=$2 AND c.version=$3 AND c.in_party AND c.deleted_at IS NULL
             AND EXISTS(SELECT 1 FROM members m WHERE m.campaign_id=c.campaign_id AND m.user_id=c.owner_id)
             AND EXISTS(SELECT 1 FROM members m WHERE m.campaign_id=c.campaign_id AND m.user_id=$5)
             AND (NOT $6 OR EXISTS(SELECT 1 FROM characters h JOIN members hm ON hm.campaign_id=h.campaign_id AND hm.user_id=h.owner_id
                                      WHERE h.campaign_id=c.campaign_id AND h.id=$7 AND h.owner_id=$8 AND h.in_party AND h.deleted_at IS NULL))
           RETURNING id,owner_id,in_party,deleted_at,version,data`,
        [cid,id,source.version,result.data,user.id,result.requireHolder,holder?.id??null,holder?.owner_id??null]);
      if(!rows.length)throw new HttpError(409,"The party or stored spell changed; refresh and try again.");
      const view=loanView(rows[0],holder,user.id);
      return json({loan:view});
    }

    // ---- characters ----
    if (b === "characters" && !id && m === "GET") {
      const since = url.searchParams.get("since");
      const params = since ? [cid, user.id, since] : [cid, user.id];
      // a small overlap so a save landing at the same instant is never missed
      const cutoff = "$3::timestamptz - interval '3 seconds'";
      const changed = since ? `c.updated_at > ${cutoff}` : "c.deleted_at IS NULL";
      const visible = `(c.owner_id = $2${isDM ? " OR c.in_party" : ""}) AND ${changed}`;
      const withdrawn = isDM ? `OR (c.owner_id <> $2 AND NOT c.in_party AND c.party_left_at ${since ? "> " + cutoff : "IS NOT NULL"})` : "";
      const [{ rows }, { rows: [{ now }] }] = await Promise.all([
        db.query(`${SELECT_CHAR} WHERE c.campaign_id = $1 AND ((${visible}) ${withdrawn}) ORDER BY c.updated_at`, params),
        db.query("SELECT now() AS now"),
      ]);
      const readable = rows.filter(r => canReadSheet(r, user, isDM));
      return json({
        now,
        characters: readable.filter(r => !r.deleted_at).map(charRow),
        deleted: readable.filter(r => r.deleted_at).map(r => r.id),
        withdrawn: rows.filter(r => !canReadSheet(r, user, isDM)).map(r => r.id),
      });
    }

    if (b === "characters" && !id && m === "POST") {
      const p = await body(req);
      const data = sheet(p.data);
      const charId = clean(p.id || data.id, 64);
      if (!charId) throw new HttpError(400, "Character id is missing");
      data.id = charId;
      const inParty = p.inParty === true;
      /* the campaign's Gestalt rules are for its party (owner, 2026-12-02): a character saved for fun is the player's own */
      if (inParty) {
        const shared = await campaignRules(db,cid);
        const rulesError = liveEditionError(shared.sourceRules,data) || gestaltCampaignError(shared.gestaltRules,data,{isDM,id:charId});
        if (rulesError) throw new HttpError(403, rulesError);
        const hbError = await gestaltHomebrewError(db, cid, data, { isDM });
        if (hbError) throw new HttpError(403, hbError);
      }
      const existing = await getChar(db, cid, charId);
      // Create or restore a deleted id atomically. Restores retain their owner
      // and advance the version so a client polling for changes sees them.
      const canRestore = !!existing?.deleted_at && canReadSheet(existing, user, isDM);
      if(canRestore&&inParty)await recallStoredLoans(db,cid,charId,true);
      const { rows } = await db.query(
        `INSERT INTO characters (campaign_id, id, owner_id, data, updated_by, in_party)
         VALUES ($1, $2, $3, $4, $3, $5)
         ON CONFLICT (campaign_id, id) DO UPDATE
           SET data = EXCLUDED.data, updated_by = EXCLUDED.updated_by, in_party = EXCLUDED.in_party,
               deleted_at = NULL, updated_at = now(), version = characters.version + 1,
               party_left_at = CASE WHEN EXCLUDED.in_party THEN NULL WHEN characters.in_party THEN now() ELSE characters.party_left_at END
         WHERE $6 AND characters.deleted_at IS NOT NULL AND characters.version = $7
         RETURNING id`, [cid, charId, user.id, data, inParty, canRestore, existing?.version ?? 0]);
      if (!rows.length) {
        const now = await getChar(db, cid, charId);
        throw new HttpError(409, "That character already exists", now && canReadSheet(now, user, isDM) ? { current: charRow(now) } : undefined);
      }
      if (inParty) await logActivity(db, cid, charId, user.id, null, data);
      return json(charRow(await getChar(db, cid, charId)), 201);
    }

    if (b === "characters" && id && c === "party" && m === "PUT") {
      const p = await body(req);
      if (typeof p?.inParty !== "boolean") throw new HttpError(400, "Choose whether this character is in the party");
      /* joining the party: the campaign's Gestalt rules (and its homebrew classes) apply from here on */
      if (p.inParty) {
        const cur = await getChar(db, cid, id);
        if (cur && !cur.deleted_at && cur.owner_id === user.id && !cur.in_party) {
          if(!isDM){
            const shared = await campaignRules(db,cid);
            const rulesError = liveEditionError(shared.sourceRules,cur.data) || gestaltCampaignError(shared.gestaltRules,cur.data,{isDM,id});
            if (rulesError) throw new HttpError(403, rulesError);
            const hbError = await gestaltHomebrewError(db, cid, cur.data, { isDM });
            if (hbError) throw new HttpError(403, hbError);
          }
          await recallStoredLoans(db,cid,id);
        }
      }
      const { rows } = await db.query(
        `UPDATE characters
            SET in_party = $3,
                party_left_at = CASE WHEN $3 THEN NULL WHEN in_party THEN now() ELSE party_left_at END,
                updated_at = CASE WHEN in_party <> $3 THEN now() ELSE updated_at END
          WHERE campaign_id = $1 AND id = $2 AND deleted_at IS NULL
            AND (owner_id = $4 OR ($5 AND in_party AND NOT $3))
          RETURNING id`, [cid, id, p.inParty, user.id, isDM]);
      if (!rows.length) throw new HttpError(403, "You can add your own characters or remove a character from a party you run.");
      if(!p.inParty)await recallStoredLoans(db,cid,id);
      return json({ inParty: p.inParty });
    }

    if (b === "characters" && id && !c && (m === "PUT" || m === "DELETE")) {
      const cur = await getChar(db, cid, id);
      if (!cur || cur.deleted_at) throw new HttpError(404, "That character no longer exists");
      if (!canReadSheet(cur, user, isDM)) throw new HttpError(403, "That character belongs to someone else");

      if (m === "DELETE") {
        const { rows } = await db.query(
          `UPDATE characters SET deleted_at = now(), updated_at = now(), updated_by = $3, version = version + 1
            WHERE campaign_id = $1 AND id = $2 AND deleted_at IS NULL AND (owner_id = $3 OR ($4 AND in_party))
            RETURNING in_party`, [cid, id, user.id, isDM]);
        if (!rows.length) throw new HttpError(403, "That character is no longer available");
        await recallStoredLoans(db,cid,id);
        if (rows[0].in_party) await logActivity(db, cid, id, user.id, cur.data, null);
        return json({ ok: true });
      }

      const p = await body(req);
      const data = sheet(p.data);
      if (isGestalt(data) !== isGestalt(cur.data)) throw new HttpError(400, "Changing a character's ruleset is unavailable.");
      data.id = id;
      if (cur.in_party) {
        const shared = await campaignRules(db,cid);
        const rulesError = liveEditionError(shared.sourceRules,data,cur.data) || gestaltCampaignError(shared.gestaltRules,data,{existing:cur.data,isDM,id});
        if (rulesError) throw new HttpError(403, rulesError);
        const hbError = await gestaltHomebrewError(db, cid, data, { existing: cur.data, isDM });
        if (hbError) throw new HttpError(403, hbError);
      }
      // Someone else saved since this copy was loaded: hand back their version
      // unless the caller has already seen the warning and chosen to overwrite.
      // "Keep mine" in the clash dialog sends force without a baseVersion; NaN must never reach the integer column
      const base = Number.isInteger(Number(p.baseVersion)) ? Number(p.baseVersion) : -1;
      if (!p.force && base !== cur.version) {
        throw new HttpError(409, "Someone else changed this sheet", { current: charRow(cur) });
      }
      // A force save may replace the current sheet, not a concurrent charge spend.
      // Keep the server's loan bookkeeping separate from the submitted copy.
      preserveLoanOnSheetSave(cur.data, data);
      // The version check is repeated inside the UPDATE, so two saves at the same moment can't both pass it:
      // the second finds the version already moved on and is handed the winning sheet.
      const { rows } = await db.query(
        `UPDATE characters SET data = $3, version = version + 1, updated_at = now(), updated_by = $4
          WHERE campaign_id = $1 AND id = $2 AND deleted_at IS NULL AND version = $5
            AND (owner_id = $4 OR ($6 AND in_party)) RETURNING version, in_party`,
        [cid, id, data, user.id, p.force ? cur.version : base, isDM]);
      if (!rows.length) {
        const now = await getChar(db, cid, id);
        if (!now || now.deleted_at) throw new HttpError(404, "That character no longer exists");
        if (!canReadSheet(now, user, isDM)) throw new HttpError(403, "That character is no longer available");
        throw new HttpError(409, "Someone else changed this sheet", { current: charRow(now) });
      }
      if (rows[0].in_party) await logActivity(db, cid, id, user.id, cur.data, data);
      return json({ version: rows[0].version });
    }

    // ---- homebrew: everyone in the campaign reads it, only the DM changes it ----
    if (b === "homebrew" && !id && m === "GET") {
      const { rows } = await db.query("SELECT data FROM homebrew WHERE campaign_id = $1 ORDER BY updated_at", [cid]);
      return json(rows.map(r => r.data));
    }
    if (b === "homebrew" && id && !c && m === "PUT") {
      dmOnly();
      const item = homebrewItem(id, (await body(req)).data);
      await db.query(
        `INSERT INTO homebrew (campaign_id, id, data) VALUES ($1, $2, $3)
         ON CONFLICT (campaign_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, [cid, id, item]);
      return json(item);
    }
    if (b === "homebrew" && id && !c && m === "DELETE") {
      dmOnly();
      await db.query("DELETE FROM homebrew WHERE campaign_id = $1 AND id = $2", [cid, id]);
      return json({ ok: true });
    }

    // ---- homebrew requests: a player suggests an entry; it reaches the homebrew only when the DM approves it ----
    // Players only ever read and change their own rows (user_id = their id); the DM reads all and approves or turns down.
    if (b === "hbrequests" && !id && m === "GET") {
      const { rows } = await db.query(
        `SELECT r.user_id, r.id, r.data, r.created_at, r.updated_at, mb.display_name
           FROM homebrew_requests r LEFT JOIN members mb ON mb.campaign_id = r.campaign_id AND mb.user_id = r.user_id
          WHERE r.campaign_id = $1 AND ($2 OR r.user_id = $3) ORDER BY r.updated_at`, [cid, isDM, user.id]);
      return json(rows.map(r => ({ id: r.id, userId: r.user_id, userName: r.display_name || "A player", data: r.data, createdAt: r.created_at, updatedAt: r.updated_at })));
    }
    if (b === "hbrequests" && id && !c && m === "PUT") {
      if (isDM) throw new HttpError(403, "As the DM, add homebrew straight to the campaign");
      const item = homebrewItem(id, (await body(req)).data);
      for (const k of ["book", "src", "pend", "rejected", "from"]) delete item[k]; // only the Forge itself sets these
      const { rows: n } = await db.query("SELECT count(*)::int AS n FROM homebrew_requests WHERE campaign_id = $1 AND user_id = $2 AND id <> $3", [cid, user.id, id]);
      if (n[0].n >= MAX_HB_REQUESTS) throw new HttpError(429, `You have ${MAX_HB_REQUESTS} entries waiting for your DM already`);
      await db.query(
        `INSERT INTO homebrew_requests (campaign_id, user_id, id, data) VALUES ($1, $2, $3, $4)
         ON CONFLICT (campaign_id, user_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, [cid, user.id, id, item]);
      return json(item);
    }
    if (b === "hbrequests" && id && !c && m === "DELETE") {
      const from = isDM ? url.searchParams.get("user") : user.id;
      if (!from) throw new HttpError(400, "Say whose request to turn down");
      await db.query("DELETE FROM homebrew_requests WHERE campaign_id = $1 AND user_id = $2 AND id = $3", [cid, from, id]);
      return json({ ok: true });
    }
    if (b === "hbrequests" && id && c === "approve" && m === "POST") {
      dmOnly();
      const from = url.searchParams.get("user") || "";
      const { rows } = await db.query("SELECT data FROM homebrew_requests WHERE campaign_id = $1 AND user_id = $2 AND id = $3", [cid, from, id]);
      if (!rows.length) throw new HttpError(404, "That request is gone");
      const item = homebrewItem(id, rows[0].data);
      // into the homebrew first, so a failed save never loses the request
      await db.query(
        `INSERT INTO homebrew (campaign_id, id, data) VALUES ($1, $2, $3)
         ON CONFLICT (campaign_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, [cid, id, item]);
      await db.query("DELETE FROM homebrew_requests WHERE campaign_id = $1 AND user_id = $2 AND id = $3", [cid, from, id]);
      return json(item);
    }

    // ---- what the DM shows the campaign: the players' Journal and the live turn order ----
    if (b === "shared" && !id && m === "GET") {
      const { rows } = await db.query("SELECT id, data, updated_at FROM campaign_shared WHERE campaign_id = $1", [cid]);
      return json(Object.fromEntries(rows.map(r => [r.id, { data: r.data, updatedAt: r.updated_at }])));
    }
    if (b === "shared" && id && !c && (m === "PUT" || m === "DELETE")) {
      dmOnly();
      if (!SHARED_IDS.includes(id)) throw new HttpError(404, "Not found");
      if (m === "DELETE") { await db.query("DELETE FROM campaign_shared WHERE campaign_id = $1 AND id = $2", [cid, id]); return json({ ok: true }); }
      const p = await body(req);
      if (!p.data || typeof p.data !== "object" || Array.isArray(p.data)) throw new HttpError(400, "Nothing to share");
      if (JSON.stringify(p.data).length > MAX_SHARED_BYTES) throw new HttpError(413, "Too much to share with the players at once");
      const clean = sharedClean(id, p.data);
      if (id === "journal") {
        /* the Gestalt rules log (10.12): the previous log, and a line for each change, written here */
        const { rows: prev } = await db.query("SELECT data FROM campaign_shared WHERE campaign_id = $1 AND id = 'journal'", [cid]);
        const before = prev[0]?.data, log = Array.isArray(before?.gestaltLog) ? before.gestaltLog.slice(-50) : [];
        if (clean.sourceRules?.strict) {
          clean.gestaltRules.legacy = false;
          if (clean.sourceRules.edition === "2014") clean.gestaltRules.mode = "standard";
        }
        // Keep the campaign's configured rules recoverable if the DM's Tracker has not synced yet.
        if (before?.trackerSetup === true) clean.trackerSetup = true;
        const ids = clean.gestaltRules.approved.concat(normalizeGestaltRules(before?.gestaltRules).approved);
        const { rows: named } = ids.length ? await db.query("SELECT id, data->>'name' AS name FROM characters WHERE campaign_id = $1 AND id = ANY($2)", [cid, ids]) : { rows: [] };
        const names = Object.fromEntries(named.map(r => [r.id, String(r.name || "").slice(0, 80)]));
        const at = new Date().toISOString(), lines = before ? gestaltRulesChanges(before.gestaltRules, clean.gestaltRules, names) : gestaltRulesChanges(undefined, clean.gestaltRules, names);
        clean.gestaltLog = [...log, ...lines.map(text => ({ at, text: text.slice(0, 200) }))].slice(-50);
      }
      const text = JSON.stringify(clean);
      await db.query(
        `INSERT INTO campaign_shared (campaign_id, id, data) VALUES ($1, $2, $3::jsonb)
         ON CONFLICT (campaign_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, [cid, id, text]);
      return json({ ok: true });
    }

    // ---- a dice roll a player shares with the DM: a line in the activity feed ----
    if (b === "rolls" && !id && m === "POST") {
      const p = await body(req);
      const text = clean(p.text, MAX_ROLL);
      if (!text) throw new HttpError(400, "Nothing rolled");
      const ch = await getChar(db, cid, clean(p.characterId, 64));
      if (!ch || ch.deleted_at) throw new HttpError(404, "That character no longer exists");
      if (ch.owner_id !== user.id && !isDM) throw new HttpError(403, "That character belongs to someone else");
      if (!ch.in_party) throw new HttpError(403, "Add this character to the party to share rolls.");
      await db.query(
        "INSERT INTO activity (campaign_id, character_id, actor_id, summary) VALUES ($1, $2, $3, $4)",
        [cid, ch.id, user.id, "🎲 " + text]);
      return json({ ok: true }, 201);
    }

    // ---- activity feed (DM) ----
    if (b === "activity" && m === "GET") {
      dmOnly();
      const { rows } = await db.query(
        `SELECT a.id, a.character_id, a.summary, a.updated_at, m.display_name AS actor_name, m.role AS actor_role,
                COALESCE(ch.data->>'name', a.before->>'name') AS character_name
           FROM activity a
           LEFT JOIN members m ON m.campaign_id = a.campaign_id AND m.user_id = a.actor_id
           LEFT JOIN characters ch ON ch.campaign_id = a.campaign_id AND ch.id = a.character_id
          WHERE a.campaign_id = $1 AND ch.in_party ORDER BY a.updated_at DESC LIMIT 60`, [cid]);
      return json(rows.map(r => ({
        id: r.id, characterId: r.character_id, characterName: r.character_name || "A character",
        actor: r.actor_name || "Someone", byDM: r.actor_role === "dm", summary: r.summary, at: r.updated_at,
      })));
    }

    // ---- chat (whispers): DM <-> each player, and a players-only party chat ----
    // A party message is a row with to_user_id = 'party'. The DM is never sent one. A player only gets rows they
    // sent or received, plus the party's.
    if (b === "whispers" && !id && m === "GET") {
      const names = `LEFT JOIN members f ON f.campaign_id = w.campaign_id AND f.user_id = w.from_user_id
                     LEFT JOIN members t ON t.campaign_id = w.campaign_id AND t.user_id = w.to_user_id`;
      const cols = "w.*, f.display_name AS from_name, t.display_name AS to_name";
      let rows, partyRead = 0;
      if (isDM) {
        ({ rows } = await db.query(
          `SELECT ${cols} FROM whispers w ${names}
            WHERE w.campaign_id = $1 AND w.to_user_id <> 'party' AND (w.from_user_id = $2 OR w.to_user_id = $2)
            ORDER BY w.id DESC LIMIT 400`, [cid, user.id]));
      } else {
        const own = await db.query(
          `SELECT ${cols} FROM whispers w ${names}
            WHERE w.campaign_id = $1 AND w.to_user_id <> 'party' AND (w.from_user_id = $2 OR w.to_user_id = $2)
            ORDER BY w.id DESC LIMIT 200`, [cid, user.id]);
        const party = await db.query(
          `SELECT ${cols} FROM whispers w ${names}
            WHERE w.campaign_id = $1 AND w.to_user_id = 'party' ORDER BY w.id DESC LIMIT 200`, [cid]);
        const rd = await db.query(
          "SELECT last_read_id FROM chat_reads WHERE campaign_id = $1 AND user_id = $2 AND thread = 'party'", [cid, user.id]);
        partyRead = rd.rows.length ? Number(rd.rows[0].last_read_id) : 0;
        rows = own.rows.concat(party.rows).sort((x, y) => Number(y.id) - Number(x.id));
      }
      return json(rows.map(r => {
        const mine = r.from_user_id === user.id, party = r.to_user_id === "party";
        return {
          id: Number(r.id), thread: party ? "party" : isDM ? (mine ? r.to_user_id : r.from_user_id) : "dm",
          from: r.from_user_id, fromName: r.from_name || "A former player",
          to: r.to_user_id, toName: party ? "Party" : r.to_name, body: r.body, at: r.created_at, mine,
          read: mine || (party ? Number(r.id) <= partyRead : !!r.read_at),
        };
      }));
    }
    if (b === "whispers" && !id && m === "POST") {
      const p = await body(req);
      const want = String(p.to ?? "");
      let to;
      if (isDM) {
        const { rows } = await db.query(
          "SELECT user_id FROM members WHERE campaign_id = $1 AND user_id = $2 AND role = 'player'", [cid, want]);
        if (!rows.length) throw new HttpError(400, "Pick a player in this campaign");
        to = rows[0].user_id;
      } else if (want === "party") {
        to = "party";
      } else if (want === "dm") {
        const { rows } = await db.query("SELECT user_id FROM members WHERE campaign_id = $1 AND role = 'dm' LIMIT 1", [cid]);
        if (!rows.length) throw new HttpError(400, "This campaign has no DM");
        to = rows[0].user_id;
      } else throw new HttpError(403, "Send to your DM or the party");
      const text = String(p.body ?? "").trim().slice(0, MAX_WHISPER);
      if (!text) throw new HttpError(400, "Write a message first");
      const { rows } = await db.query(
        "INSERT INTO whispers (campaign_id, from_user_id, to_user_id, body) VALUES ($1, $2, $3, $4) RETURNING id, created_at",
        [cid, user.id, to, text]);
      return json({ id: Number(rows[0].id), at: rows[0].created_at }, 201);
    }
    if (b === "whispers" && id === "read" && m === "POST") {
      let p = {};
      try { p = await req.json(); } catch { /* old clients send no body: the DM thread */ }
      const thread = String((p && p.thread) ?? (isDM ? "" : "dm"));
      if (thread === "party") {
        if (isDM) throw new HttpError(403, "The party chat is for the players");
        await db.query(
          `INSERT INTO chat_reads (campaign_id, user_id, thread, last_read_id)
             SELECT $1, $2, 'party', COALESCE(MAX(id), 0) FROM whispers WHERE campaign_id = $1 AND to_user_id = 'party'
           ON CONFLICT (campaign_id, user_id, thread) DO UPDATE SET last_read_id = GREATEST(chat_reads.last_read_id, EXCLUDED.last_read_id)`,
          [cid, user.id]);
      } else if (isDM) {
        await db.query(
          "UPDATE whispers SET read_at = now() WHERE campaign_id = $1 AND to_user_id = $2 AND from_user_id = $3 AND read_at IS NULL",
          [cid, user.id, thread]);
      } else if (thread === "dm") {
        await db.query(
          "UPDATE whispers SET read_at = now() WHERE campaign_id = $1 AND to_user_id = $2 AND read_at IS NULL", [cid, user.id]);
      } else throw new HttpError(400, "Unknown conversation");
      return json({ ok: true });
    }

    throw new HttpError(404, "Not found");
  } catch (e) {
    if (e instanceof HttpError || e instanceof StoredSpellError) return json({ error: e.message, ...(e.extra || {}) }, e.status);
    console.error(e);
    return json({ error: "Something went wrong on the server" }, 500);
  }
}

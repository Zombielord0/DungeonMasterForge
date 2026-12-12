import { randomUUID } from "node:crypto";

const kinds = new Set(["character", "npc", "monster", "item", "gear"]);
const MAX_DATA = 190000;
const MAX_SLOTS = 1000;
const reply = (body, status = 200) => Response.json(body, { status, headers: { "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
const fail = (status, error) => reply({ error }, status);
function readData(value) {
  if (typeof value !== "string" || value.length > MAX_DATA) return null;
  const m = /^data:image\/(webp|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!m) return null;
  const [, format, raw] = m;
  const bytes = Buffer.from(raw, "base64");
  if (bytes.toString("base64") !== raw || bytes.length < 16) return null;
  if (format === "webp" && (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP" || bytes.readUInt32LE(4) !== bytes.length - 8)) return null;
  if (format === "jpeg" && (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255 || bytes.at(-2) !== 255 || bytes.at(-1) !== 217)) return null;
  return { bytes, format };
}
async function readBounded(req) {
  if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json" || !req.body) return null;
  const reader = req.body.getReader(), chunks = [];
  let size = 0;
  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_DATA + 512) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return null; }
}

export async function accountArt(req, user, db, storage) {
  if (!user?.id) return fail(401, "Please sign in");
  if (!storage) return fail(501, "Account image storage isn't available in this build.");
  const url = new URL(req.url), [, , , , kind, encoded, extra] = url.pathname.split("/");
  let subject;
  try { subject = decodeURIComponent(encoded ?? ""); } catch { return fail(400, "Invalid image reference"); }
  if (extra !== undefined || !kinds.has(kind) || !subject || subject.length > 280 || /[\u0000-\u001f\u007f]/.test(subject)) return fail(400, "Invalid image reference");
  const keys = [storage.namespace, String(user.id), kind, subject];
  const select = "SELECT version, object_key, format FROM account_art WHERE namespace=$1 AND owner_id=$2 AND kind=$3 AND subject=$4";
  try {
    if (req.method === "GET") {
      const {rows:[row]} = await db.query(select,keys);
      if (!row?.object_key) return reply({ image:null, version:row?.version ?? 0 });
      const bytes = await storage.blobs.get(row.object_key,{type:"arrayBuffer"});
      if (!bytes) return fail(503,"The synced image couldn't be loaded. Try again.");
      return reply({ image:`data:image/${row.format};base64,${Buffer.from(bytes).toString("base64")}`, version:row.version });
    }
    if (req.method !== "PUT" && req.method !== "DELETE") return fail(405,"Unsupported image action");
    const input = await readBounded(req);
    if (!input || !Number.isSafeInteger(input.version) || input.version < 0) return fail(400,"Expected the current image version.");
    const img = req.method === "PUT" ? readData(input.image) : null;
    if (req.method === "PUT" && !img) return fail(400,"Choose a valid JPEG or WebP image.");
    const client = await db.connect();
    let uploaded = null, previous = null, committed = false, version;
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",[JSON.stringify(keys.slice(0,2))]);
      const {rows:[existing]} = await client.query(select,keys);
      if ((existing?.version ?? 0) !== input.version) { await client.query("ROLLBACK"); return fail(409,"This image changed on another device. Reopen it before trying again."); }
      if (!existing) {
        const {rows:[{count}]} = await client.query("SELECT count(*) FROM account_art WHERE namespace=$1 AND owner_id=$2",keys.slice(0,2));
        if (Number(count) >= MAX_SLOTS) { await client.query("ROLLBACK"); return fail(413,"Your account has reached its image library limit."); }
      }
      if (img) {
        uploaded = "art/" + randomUUID();
        // Never overwrite the old file; a DB failure leaves the prior image intact.
        const result = await storage.blobs.set(uploaded,img.bytes.buffer.slice(img.bytes.byteOffset,img.bytes.byteOffset+img.bytes.byteLength),{onlyIfNew:true});
        if (result?.modified === false) { uploaded = null; throw new Error("Blob key already in use"); }
      }
      previous = existing?.object_key;
      version = input.version + 1;
      await client.query(`INSERT INTO account_art (namespace,owner_id,kind,subject,version,object_key,format)
        VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (namespace,owner_id,kind,subject)
        DO UPDATE SET version=EXCLUDED.version,object_key=EXCLUDED.object_key,format=EXCLUDED.format`,
        [...keys,version,uploaded,img?.format ?? null]);
      await client.query("COMMIT");
      committed = true;
    } catch (e) {
      await client.query("ROLLBACK").catch(()=>{});
      throw e;
    } finally {
      client.release();
      // If COMMIT failed ambiguously, keep the new object: it may still be referenced.
      // Do not delete the previously referenced blob before a confirmed COMMIT.
      if (committed && previous) await storage.blobs.delete(previous).catch(()=>{});
    }
    return reply({version, image:img ? input.image : null});
  } catch {
    return fail(503,"Account image storage is unavailable. Your browser copy was not removed.");
  }
}

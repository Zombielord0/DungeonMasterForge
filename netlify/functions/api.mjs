import { getDatabase } from "@netlify/database";
import { getUser } from "@netlify/identity";
import { getStore } from "@netlify/blobs";
import { handle } from "../lib/api.mjs";

let db, pulse;
/* the change counter lives in Netlify Blobs, not the database (docs/superpowers/specs/2026-11-29-live-pulse-design.md).
   Strong consistency, so a page sees a bump straight after the write. */
function pulseStore() {
  const store = getStore({ name: "forge-pulse", consistency: "strong" });
  return { read: cid => store.get(cid, { type: "json" }), write: (cid, v) => store.setJSON(cid, v) };
}

export default async (req) => {
  db ??= getDatabase().pool;
  try { pulse ??= pulseStore(); } catch { pulse = null; }
  let user = null;
  try {
    const u = await getUser();
    if (u) user = { id: u.id, email: u.email, name: u.name || "" };
  } catch { user = null; }
  return handle(req, user, db, pulse);
};

export const config = { path: "/api/*" };

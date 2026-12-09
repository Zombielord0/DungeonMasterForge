import { getDatabase } from "@netlify/database";
import { getUser } from "@netlify/identity";
import { getStore } from "@netlify/blobs";
import { handle } from "../lib/api.mjs";
import { pulseFrom } from "../lib/pulse.mjs";

let db, pulse, live;
/* the change counter lives in Netlify Blobs, not the database (docs/superpowers/specs/2026-11-29-live-pulse-design.md).
   Strong consistency, so a page sees a bump straight after the write. */
const pulseStore = () => pulseFrom(getStore({ name: "forge-pulse", consistency: "strong" }));
const liveStore = () => pulseFrom(getStore({ name: "forge-live", consistency: "strong" }));

export default async (req) => {
  db ??= getDatabase().pool;
  try { pulse ??= pulseStore(); } catch { pulse = null; }
  try { live ??= liveStore(); } catch { live = null; }
  let user = null;
  try {
    const u = await getUser();
    if (u) user = { id: u.id, email: u.email, name: u.name || "" };
  } catch { user = null; }
  return handle(req, user, db, pulse, live);
};

export const config = { path: "/api/*" };

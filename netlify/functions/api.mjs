import { getDatabase } from "@netlify/database";
import { getUser } from "@netlify/identity";
import { getStore } from "@netlify/blobs";
import { handle } from "../lib/api.mjs";
import { pulseFrom } from "../lib/pulse.mjs";

let db, pulse;
/* the change counter lives in Netlify Blobs, not the database (docs/superpowers/specs/2026-11-29-live-pulse-design.md).
   Strong consistency, so a page sees a bump straight after the write. */
const pulseStore = () => pulseFrom(getStore({ name: "forge-pulse", consistency: "strong" }));

export default async (req, context) => {
  db ??= getDatabase().pool;
  try { pulse ??= pulseStore(); } catch { pulse = null; }
  let user = null;
  try {
    const u = await getUser();
    if (u) user = { id: u.id, email: u.email, name: u.name || "" };
  } catch { user = null; }
  let art;
  if (user && new URL(req.url).pathname.startsWith("/api/me/art/")) {
    try {
      const deploy = context?.deploy;
      // Only preview enables the feature. No production store or metadata is touched.
      if (deploy?.context === "deploy-preview" && deploy.id) {
        art = { namespace:"preview:v1", blobs:getStore({name:"forge-account-art-preview-v1",consistency:"strong"}) };
      }
    } catch { /* Return unavailable, leaving the browser copy in place. */ }
  }
  return handle(req, user, db, pulse, art);
};

export const config = { path: "/api/*" };

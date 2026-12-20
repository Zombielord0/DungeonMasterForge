import { getDatabase } from "@netlify/database";
import { getUser } from "@netlify/identity";
import { getStore } from "@netlify/blobs";
import { handle } from "../lib/api.mjs";
import { pulseFrom } from "../lib/pulse.mjs";

let db;
/* the change counter lives in Netlify Blobs, not the database (docs/superpowers/specs/2026-11-29-live-pulse-design.md).
   Strong consistency, so a page sees a bump straight after the write.
   Opened on every request, never kept between requests: a Blobs store carries a short-lived token, and the kept one
   failed with "Token expired" once a warm function outlived it, so about half of all live-update checks were 503 (2026-12-20). */
const pulseStore = () => pulseFrom(getStore({ name: "forge-pulse", consistency: "strong" }));
const liveStore = preview => pulseFrom(getStore({ name: preview ? "forge-live-preview-v1" : "forge-live", consistency: "strong" }));

export default async (req, context) => {
  db ??= getDatabase().pool;
  let pulse;
  try { pulse = pulseStore(); } catch { pulse = null; }
  let live;
  if (/^\/api\/campaigns\/[^/]+\/live(?:\/|$)/.test(new URL(req.url).pathname)) {
    try { live = liveStore(context?.deploy?.context === "deploy-preview"); } catch { /* live routes report unavailable */ }
  }
  let user = null, identityChecked = false;
  try {
    const u = await getUser(); identityChecked = true;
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
  const response = await handle(req, user, db, pulse, art, live);
  // Opt into the lightweight public welcome only on a definitive sign-out.
  // An Identity outage or a different server must use normal startup.
  if (identityChecked && !user && req.method === "GET" &&
      new URL(req.url).pathname === "/api/me" && response.status === 401) {
    response.headers.set("X-RU-Welcome", "guest");
  }
  return response;
};

export const config = { path: "/api/*" };

import { getStore, getDeployStore } from "@netlify/blobs";
import { monsterArt, STORE_NAME, STORE_REGION } from "../lib/monster-art.mjs";
import reg from "../lib/monster-art-registry.mjs";

// Site-wide store, strong consistency, pinned region. Credentials come from the Netlify runtime only.
let store;
export default async (req, context) => {
  try { store ??= getStore({ name: STORE_NAME, consistency: "strong", region: STORE_REGION }); } catch { store = null; }
  const env = { context: context?.deploy?.context, secret: Netlify.env.get("MONSTER_ART_WORKER_SECRET") ?? undefined };
  let testStore;
  if (new URL(req.url).pathname.startsWith("/monster-art/v1/test/")) {
    try { testStore = getDeployStore({ name: "monster-artwork-tests", consistency: "strong", region: STORE_REGION }); } catch {}
  }
  return monsterArt(req, { store, testStore, registry: reg.entries, env });
};

export const config = { path: "/monster-art/v1/*" };

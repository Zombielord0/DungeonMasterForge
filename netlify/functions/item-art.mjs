import { getStore, getDeployStore } from "@netlify/blobs";
import { STORE_REGION } from "../lib/monster-art.mjs";
import { itemArt, ITEM_STORE_NAME, ITEM_SMALL_STORE_NAME } from "../lib/item-art.mjs";
import reg from "../lib/item-art-registry.mjs";

// The item pictures, set up like the monster pictures (monster-art.mjs). Site-wide stores, strong consistency, opened on
// every request and never kept between requests (a kept store's short-lived Blobs token expires). No region: that is for deploy stores.
const siteStoreOptions = { name: ITEM_STORE_NAME, consistency: "strong" };
const smallStoreOptions = { name: ITEM_SMALL_STORE_NAME, consistency: "strong" }; // the 768 px copies the site shows
export default async (req, context) => {
  let store;
  let small;
  try { store = getStore(siteStoreOptions); } catch { store = null; }
  try { small = getStore(smallStoreOptions); } catch { small = null; }
  // Its own secret, or the monster pictures' one: the same upload job holds both, and each only allows artwork uploads.
  const secret = Netlify.env.get("ITEM_ART_WORKER_SECRET") ?? Netlify.env.get("MONSTER_ART_WORKER_SECRET") ?? undefined;
  const env = { context: context?.deploy?.context, secret };
  let testStore;
  if (new URL(req.url).pathname.startsWith("/item-art/v1/test/")) {
    try { testStore = getDeployStore({ name: "item-artwork-tests", consistency: "strong", region: STORE_REGION }); } catch {}
  }
  return itemArt(req, { store, small, testStore, registry: reg.entries, env });
};

export const config = { path: "/item-art/v1/*" };

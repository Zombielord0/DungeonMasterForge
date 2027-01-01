// Item artwork storage: the same endpoints and checks as the monster artwork (monster-art.mjs), with its own stores,
// "item-artwork-v1" (full-size originals) and "item-artwork-v2" (the small copies the site shows), and its own key salt.
// Design notes: docs/features/item-artwork.md
//
// Public:  GET|HEAD /item-art/v1/status, GET /item-art/v1/key?name=…, GET /item-art/v1/index, GET|HEAD /item-art/v1/art/:slug
// Worker:  PUT /item-art/v1/art/:slug, POST /item-art/v1/init, PUT|GET|DELETE /item-art/v1/test/:uuid
import { artService, normalizeMonsterName } from "./monster-art.mjs";

export const ITEM_STORE_NAME = "item-artwork-v1";
export const ITEM_SMALL_STORE_NAME = "item-artwork-v2";
export const ITEM_KEY_SALT = "item-artwork-v1\u0000";
export const normalizeItemName = normalizeMonsterName;

const items = artService({ path: "item-art", storeName: ITEM_STORE_NAME, salt: ITEM_KEY_SALT, noun: "item" });
export const itemArtSlug = items.slugOf, buildItemRegistry = items.registryOf, itemArt = items.handle;

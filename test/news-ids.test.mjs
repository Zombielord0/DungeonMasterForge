// Every What's new entry needs its own id: the bell tracks what was seen by id,
// and merging branches can copy one entry in twice (2026-12-21).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("What's new entries have unique ids", () => {
  const src = readFileSync(new URL("../src/app/18-news.js", import.meta.url), "utf8");
  const ids = [...src.matchAll(/^\s*\{\s*id:"([^"]+)"/gm)].map(m => m[1]);
  assert.ok(ids.length > 10, "found the news entries");
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(dupes, []);
});

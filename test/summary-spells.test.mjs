import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* Issue #34 items 3-4 (2026-12-02): the 80 summary-only 2024 spells. The Player's Handbook (2024), Heroes of Faerûn and
   Forge of the Artificer ones now carry a summary in our own words that a player can use; they stay rulesSummary
   (reference only). 30 Arcana Unleashed spells wait for a complete copy of that book and keep their old short notes. */
const spells = JSON.parse(readFileSync(new URL("../data/spells.json", import.meta.url), "utf8"))["2024"];
const AU_PENDING = 0; /* the owner's fresh Arcana Unleashed copy (2026-12-02) completed the last 30 */

test("summary-only 2024 spells have a usable own-words summary, except the Arcana Unleashed ones still pending", () => {
  const rows = spells.filter(s => s.rulesSummary);
  assert.equal(rows.length, 80);
  const thin = s => !s.d || s.d.length < 40 || /see the sourcebook/i.test(s.d); /* a short spell can be fully described in one line */
  const pending = rows.filter(thin);
  assert.deepEqual(pending.map(s => s.n), [], "spells still without a summary");
  assert.equal(pending.length, AU_PENDING);
  assert.ok(rows.every(s => !/[“”]/.test(s.d)), "no quoted book passages");
});

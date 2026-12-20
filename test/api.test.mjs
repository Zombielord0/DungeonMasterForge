import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NetlifyDB } from "@netlify/database-dev";
import pg from "pg";
import { handle } from "../netlify/lib/api.mjs";
import { describeChange } from "../netlify/lib/diff.mjs";
import { pulseFrom, memoryStore } from "../netlify/lib/pulse.mjs";
import { liveIce } from "../netlify/lib/live.mjs";

let ndb, pool;
before(async () => {
  ndb = new NetlifyDB();
  const cs = await ndb.start();
  await ndb.applyMigrations("./netlify/database/migrations");
  pool = new pg.Pool({ connectionString: cs, max: 1 });
});
after(async () => { await pool?.end(); await ndb?.stop(); });

const DM = { id: "u-dm", email: "dm@example.com" };
const AVA = { id: "u-ava", email: "ava@example.com" };
const BEN = { id: "u-ben", email: "ben@example.com" };

async function call(user, method, path, body) {
  const req = new Request("https://forge.test/api/" + path, {
    method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined,
  });
  const res = await handle(req, user, pool);
  return { status: res.status, body: await res.json() };
}

const thorin = { id: "pc-thorin", name: "Thorin", level: 5, hpCur: 44, hp: 44, ac: 18, inv: [], prepared: [] };

test("campaign sync validates and preserves both Gestalt tracks once the campaign allows them", async t => {
  const flag = "DMFORGE_GESTALT_FOUNDATION";
  const previous = process.env[flag];
  t.after(() => { if (previous === undefined) delete process.env[flag]; else process.env[flag] = previous; });
  delete process.env[flag];
  const record = JSON.parse(readFileSync(new URL("./e2e/fixtures/gestalt-fighter-wizard.json", import.meta.url)));
  const made = await call(DM, "POST", "campaigns", { name: "Gestalt Foundation", displayName: "DM" });
  for (const player of [AVA, BEN]) {
    assert.equal((await call(player, "POST", "join", { code: made.body.code, displayName: player.id })).status, 200);
  }
  const path = `campaigns/${made.body.id}/characters`;
  const putPath = `${path}/${record.id}`;
  assert.equal((await call(AVA, "POST", path, { inParty: true, data: record })).status, 403);
  assert.equal((await call(AVA, "POST", path, { data: thorin })).status, 201);

  /* Phase 10: the DM's campaign rules allow Gestalt characters (the old server flag is gone) */
  assert.equal((await call(DM, "PUT", `campaigns/${made.body.id}/shared/journal`, { data: { name: "Gestalt Foundation", gestaltRules: { mode: "mixed" } } })).status, 200);
  assert.equal((await call(AVA, "POST", path, { data: { ...record, characterLevel: 10 } })).status, 400);
  // Phase 2: a build that breaks the rules (here a Wizard with INT 8) is refused, even when sent by hand.
  const illegalBuild = {
    ...record, id: "pc-gestalt-illegal",
    gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "standard-array", startingEquipmentTrack: "A" },
    gestaltBuild: {
      abilities: { method: "standard-array", base: { str: 15, dex: 14, con: 13, int: 8, wis: 12, cha: 10 }, bonus: { str: 2, dex: 0, con: 1, int: 0, wis: 0, cha: 0 } },
      saves: ["con", "int"], skills: ["Athletics"],
    },
  };
  const refused = await call(AVA, "POST", path, { data: illegalBuild });
  assert.equal(refused.status, 400);
  assert.match(refused.body.error, /Wizard needs INT 13/);
  /* the stored id always wins over the sheet's (main, 2026-12-01): Thorin's id is taken, so this is a clash, never a second id */
  assert.equal((await call(AVA, "POST", path, { id: thorin.id, data: record })).status, 409);
  const saved = await call(AVA, "POST", path, { data: record, inParty: true });
  assert.equal(saved.status, 201);
  assert.equal(saved.body.ownerId, AVA.id);
  assert.deepEqual(saved.body.data, record);

  const updated = { ...record, notes: "Campaign sync keeps this edit and both class tracks." };
  assert.deepEqual(await call(AVA, "PUT", putPath, { data: updated, baseVersion: 1 }), {
    status: 200, body: { version: 2 },
  });
  assert.equal((await call(DM, "PUT", putPath, { data: { ...updated, rulesVersion: 2 }, baseVersion: 2 })).status, 400);
  assert.equal((await call(AVA, "PUT", putPath, { data: { ...thorin, id: record.id }, force: true })).status, 400);
  assert.equal((await call(BEN, "PUT", putPath, { data: updated, baseVersion: 2 })).status, 403);
  assert.deepEqual((await call(BEN, "GET", path)).body.characters, []);
  const stale = await call(DM, "PUT", putPath, { data: record, baseVersion: 1 });
  assert.equal(stale.status, 409);
  assert.deepEqual(stale.body.current.data, updated);

  const other = await call(DM, "POST", "campaigns", { name: "Separate Campaign", displayName: "DM" });
  assert.deepEqual((await call(DM, "GET", `campaigns/${other.body.id}/characters`)).body.characters, []);
  delete process.env[flag];
  const loaded = (await call(DM, "GET", path)).body.characters.find(c => c.id === record.id);
  assert.equal(loaded.version, 2);
  assert.deepEqual(loaded.data, updated);
});

test("describeChange summarises the edits a DM cares about", () => {
  assert.equal(describeChange(thorin, { ...thorin, hpCur: 31 }), "HP 44 → 31");
  assert.equal(
    describeChange(thorin, { ...thorin, inv: [{ n: "Potion of Healing", qty: 2 }] }),
    "added 2 × Potion of Healing");
  assert.equal(describeChange({ ...thorin, prepared: [{ n: "Fireball" }] }, thorin), "unprepared Fireball");
  assert.equal(describeChange(thorin, { ...thorin }), "");
  // QA pass 2 (PR 41): the sheet's own bookkeeping isn't shown to the DM, only the speed change
  assert.equal(describeChange({ ...thorin, speed: 30, speedSrc: "Human 30", speedAuto: 30, acManual: false },
    { ...thorin, speed: 15, speedSrc: "Human 30 + exhaustion", speedAuto: 15, acManual: true }), "speed 30 → 15");
  assert.equal(describeChange(thorin, { ...thorin, companions: [{ n: "Wolf", hp: 11 }] }), "gained companion Wolf");
  assert.equal(describeChange({ ...thorin, scores: { str: 1, dex: 2 } }, { ...thorin, scores: { dex: 2, str: 1 } }), "", "key order is not a change");
  // opening a sheet fills in empty fields and recalculates modifiers: not a change
  assert.equal(describeChange(thorin, { ...thorin, coins: { gp: 0, sp: 0 }, feats: [], mods: { str: 3 }, init: 2 }), "");
  assert.equal(describeChange({ ...thorin, coins: { gp: 0 } }, { ...thorin, coins: { gp: 50 } }), "GP 0 → 50");
  assert.equal(describeChange({ ...thorin, scores: { str: 16, dex: 12 } }, { ...thorin, scores: { str: 17, dex: 12 }, mods: { str: 3 } }), "STR 16 → 17");
});

test("full campaign flow", async (t) => {
  assert.equal((await call(null, "GET", "me")).status, 401);

  const made = await call(DM, "POST", "campaigns", { name: "Ashes of Velmor", displayName: "Matt" });
  assert.equal(made.status, 201);
  assert.match(made.body.code, /^[A-Z2-9]{3}-[A-Z2-9]{3}$/);
  const cid = made.body.id;

  await t.test("players join with the code, typed loosely", async () => {
    const bad = await call(AVA, "POST", "join", { code: "ZZZ-ZZZ", displayName: "Ava" });
    assert.equal(bad.status, 404);
    const ok = await call(AVA, "POST", "join", { code: made.body.code.toLowerCase().replace("-", " "), displayName: "Ava" });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.role, "player");
    await call(BEN, "POST", "join", { code: made.body.code, displayName: "Ben" });
    const me = await call(AVA, "GET", "me");
    assert.equal(me.body.campaigns[0].code, undefined, "players never see the join code");
  });

  await t.test("players see their own characters, the DM sees the ones added to the party", async () => {
    assert.equal((await call(AVA, "POST", `campaigns/${cid}/characters`, { data: thorin, inParty: true })).status, 201);
    await call(BEN, "POST", `campaigns/${cid}/characters`, { data: { id: "pc-lyra", name: "Lyra", hpCur: 22 }, inParty: true });
    const ben = await call(BEN, "GET", `campaigns/${cid}/characters`);
    assert.deepEqual(ben.body.characters.map(c => c.name ?? c.data.name), ["Lyra"]);
    const dm = await call(DM, "GET", `campaigns/${cid}/characters`);
    assert.deepEqual(dm.body.characters.map(c => c.data.name).sort(), ["Lyra", "Thorin"]);
    assert.equal(dm.body.characters.find(c => c.id === "pc-thorin").ownerName, "Ava");
  });

  await t.test("a player can't touch someone else's sheet", async () => {
    const r = await call(BEN, "PUT", `campaigns/${cid}/characters/pc-thorin`, { data: thorin, baseVersion: 1 });
    assert.equal(r.status, 403);
    const outsider = await call({ id: "u-x" }, "GET", `campaigns/${cid}/characters`);
    assert.equal(outsider.status, 403);
  });

  await t.test("DM edits and simultaneous-edit warning", async () => {
    const ava = await call(AVA, "PUT", `campaigns/${cid}/characters/pc-thorin`, { data: { ...thorin, hpCur: 31 }, baseVersion: 1 });
    assert.deepEqual(ava.body, { version: 2 });
    // DM still holds version 1: they get Ava's version back instead of overwriting it
    const clash = await call(DM, "PUT", `campaigns/${cid}/characters/pc-thorin`, { data: { ...thorin, ac: 19 }, baseVersion: 1 });
    assert.equal(clash.status, 409);
    assert.equal(clash.body.current.data.hpCur, 31);
    assert.equal(clash.body.current.updatedByName, "Ava");
    const forced = await call(DM, "PUT", `campaigns/${cid}/characters/pc-thorin`, { data: { ...thorin, hpCur: 31, ac: 19 }, baseVersion: 1, force: true });
    assert.deepEqual(forced.body, { version: 3 });
  });

  await t.test("activity feed folds quick edits and marks DM changes", async () => {
    await call(AVA, "PUT", `campaigns/${cid}/characters/pc-thorin`, { data: { ...thorin, hpCur: 25, ac: 19 }, baseVersion: 3 });
    await call(AVA, "PUT", `campaigns/${cid}/characters/pc-thorin`, { data: { ...thorin, hpCur: 20, ac: 19 }, baseVersion: 4 });
    const feed = await call(DM, "GET", `campaigns/${cid}/activity`);
    const lines = feed.body.map(a => `${a.actor}${a.byDM ? " (DM)" : ""}: ${a.characterName}: ${a.summary}`);
    assert.deepEqual(lines, [
      "Ava: Thorin: HP 31 → 20", // two quick HP edits in a row read as one change
      "Matt (DM): Thorin: AC 18 → 19",
      "Ava: Thorin: HP 44 → 31", // kept apart from the above: the DM edited in between
      "Ben: Lyra: created this character",
      "Ava: Thorin: created this character",
    ]);
    assert.equal((await call(AVA, "GET", `campaigns/${cid}/activity`)).status, 403);
  });

  await t.test("polling with `since` returns changes and deletions", async () => {
    const first = await call(DM, "GET", `campaigns/${cid}/characters`);
    await call(BEN, "DELETE", `campaigns/${cid}/characters/pc-lyra`);
    const next = await call(DM, "GET", `campaigns/${cid}/characters?since=${encodeURIComponent(first.body.now)}`);
    assert.deepEqual(next.body.deleted, ["pc-lyra"]);
  });

  await t.test("whispers reach only the chosen player", async () => {
    const members = await call(DM, "GET", `campaigns/${cid}/members`);
    const ava = members.body.find(p => p.name === "Ava");
    assert.equal((await call(AVA, "POST", `campaigns/${cid}/whispers`, { to: BEN.id, body: "hi" })).status, 403);
    assert.equal((await call(DM, "POST", `campaigns/${cid}/whispers`, { to: ava.id, body: "The amulet is cursed." })).status, 201);
    const avaInbox = await call(AVA, "GET", `campaigns/${cid}/whispers`);
    assert.deepEqual(avaInbox.body.map(w => [w.body, w.read]), [["The amulet is cursed.", false]]);
    assert.deepEqual((await call(BEN, "GET", `campaigns/${cid}/whispers`)).body, []);
    await call(AVA, "POST", `campaigns/${cid}/whispers/read`);
    assert.equal((await call(AVA, "GET", `campaigns/${cid}/whispers`)).body[0].read, true);
    assert.equal((await call(DM, "GET", `campaigns/${cid}/whispers`)).body[0].toName, "Ava");
  });

  await t.test("homebrew: the whole campaign reads it, only the DM writes it", async () => {
    const feat = { kind: "feat", name: "Iron Stomach", ed: "both", desc: "Advantage against poison." };
    assert.equal((await call(AVA, "PUT", `campaigns/${cid}/homebrew/hb-1`, { data: feat })).status, 403);
    assert.equal((await call(DM, "PUT", `campaigns/${cid}/homebrew/hb-1`, { data: { ...feat, kind: "spaceship" } })).status, 400);
    assert.equal((await call(DM, "PUT", `campaigns/${cid}/homebrew/hb-1`, { data: { ...feat, name: " " } })).status, 400);
    const saved = await call(DM, "PUT", `campaigns/${cid}/homebrew/hb-1`, { data: feat });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.id, "hb-1");
    await call(DM, "PUT", `campaigns/${cid}/homebrew/hb-1`, { data: { ...feat, desc: "Immune to poison." } });
    const list = await call(AVA, "GET", `campaigns/${cid}/homebrew`);
    assert.deepEqual(list.body.map(h => [h.id, h.name, h.desc]), [["hb-1", "Iron Stomach", "Immune to poison."]]);
    assert.equal((await call({ id: "u-x" }, "GET", `campaigns/${cid}/homebrew`)).status, 403);
    assert.equal((await call(AVA, "DELETE", `campaigns/${cid}/homebrew/hb-1`)).status, 403);
    await call(DM, "DELETE", `campaigns/${cid}/homebrew/hb-1`);
    assert.deepEqual((await call(BEN, "GET", `campaigns/${cid}/homebrew`)).body, []);
  });

  await t.test("homebrew requests: players suggest, only the DM approves", async () => {
    const feat = { kind: "feat", name: "Lucky Hat", ed: "both", desc: "Reroll once a day.", book: true, src: "tob", pend: true };
    const base = `campaigns/${cid}/hbrequests`;
    // the DM uses the homebrew itself, not requests; a stranger can't send one
    assert.equal((await call(DM, "PUT", `${base}/hb-r1`, { data: feat })).status, 403);
    assert.equal((await call({ id: "u-x" }, "PUT", `${base}/hb-r1`, { data: feat })).status, 403);
    assert.equal((await call(AVA, "PUT", `${base}/hb-r1`, { data: { ...feat, kind: "spaceship" } })).status, 400);
    assert.equal((await call(AVA, "PUT", `${base}/bad id`, { data: feat })).status, 400);
    const sent = await call(AVA, "PUT", `${base}/hb-r1`, { data: feat });
    assert.equal(sent.status, 200);
    // a request never reaches the campaign's homebrew on its own
    assert.deepEqual((await call(BEN, "GET", `campaigns/${cid}/homebrew`)).body, []);
    // Ben sends a request for the same entry id: it is his own, not a change to Ava's
    await call(BEN, "PUT", `${base}/hb-r1`, { data: { ...feat, name: "Ben's Hat" } });
    // players see only their own requests; the DM sees everyone's, with who sent them
    const mine = (await call(AVA, "GET", base)).body;
    assert.deepEqual(mine.map(r => [r.id, r.data.name]), [["hb-r1", "Lucky Hat"]]);
    assert.equal(mine[0].data.book, undefined, "book, src and pend are stripped");
    assert.equal(mine[0].data.src, undefined);
    assert.equal(mine[0].data.pend, undefined);
    const all = (await call(DM, "GET", base)).body;
    assert.deepEqual(all.map(r => [r.userId, r.userName, r.data.name]).sort(), [["u-ava", "Ava", "Lucky Hat"], ["u-ben", "Ben", "Ben's Hat"]]);
    // players can't approve, not even their own
    assert.equal((await call(AVA, "POST", `${base}/hb-r1/approve?user=u-ava`)).status, 403);
    // Ava can't withdraw Ben's request (she only ever reaches her own)
    await call(BEN, "PUT", `${base}/hb-b1`, { data: { ...feat, name: "Ben's Boots" } });
    await call(AVA, "DELETE", `${base}/hb-b1?user=u-ben`);
    assert.equal((await call(DM, "GET", base)).body.length, 3);
    await call(BEN, "DELETE", `${base}/hb-b1`);
    // the DM approves Ava's: it joins the homebrew and the request goes
    assert.equal((await call(DM, "POST", `${base}/hb-r1/approve?user=u-nobody`)).status, 404);
    const ok = await call(DM, "POST", `${base}/hb-r1/approve?user=u-ava`);
    assert.equal(ok.status, 200);
    const hb = (await call(BEN, "GET", `campaigns/${cid}/homebrew`)).body;
    assert.deepEqual(hb.map(h => [h.id, h.name]), [["hb-r1", "Lucky Hat"]]);
    assert.deepEqual((await call(AVA, "GET", base)).body, []);
    // the DM turns down Ben's
    assert.equal((await call(DM, "DELETE", `${base}/hb-r1`)).status, 400, "the DM says whose request");
    await call(DM, "DELETE", `${base}/hb-r1?user=u-ben`);
    assert.deepEqual((await call(DM, "GET", base)).body, []);
    // a player withdraws their own
    await call(BEN, "PUT", `${base}/hb-r2`, { data: { ...feat, name: "Spare Hat" } });
    await call(BEN, "DELETE", `${base}/hb-r2`);
    assert.deepEqual((await call(DM, "GET", base)).body, []);
    await call(DM, "DELETE", `campaigns/${cid}/homebrew/hb-r1`);
  });

  await t.test("homebrew spells: only the DM adds them", async () => {
    const spell = { kind: "spell", name: "Cheers", ed: "2014", desc: "Drinks for all.", l: 0, s: "Enchantment", c: ["Wizard"] };
    assert.equal((await call(AVA, "PUT", `campaigns/${cid}/homebrew/hb-sp`, { data: spell })).status, 403);
    assert.equal((await call(DM, "PUT", `campaigns/${cid}/homebrew/hb-sp`, { data: spell })).status, 200);
    const list = await call(AVA, "GET", `campaigns/${cid}/homebrew`);
    assert.deepEqual(list.body.map(h => [h.kind, h.name]), [["spell", "Cheers"]]);
    await call(DM, "DELETE", `campaigns/${cid}/homebrew/hb-sp`);
  });

  await t.test("only the DM can rename the campaign", async () => {
    assert.equal((await call(AVA, "PUT", `campaigns/${cid}`, { name: "Mine now" })).status, 403);
    assert.equal((await call(DM, "PUT", `campaigns/${cid}`, { name: "   " })).status, 400);
    const r = await call(DM, "PUT", `campaigns/${cid}`, { name: "  Embers of Velmor  " });
    assert.equal(r.status, 200);
    assert.equal(r.body.name, "Embers of Velmor");
    const me = await call(AVA, "GET", "me");
    assert.equal(me.body.campaigns.find(c => c.id === cid).name, "Embers of Velmor");
    await call(DM, "PUT", `campaigns/${cid}`, { name: "Ashes of Velmor" });
  });

  await t.test("DM can remove a player", async () => {
    await call(DM, "DELETE", `campaigns/${cid}/members/${BEN.id}`);
    assert.equal((await call(BEN, "GET", `campaigns/${cid}/characters`)).status, 403);
  });
});

test("party assignment is explicit, campaign-scoped and reversible", async () => {
  const first = (await call(DM, "POST", "campaigns", { name: "Undead Titan" })).body;
  const second = (await call(DM, "POST", "campaigns", { name: "Other Campaign" })).body;
  await call(AVA, "POST", "join", { code: first.code, displayName: "Ava" });
  await call(AVA, "POST", "join", { code: second.code, displayName: "Ava" });
  await call(BEN, "POST", "join", { code: first.code, displayName: "Ben" });
  const base = `campaigns/${first.id}`, chars = base + "/characters";
  const oliver = { id: "pc-oliver", name: "Oliver", hp: 9 };
  const alt = { id: "pc-alt", name: "Side Character", hp: 20, hpCur: 11 };
  assert.equal((await call(DM, "POST", chars, { data: oliver })).body.inParty, false);
  assert.equal((await call(AVA, "POST", chars, { data: alt })).body.inParty, false);
  const dmInitial = (await call(DM, "GET", chars)).body;
  assert.deepEqual(dmInitial.characters.map(c => c.data.name), ["Oliver"]);
  assert.deepEqual(dmInitial.withdrawn, []);
  assert.deepEqual((await call(AVA, "GET", chars)).body.characters.map(c => c.data.name), ["Side Character"]);
  assert.deepEqual((await call(DM, "GET", base + "/activity")).body, []);
  const char = chars + "/" + alt.id;
  const duplicate = await call(DM, "POST", chars, { data: alt });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.current, undefined);
  assert.equal((await call(DM, "PUT", char, { data: alt, force: true })).status, 403);
  assert.equal((await call(DM, "DELETE", char)).status, 403);
  assert.equal((await call(DM, "PUT", char + "/party", { inParty: true })).status, 403);
  assert.equal((await call(AVA, "POST", base + "/rolls", { characterId: alt.id, text: "Perception: 17" })).status, 403);

  const add = await call(AVA, "PUT", char + "/party", { inParty: true });
  assert.deepEqual(add, { status: 200, body: { inParty: true } });
  const shared = (await call(DM, "GET", chars + "?since=" + encodeURIComponent(dmInitial.now))).body;
  assert.equal(shared.characters.find(c => c.id === alt.id)?.inParty, true);
  assert.equal((await call(BEN, "PUT", char + "/party", { inParty: false })).status, 403);
  assert.deepEqual((await call(DM, "GET", `campaigns/${second.id}/characters`)).body.characters, []);
  assert.equal((await call(DM, "PUT", char, { data: { ...alt, hpCur: 17 }, baseVersion: 1 })).status, 200);
  assert.equal((await call(DM, "GET", base + "/activity")).body.some(a => a.characterId === alt.id), true);

  assert.equal((await call(DM, "PUT", char + "/party", { inParty: false })).status, 200);
  const withdrawn = (await call(DM, "GET", chars + "?since=" + encodeURIComponent(shared.now))).body;
  assert.deepEqual(withdrawn.withdrawn, [alt.id]);
  assert.equal(withdrawn.characters.some(c => c.id === alt.id), false);
  assert.deepEqual((await call(DM, "GET", base + "/activity")).body, []);
  const mine = (await call(AVA, "GET", chars)).body.characters[0];
  assert.equal(mine.inParty, false);
  assert.equal(mine.data.hpCur, 17);
  assert.equal((await call(AVA, "PUT", char + "/party", { inParty: true })).status, 200);
  assert.deepEqual((await call(DM, "GET", chars)).body.withdrawn, []);
  assert.equal((await call(DM, "GET", chars)).body.characters.some(c => c.id === alt.id && c.inParty), true);
});

test("Keep mine in the clash dialog (force, no baseVersion) saves instead of crashing", async () => {
  const kit = { id: "u-kit2", email: "kit2@example.com" }, rue = { id: "u-rue2", email: "rue2@example.com" };
  const made = await call(kit, "POST", "campaigns", { name: "Keep Test", displayName: "Kit" });
  const cid = made.body.id;
  await call(rue, "POST", "join", { code: made.body.code, displayName: "Rue" });
  const pc = { id: "pc-keep", name: "Pip", hpCur: 10 };
  await call(rue, "POST", `campaigns/${cid}/characters`, { data: pc, inParty: true });
  await call(rue, "PUT", `campaigns/${cid}/characters/pc-keep`, { data: { ...pc, hpCur: 4 }, baseVersion: 1 });
  const keepMine = await call(kit, "PUT", `campaigns/${cid}/characters/pc-keep`, { data: { ...pc, hpCur: 15 }, force: true });
  assert.equal(keepMine.status, 200);
  assert.deepEqual(keepMine.body, { version: 3 });
  const now = (await call(kit, "GET", `campaigns/${cid}/characters`)).body.characters[0];
  assert.equal(now.data.hpCur, 15);
});

test("two saves of one sheet at the same moment: one wins, the other is asked", async () => {
  const kit = { id: "u-kit", email: "kit@example.com" }, rue = { id: "u-rue", email: "rue@example.com" };
  const made = await call(kit, "POST", "campaigns", { name: "Race Test", displayName: "Kit" });
  const cid = made.body.id;
  await call(rue, "POST", "join", { code: made.body.code, displayName: "Rue" });
  const pc = { id: "pc-race", name: "Pip", hpCur: 10 };
  // creating the same character twice at once: one is made, the other is told it exists (not a server error)
  const [c1, c2] = await Promise.all([
    call(rue, "POST", `campaigns/${cid}/characters`, { data: pc, inParty: true }),
    call(rue, "POST", `campaigns/${cid}/characters`, { data: pc, inParty: true }),
  ]);
  assert.deepEqual([c1.status, c2.status].sort(), [201, 409]);
  // the player and the DM both save from version 1 at once
  const [a, b] = await Promise.all([
    call(rue, "PUT", `campaigns/${cid}/characters/pc-race`, { data: { ...pc, hpCur: 4 }, baseVersion: 1 }),
    call(kit, "PUT", `campaigns/${cid}/characters/pc-race`, { data: { ...pc, hpCur: 15 }, baseVersion: 1 }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409], "exactly one save wins");
  const loser = a.status === 409 ? a : b, winner = a.status === 409 ? b : a;
  assert.equal(winner.body.version, 2);
  assert.equal(loser.body.current.version, 2, "the other is handed the winning version");
  const now = (await call(kit, "GET", `campaigns/${cid}/characters`)).body.characters[0];
  assert.equal(now.version, 2);
  assert.equal(now.data.hpCur, loser.body.current.data.hpCur);
  // the activity feed describes the save that won, from the version it replaced
  const feed = (await call(kit, "GET", `campaigns/${cid}/activity`)).body.map(x => x.summary);
  assert.equal(feed.filter(x => /HP 10 →/.test(x)).length, 1, feed.join(" | "));
});

test("the DM shares the Journal and turn order; players share their rolls", async () => {
  const dm = { id: "u-sh-dm", email: "shdm@example.com" }, pl = { id: "u-sh-pl", email: "shpl@example.com" }, out = { id: "u-sh-x" };
  const made = await call(dm, "POST", "campaigns", { name: "Shared", displayName: "DM" });
  const cid = made.body.id;
  await call(pl, "POST", "join", { code: made.body.code, displayName: "Pia" });
  assert.deepEqual((await call(pl, "GET", `campaigns/${cid}/shared`)).body, {}, "nothing shared yet");
  const journal = { quests: [{ title: "Find the bell", status: "Active" }],
    sourceRules: { edition: "2014", books: ["tob3", "tob3", "bad source"], homebrew: true, private: "Only for the DM" },
    handouts: [{ id: "letter", title: "A letter", notes: "Meet at the mill.", picture: "data:image/webp;base64,AAAA", url: "http://example.com", private: "Only for the DM" }] };
  assert.equal((await call(pl, "PUT", `campaigns/${cid}/shared/journal`, { data: journal })).status, 403, "players can't publish");
  assert.equal((await call(dm, "PUT", `campaigns/${cid}/shared/secrets`, { data: {} })).status, 404, "only the known kinds");
  assert.equal((await call(dm, "PUT", `campaigns/${cid}/shared/journal`, { data: journal })).status, 200);
  await call(dm, "PUT", `campaigns/${cid}/shared/turns`, { data: { round: 2, rows: [{ name: "Goblin", foe: true, cur: true, state: "Bloodied" }] } });
  const seen = (await call(pl, "GET", `campaigns/${cid}/shared`)).body;
  assert.equal(seen.journal.data.quests[0].title, "Find the bell");
  assert.deepEqual(seen.journal.data.sourceRules, { edition: "2014", books: ["tob3"], homebrew: true });
  assert.deepEqual(seen.journal.data.handouts, [{ id: "letter", title: "A letter", notes: "Meet at the mill.", picture: "data:image/webp;base64,AAAA" }]);
  assert.equal(seen.turns.data.round, 2);
  assert.equal((await call(out, "GET", `campaigns/${cid}/shared`)).status, 403, "outsiders see nothing");
  await call(dm, "DELETE", `campaigns/${cid}/shared/turns`);
  assert.equal((await call(pl, "GET", `campaigns/${cid}/shared`)).body.turns, undefined, "the fight ended");
  // rolls
  await call(pl, "POST", `campaigns/${cid}/characters`, { data: { id: "pc-pia", name: "Pia", hpCur: 9 }, inParty: true });
  await call(dm, "POST", `campaigns/${cid}/characters`, { data: { id: "pc-npc", name: "Guard", hpCur: 9 } });
  assert.equal((await call(pl, "POST", `campaigns/${cid}/rolls`, { characterId: "pc-pia", text: "Perception: 17" })).status, 201);
  assert.equal((await call(pl, "POST", `campaigns/${cid}/rolls`, { characterId: "pc-npc", text: "Stealth: 20" })).status, 403, "only for your own character");
  assert.equal((await call(pl, "POST", `campaigns/${cid}/rolls`, { characterId: "pc-pia", text: "  " })).status, 400);
  const feed = (await call(dm, "GET", `campaigns/${cid}/activity`)).body;
  assert.equal(feed[0].summary, "🎲 Perception: 17");
  assert.equal(feed[0].characterName, "Pia");
});

test("shared data is stored in its expected shape only, so no markup reaches players", async () => {
  const dm = { id: "u-xs-dm", email: "xsdm@example.com" };
  const cid = (await call(dm, "POST", "campaigns", { name: "XSS check", displayName: "DM" })).body.id;
  const bad = "<img src=x onerror=alert(1)>";
  const r = await call(dm, "PUT", `campaigns/${cid}/shared/turns`, { data: { name: "Fight", round: bad, evil: bad, rows: [{ name: "Goblin", foe: "yes", cur: 1, state: bad, hp: 7 }, "junk"] } });
  assert.equal(r.status, 200);
  const t = (await call(dm, "GET", `campaigns/${cid}/shared`)).body.turns.data;
  assert.equal(t.round, 0, "a round that isn't a number is stored as 0");
  assert.equal(t.evil, undefined, "unknown fields are dropped");
  assert.deepEqual(t.rows, [{ name: "Goblin", foe: true, cur: true, state: "" }], "rows keep only name, foe, cur and a known state; never HP");
  assert.equal((await call(dm, "PUT", `campaigns/${cid}/shared/turns`, { data: { name: "F", round: 3, rows: [] } })).status, 200);
  assert.equal((await call(dm, "GET", `campaigns/${cid}/shared`)).body.turns.data.round, 3);
  await call(dm, "PUT", `campaigns/${cid}/shared/journal`, { data: { name: "J", extra: bad, cal: { day: bad, season: "Spring", weather: "Rain" },
    quests: [{ id: "q", title: "Find it", status: bad, giver: "Rue", notes: "secret" }], sessions: [{ id: "s", title: "One", num: 1, date: "2026-11-10", summary: "Hi" }],
    lore: [{ id: "l", name: "Tower", type: bad, tags: ["a", 5], imgUrl: "javascript:alert(1)", desc: "Old", sections: [{ t: "H", x: "Y", dm: true }] }] } });
  const j = (await call(dm, "GET", `campaigns/${cid}/shared`)).body.journal.data;
  assert.equal(j.extra, undefined);
  assert.equal(j.cal.day, 0);
  assert.equal(j.quests[0].status, "Active", "an unknown quest status becomes Active");
  assert.equal(j.quests[0].notes, undefined, "quest notes never go to players");
  assert.equal(j.lore[0].type, "other");
  assert.equal(j.lore[0].imgUrl, undefined, "only https picture links");
  assert.deepEqual(j.lore[0].tags, ["a"]);
  assert.deepEqual(j.lore[0].sections, [{ t: "H", x: "Y" }]);
});

test("a DM can create a campaign without naming it", async () => {
  const r = await call({ id: "u-new", email: "new@example.com" }, "POST", "campaigns", {});
  assert.equal(r.status, 201);
  assert.equal(r.body.name, "New Campaign");
  assert.equal(r.body.displayName, "DM");
});

test("campaign creation publishes chosen edition and Gestalt rules before the first player joins", async () => {
  const dm = { id: "u-create-rules-dm", email: "creation-dm@example.com" };
  const player = { id: "u-create-rules-player", email: "creation-player@example.com" };
  const record = JSON.parse(readFileSync(new URL("./e2e/fixtures/gestalt-fighter-wizard.json", import.meta.url)));
  const create = (edition, mode) => call(dm, "POST", "campaigns", {
    name: "Formation", sourceRules: { edition, books: ["tob3", "tob3", "invalid id"], homebrew: true }, gestaltRules: { mode },
  });
  assert.equal((await create("2014", "mixed")).status, 400);
  assert.equal((await create("2024", "unknown")).status, 400);
  assert.equal((await create("2025", "standard")).status, 400);
  const cases = [
    ["2014", "standard", 201, 403],
    ["2024", "mixed", 201, 201],
    ["2024", "gestalt", 403, 201],
  ];
  for (const [edition, mode, std, gestalt] of cases) {
    const made = await create(edition, mode);
    assert.equal(made.status, 201, JSON.stringify(made.body));
    const path = `campaigns/${made.body.id}`;
    const me = (await call(dm, "GET", "me")).body.campaigns.find(c => c.id === made.body.id);
    assert.deepEqual(me.trackerSetup.sourceRules, { edition, books: ["tob3"], homebrew: true });
    assert.equal(me.trackerSetup.gestaltRules.mode, mode);
    assert.equal((await call(player, "POST", "join", { code: made.body.code, displayName: "Player" })).status, 200);
    const shared = (await call(player, "GET", path + "/shared")).body.journal.data;
    assert.deepEqual(shared.sourceRules, me.trackerSetup.sourceRules);
    assert.equal(shared.gestaltRules.mode, mode);
    assert.equal((await call(player, "POST", path + "/characters", { inParty: true, data: { ...thorin, ed: edition } })).status, std);
    assert.equal((await call(player, "POST", path + "/characters", { inParty: true, data: record })).status, gestalt);
    const published = await call(dm, "PUT", path + "/shared/journal", { data: shared });
    assert.equal(published.status, 200);
    const after = (await call(dm, "GET", "me")).body.campaigns.find(c => c.id === made.body.id);
    assert.deepEqual(after.trackerSetup, me.trackerSetup, "rules remain recoverable if the first Tracker upload is interrupted");
    const updated = (await call(player, "GET", path + "/shared")).body.journal.data;
    assert.equal(updated.gestaltRules.mode, mode);
    assert.deepEqual(updated.gestaltLog, shared.gestaltLog, "first publish does not duplicate the initial audit line");
  }
});

test("campaign creation defaults are private, normalized and versioned", async () => {
  const dm = { id: "u-pref-dm", email: "pref@example.com" }, player = { id: "u-pref-player", email: "pref-player@example.com" };
  const path = "me/docs/campaign-defaults";
  assert.equal((await call(dm, "GET", "me")).body.campaignDefaults, null);
  const saved = await call(dm, "PUT", path, { data: { edition: "2024", mode: "mixed", variant: "heroic", secret: "x" } });
  assert.equal(saved.status, 200);
  assert.deepEqual((await call(dm, "GET", "me")).body.campaignDefaults,
    { version: saved.body.version, data: { edition: "2024", mode: "mixed", variant: "heroic" } });
  assert.equal((await call(player, "GET", "me")).body.campaignDefaults, null);
  const open = await call(dm, "POST", "campaigns", { name: "Explicit Open override", sourceRules: null, gestaltRules: { mode: "standard" } });
  assert.equal(open.status, 201);
  const recorded = (await call(dm, "GET", "me")).body.campaigns.find(c => c.id === open.body.id).trackerSetup;
  assert.equal(recorded.sourceRules, null, "an explicit open choice gets its own Tracker configuration");
  assert.equal(recorded.gestaltRules.mode, "standard");

  assert.equal((await call(dm, "PUT", path, { data: { edition: "2014" } })).status, 409);
  assert.equal((await call(dm, "PUT", path, { baseVersion: saved.body.version, data: { edition: "2014", mode: "gestalt", variant: "heroic" } })).status, 200);
  assert.deepEqual((await call(dm, "GET", "me")).body.campaignDefaults.data, { edition: "2014", mode: "standard", variant: "" });
});

test("each account keeps its own private saved data (Tracker, World, NPCs)", async t => {
  const camp = { id: "c-velmor", name: "Ashes of Velmor", npcs: [{ id: "n1", name: "Sera" }] };
  await t.test("starts empty", async () => {
    const r = await call(DM, "GET", "me/docs");
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { docs: [], deleted: [] });
  });
  await t.test("saving a new doc gives version 1", async () => {
    const r = await call(DM, "PUT", "me/docs/c-velmor", { data: camp, baseVersion: 0 });
    assert.equal(r.status, 200);
    assert.equal(r.body.version, 1);
  });
  await t.test("saving from an older copy is refused with the current one", async () => {
    const ok = await call(DM, "PUT", "me/docs/c-velmor", { data: { ...camp, name: "Velmor" }, baseVersion: 1 });
    assert.equal(ok.body.version, 2);
    const clash = await call(DM, "PUT", "me/docs/c-velmor", { data: { ...camp, name: "Old copy" }, baseVersion: 1 });
    assert.equal(clash.status, 409);
    assert.equal(clash.body.current.version, 2);
    assert.equal(clash.body.current.data.name, "Velmor");
    const forced = await call(DM, "PUT", "me/docs/c-velmor", { data: { ...camp, name: "Old copy" }, baseVersion: 1, force: true });
    assert.equal(forced.body.version, 3);
  });
  await t.test("a new doc with an id that's already saved is a clash", async () => {
    const r = await call(DM, "PUT", "me/docs/c-velmor", { data: camp, baseVersion: 0 });
    assert.equal(r.status, 409);
  });
  await t.test("nobody else can see it", async () => {
    const r = await call(AVA, "GET", "me/docs");
    assert.deepEqual(r.body.docs, []);
    const w = await call(AVA, "PUT", "me/docs/c-velmor", { data: { name: "Ava's own" }, baseVersion: 0 });
    assert.equal(w.status, 200, "the same id in another account is a separate doc");
    const mine = await call(DM, "GET", "me/docs");
    assert.equal(mine.body.docs.find(d => d.id === "c-velmor").data.name, "Old copy");
  });
  await t.test("deleting leaves a marker so other devices drop their copy", async () => {
    await call(DM, "PUT", "me/docs/world", { data: { places: [{ id: "p1", name: "Velmor" }] }, baseVersion: 0 });
    const d = await call(DM, "DELETE", "me/docs/c-velmor");
    assert.equal(d.status, 200);
    const r = await call(DM, "GET", "me/docs");
    assert.deepEqual(r.body.docs.map(x => x.id), ["world"]);
    assert.deepEqual(r.body.deleted, ["c-velmor"]);
    const again = await call(DM, "PUT", "me/docs/c-velmor", { data: camp, baseVersion: 0 });
    assert.equal(again.status, 200, "a deleted id can be saved again");
    assert.deepEqual((await call(DM, "GET", "me/docs")).body.deleted, []);
  });
  await t.test("two devices saving from the same copy at once: one is told to merge", async () => {
    const base = (await call(DM, "PUT", "me/docs/mymonsters", { data: [{ id: "m1" }], baseVersion: 0 })).body.version;
    const [x, y] = await Promise.all([
      call(DM, "PUT", "me/docs/mymonsters", { data: [{ id: "m1" }, { id: "m2" }], baseVersion: base }),
      call(DM, "PUT", "me/docs/mymonsters", { data: [{ id: "m1" }, { id: "m3" }], baseVersion: base }),
    ]);
    assert.deepEqual([x.status, y.status].sort(), [200, 409]);
  });
  await t.test("a list (Your NPCs, My monsters) saves and comes back as a list", async () => {
    const npcs = [{ id: "nl-1", name: "Old Tom" }, { id: "nl-2", name: "Sera" }];
    const r = await call(DM, "PUT", "me/docs/npclib", { data: npcs, baseVersion: 0 });
    assert.equal(r.status, 200);
    assert.deepEqual((await call(DM, "GET", "me/docs")).body.docs.find(d => d.id === "npclib").data, npcs);
  });
  await t.test("bad ids, missing data and oversized docs are refused", async () => {
    assert.equal((await call(DM, "PUT", "me/docs/../x", { data: {} })).status, 404);
    assert.equal((await call(DM, "PUT", "me/docs/has%20space", { data: {} })).status, 400);
    assert.equal((await call(DM, "PUT", "me/docs/c-x", {})).status, 400);
    const big = { notes: "x".repeat(4_100_000) };
    assert.equal((await call(DM, "PUT", "me/docs/c-big", { data: big, baseVersion: 0 })).status, 413);
  });
  await t.test("signed out: refused", async () => {
    assert.equal((await call(null, "GET", "me/docs")).status, 401);
  });
});

test("feature requests: anyone signed in sends them and sees their own; the owner sees all and sets the status", async () => {
  process.env.FORGE_OWNER_EMAILS = "Owner@Example.com, helper@example.com";
  const owner = { id: "u-own", email: "owner@example.com" }, rue = { id: "u-rq1", email: "rue@example.com", name: "Rue" }, sam = { id: "u-rq2", email: "sam@example.com" };
  const good = { title: "Fold the spell list", kind: "change", area: "spells", who: "both", problem: "The spell list is far too long to scroll.", idea: "Let each level fold away.", devices: ["phone", "laptop", "fridge"], edition: "both", often: "every-session" };
  assert.equal((await call(null, "POST", "requests", good)).status, 401, "signed out can't send");
  assert.equal((await call(owner, "GET", "me")).body.owner, true, "the owner setting matches emails without minding case");
  assert.equal((await call(rue, "GET", "me")).body.owner, false);
  // sending: fields are checked and trimmed; unknown choices fall back; a picture must be a small data: image
  const sent = await call(rue, "POST", "requests", { ...good, image: "data:image/jpeg;base64,AAAA", extra: "ignored", displayName: "Rue" });
  assert.equal(sent.status, 201);
  assert.deepEqual(sent.body.request.data.devices, ["phone", "laptop"]);
  assert.equal(sent.body.request.data.extra, undefined);
  assert.equal(sent.body.request.status, "new");
  assert.equal(sent.body.request.userEmail, undefined, "a requester isn't shown emails");
  assert.equal((await call(rue, "POST", "requests", { ...good, title: "" })).status, 400);
  assert.equal((await call(rue, "POST", "requests", { ...good, idea: "x" })).status, 400);
  assert.equal((await call(rue, "POST", "requests", { ...good, image: "javascript:alert(1)" })).status, 400);
  assert.equal((await call(rue, "POST", "requests", { ...good, image: "data:image/svg+xml;base64,AAAA" })).status, 400, "no SVG pictures");
  assert.equal((await call(rue, "POST", "requests", { ...good, image: "data:image/png;base64," + "A".repeat(800_000) })).status, 413);
  await call(sam, "POST", "requests", { ...good, title: "Sam's idea" });
  // who sees what
  const mine = await call(rue, "GET", "requests");
  assert.equal(mine.body.owner, false);
  assert.deepEqual(mine.body.requests.map(r => r.data.title), ["Fold the spell list"]);
  const all = await call(owner, "GET", "requests");
  assert.equal(all.body.owner, true);
  assert.equal(all.body.requests.length, 2);
  assert.ok(all.body.requests.some(r => r.userEmail === "rue@example.com" && r.userName === "Rue"));
  // only the owner sets the status and replies; the requester then sees them
  const id = sent.body.request.id;
  assert.equal((await call(rue, "PATCH", `requests/${id}`, { status: "done" })).status, 403);
  assert.equal((await call(owner, "PATCH", `requests/${id}`, { status: "maybe" })).status, 400);
  const set = await call(owner, "PATCH", `requests/${id}`, { status: "planned", reply: "Good idea, coming soon." });
  assert.equal(set.body.request.status, "planned");
  const seen = (await call(rue, "GET", "requests")).body.requests[0];
  assert.equal(seen.status, "planned"); assert.equal(seen.reply, "Good idea, coming soon.");
  // taking one back: your own, only while it's new; the owner can remove any
  assert.equal((await call(rue, "DELETE", `requests/${id}`)).status, 403, "not once it's been looked at");
  const samId = (await call(sam, "GET", "requests")).body.requests[0].id;
  assert.equal((await call(rue, "DELETE", `requests/${samId}`)).status, 403, "not someone else's");
  assert.equal((await call(sam, "DELETE", `requests/${samId}`)).status, 200);
  assert.equal((await call(owner, "DELETE", `requests/${id}`)).status, 200);
  assert.equal((await call(owner, "GET", "requests/not-a-uuid")).status, 404);
  // at most 20 a day each
  for (let i = 0; i < 20; i++) await call(sam, "POST", "requests", { ...good, title: "n" + i });
  assert.equal((await call(sam, "POST", "requests", good)).status, 429);
  // odd bodies get a 400, not a server error
  const any = (await call(owner, "GET", "requests")).body.requests[0];
  const req = new Request("https://forge.test/api/requests/" + any.id, { method: "PATCH", headers: { "content-type": "application/json" }, body: "null" });
  assert.equal((await handle(req, owner, pool)).status, 400);
  delete process.env.FORGE_OWNER_EMAILS;
});

test("chat: DM ↔ player both ways, and a party chat the DM never sees", async () => {
  const made = await call(DM, "POST", "campaigns", { name: "Chat Keep", displayName: "Matt" });
  const cid = made.body.id, code = made.body.code;
  await call(AVA, "POST", "join", { code, displayName: "Ava" });
  await call(BEN, "POST", "join", { code, displayName: "Ben" });
  const W = `campaigns/${cid}/whispers`;
  const get = u => call(u, "GET", W);

  assert.equal((await call(AVA, "POST", W, { to: "dm", body: "Can I check for traps?" })).status, 201);
  let dmView = (await get(DM)).body;
  const ask = dmView.find(w => w.body === "Can I check for traps?");
  assert.ok(ask);
  assert.equal(ask.thread, AVA.id); assert.equal(ask.mine, false); assert.equal(ask.read, false); assert.equal(ask.fromName, "Ava");

  assert.equal((await call(DM, "POST", W, { to: AVA.id, body: "Roll Investigation." })).status, 201);
  const avaDm = (await get(AVA)).body.filter(w => w.thread === "dm");
  assert.deepEqual(avaDm.map(w => [w.body, w.mine]), [["Roll Investigation.", false], ["Can I check for traps?", true]]);

  assert.equal((await call(AVA, "POST", W, { to: "party", body: "First watch?" })).status, 201);
  const benParty = (await get(BEN)).body.filter(w => w.thread === "party");
  assert.equal(benParty.length, 1);
  assert.equal(benParty[0].fromName, "Ava"); assert.equal(benParty[0].read, false); assert.equal(benParty[0].body, "First watch?");
  dmView = (await get(DM)).body;
  assert.ok(!dmView.some(w => w.thread === "party" || w.body === "First watch?" || w.to === "party"), "the DM never gets party rows");
  assert.ok(!(await get(BEN)).body.some(w => /traps|Investigation/.test(w.body)), "Ben can't read Ava's DM chat");

  assert.equal((await call(AVA, "POST", W, { to: BEN.id, body: "psst" })).status, 403);
  assert.equal((await call(AVA, "POST", W, { to: "party", body: "   " })).status, 400);
  assert.equal((await call(DM, "POST", W, { to: "party", body: "hello all" })).status, 400);
  assert.equal((await call(AVA, "POST", W, { to: "party", body: "x".repeat(2500) })).status, 201);
  assert.equal((await get(BEN)).body.find(w => w.thread === "party" && w.body.startsWith("xxx")).body.length, 2000);

  assert.equal((await call(BEN, "POST", `${W}/read`, { thread: "party" })).status, 200);
  const benAfter = (await get(BEN)).body.filter(w => w.thread === "party");
  assert.ok(benAfter.every(w => w.read), "Ben's party chat is read");
  assert.ok((await get(AVA)).body.filter(w => w.thread === "party").every(w => w.read), "your own party messages count as read");

  assert.equal((await call(DM, "POST", `${W}/read`, { thread: AVA.id })).status, 200);
  assert.equal((await get(DM)).body.find(w => w.body === "Can I check for traps?").read, true);
  assert.equal((await call(DM, "POST", `${W}/read`, { thread: "party" })).status, 403);

  assert.equal((await call(BEN, "POST", W, { to: "party", body: "I'll take it." })).status, 201);
  await call(DM, "DELETE", `campaigns/${cid}/members/${BEN.id}`);
  assert.equal((await get(BEN)).status, 403);
  assert.equal((await get(AVA)).body.find(w => w.body === "I'll take it.").fromName, "A former player");
});

test("Phase 10: campaign Gestalt rules are checked for party characters (joining or in it), with a server-kept log", async () => {
  const record = JSON.parse(readFileSync(new URL("./e2e/fixtures/gestalt-fighter-wizard.json", import.meta.url)));
  const made = await call(DM, "POST", "campaigns", { name: "Gestalt Rules", displayName: "DM" });
  const cid = made.body.id, path = `campaigns/${cid}/characters`, journal = `campaigns/${cid}/shared/journal`;
  assert.equal((await call(AVA, "POST", "join", { code: made.body.code, displayName: "Ava" })).status, 200);
  const rules = r => call(DM, "PUT", journal, { data: { name: "Gestalt Rules", gestaltRules: r } });
  // owner, 2026-12-02: a character is the player's own until it's added to the party; the campaign's rules apply only there
  let res = await call(AVA, "POST", path, { data: { ...record, id: "g-fun", gestaltVariant: "heroic" } });
  assert.equal(res.status, 201, "a Gestalt character built for fun saves in a Standard-only campaign");
  assert.equal((await call(AVA, "PUT", `${path}/g-fun`, { data: { ...record, id: "g-fun", gestaltVariant: "heroic", notes: "still mine" }, force: true })).status, 200);
  res = await call(AVA, "PUT", `${path}/g-fun/party`, { inParty: true });
  assert.equal(res.status, 403, "…but it can't join the party"); assert.match(res.body.error, /doesn't allow Gestalt/);
  assert.equal((await call(DM, "GET", path)).body.characters.some(x => x.id === "g-fun"), false, "the DM never sees it");
  // 10.1/10.3: no rules yet: Standard only, a Gestalt character joining the party is refused with the reason
  res = await call(AVA, "POST", path, { inParty: true, data: { ...record, id: "g-a" } });
  assert.equal(res.status, 403); assert.match(res.body.error, /doesn't allow Gestalt/);
  // 10.2: players can't write the rules
  assert.equal((await call(AVA, "PUT", journal, { data: { name: "x", gestaltRules: { mode: "mixed" } } })).status, 403);
  // 10.4: mixed, Balanced only
  assert.equal((await rules({ mode: "mixed", variants: ["balanced"] })).status, 200);
  res = await call(AVA, "PUT", `${path}/g-fun/party`, { inParty: true });
  assert.equal(res.status, 403, "a Heroic character still can't join a Balanced-only party"); assert.match(res.body.error, /heroic/);
  assert.equal((await call(AVA, "POST", path, { inParty: true, data: { ...record, id: "g-a" } })).status, 201);
  res = await call(AVA, "POST", path, { inParty: true, data: { ...record, id: "g-h", gestaltVariant: "heroic" } });
  assert.equal(res.status, 403); assert.match(res.body.error, /heroic/);
  assert.equal((await call(AVA, "POST", path, { inParty: true, data: { ...thorin, id: "s-a" } })).status, 201);
  // 10.13: Gestalt only now: the Standard character made before keeps saving, a new one is refused
  assert.equal((await rules({ mode: "gestalt", variants: ["balanced"] })).status, 200);
  assert.equal((await call(AVA, "PUT", `${path}/s-a`, { data: { ...thorin, id: "s-a", notes: "still here" }, force: true })).status, 200);
  res = await call(AVA, "POST", path, { inParty: true, data: { ...thorin, id: "s-b" } });
  assert.equal(res.status, 403); assert.match(res.body.error, /Gestalt characters only/);
  // …and an existing Gestalt character can't move to a variant the rules don't allow
  assert.equal((await call(AVA, "PUT", `${path}/g-a`, { data: { ...record, id: "g-a", gestaltVariant: "heroic" }, force: true })).status, 403);
  // 10.8: with approval on, a character outside the rules is accepted to wait; the DM approves (an override) or saves anything
  assert.equal((await rules({ mode: "gestalt", variants: ["balanced"], approval: true })).status, 200);
  assert.equal((await call(AVA, "POST", path, { inParty: true, data: { ...record, id: "g-h", gestaltVariant: "heroic" } })).status, 201);
  assert.equal((await rules({ mode: "gestalt", variants: ["balanced"], approval: false, approved: ["g-h"] })).status, 200);
  assert.equal((await call(AVA, "PUT", `${path}/g-h`, { data: { ...record, id: "g-h", gestaltVariant: "heroic", notes: "approved" }, force: true })).status, 200);
  assert.equal((await call(DM, "POST", path, { data: { ...thorin, id: "s-dm" } })).status, 201);
  // security: an approved id copied into another character's sheet unlocks nothing; the stored id is what counts
  res = await call(AVA, "POST", path, { inParty: true, id: "pc-sneak", data: { ...thorin, id: "g-h" } });
  assert.equal(res.status, 403, "a Standard sheet claiming an approved id is still refused");
  assert.equal((await call(AVA, "POST", path, { inParty: true, id: "pc-sneak2", data: { ...thorin, id: "pc-sneak2" } })).status, 403);
  // 10.12: the log is written by the server, with names, and a forged log is ignored
  assert.equal((await call(DM, "PUT", journal, { data: { name: "Gestalt Rules", gestaltRules: { mode: "gestalt", variants: ["balanced"], approved: ["g-h"] }, gestaltLog: [{ at: "x", text: "forged" }] } })).status, 200);
  const shared = (await call(AVA, "GET", `campaigns/${cid}/shared`)).body.journal.data;
  const lines = shared.gestaltLog.map(x => x.text);
  assert.ok(lines.includes("Characters: Standard and Gestalt characters") && lines.includes("Gestalt variants: balanced") && lines.includes("Characters: Gestalt characters only"), lines.join(" | "));
  assert.ok(lines.includes("Approved Aldric"), lines.join(" | "));
  assert.ok(!lines.includes("forged"));
  assert.deepEqual(shared.gestaltRules, { mode: "gestalt", variants: ["balanced"], approval: false, gritty: false, approved: ["g-h"], classes: [], legacy: true, multiclass: false, rulings: [] });
  // 4.22: the DM's rulings reach players, checked by the server, and each one is logged
  assert.equal((await call(DM, "PUT", journal, { data: { name: "Gestalt Rules", gestaltRules: { mode: "gestalt", variants: ["balanced"], approved: ["g-h"], rulings: [{ id: "r1", text: "<b>Rage</b> and Hex: allowed", at: "2026-12-02T10:00:00.000Z" }, { id: "bad id", text: "dropped" }] } } })).status, 200);
  const after = (await call(AVA, "GET", `campaigns/${cid}/shared`)).body.journal.data;
  assert.deepEqual(after.gestaltRules.rulings, [{ id: "r1", text: "<b>Rage</b> and Hex: allowed", at: "2026-12-02T10:00:00.000Z" }]);
  assert.ok(after.gestaltLog.some(x => x.text === "DM ruling: <b>Rage</b> and Hex: allowed"), after.gestaltLog.map(x => x.text).join(" | "));
  assert.equal((await call(AVA, "PUT", journal, { data: { name: "x", gestaltRules: { rulings: [{ id: "r9", text: "forged" }] } } })).status, 403);
});
test("Phase 12: a homebrew Gestalt class saves only once the DM approves it, and carries its own rules", async () => {
  const { classDefFromHomebrew } = await import("../src/character-progression.mjs");
  const record = JSON.parse(readFileSync(new URL("./e2e/fixtures/gestalt-fighter-wizard.json", import.meta.url)));
  const hb = { id: "hb-bh", kind: "class", name: "Blood Hunter", ed: "both", hd: 10, pri: ["dex"], saves: ["dex", "int"], armor: ["light"], weapons: "Simple", tools: "", cast: "pact", castAb: "int", subName: "Order", subLv: 3, features: [] };
  record.classTracks[1].classes[0] = { classId: "Blood Hunter", subclassId: "2024|homebrew|Blood Hunter|Order of the Lycan", level: 5 };
  record.gestaltClasses = { "Blood Hunter": classDefFromHomebrew(hb) };
  const made = await call(DM, "POST", "campaigns", { name: "Hunters", displayName: "DM" });
  const cid = made.body.id, path = `campaigns/${cid}/characters`, journal = `campaigns/${cid}/shared/journal`;
  assert.equal((await call(AVA, "POST", "join", { code: made.body.code, displayName: "Ava" })).status, 200);
  const rules = r => call(DM, "PUT", journal, { data: { name: "Hunters", gestaltRules: r } });
  assert.equal((await rules({ mode: "mixed" })).status, 200);
  /* a homebrew Gestalt class the DM hasn't approved: fine for the player's own character, refused for the party */
  assert.equal((await call(AVA, "POST", path, { data: { ...record, id: "bh-fun" } })).status, 201);
  let res = await call(AVA, "PUT", `${path}/bh-fun/party`, { inParty: true });
  assert.equal(res.status, 403); assert.match(res.body.error, /hasn't approved Blood Hunter/);
  res = await call(AVA, "POST", path, { inParty: true, data: { ...record, id: "bh-1" } });
  assert.equal(res.status, 403); assert.match(res.body.error, /hasn't approved Blood Hunter/);
  /* without its rules the record is malformed, whatever the campaign allows */
  const bare = { ...record, id: "bh-0" }; delete bare.gestaltClasses;
  assert.equal((await call(DM, "POST", path, { data: bare })).status, 400);
  assert.equal((await call(DM, "POST", path, { data: { ...record, id: "bh-2", gestaltClasses: { "Blood Hunter": { ...record.gestaltClasses["Blood Hunter"], hd: 20 } } } })).status, 400);
  assert.equal((await rules({ mode: "mixed", classes: ["Blood Hunter"] })).status, 200);
  /* approved, but the campaign has no such homebrew class yet */
  res = await call(AVA, "POST", path, { inParty: true, data: { ...record, id: "bh-1" } });
  assert.equal(res.status, 403); assert.match(res.body.error, /isn't one of this campaign's homebrew classes/);
  assert.equal((await call(DM, "PUT", `campaigns/${cid}/homebrew/hb-bh`, { data: hb })).status, 200);
  assert.equal((await call(AVA, "POST", path, { inParty: true, data: { ...record, id: "bh-1" } })).status, 201);
  /* security review: a player's copy can't claim better rules than the DM's class (d12, full caster, heavy armor) */
  const inflated = { ...record.gestaltClasses["Blood Hunter"], hd: 12, caster: "full", training: { armor: ["Light", "Medium", "Heavy", "Shields"], weapons: [], tools: [] } };
  res = await call(AVA, "POST", path, { inParty: true, data: { ...record, id: "bh-5", gestaltClasses: { "Blood Hunter": inflated } } });
  assert.equal(res.status, 403); assert.match(res.body.error, /don't match this campaign's homebrew class/);
  res = await call(AVA, "PUT", `${path}/bh-1`, { data: { ...record, id: "bh-1", gestaltClasses: { "Blood Hunter": inflated } }, force: true });
  assert.equal(res.status, 403);
  assert.equal((await call(DM, "POST", path, { data: { ...record, id: "bh-dm", gestaltClasses: { "Blood Hunter": inflated } } })).status, 201, "the DM may save anything");
  /* the DM edits the class later: the character made before keeps saving with its copy */
  assert.equal((await call(DM, "PUT", `campaigns/${cid}/homebrew/hb-bh`, { data: { ...hb, hd: 12 } })).status, 200);
  assert.equal((await call(AVA, "PUT", `${path}/bh-1`, { data: { ...record, id: "bh-1", notes: "kept" }, force: true })).status, 200);
  /* 2014 subclasses turned off: a new legacy subclass is refused, the existing character keeps saving */
  const legacy = structuredClone(record); legacy.classTracks[0].classes[0].subclassId = "2024|phb-2014|Fighter|Purple Dragon Knight";
  legacy.gestaltClasses = { "Blood Hunter": classDefFromHomebrew({ ...hb, hd: 12 }) };
  assert.equal((await call(AVA, "POST", path, { inParty: true, data: { ...legacy, id: "bh-3" } })).status, 201);
  assert.equal((await rules({ mode: "mixed", classes: ["Blood Hunter"], legacy: false })).status, 200);
  res = await call(AVA, "POST", path, { inParty: true, data: { ...legacy, id: "bh-4" } });
  assert.equal(res.status, 403); assert.match(res.body.error, /2014 subclasses/);
  /* security review: claiming a 2024 source for a 2014 subclass's name doesn't get past it */
  const disguised = structuredClone(legacy); disguised.classTracks[0].classes[0].subclassId = "2024|phb-2024|Fighter|Samurai";
  res = await call(AVA, "POST", path, { inParty: true, data: { ...disguised, id: "bh-6" } });
  assert.equal(res.status, 403); assert.match(res.body.error, /2014 subclasses \(Samurai\)/);
  assert.equal((await call(AVA, "PUT", `${path}/bh-3`, { data: { ...legacy, id: "bh-3", notes: "kept" }, force: true })).status, 200);
  const lines = (await call(AVA, "GET", `campaigns/${cid}/shared`)).body.journal.data.gestaltLog.map(x => x.text);
  assert.ok(lines.includes("Gestalt class approved: Blood Hunter") && lines.includes("No 2014 subclasses for Gestalt characters"), lines.join(" | "));
});
// ---- the change counter (2026-11-29): pages ask it every few seconds instead of the database ----
test("pulse: a cheap change counter, bumped by every write, read without the database", async () => {
  const pulse = pulseFrom(memoryStore());
  const call2 = async (user, method, path, body, db = pool) => {
    const req = new Request("https://forge.test/api/" + path, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const res = await handle(req, user, db, pulse);
    return { status: res.status, body: await res.json() };
  };
  const PDM = { id: "u-pdm", email: "pdm@example.com" }, PP = { id: "u-pp", email: "pp@example.com" };
  const made = await call2(PDM, "POST", "campaigns", { name: "Pulse", displayName: "Pat" });
  const cid = made.body.id;
  const noDb = { query: () => { throw new Error("the pulse must not touch the database"); } };
  const read = async (u = PDM) => (await call2(u, "GET", `campaigns/${cid}/pulse`, null, noDb));
  // signed out, or a bad id: refused; signed in: answered without the database
  assert.equal((await call2(null, "GET", `campaigns/${cid}/pulse`, null, noDb)).status, 401);
  assert.equal((await call2(PDM, "GET", "campaigns/not-a-uuid/pulse", null, noDb)).status, 404);
  const p0 = await read();
  assert.equal(p0.status, 200);
  // joining bumps members
  await call2(PP, "POST", "join", { code: made.body.code, displayName: "Pip" });
  const p1 = (await read(PP)).body;
  assert.ok(p1.v && p1.t.members, "joining bumps v and members");
  const changed = (a, b) => Object.keys({ ...a.t, ...b.t }).filter(k => a.t[k] !== b.t[k]).sort();
  const after = async (fn) => { const before = (await read()).body; await fn(); const now = (await read()).body; assert.notEqual(now.v, before.v, "v changes on every write"); return changed(before, now); };
  assert.deepEqual(await after(() => call2(PP, "POST", `campaigns/${cid}/characters`, { id: "pc-p1", data: { id: "pc-p1", name: "Pip" } })), ["chars"]);
  assert.deepEqual(await after(() => call2(PP, "POST", `campaigns/${cid}/whispers`, { to: "dm", body: "hi" })), ["chat"]);
  assert.deepEqual(await after(() => call2(PDM, "PUT", `campaigns/${cid}/homebrew/hb-x`, { data: { kind: "feat", name: "Grit", ed: "both" } })), ["hb"]);
  assert.deepEqual(await after(() => call2(PP, "PUT", `campaigns/${cid}/hbrequests/hb-y`, { data: { kind: "feat", name: "Nerve", ed: "both" } })), ["hb"]);
  assert.deepEqual(await after(() => call2(PDM, "PUT", `campaigns/${cid}/shared/journal`, { data: { name: "J", quests: [], sessions: [], lore: [] } })), ["shared"]);
  assert.deepEqual(await after(() => call2(PDM, "PUT", `campaigns/${cid}`, { name: "Pulse 2" })), ["members"]);
  // a refused write, a read and a chat read-mark don't bump
  const quiet = (await read()).body;
  await call2(PP, "PUT", `campaigns/${cid}/homebrew/hb-z`, { data: { kind: "feat", name: "No", ed: "both" } }); // 403
  await call2(PP, "GET", `campaigns/${cid}/characters`);
  await call2(PDM, "POST", `campaigns/${cid}/whispers/read`, { thread: PP.id });
  assert.equal((await read()).body.v, quiet.v);
  // a broken counter never breaks a save
  const broken = { read: async () => { throw new Error("blobs down"); }, update: async () => { throw new Error("blobs down"); } };
  const req = new Request(`https://forge.test/api/campaigns/${cid}/characters/pc-p1`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ data: { id: "pc-p1", name: "Pip 2" }, baseVersion: 1 }) });
  assert.equal((await handle(req, PP, pool, broken)).status, 200);
});

test("pulse: two saves at the same moment both show (code review, 2026-11-29)", async () => {
  const pulse = pulseFrom(memoryStore(5)), cid = "0b5c7a7e-1111-4222-8333-944455556666";
  const bumpAt = topic => pulse.update(cid, cur => ({ v: topic + Math.random(), t: { ...((cur && cur.t) || {}), [topic]: topic } }));
  await Promise.all([bumpAt("chars"), bumpAt("chat"), bumpAt("hb")]);
  const p = await pulse.read(cid);
  assert.deepEqual(Object.keys(p.t).sort(), ["chars", "chat", "hb"]);
});
test("pulse: a campaign id in capitals bumps the same counter the pages read", async () => {
  const pulse = pulseFrom(memoryStore()), PDM = { id: "u-cap", email: "cap@example.com" };
  const call3 = async (method, path, body) => { const res = await handle(new Request("https://forge.test/api/" + path, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }), PDM, pool, pulse); return { status: res.status, body: await res.json() }; };
  const cid = (await call3("POST", "campaigns", { name: "Caps", displayName: "C" })).body.id;
  const before = (await call3("GET", `campaigns/${cid}/pulse`)).body.v;
  assert.equal((await call3("PUT", `campaigns/${cid.toUpperCase()}`, { name: "Caps 2" })).status, 200);
  assert.notEqual((await call3("GET", `campaigns/${cid}/pulse`)).body.v, before);
});

test("legacy party restore republishes only untouched sheets hidden by the migration", async () => {
  const migration = readFileSync(new URL("../netlify/database/migrations/20261201120000_restore_party.sql", import.meta.url), "utf8");
  const camp = (await call(DM, "POST", "campaigns", { name: "Legacy party restore" })).body;
  const other = (await call(DM, "POST", "campaigns", { name: "Unrelated party" })).body;
  const path = `campaigns/${camp.id}/characters`;
  const otherPath = `campaigns/${other.id}/characters`;
  for (const [u, c] of [[AVA, camp], [BEN, camp], [AVA, other]]) {
    assert.equal((await call(u, "POST", "join", { code: c.code, displayName: u.id })).status, 200);
  }
  async function save(u, where, id, inParty) {
    const res = await call(u, "POST", where, { data: { ...thorin, id, name: id }, inParty });
    assert.equal(res.status, 201);
    return res.body;
  }
  const untouched = await save(AVA, path, "legacy-original", false);
  await save(AVA, path, "legacy-edited", false);
  await save(AVA, path, "legacy-deleted", false);
  await save(BEN, path, "legacy-former", false);
  await save(AVA, path, "deliberately-withdrawn", true);
  await save(AVA, path, "already-in-party", true);
  await save(AVA, path, "always-private", false);
  await save(AVA, otherPath, "other-campaign-private", false);

  // Model only the historical migration's stamp on a fictitious older cohort.
  // Keep a later edit distinguishable from untouched legacy rows.
  await pool.query("UPDATE members SET joined_at = '2000-01-01T00:00:00Z' WHERE campaign_id = $1", [camp.id]);
  await pool.query(`UPDATE characters
     SET party_left_at = '2000-01-03T00:00:00Z',
         updated_at = CASE WHEN id = 'legacy-edited' THEN '2000-01-04T00:00:00Z'::timestamptz ELSE '2000-01-02T00:00:00Z'::timestamptz END,
         deleted_at = CASE WHEN id = 'legacy-deleted' THEN '2000-01-05T00:00:00Z'::timestamptz ELSE NULL END
   WHERE campaign_id = $1 AND id LIKE 'legacy-%'`, [camp.id]);
  assert.equal((await call(DM, "DELETE", `campaigns/${camp.id}/members/${BEN.id}`)).status, 200);
  assert.equal((await call(AVA, "PUT", `${path}/deliberately-withdrawn/party`, { inParty: false })).status, 200);

  const before = (await call(DM, "GET", path)).body;
  assert.deepEqual(before.characters.map(c => c.id), ["already-in-party"]);
  await pool.query(migration);
  const visible = (await call(DM, "GET", path)).body;
  assert.deepEqual(visible.characters.map(c => c.id).sort(), ["already-in-party", "legacy-original"]);
  const restored = visible.characters.find(c => c.id === "legacy-original");
  assert.equal(restored.inParty, true);
  assert.equal(restored.ownerId, untouched.ownerId);
  assert.deepEqual(restored.data, untouched.data);
  const delta = (await call(DM, "GET", `${path}?since=${encodeURIComponent(before.now)}`)).body;
  assert.ok(delta.characters.some(c => c.id === restored.id), "the DM's incremental sync gets the restored sheet");
  assert.deepEqual((await call(DM, "GET", otherPath)).body.characters, []);
  const again = await pool.query(migration);
  assert.equal(again.rowCount, 0, "no fallback to a real withdrawal if no untouched sheets remain");
  assert.deepEqual((await call(DM, "GET", path)).body.characters.map(c => c.id).sort(), ["already-in-party", "legacy-original"]);
});

test("private account characters copy to a party by code without leaking originals or duplicating campaign edits", async () => {
  const one = await call(DM,"POST","campaigns",{name:"Private copy one",displayName:"DM"});
  const two = await call(DM,"POST","campaigns",{name:"Private copy two",displayName:"DM"});
  const record = {...thorin,id:"pc-vault-red",name:"Vault Red",hpCur:40};
  const fresh = {...thorin,id:"pc-vault-other",name:"Not shared"};
  const path = "me/docs/pc-private."+record.id, scope = "me/docs?scope=private-characters";
  const join = (who, code, characterId=record.id) => call(who,"POST","join-with-character",{characterId,code,displayName:"Hiker"});
  assert.equal((await call(AVA,"PUT",path,{data:record,baseVersion:0})).status,200);
  assert.equal((await call(AVA,"PUT","me/docs/pc-private."+fresh.id,{data:fresh,baseVersion:0})).status,200);
  assert.equal((await call(null,"GET",scope)).status,401);
  assert.equal((await call(DM,"GET",scope)).body.docs.length,0);
  assert.equal((await call(AVA,"GET","me/docs")).body.docs.some(d=>d.id.startsWith("pc-private.")),false);
  assert.equal((await join(BEN,one.body.code)).status,404);
  assert.equal((await join(AVA,"WRONG")).status,404);
  assert.equal((await call(AVA,"GET","me")).body.campaigns.some(k=>k.id===one.body.id),false);
  const added=await join(AVA,one.body.code);
  assert.equal(added.status,201); assert.equal(added.body.id,one.body.id);
  assert.notEqual(added.body.characterId,record.id);
  const dest=`campaigns/${one.body.id}/characters`;
  const shown=(await call(DM,"GET",dest)).body.characters;
  assert.deepEqual(shown.map(x=>[x.data.name,x.inParty]),[["Vault Red",true]]);
  assert.equal((await call(BEN,"GET",dest)).status,403);
  const characterId=added.body.characterId;
  const copy=shown[0];
  assert.equal((await call(AVA,"PUT",dest+"/"+characterId,{baseVersion:copy.version,data:{...copy.data,hpCur:20}})).status,200);
  const repeat=await join(AVA,one.body.code);
  assert.deepEqual(repeat.body,{id:one.body.id,name:"Private copy one",characterId,alreadyAdded:true});
  assert.equal((await call(DM,"GET",dest)).body.characters[0].data.hpCur,20);
  assert.equal((await join(AVA,two.body.code)).status,201);
  assert.equal((await call(DM,"GET",`campaigns/${two.body.id}/characters`)).body.characters[0].data.hpCur,40);
  const archive=await call(AVA,"GET",scope);
  assert.deepEqual(archive.body.docs.find(d=>d.data.id===record.id).data,record);
  const wrongVersion=await call(AVA,"DELETE",path,{baseVersion:999});
  assert.equal(wrongVersion.status,409);
  assert.equal((await call(AVA,"DELETE",path,{baseVersion:1})).status,200);
  assert.equal((await call(DM,"GET",dest)).body.characters.length,1);
});

test("campaign rejection leaves the account's private Gestalt sheet and membership unchanged",async()=>{
  const record=JSON.parse(readFileSync(new URL("./e2e/fixtures/gestalt-fighter-wizard.json",import.meta.url)));
  record.id="pc-vault-gestalt";
  const k=await call(DM,"POST","campaigns",{name:"Vault standard only",displayName:"DM"});
  assert.equal((await call(AVA,"PUT","me/docs/pc-private."+record.id,{data:record})).status,200);
  const r=await call(AVA,"POST","join-with-character",{code:k.body.code,displayName:"Ava",characterId:record.id});
  assert.equal(r.status,403);
  assert.equal((await call(AVA,"GET","me")).body.campaigns.some(x=>x.id===k.body.id),false);
  assert.equal((await call(DM,"GET",`campaigns/${k.body.id}/characters`)).body.characters.length,0);
  assert.ok((await call(AVA,"GET","me/docs?scope=private-characters")).body.docs.some(x=>x.data.id===record.id));
  const enabled=await call(DM,"POST","campaigns",{
    name:"Vault 2024 Gestalt",displayName:"DM",sourceRules:{edition:"2024"},gestaltRules:{mode:"gestalt",variants:[record.gestaltVariant]},
  });
  assert.equal(enabled.status,201);
  const settings=(await call(DM,"GET",`campaigns/${enabled.body.id}/shared`)).body.journal.data.gestaltRules;
  assert.deepEqual(settings.variants,[record.gestaltVariant]);
  // No DM client has opened or published a Tracker yet; the code uses the creation rules.
  const allowed=await call(AVA,"POST","join-with-character",{code:enabled.body.code,displayName:"Ava",characterId:record.id});
  assert.equal(allowed.status,201);
  assert.equal((await call(DM,"GET",`campaigns/${enabled.body.id}/characters`)).body.characters[0].data.characterLevel,record.characterLevel);
});

test("live edition settings are DM only and preserve existing party characters", async () => {
  const dm = { id: "u-live-settings-dm", email: "live-settings-dm@example.com" };
  const player = { id: "u-live-settings-player", email: "live-settings-player@example.com" };
  const made = await call(dm,"POST","campaigns",{name:"Mid-session"});
  assert.equal(made.status,201);
  assert.equal((await call(player,"POST","join",{code:made.body.code,displayName:"Player"})).status,200);
  const root = "campaigns/"+made.body.id, path = root+"/characters", journal = root+"/shared/journal";
  const old = { ...thorin, ed:"2014", race:"Human" };
  const created = await call(player,"POST",path,{data:old,inParty:true});
  assert.equal(created.status,201);
  const settings = { sourceRules: { strict:true,edition:"2024",books:["toh"],legacySpecies:[] }, gestaltRules:{mode:"mixed",legacy:true} };
  assert.equal((await call(player,"PUT",journal,{data:settings})).status,403);
  assert.equal((await call(dm,"PUT",journal,{data:settings})).status,200);
  const save = (id,ed,race) => call(player,"POST",path,{inParty:true,data:{ ...thorin,id,ed,race }});
  assert.equal((await save("pc-legacy","2014","Human")).status,403);
  assert.equal((await save("pc-cat","2024","Catfolk")).status,403);
  const earlier = await call(player,"PUT",path+"/"+old.id,{data:{...old,hpCur:30},baseVersion:created.body.version});
  assert.equal(earlier.status,200);
  settings.sourceRules.legacySpecies = ["book-toh_catfolk","made-up"];
  assert.equal((await call(dm,"PUT",journal,{data:settings})).status,200);
  const seen = (await call(player,"GET",root+"/shared")).body.journal.data;
  assert.deepEqual(seen.sourceRules.legacySpecies,["book-toh_catfolk"]);
  assert.equal(seen.gestaltRules.legacy,false);
  assert.equal((await save("pc-cat","2024","Catfolk")).status,201);
  assert.equal((await save("pc-geared","2024","Gearforged")).status,403);
});

test("signed-in stored-spell handoff spends one versioned Artificer pool without sharing the source sheet", async () => {
  const GUEST={id:"u-loan-guest",email:"guest@example.com"};
  const OUTSIDE={id:"u-loan-outside",email:"outside@example.com"};
  const camp=(await call(DM,"POST","campaigns",{name:"Stored spell verification",displayName:"DM"})).body;
  for(const user of [AVA,BEN,GUEST])assert.equal((await call(user,"POST","join",{code:camp.code,displayName:user.id})).status,200);
  const path=`campaigns/${camp.id}`, sheets=path+"/characters", loans=path+"/stored-spell-loans";
  const source={id:"inventor",name:"Inventor",ed:"2024",cls:"Artificer",level:11,mods:{int:3},prof:4,
    inv:[{id:"tools",n:"Thieves' Tools",qty:1}],notes:"private notes must not be in a loan response",
    artificerStored:{ed:"2024",name:"Cure Wounds",max:6,iid:"tools"},used:{artificerStored:1}};
  const saved=await call(AVA,"POST",sheets,{inParty:true,data:{...source,campaignStoredSpellLoan:{phase:"accepted"}}});
  assert.equal(saved.status,201);
  assert.equal(saved.body.data.campaignStoredSpellLoan,undefined,"incoming marker is not authoritative");
  const holder={id:"bearer",name:"Bearer",ed:"2024",cls:"Fighter",level:11,inv:[],used:{}};
  assert.equal((await call(BEN,"POST",sheets,{inParty:true,data:holder})).status,201);
  assert.equal((await call(GUEST,"POST",sheets,{inParty:true,data:{...holder,id:"observer",name:"Observer"}})).status,201);
  assert.equal((await call(OUTSIDE,"GET",loans)).status,403);
  assert.deepEqual((await call(GUEST,"GET",loans)).body,{loans:[],sources:[],targets:[]});
  const offer={action:"offer",holderId:holder.id,version:saved.body.version};
  assert.equal((await call(DM,"POST",loans+"/inventor",offer)).status,403);
  const sent=await call(AVA,"POST",loans+"/inventor",offer);
  assert.equal(sent.status,200);
  let loan=sent.body.loan;
  const act=(user,action,over={})=>call(user,"POST",loans+"/inventor",{action,loanId:loan.id,version:loan.version,...over});
  assert.deepEqual([loan.phase,loan.remaining,loan.dc,loan.attack,loan.owner],["offered",5,15,7,true]);
  assert.deepEqual((await call(GUEST,"GET",loans)).body,{loans:[],sources:[],targets:[]});
  const incoming=(await call(BEN,"GET",loans)).body;
  assert.equal(incoming.loans.length,1);
  assert.equal(incoming.loans[0].recipient,true);
  assert.doesNotMatch(JSON.stringify(incoming),/private notes|u-ava|inventory/);
  assert.equal((await act(BEN,"use")).status,409);
  assert.equal((await act(GUEST,"accept")).status,403);
  loan=(await act(BEN,"accept")).body.loan;
  assert.equal(loan.phase,"accepted");
  assert.equal((await act(AVA,"use")).status,403);
  const concurrent=await Promise.all([act(BEN,"use"),act(BEN,"use")]);
  assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
  loan=concurrent.find(r=>r.status===200).body.loan;
  assert.deepEqual([loan.remaining,loan.usedThisTurn],[4,true]);
  assert.equal((await act(BEN,"use")).status,409);
  const borrowed=(await call(BEN,"GET",sheets)).body.characters.find(x=>x.id==="bearer");
  assert.deepEqual(borrowed.data.used,{});
  assert.deepEqual(borrowed.data.inv,[]);
  assert.equal(borrowed.data.artificerStored,undefined);
  const injected={...source,campaignStoredSpellLoan:{id:"fake",holderId:"observer",phase:"accepted"},used:{artificerStored:0}};
  assert.equal((await call(AVA,"PUT",sheets+"/inventor",{force:true,data:injected})).status,200);
  const creator=(await call(AVA,"GET",sheets)).body.characters.find(x=>x.id==="inventor");
  assert.deepEqual(creator.data.campaignStoredSpellLoan,{phase:"accepted"});
  assert.equal(creator.data.used.artificerStored,2);
  assert.equal(creator.data.artificerStored.usedThisTurn,true);
  loan=(await call(BEN,"GET",loans)).body.loans[0];
  const noItem={...source,inv:[]};
  const changedGeneration={...source,artificerStored:{...source.artificerStored,generation:"replacement"}};
  assert.equal((await call(AVA,"PUT",sheets+"/inventor",{data:changedGeneration,baseVersion:loan.version})).status,409);
  loan=(await act(BEN,"nextTurn")).body.loan;
  assert.deepEqual([loan.remaining,loan.usedThisTurn],[4,false]);
  assert.equal((await call(BEN,"PUT",sheets+"/bearer/party",{inParty:false})).status,200);
  assert.deepEqual((await call(BEN,"GET",loans)).body.loans,[]);
  assert.equal((await call(BEN,"PUT",sheets+"/bearer/party",{inParty:true})).status,200);
  assert.deepEqual((await call(BEN,"GET",loans)).body.loans,[],"rejoining does not revive a loan");
  loan=(await call(AVA,"GET",loans)).body.loans[0];
  assert.deepEqual([loan.phase,loan.remaining],["recalled",4]);
  assert.equal((await act(AVA,"use")).status,200,"owner can use recalled spell from same pool");
  loan=(await call(AVA,"GET",loans)).body.loans[0];
  assert.equal(loan.remaining,3);
  loan=(await act(AVA,"offer",{holderId:"bearer"})).body.loan;
  assert.equal(loan.phase,"offered");
  assert.equal((await act(BEN,"accept")).status,200);
  loan=(await call(AVA,"GET",loans)).body.loans[0];
  assert.equal((await call(AVA,"PUT",sheets+"/inventor",{data:noItem,baseVersion:loan.version})).status,200);
  assert.deepEqual((await call(AVA,"GET",loans)).body.loans,[]);
  assert.deepEqual((await call(BEN,"GET",loans)).body.loans,[],"destroyed source cannot be used or resurrected");
});

test("legacy shared stored spells have no revised turn reset and membership removal recalls the remainder", async () => {
  const camp=(await call(DM,"POST","campaigns",{name:"Legacy Stored Spell",displayName:"DM"})).body;
  for(const user of [AVA,BEN])await call(user,"POST","join",{code:camp.code,displayName:user.id});
  const path=`campaigns/${camp.id}`, sheetPath=path+"/characters", loans=path+"/stored-spell-loans";
  const source={id:"legacy-maker",name:"Legacy maker",ed:"2014",cls:"Artificer",level:11,mods:{int:1},prof:4,
    inv:[{id:"tool",n:"Thieves' Tools",qty:1}],artificerStored:{ed:"2014",name:"Cure Wounds",max:2,iid:"tool"},used:{}};
  const saved=await call(AVA,"POST",sheetPath,{inParty:true,data:source});
  assert.equal(saved.status,201);
  assert.equal((await call(BEN,"POST",sheetPath,{inParty:true,data:{id:"legacy-holder",name:"Legacy holder",ed:"2014",cls:"Fighter",level:11}})).status,201);
  const op=(actor,payload)=>call(actor,"POST",loans+"/legacy-maker",payload);
  let loan=(await op(AVA,{action:"offer",holderId:"legacy-holder",version:saved.body.version})).body.loan;
  const act=async(actor,action)=>op(actor,{action,loanId:loan.id,version:loan.version});
  loan=(await act(BEN,"accept")).body.loan;
  loan=(await act(BEN,"use")).body.loan;
  assert.deepEqual([loan.remaining,loan.usedThisTurn],[1,false]);
  assert.equal((await act(BEN,"nextTurn")).status,409);
  assert.equal((await call(DM,"DELETE",path+"/members/"+BEN.id)).status,200);
  assert.equal((await call(BEN,"GET",loans)).status,403);
  assert.equal((await call(BEN,"POST","join",{code:camp.code,displayName:BEN.id})).status,200);
  assert.deepEqual((await call(BEN,"GET",loans)).body.loans,[]);
  loan=(await call(AVA,"GET",loans)).body.loans[0];
  assert.deepEqual([loan.phase,loan.remaining],["recalled",1]);
  loan=(await act(AVA,"use")).body.loan;
  assert.equal(loan.remaining,0);
  assert.equal((await act(AVA,"use")).status,409);
});

/* C8.4 (2026-12-08): the fight's permissions. Only the DM runs the turn order on phones, and it carries names, whose
   turn and Bloodied or Down only, whatever the DM's page sends. The DM changes party sheets (fight damage); a player
   changes only their own, and nobody outside the campaign sees or changes anything. */
test("C8.4: fights — turn order is the DM's, carries no fight details, and sheets change only by their owner or the DM", async () => {
  const dm = { id: "u-c8-dm", email: "c8dm@example.com" }, ava = { id: "u-c8-ava", email: "c8ava@example.com" }, ben = { id: "u-c8-ben", email: "c8ben@example.com" }, out = { id: "u-c8-x" };
  const made = await call(dm, "POST", "campaigns", { name: "C8", displayName: "DM" });
  const cid = made.body.id;
  await call(ava, "POST", "join", { code: made.body.code, displayName: "Ava" });
  await call(ben, "POST", "join", { code: made.body.code, displayName: "Ben" });
  const turns = { round: 3, rows: [{ name: "Dragon", foe: true, cur: true, state: "Bloodied", hp: 120, conds: ["frightened"], econ: { action: true }, note: "secret" }], pcEcon: { pt1: { action: true } }, casts: { x: { spell: "Bless" } } };
  assert.equal((await call(ava, "PUT", `campaigns/${cid}/shared/turns`, { data: turns })).status, 403, "a player can't publish a turn order");
  assert.equal((await call(ava, "DELETE", `campaigns/${cid}/shared/turns`)).status, 403, "a player can't end the DM's");
  assert.equal((await call(out, "PUT", `campaigns/${cid}/shared/turns`, { data: turns })).status, 403, "an outsider can't either");
  assert.equal((await call(dm, "PUT", `campaigns/${cid}/shared/turns`, { data: turns })).status, 200);
  const seen = (await call(ben, "GET", `campaigns/${cid}/shared`)).body.turns.data;
  assert.deepEqual(seen, { name: "", round: 3, rows: [{ name: "Dragon", foe: true, cur: true, state: "Bloodied" }] }, "no HP, conditions, actions, notes or casts reach the players");
  // fight damage on sheets
  await call(ava, "POST", `campaigns/${cid}/characters`, { data: { id: "pc-ava", name: "Ava", hp: 30, hpCur: 30 }, inParty: true });
  const path = `campaigns/${cid}/characters/pc-ava`;
  assert.equal((await call(ben, "PUT", path, { data: { id: "pc-ava", name: "Ava", hp: 30, hpCur: 1 }, baseVersion: 1 })).status, 403, "another player can't damage Ava's sheet");
  assert.equal((await call(out, "PUT", path, { data: { id: "pc-ava", name: "Ava", hp: 30, hpCur: 1 }, baseVersion: 1 })).status, 403, "nor can an outsider");
  assert.equal((await call(dm, "PUT", path, { data: { id: "pc-ava", name: "Ava", hp: 30, hpCur: 12 }, baseVersion: 1 })).status, 200, "the DM's fight damage to a party sheet is saved");
  assert.equal((await call(ava, "PUT", path, { data: { id: "pc-ava", name: "Ava", hp: 30, hpCur: 20 }, baseVersion: 2 })).status, 200, "Ava can change her own");
  const now = (await call(dm, "GET", `campaigns/${cid}/characters`)).body.characters.find(x => x.id === "pc-ava");
  assert.equal(now.data.hpCur, 20);
});

/* ---- the live table's introductions (docs/superpowers/specs/2026-12-08-live-table-design.md) ---- */
async function liveSetup() {
  const pulse = pulseFrom(memoryStore()), live = pulseFrom(memoryStore());
  const callL = async (user, method, path, body) => {
    const req = new Request("https://forge.test/api/" + path, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const res = await handle(req, user, pool, pulse, undefined, live);
    return { status: res.status, body: await res.json() };
  };
  const LDM = { id: "u-ldm", email: "ldm@example.com" };
  const made = await callL(LDM, "POST", "campaigns", { name: "Live", displayName: "Lena" });
  const cid = made.body.id;
  await callL(AVA, "POST", "join", { code: made.body.code, displayName: "Ava the Bold" });
  await callL(BEN, "POST", "join", { code: made.body.code, displayName: "Ben" });
  return { callL, LDM, cid, pulse, live };
}
const SDP = "v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns=-\r\n";

test("live: only the DM opens a session, members see it, outsiders don't", async () => {
  const { callL, LDM, cid } = await liveSetup();
  assert.deepEqual((await callL(AVA, "GET", `campaigns/${cid}/live`)).body, { on: false, sid: null, removed: false });
  const open = await callL(LDM, "POST", `campaigns/${cid}/live`);
  assert.equal(open.status, 201);
  assert.ok(open.body.sid);
  assert.equal((await callL(AVA, "POST", `campaigns/${cid}/live`)).status, 403);
  assert.deepEqual((await callL(AVA, "GET", `campaigns/${cid}/live`)).body, { on: true, sid: open.body.sid, removed: false });
  const out = await callL({ id: "u-out" }, "GET", `campaigns/${cid}/live`);
  assert.ok(out.status === 403 || out.status === 404);
  assert.equal((await callL(AVA, "DELETE", `campaigns/${cid}/live`)).status, 403);
  assert.deepEqual((await callL(LDM, "DELETE", `campaigns/${cid}/live`)).body, { ok: true, ended: true });
  assert.equal((await callL(AVA, "GET", `campaigns/${cid}/live`)).body.on, false);
});

test("live: a player's offer reaches only the DM, the answer only that player", async () => {
  const { callL, LDM, cid } = await liveSetup();
  const { sid } = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body;
  assert.equal((await callL(AVA, "PUT", `campaigns/${cid}/live/offer`, { sid, sdp: SDP, uid: "u-ben", name: "Mallory" })).status, 200);
  assert.equal((await callL(BEN, "GET", `campaigns/${cid}/live/offers`)).status, 403);
  const offers = (await callL(LDM, "GET", `campaigns/${cid}/live/offers`)).body.offers;
  assert.equal(offers.length, 1);
  assert.equal(offers[0].uid, "u-ava");
  assert.equal(offers[0].name, "Ava the Bold");
  assert.equal((await callL(AVA, "PUT", `campaigns/${cid}/live/answer`, { uid: "u-ava", sdp: SDP })).status, 403);
  assert.equal((await callL(LDM, "PUT", `campaigns/${cid}/live/answer`, { uid: "u-ava", sdp: SDP })).status, 200);
  assert.deepEqual((await callL(BEN, "GET", `campaigns/${cid}/live/answer`)).body, { sdp: null });
  assert.deepEqual((await callL(AVA, "GET", `campaigns/${cid}/live/answer`)).body, { sdp: SDP });
  assert.deepEqual((await callL(LDM, "GET", `campaigns/${cid}/live/offers`)).body.offers, []);
});

test("live: bad offers are refused", async () => {
  const { callL, LDM, cid } = await liveSetup();
  const { sid } = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body;
  const put = b => callL(AVA, "PUT", `campaigns/${cid}/live/offer`, b);
  assert.equal((await put({ sid: "old", sdp: SDP })).status, 409);
  assert.equal((await put({ sid, sdp: "<script>" })).status, 400);
  assert.equal((await put({ sid, sdp: "v=0\r\n" + "a".repeat(30000) })).status, 400);
  assert.equal((await callL(LDM, "PUT", `campaigns/${cid}/live/offer`, { sid, sdp: SDP })).status, 403);
});

test("live: an offer bumps the live topic", async () => {
  const { callL, LDM, cid, pulse } = await liveSetup();
  const { sid } = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body;
  const t0 = (await pulse.read(cid)).t.live;
  assert.ok(t0);
  await callL(AVA, "PUT", `campaigns/${cid}/live/offer`, { sid, sdp: SDP });
  const t1 = (await pulse.read(cid)).t.live;
  assert.notEqual(t1, t0);
  await callL(LDM, "PUT", `campaigns/${cid}/live/answer`, { uid: "u-ava", sdp: SDP });
  assert.equal((await pulse.read(cid)).t.live, t1, "answers don't bump");
});

test("live: ending with an old session id leaves the newer session alone (a taken-over tab's pagehide)", async () => {
  const { callL, LDM, cid, pulse } = await liveSetup();
  const old = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body.sid;
  const now = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body.sid;
  assert.notEqual(old, now);
  const t0 = (await pulse.read(cid)).t.live;
  const stale = await callL(LDM, "DELETE", `campaigns/${cid}/live?sid=${encodeURIComponent(old)}`);
  assert.equal(stale.status, 200);
  assert.equal(stale.body.ended, false);
  assert.deepEqual((await callL(AVA, "GET", `campaigns/${cid}/live`)).body, { on: true, sid: now, removed: false }, "the newer session is still on");
  assert.equal((await pulse.read(cid)).t.live, t0, "an ignored end doesn't ring the topic");
  assert.equal((await callL(AVA, "DELETE", `campaigns/${cid}/live?sid=${encodeURIComponent(now)}`)).status, 403, "players can't end it");
  const ok = await callL(LDM, "DELETE", `campaigns/${cid}/live?sid=${encodeURIComponent(now)}`);
  assert.equal(ok.body.ended, true);
  assert.equal((await callL(AVA, "GET", `campaigns/${cid}/live`)).body.on, false);
  await callL(LDM, "POST", `campaigns/${cid}/live`);
  assert.equal((await callL(LDM, "DELETE", `campaigns/${cid}/live`)).body.ended, true, "End without a session id still ends the table");
  assert.equal((await callL(AVA, "GET", `campaigns/${cid}/live`)).body.on, false);
});

test("live: only the DM blocks, with the current sid", async () => {
  const { callL, LDM, cid } = await liveSetup();
  const { sid } = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body;
  const p = `campaigns/${cid}/live/block`;
  assert.equal((await callL(AVA, "PUT", p, { sid, uid: "u-ben", on: true })).status, 403);
  assert.equal((await callL(LDM, "PUT", p, { sid: "old", uid: "u-ben", on: true })).status, 409);
  assert.equal((await callL(LDM, "PUT", p, { sid, uid: 5, on: true })).status, 400);
  assert.equal((await callL(LDM, "PUT", p, { sid, uid: "u-ben", on: "yes" })).status, 400);
  assert.equal((await callL(LDM, "PUT", p, { sid, uid: "x".repeat(65), on: true })).status, 400);
  assert.equal((await callL(LDM, "PUT", p, { sid, uid: "u-ben", on: true })).status, 200);
});

test("live: a blocked player's offer is refused and GET says removed", async () => {
  const { callL, LDM, cid } = await liveSetup();
  const { sid } = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body;
  assert.equal((await callL(LDM, "PUT", `campaigns/${cid}/live/block`, { sid, uid: "u-ava", on: true })).status, 200);
  const o = await callL(AVA, "PUT", `campaigns/${cid}/live/offer`, { sid, sdp: SDP });
  assert.equal(o.status, 403);
  assert.equal(o.body.removed, true);
  assert.deepEqual((await callL(AVA, "GET", `campaigns/${cid}/live`)).body, { on: true, sid, removed: true });
  assert.equal((await callL(BEN, "GET", `campaigns/${cid}/live`)).body.removed, false);
  assert.equal((await callL(BEN, "PUT", `campaigns/${cid}/live/offer`, { sid, sdp: SDP })).status, 200);
});

test("live: blocking clears a waiting offer and answer", async () => {
  const { callL, LDM, cid } = await liveSetup();
  const { sid } = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body;
  await callL(AVA, "PUT", `campaigns/${cid}/live/offer`, { sid, sdp: SDP });
  await callL(LDM, "PUT", `campaigns/${cid}/live/answer`, { uid: "u-ava", sdp: SDP });
  await callL(AVA, "PUT", `campaigns/${cid}/live/offer`, { sid, sdp: SDP });
  await callL(LDM, "PUT", `campaigns/${cid}/live/block`, { sid, uid: "u-ava", on: true });
  assert.deepEqual((await callL(AVA, "GET", `campaigns/${cid}/live/answer`)).body, { sdp: null });
  assert.deepEqual((await callL(LDM, "GET", `campaigns/${cid}/live/offers`)).body.offers, []);
});

test("live: a block set on a waiting answer hides the answer", async () => {
  const { callL, LDM, cid } = await liveSetup();
  const { sid } = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body;
  await callL(AVA, "PUT", `campaigns/${cid}/live/offer`, { sid, sdp: SDP });
  await callL(LDM, "PUT", `campaigns/${cid}/live/answer`, { uid: "u-ava", sdp: SDP });
  await callL(LDM, "PUT", `campaigns/${cid}/live/block`, { sid, uid: "u-ava", on: true });
  assert.deepEqual((await callL(AVA, "GET", `campaigns/${cid}/live/answer`)).body, { sdp: null });
});

test("live: on:false lets a player back in", async () => {
  const { callL, LDM, cid } = await liveSetup();
  const { sid } = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body;
  const p = `campaigns/${cid}/live/block`;
  await callL(LDM, "PUT", p, { sid, uid: "u-ava", on: true });
  assert.equal((await callL(LDM, "PUT", p, { sid, uid: "u-ava", on: false })).status, 200);
  assert.equal((await callL(AVA, "PUT", `campaigns/${cid}/live/offer`, { sid, sdp: SDP })).status, 200);
});

test("live: a new Go live clears the block list", async () => {
  const { callL, LDM, cid } = await liveSetup();
  const a = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body.sid;
  await callL(LDM, "PUT", `campaigns/${cid}/live/block`, { sid: a, uid: "u-ava", on: true });
  const b = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body.sid;
  assert.equal((await callL(AVA, "GET", `campaigns/${cid}/live`)).body.removed, false);
  assert.equal((await callL(AVA, "PUT", `campaigns/${cid}/live/offer`, { sid: b, sdp: SDP })).status, 200);
});

test("live: a stale-sid DELETE leaves the block list alone, and a real DELETE clears it", async () => {
  const { callL, LDM, cid } = await liveSetup();
  const old = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body.sid;
  const now = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body.sid;
  await callL(LDM, "PUT", `campaigns/${cid}/live/block`, { sid: now, uid: "u-ava", on: true });
  await callL(LDM, "DELETE", `campaigns/${cid}/live?sid=${encodeURIComponent(old)}`);
  assert.equal((await callL(AVA, "GET", `campaigns/${cid}/live`)).body.removed, true);
  await callL(LDM, "DELETE", `campaigns/${cid}/live?sid=${encodeURIComponent(now)}`);
  const again = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body.sid;
  assert.equal((await callL(AVA, "PUT", `campaigns/${cid}/live/offer`, { sid: again, sdp: SDP })).status, 200);
});

test("live: the block list is capped at 100", async () => {
  const { callL, LDM, cid } = await liveSetup();
  const { sid } = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body;
  const p = `campaigns/${cid}/live/block`;
  for (let i = 0; i < 100; i++) assert.equal((await callL(LDM, "PUT", p, { sid, uid: "u" + i, on: true })).status, 200);
  assert.equal((await callL(LDM, "PUT", p, { sid, uid: "u100", on: true })).status, 400);
  assert.equal((await callL(LDM, "PUT", p, { sid, uid: "u5", on: true })).status, 200, "already blocked is fine");
});

test("live: a session with no heartbeat for 3 minutes counts as off", async () => {
  const { callL, LDM, cid, live } = await liveSetup();
  const { sid } = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body;
  const age = ms => live.update(cid.toLowerCase(), r => ({ ...r, at: Date.now() - ms, beat: Date.now() - ms }));
  await age(2.5 * 60 * 1000);
  assert.equal((await callL(AVA, "GET", `campaigns/${cid}/live`)).body.on, true, "two and a half minutes is still on");
  await age(4 * 60 * 1000);
  assert.deepEqual((await callL(AVA, "GET", `campaigns/${cid}/live`)).body, { on: false, sid: null, removed: false });
  assert.equal((await callL(AVA, "PUT", `campaigns/${cid}/live/offer`, { sid, sdp: SDP })).status, 409, "offers to a silent table are refused");
  assert.equal((await callL(AVA, "GET", `campaigns/${cid}/live/answer`)).body.closed, true, "a waiting player hears the table has closed");
  assert.equal((await callL(LDM, "PUT", `campaigns/${cid}/live/beat`, { sid })).status, 409, "a heartbeat doesn't bring a closed table back");
});

test("live: the hosting DM's heartbeat keeps the session on", async () => {
  const { callL, LDM, cid, live, pulse } = await liveSetup();
  const { sid } = (await callL(LDM, "POST", `campaigns/${cid}/live`)).body;
  await live.update(cid.toLowerCase(), r => ({ ...r, beat: Date.now() - 2.5 * 60 * 1000 }));
  const t0 = (await pulse.read(cid)).t.live;
  assert.equal((await callL(AVA, "PUT", `campaigns/${cid}/live/beat`, { sid })).status, 403, "only the DM beats");
  assert.equal((await callL(LDM, "PUT", `campaigns/${cid}/live/beat`, { sid: "old" })).status, 409, "an old tab's heartbeat is refused");
  assert.equal((await callL(LDM, "PUT", `campaigns/${cid}/live/beat`, { sid })).status, 200);
  assert.equal((await pulse.read(cid)).t.live, t0, "a heartbeat doesn't ring the topic");
  const rec = await live.read(cid.toLowerCase());
  assert.ok(Date.now() - rec.beat < 5000, "the heartbeat is stamped");
  await live.update(cid.toLowerCase(), r => ({ ...r, beat: Date.now() - 2.5 * 60 * 1000 }));
  await callL(LDM, "PUT", `campaigns/${cid}/live/beat`, { sid });
  assert.deepEqual((await callL(AVA, "GET", `campaigns/${cid}/live`)).body, { on: true, sid, removed: false });
  assert.equal((await callL(AVA, "GET", `campaigns/${cid}/live/answer`)).body.closed, undefined);
});

test("live: without the live store the routes say so", async () => {
  const res = await handle(new Request("https://forge.test/api/campaigns/0b5c7a7e-1111-4222-8333-944455556666/live"), DM, pool, null, null);
  assert.equal(res.status, 503);
});

test("live: ice servers without a relay key are STUN only", async () => {
  const none = await liveIce({}, async () => { throw new Error("must not be called"); });
  assert.equal(none.iceServers.length, 1);
  assert.match(none.iceServers[0].urls, /^stun:/);
  let calls = 0;
  const stub = async () => { calls++; return { ok: true, json: async () => ({ iceServers: [{ urls: ["turn:x"], username: "u", credential: "c" }] }) }; };
  const got = await liveIce({ FORGE_TURN_KEY_ID: "k", FORGE_TURN_API_TOKEN: "t" }, stub);
  assert.equal(calls, 1);
  assert.equal(got.iceServers[0].username, "u");
  const bad = await liveIce({ FORGE_TURN_KEY_ID: "k", FORGE_TURN_API_TOKEN: "t" }, async () => ({ ok: false }));
  assert.match(bad.iceServers[0].urls, /^stun:/);
});

test("live: port 53 relay URLs are dropped (browsers block them and gathering stalls)", async () => {
  const stub = async () => ({ ok: true, json: async () => ({ iceServers: [
    { urls: ["stun:stun.cloudflare.com:3478", "stun:stun.cloudflare.com:53"], },
    { urls: ["turn:turn.cloudflare.com:3478?transport=udp", "turn:turn.cloudflare.com:53?transport=udp", "turns:turn.cloudflare.com:443?transport=tcp"], username: "u", credential: "c" },
    { urls: "turn:turn.cloudflare.com:53", username: "u", credential: "c" },
  ] }) });
  const got = await liveIce({ FORGE_TURN_KEY_ID: "k", FORGE_TURN_API_TOKEN: "t" }, stub);
  const urls = got.iceServers.flatMap(s => [].concat(s.urls));
  assert.equal(urls.length, 3);
  assert.ok(!urls.some(u => /:53(\?|$)/.test(u)));
  assert.equal(got.iceServers.length, 2);
  const only53 = await liveIce({ FORGE_TURN_KEY_ID: "k", FORGE_TURN_API_TOKEN: "t" }, async () => ({ ok: true, json: async () => ({ iceServers: [{ urls: "turn:x:53", username: "u", credential: "c" }] }) }));
  assert.match(only53.iceServers[0].urls, /^stun:/);
});

test("admins: root and granted admins see other campaigns read-only; everyone else is refused; admins still play normally", async () => {
  process.env.FORGE_OWNER_EMAILS = "root@example.com";
  const root = { id: "u-root", email: "Root@Example.com" }, helper = { id: "u-help", email: "helper@example.com" }, nobody = { id: "u-nb", email: "nb@example.com" };
  const made = await call(DM, "POST", "campaigns", { name: "Hidden Hills", displayName: "Dana" });
  await call(AVA, "POST", "join", { code: made.body.code, displayName: "Ava" });
  await call(AVA, "POST", `campaigns/${made.body.id}/characters`, { data: thorin });
  assert.equal((await call(null, "GET", "admin/overview")).status, 401);
  assert.equal((await call(nobody, "GET", "admin/overview")).status, 403);
  assert.equal((await call(DM, "GET", "admin/campaigns")).status, 403, "a DM isn't an admin");
  assert.equal((await call(root, "GET", "me")).body.admin, true);
  assert.equal((await call(nobody, "GET", "me")).body.admin, false);
  const ov = await call(root, "GET", "admin/overview");
  assert.equal(ov.status, 200); assert.ok(ov.body.campaigns >= 1);
  const list = (await call(root, "GET", "admin/campaigns")).body.campaigns, camp = list.find(c => c.id === made.body.id);
  assert.equal(camp.dmName, "Dana"); assert.equal(camp.members, 2); assert.equal(camp.characters, 1);
  assert.equal(camp.code, undefined, "join codes are never shown");
  const det = await call(root, "GET", `admin/campaigns/${made.body.id}`);
  assert.equal(det.body.characters[0].name, "Thorin"); assert.equal(det.body.characters[0].owner, "Ava");
  const sheet = await call(root, "GET", `admin/campaigns/${made.body.id}/characters/${thorin.id}`);
  assert.equal(sheet.body.character.data.name, "Thorin");
  assert.equal((await call(root, "PUT", `admin/campaigns/${made.body.id}/characters/${thorin.id}`, {})).status, 404, "no writes");
  // granting: any admin can; the new admin works; bad emails and self/root removal are refused
  assert.equal((await call(nobody, "POST", "admin/admins", { email: "helper@example.com" })).status, 403);
  assert.equal((await call(root, "POST", "admin/admins", { email: "nonsense" })).status, 400);
  assert.equal((await call(root, "POST", "admin/admins", { email: " Helper@Example.com " })).status, 201);
  assert.equal((await call(helper, "GET", "me")).body.admin, true);
  assert.equal((await call(helper, "GET", "admin/campaigns")).status, 200);
  assert.equal((await call(helper, "DELETE", "admin/admins/helper%40example.com")).status, 400, "not yourself");
  assert.equal((await call(helper, "DELETE", "admin/admins/root%40example.com")).status, 400, "not a permanent admin");
  // an admin is still an ordinary player: creates and joins campaigns, saves characters
  const mine = await call(helper, "POST", "campaigns", { name: "Helper's game", displayName: "Hel" });
  assert.equal(mine.status, 201);
  assert.equal((await call(helper, "POST", `campaigns/${mine.body.id}/characters`, { data: { ...thorin, id: "pc-h" } })).status, 201);
  // admins can answer requests; the audit log records what they did
  const rq = await call(nobody, "POST", "requests", { title: "T", kind: "bug", area: "spells", problem: "It is broken badly.", idea: "Please make it work." });
  assert.equal((await call(helper, "PATCH", `requests/${rq.body.request.id}`, { status: "planned" })).status, 200);
  const audit = (await call(root, "GET", "admin/audit")).body.entries.map(e => e.action);
  for (const a of ["made admin", "viewed campaign", "viewed character", "updated request"]) assert.ok(audit.includes(a), a);
  assert.equal((await call(root, "DELETE", "admin/admins/helper%40example.com")).status, 200);
  assert.equal((await call(helper, "GET", "admin/overview")).status, 403);
  assert.equal((await call(nobody, "GET", "admin/audit")).status, 403);
  delete process.env.FORGE_OWNER_EMAILS;
});

test("campaign management: block a removed player, new join code, leave, hand over the DM role, delete", async () => {
  const made = (await call(DM, "POST", "campaigns", { name: "Managed" })).body, cid = made.id;
  await call(AVA, "POST", "join", { code: made.code, displayName: "Ava" });
  await call(BEN, "POST", "join", { code: made.code, displayName: "Ben" });
  await call(DM, "DELETE", `campaigns/${cid}/members/${AVA.id}?block=1`);
  assert.equal((await call(AVA, "POST", "join", { code: made.code, displayName: "Ava" })).status, 403, "a blocked player can't rejoin");
  assert.equal((await call(AVA, "GET", `campaigns/${cid}/bans`)).status, 403, "players can't read the block list");
  assert.equal((await call(DM, "GET", `campaigns/${cid}/bans`)).body.length, 1);
  const sheet = { ...thorin, id: "pc-ban-test", name: "Ban Test" };
  assert.equal((await call(AVA, "PUT", "me/docs/pc-private." + sheet.id, { data: sheet, baseVersion: 0 })).status, 200);
  assert.equal((await call(AVA, "POST", "join-with-character", { characterId: sheet.id, code: made.code, displayName: "Ava" })).status, 403, "a blocked player can't rejoin with a character either");
  await call(DM, "DELETE", `campaigns/${cid}/bans/${AVA.id}`);
  assert.equal((await call(AVA, "POST", "join", { code: made.code, displayName: "Ava" })).status, 200, "unblocked, Ava can join again");
  const re = await call(DM, "POST", `campaigns/${cid}/code`);
  assert.ok(re.body.code && re.body.code !== made.code);
  assert.equal((await call(BEN, "POST", `campaigns/${cid}/code`)).status, 403);
  assert.equal((await call(AVA, "POST", "join", { code: re.body.code, displayName: "Ava" })).body.id, cid, "the new code works");
  assert.equal((await call(DM, "POST", "join", { code: made.code, displayName: "Zed" })).status, 404, "the old code is dead");
  assert.equal((await call(BEN, "DELETE", `campaigns/${cid}/members/${AVA.id}`)).status, 403, "a player can't remove another");
  assert.equal((await call(BEN, "DELETE", `campaigns/${cid}/members/${BEN.id}`)).status, 200, "a player can leave");
  assert.equal((await call(BEN, "GET", `campaigns/${cid}/characters`)).status, 403);
  assert.equal((await call(DM, "POST", `campaigns/${cid}/transfer`, { userId: BEN.id })).status, 400, "only a current player can get the DM role");
  assert.equal((await call(DM, "POST", `campaigns/${cid}/transfer`, { userId: AVA.id })).status, 200);
  assert.equal((await call(DM, "DELETE", `campaigns/${cid}`)).status, 403, "the old DM is a player now");
  assert.equal((await call(AVA, "DELETE", `campaigns/${cid}`)).status, 200);
  assert.equal((await call(AVA, "GET", `campaigns/${cid}/characters`)).status, 403, "the campaign is gone");
});

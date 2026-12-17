// Gestalt Phase 8, part 3: a Gestalt character in a Tracker party, the Party glance and the fight window (Run It).
// Run with:  npm run test:gestalt-fight
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
const AB = ["str", "dex", "con", "int", "wis", "cha"];
function rec({ id, A, B, level, subA, subB, race = "Dwarf", bg = "Soldier", base, bonus, saves, skills, feats, variant = "balanced", fightStyles, expertise, hp }) {
  const track = (tid, cls, s) => ({ id: tid, classes: [{ classId: cls, level, ...(level >= 3 ? { subclassId: `2024|phb-2024|${cls}|${s}` } : {}) }] });
  return {
    id, name: id, ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: variant, characterLevel: level, race, bg, align: "True neutral",
    classTracks: [track("A", A, subA), track("B", B, subB)],
    gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
    gestaltBuild: { abilities: { method: "point-buy-32", base, bonus: { ...Object.fromEntries(AB.map(a => [a, 0])), ...bonus } }, saves, skills, hp: hp || { method: "fixed" }, ...(feats ? { feats } : {}), ...(expertise ? { expertise } : {}) },
    ...(fightStyles ? { fightStyles } : {}),
  };
}

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  const toasts = [];
  await p.exposeFunction("__toast", t => toasts.push(t));
  await p.goto(URL + "#character");
  await p.waitForFunction(() => typeof renderRosterTab === "function" && document.querySelector("#view-roster.active"), null, { timeout: 15000 });
  await p.evaluate(() => { const t = window.toast; window.toast = m => { window.__toast(String(m)); return t(m); }; });
  const lastToast = async () => { await p.waitForTimeout(120); return toasts[toasts.length - 1] || ""; };
  const W = "#fightWin";
  const brann = rec({ id: "Brann", A: "Cleric", B: "Paladin", level: 6, subA: "Life Domain", subB: "Oath of Devotion", bg: "Acolyte",
    base: { str: 15, dex: 10, con: 14, int: 8, wis: 15, cha: 13 }, bonus: { wis: 2, cha: 1 }, saves: ["wis", "cha"], skills: ["Medicine", "Persuasion", "Athletics"] });
  const ids = await p.evaluate(r => {
    PCS.roster = [r]; currentPC = null; RC.id = r.id; forgeOpen(false); pcShow("sheet"); pcPersist();
    const c = blankCampaign("Ashfall"), e = newEncounter(null, "Goblin ambush", 6, [{ name: "Goblin", stat: "Goblin", cr: monCR("Goblin"), count: 2, boss: false }]);
    c.encounters = [e]; Store.save(c); activeId = c.id; renderTracker(); renderRosterTab();
    const S = gestaltStats(r); return { cid: c.id, eid: e.id, g1: e.enemies[0].id, max: S.hp.max, ac: S.ac.value, passive: S.passive, dc: Math.max(...gestaltCasting(r).classes.map(k => k.dc)) };
  }, brann);
  const rec_ = () => p.evaluate(() => PCS.roster.find(c => c.id === "Brann"));

  // 8.20 joining the party from the Gestalt sheet
  check("the Gestalt sheet offers Add to campaign party", await p.isVisible("#rosterMain [data-gbparty] [data-gbact=camp]"));
  await p.click("#rosterMain [data-gbact=camp]"); await p.waitForTimeout(150);
  const party = await p.evaluate(i => Store.get(i.cid).party, ids);
  check("…Brann joins the Tracker party, with both classes", party.length === 1 && party[0].pcId === "Brann" && /Cleric \/ Paladin \(Gestalt\)/.test(party[0].cls) && party[0].level === 6, JSON.stringify(party));
  const ptId = party[0].id;
  // the Tracker's Party glance reads the Gestalt numbers
  await p.waitForTimeout(900); /* campaign saves are written 600 ms after a change */
  await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof renderTracker === "function");
  await p.evaluate(i => { activeId = i.cid; subTab = "encounters"; renderTracker(); }, ids);
  const glance = await p.evaluate(() => document.querySelector(".pg-table tbody tr")?.textContent.replace(/\s+/g, " ") || "");
  check("the Party glance shows Brann's AC, hit points and passive Perception", glance.includes(`Brann`) && glance.includes(`${ids.max}/${ids.max}`) && !/no saved sheet/.test(glance) && glance.includes(String(ids.ac)), glance + " expected " + JSON.stringify(ids));
  // security: a party member's Concentration save reminder is shown as text, never markup (Standard sheets too)
  await p.evaluate(i => {
    const pc = generateCharacter({ seed: "cc1", name: "Mira", cls: "Cleric", level: 5, ed: "2024" }); pcEnsure(pc);
    pc.conc = { spell: "Bless", since: 1 }; pc.concCheck = '<i class="pwn-cc">x</i>'; PCS.roster.push(pc);
    const c = Store.get(i.cid); c.party.push({ id: "pt-mira", pcId: pc.id, name: "Mira" }); Store.save(c); renderTracker();
  }, ids);
  check("a tampered Concentration save reminder isn't markup in the Party glance", await p.evaluate(() => !document.querySelector(".pg-table .pwn-cc")));
  await p.evaluate(i => { PCS.roster = PCS.roster.filter(x => x.name !== "Mira"); const c = Store.get(i.cid); c.party = c.party.filter(x => x.id !== "pt-mira"); Store.save(c); renderTracker(); }, ids);
  // the fight window
  await p.evaluate(() => { subTab = "encounters"; renderTracker(); });
  await p.click(`[data-fopen="${ids.eid}"]`); await p.waitForSelector(W);
  await p.evaluate(i => { const e = findEnc(curCamp(), i.eid); e.pcInit = { [i.pt]: 15 }; Store.save(curCamp()); fightRender(); }, { ...ids, pt: ptId });
  const row = await p.evaluate(s => [...document.querySelectorAll(`${s} .fight-row.pc`)].map(r => r.textContent.replace(/\s+/g, " ")).join(" | "), W);
  check("8.20 the fight window lists Brann with AC and hit points", row.includes("Brann") && row.includes(`AC ${ids.ac}`) && row.includes(`${ids.max}/${ids.max} HP`), row);
  await p.selectOption(`${W} select[data-fqk="pc:${ptId}"]`, "prone"); await p.waitForTimeout(200);
  check("…+ Condition puts Prone on Brann's Gestalt sheet", (await rec_()).conds?.prone === true);
  await p.evaluate(() => { const c = PCS.roster[0]; c.conc = { spell: "Bless", cls: "Cleric" }; c.hpTemp = 5; pcPersist(); fightRender(); });
  await p.fill(`${W} [data-pgamt="Brann"]`, "12"); await p.click(`${W} [data-pg="damage"][data-pc="Brann"]`);
  let t = await lastToast(), r = await rec_();
  check("damage: temporary hit points first, then the Concentration save", r.hpCur === ids.max - 7 && r.hpTemp === "" && /Concentration save for Bless: Constitution DC 10/.test(t), `${r.hpCur} ${t}`);
  check("…and the fight window's save prompt (concCheck) is set", r.concCheck === 10);
  await p.fill(`${W} [data-pgamt="Brann"]`, String(ids.max)); await p.click(`${W} [data-pg="damage"][data-pc="Brann"]`);
  t = await lastToast(); r = await rec_();
  check("…down to 0: Concentration ends, death saves start", r.hpCur === 0 && !r.conc && r.death?.f === 0 && /Down/.test(t), t);
  await p.fill(`${W} [data-pgamt="Brann"]`, "3"); await p.click(`${W} [data-pg="damage"][data-pc="Brann"]`);
  r = await rec_();
  check("…damage at 0 is a failed death save", r.death?.f === 1, JSON.stringify(r.death));
  check("…the fight window shows Brann dying", /Dying/.test(await p.evaluate(s => document.querySelector(`${s} .fight-row.pc`)?.textContent || "", W)));
  await p.fill(`${W} [data-pgamt="Brann"]`, "10"); await p.click(`${W} [data-pg="heal"][data-pc="Brann"]`);
  r = await rec_();
  check("healing from 0: back up, death saves cleared", r.hpCur === 10 && !r.death, JSON.stringify(r.death));
  // Brann casts Hold Person on Goblin 1: the caster DC comes from the Gestalt sheet
  await p.click(`${W} [data-fsel="foe:${ids.g1}"]`); await p.waitForTimeout(150);
  await p.selectOption("#fcCaster", `pc:${ptId}`);
  await p.fill("#fcSpell", "Hold Person"); await p.dispatchEvent("#fcSpell", "change"); await p.waitForTimeout(200);
  check("…Hold Person fills in Brann's spell save DC", +(await p.inputValue("#fcDC")) === ids.dc, await p.inputValue("#fcDC"));
  check("the record stays valid after the fight", await p.evaluate(() => CharacterProgression.gestaltRecordError(PCS.roster[0]) === ""));
  // and the sheet shows the fight's condition
  await p.waitForTimeout(900);
  await p.goto(URL + "#character"); await p.waitForFunction(() => typeof renderRosterTab === "function");
  await p.evaluate(() => { RC.id = "Brann"; pcShow("sheet"); renderRosterTab(); });
  check("the Gestalt sheet lists Prone under Conditions", /Prone/.test(await p.textContent("#rosterMain [data-gbconds]")));

  // the fight window's saving throws (from main, 2026-12-01) read a Gestalt character's own numbers
  const sv = await p.evaluate(() => { const r = PCS.roster.find(c => c.id === "Brann"), P = gbFightPC(r), v = gestaltView(r), aura = Math.max(1, v.mods.cha); /* Brann is a level 6 Paladin: Aura of Protection adds Charisma to his own saves */ return { wis: pcSaveBonus(P, "wis"), want: aura + v.mods.wis + (v.saves.includes("wis") ? v.prof : 0), str: pcSaveBonus(P, "str"), wantStr: aura + v.mods.str + (v.saves.includes("str") ? v.prof : 0), state: Number.isFinite(rollState(P, "save", "wis", {}).pen) }; });
  check("the fight window's WIS and STR saves for a Gestalt character use its own scores and saves", sv.wis === sv.want && sv.str === sv.wantStr && sv.state, JSON.stringify(sv));
  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Gestalt fight checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

// Gestalt Phase 8, part 1: resources, rests, recovery features, hit points, casting and one Concentration.
// Run with:  npm run test:gestalt-play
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
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => { errs.push(e.message); console.error(e.stack); });
  const toasts = [];
  await p.exposeFunction("__toast", t => toasts.push(t));
  await p.goto(URL + "#character");
  await p.waitForFunction(() => typeof renderRosterTab === "function" && document.querySelector("#view-roster.active"), null, { timeout: 15000 });
  await p.evaluate(() => { const t = window.toast; window.toast = m => { window.__toast(String(m)); return t(m); }; });
  const lastToast = async () => { await p.waitForTimeout(80); return toasts[toasts.length - 1] || ""; };
  const save = r => p.evaluate(r => { const err = CharacterProgression.gestaltRecordError(r); if (err) return err; PCS.roster = PCS.roster.filter(x => x.id !== r.id); PCS.roster.unshift(r); currentPC = null; RC.id = r.id; forgeOpen(false); pcShow("sheet"); pcPersist(); renderRosterTab(); return ""; }, r);
  const txt = sel => p.evaluate(sel => document.querySelector(`#rosterMain ${sel}`)?.textContent.replace(/\s+/g, " ").trim() || "", sel);
  const used = () => p.evaluate(() => rosterCur().gestaltUsed || {});
  const click = async sel => { await p.click(`#rosterMain ${sel}`); await p.waitForTimeout(60); };
  const left = sel => p.evaluate(sel => +document.querySelector(`#rosterMain [data-gbpool="${sel}"] b`)?.textContent, sel);

  // Cleric/Paladin 6, Balanced: shared Channel Divinity (3) and slot pool (4/3/3); the Paladin's own Lay on Hands (30)
  const cp = rec({ id: "Brann", A: "Cleric", B: "Paladin", level: 6, subA: "Life Domain", subB: "Oath of Devotion", bg: "Acolyte",
    base: { str: 15, dex: 10, con: 14, int: 8, wis: 15, cha: 13 }, bonus: { wis: 2, cha: 1 }, saves: ["wis", "cha"], skills: ["Medicine", "Persuasion", "Athletics"] });
  check("Cleric/Paladin 6 is valid", (await save(cp)) === "");
  await click('[data-gbspend="channel"]'); await click('[data-gbspend="channel"]');
  check("8.16 Channel Divinity: one shared pool, 1 of 3 left after two uses, stored once", (await left("channel")) === 1 && (await used()).channel === 2 && !Object.keys(await used()).some(k => /Cleric:channel|Paladin:channel/.test(k)));
  await click('[data-gbspend="slot:std:1"]');
  await p.fill('#rosterMain [data-gbleft="Paladin:loh"]', "20"); await p.press('#rosterMain [data-gbleft="Paladin:loh"]', "Tab"); await p.waitForTimeout(60);
  let u = await used();
  check("8.15 independent pools: the Paladin's Lay on Hands is its own (10 spent), the slot pool shared", u["Paladin:loh"] === 10 && u["slot:std:1"] === 1, JSON.stringify(u));
  check("…the record with uses still passes the record check", await p.evaluate(() => CharacterProgression.gestaltRecordError(rosterCur()) === ""));
  await click('[data-gbrest="short"]');
  u = await used();
  check("8.17 Short Rest: one Channel Divinity use back; slots and Lay on Hands wait for a Long Rest", u.channel === 1 && u["slot:std:1"] === 1 && u["Paladin:loh"] === 10, JSON.stringify(u));
  // hit points and Hit Dice
  const max = await p.evaluate(() => gestaltStats(rosterCur()).hp.max);
  await p.fill("#rosterMain [data-gbhpcur]", String(max - 30)); await p.press("#rosterMain [data-gbhpcur]", "Tab"); await p.waitForTimeout(60);
  await click("[data-gbhd]");
  const hp = await p.evaluate(() => rosterCur().hpCur);
  check("Spend a Hit Die: d10 + CON heals and uses one of 6 Hit Dice", hp > max - 30 && hp <= max - 30 + 12 && (await left("hd")) === 5 && /Hit Die: d10 rolled/.test(await lastToast()), `${hp}`);
  // casting from the spell window: Bless (Life Domain, always prepared) with the shared pool, then Concentration moves
  await p.click("#rosterMain [data-gbgranted=Cleric] [data-gbspellref='Bless']");
  await p.waitForSelector("#characterReference[open] [data-gbcast]");
  const opts = await p.evaluate(() => [...document.querySelectorAll("#characterReference [data-gbcastslot=Cleric] option")].map(o => o.value));
  check("casting offers the shared pool's slots of the spell's level or higher", opts.join() === "slot:std:1,slot:std:2,slot:std:3", opts.join());
  await p.selectOption("#characterReference [data-gbcastslot=Cleric]", "slot:std:2");
  await p.click("#characterReference [data-gbcast=Cleric]"); await p.waitForTimeout(80);
  check("…the spell animation plays on a Gestalt cast, named for the spell", (await p.locator(".fx-spell .fxs-name b").count()) === 1 && (await p.locator(".fx-spell .fxs-name b").textContent()) === "Bless");
  u = await used();
  check("…Cast spends a 2nd-level slot and starts Concentration on Bless", u["slot:std:2"] === 1 && (await p.evaluate(() => rosterCur().conc?.spell)) === "Bless" && /Concentrating on Bless/.test(await txt("[data-gbconc]")));
  await p.click("#rosterMain [data-gbgranted=Paladin] [data-gbspellref='Shield of Faith']");
  await p.waitForSelector("#characterReference[open] [data-gbcast]");
  check("…the window warns that casting ends Bless", /casting this ends Bless/.test(await p.textContent("#characterReference .gb-cast")));
  await p.click("#characterReference [data-gbcast=Paladin]"); await p.waitForTimeout(80);
  check("8.8 one Concentration for the character: Shield of Faith (as Paladin) ends Bless", (await p.evaluate(() => JSON.stringify(rosterCur().conc))) === JSON.stringify({ spell: "Shield of Faith", cls: "Paladin" }) && /Concentration on Bless ends/.test(await lastToast()));
  const cur = await p.evaluate(() => gestaltStats(rosterCur()) && rosterCur().hpCur);
  await p.fill("#rosterMain [data-gbhpcur]", String(cur - 24)); await p.press("#rosterMain [data-gbhpcur]", "Tab");
  check("…taking 24 damage while concentrating asks for a DC 12 Constitution save", /Concentration save for Shield of Faith: Constitution DC 12/.test(await lastToast()), await lastToast());
  await click('[data-gbrest="long"]');
  u = await used();
  check("8.18 Long Rest: every pool back, hit points full, Concentration ends", !Object.keys(u).length && (await p.evaluate(() => rosterCur().hpCur)) === max && !(await p.evaluate(() => rosterCur().conc)), JSON.stringify(u));

  // Fighter/Wizard 5: Arcane Recovery after a Short Rest, up to 3 slot levels
  const fw = { ...rec({ id: "Aldric", A: "Fighter", B: "Wizard", level: 5, subA: "Champion", subB: "Evoker", bg: "Sage", variant: "heroic",
    base: { str: 15, dex: 14, con: 13, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["str", "con", "int", "wis"], skills: ["Athletics", "Perception", "Investigation", "Medicine"] }),
    gestaltUsed: { "slot:std:1": 3, "slot:std:2": 2, "Fighter:wind": 2, "Fighter:surge": 1 } };
  check("Fighter/Wizard 5 with spent slots is valid", (await save(fw)) === "");
  check("8.19 Arcane Recovery waits for a Short Rest", /when you finish a Short Rest/.test(await txt('[data-gbres="arcrec"]')));
  await click('[data-gbrest="short"]');
  u = await used();
  check("8.17 Short Rest: Action Surge back, one Second Wind back, slots still spent", !u["Fighter:surge"] && u["Fighter:wind"] === 1 && u["slot:std:1"] === 3, JSON.stringify(u));
  await p.fill('#rosterMain [data-gbrecpick="1"]', "2"); await p.fill('#rosterMain [data-gbrecpick="2"]', "1");
  await click('[data-gbrecover="Wizard:arcrec"]');
  check("…more than 3 slot levels is refused", /Up to 3 combined slot levels/.test(await lastToast()) && (await used())["slot:std:1"] === 3);
  await p.fill('#rosterMain [data-gbrecpick="1"]', "1"); await p.fill('#rosterMain [data-gbrecpick="2"]', "1");
  await click('[data-gbrecover="Wizard:arcrec"]');
  u = await used();
  check("…one 1st and one 2nd come back, and Arcane Recovery is used until a Long Rest", u["slot:std:1"] === 2 && u["slot:std:2"] === 1 && u["Wizard:arcrec"] === 1 && /Used: back after a Long Rest/.test(await txt('[data-gbres="arcrec"]')), JSON.stringify(u));

  // Warlock/Sorcerer 5, Restrained: Pact Magic halved to 1; Magical Cunning; Sorcerous Restoration after a Short Rest
  const ws = { ...rec({ id: "Vex", A: "Warlock", B: "Sorcerer", level: 5, subA: "Fiend Patron", subB: "Draconic Sorcery", race: "Human", bg: "Noble", variant: "restrained",
    base: { str: 8, dex: 14, con: 14, int: 10, wis: 10, cha: 15 }, bonus: { cha: 2, int: 1 }, saves: ["con", "cha"], skills: ["Arcana", "Deception", "Intimidation"] }),
    gestaltUsed: { pact: 1, "Sorcerer:sorc": 4 } };
  check("Warlock/Sorcerer 5 is valid", (await save(ws)) === "");
  await click('[data-gbrecover="Warlock:magicalCunning"]');
  u = await used();
  check("8.19 Magical Cunning brings back the one halved Pact slot, once", !u.pact && u["Warlock:magicalCunning"] === 1, JSON.stringify(u));
  check("…and shows as used until a Long Rest", /Used: back after a Long Rest/.test(await txt('[data-gbres="magicalCunning"]')));
  // a ritual spell: 2024 rules (SRD 5.2.1 glossary, Ritual): any class casts a prepared spell with the Ritual tag as a ritual
  await p.evaluate(() => { const c = rosterCur(); c.prepared = [{ n: "Detect Magic", ed: "2024", l: 1, cls: "Sorcerer" }]; renderRosterMain(); });
  await p.click("#rosterMain [data-gbspellref='Detect Magic']");
  await p.waitForSelector("#characterReference[open] [data-gbcastslot=Sorcerer]");
  check("a Sorcerer casts a prepared Detect Magic as a ritual (2024: any class)", (await p.evaluate(() => [...document.querySelectorAll("#characterReference [data-gbcastslot=Sorcerer] option")].some(o => o.value === "ritual"))));
  await p.evaluate(() => document.querySelector("#characterReference").close());
  await click('[data-gbrest="short"]');
  await p.evaluate(() => { const c = rosterCur(); const u = { ...c.gestaltUsed }; delete u["Sorcerer:sorc"]; c.gestaltUsed = u; renderRosterMain(); });
  await click('[data-gbrecover="Sorcerer:sorcerousRestore"]');
  check("Sorcerous Restoration with nothing spent is refused and not used up", /No Sorcery Points to regain/.test(await lastToast()) && !(await used())["Sorcerer:sorcerousRestore"]);
  await p.evaluate(() => { const c = rosterCur(); c.gestaltUsed = { ...c.gestaltUsed, "Sorcerer:sorc": 4 }; renderRosterMain(); });
  await click('[data-gbrecover="Sorcerer:sorcerousRestore"]');
  u = await used();
  check("8.19 Sorcerous Restoration after a Short Rest: 2 Sorcery Points back (half of 5)", u["Sorcerer:sorc"] === 2 && u["Sorcerer:sorcerousRestore"] === 1, JSON.stringify(u));

  await p.evaluate(() => {
    const c = rosterCur();
    c.prepared = [{ n: "Armor of Agathys", ed: "2024", l: 1, cls: "Warlock" }];
    c.hpCur = gbHpMax(c) - 2;
    c.inv = [...(c.inv || []), { id:"focus-test", n:"Arcane Focus", eq:true }];
    renderRosterMain();
  });
  await p.locator("#rosterMain [data-gbspellref='Armor of Agathys']").click();
  await p.waitForSelector("#characterReference[open] [data-gbcastslot=Warlock]");
  await p.selectOption("#characterReference [data-gbcastslot=Warlock]", "pact");
  await p.click("#characterReference [data-gbcast=Warlock]");
  const temp = await p.evaluate(() => {
    const c=rosterCur(); return { hp:c.hpCur, max:gbHpMax(c), temp:c.hpTemp, visible:document.querySelector("#rosterMain [data-gbhptemp]").value, pact:c.gestaltUsed?.pact };
  });
  check("Gestalt Armor of Agathys with Pact Magic grants 15 Temp HP, not healing", temp.temp === 15 && temp.visible === "15" && temp.hp === temp.max-2 && temp.pact === 1, JSON.stringify(temp) + " " + await lastToast());

  // a Tiefling's species spell pool (an encoded id) can be spent and the record stays valid
  const tf = rec({ id: "Ash", A: "Warlock", B: "Sorcerer", level: 5, subA: "Fiend Patron", subB: "Draconic Sorcery", race: "Tiefling", bg: "Noble", variant: "balanced",
    base: { str: 8, dex: 14, con: 14, int: 10, wis: 10, cha: 15 }, bonus: { cha: 2, int: 1 }, saves: ["con", "cha"], skills: ["Arcana", "Deception", "Intimidation"] });
  tf.sub = "Infernal";
  const tfErr = await save(tf);
  check("Tiefling Warlock/Sorcerer 5 is valid", tfErr === "", tfErr);
  const sid = await p.evaluate(() => document.querySelector('#rosterMain [data-gbresgroup=other] [data-gbspend^="other:speciesSpell"]')?.dataset.gbspend || "");
  if (sid) await click(`[data-gbspend="${sid}"]`);
  check("…spending its species spell pool keeps the record valid and the sheet working", !!sid && (await used())[sid] === 1 && (await p.evaluate(() => CharacterProgression.gestaltRecordError(rosterCur()))) === "" && await p.isVisible('#rosterMain [data-gbrest="long"]'), sid);

  // uses survive a reload
  await p.reload();
  await p.waitForFunction(() => typeof renderRosterTab === "function" && document.querySelector("#view-roster.active"), null, { timeout: 15000 });
  check("uses are saved with the character", (await p.evaluate(() => PCS.roster.find(c => c.id === "Vex")?.gestaltUsed?.["Sorcerer:sorc"])) === 2);

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Gestalt play checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

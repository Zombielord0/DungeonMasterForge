// Gestalt Phase 2: Enable Gestalt Rules in Forge Character and the two-class builder.
// Run with:  npm run test:gestalt-builder
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".webmanifest": "application/manifest+json" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const errs = [];
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  const out = sel => p.locator("#pcOut " + sel);
  const closeRef = async () => { if (await p.locator("#characterReference[open]").count()) await p.click("#characterReference .reference-actions button:first-child"); };
  const next = async () => { await out("[data-cbnext]").click(); };
  const nextOn = () => out("[data-cbnext]").isEnabled();
  const steps = () => p.evaluate(() => [...document.querySelectorAll("#pcOut .cb-step")].map(s => s.textContent.replace(/^\d+\.\s*/, "")));
  const setNum = async (sel, v) => { const el = out(sel); await el.fill(String(v)); await el.press("Tab"); };

  await p.goto(URL + "#character");
  await p.waitForFunction(() => typeof renderRosterTab === "function" && document.querySelector("#view-roster.active"), null, { timeout: 15000 }).catch(e => { console.error(errs); throw e; });

  // the Forge form: 2024 only, Standard by default
  check("Enable Gestalt Rules is offered for 2024 and unticked", await p.isVisible("#pcGestaltWrap") && !(await p.isChecked("#pcGestalt")));
  await p.click('label.opt:has(input[name=pcEd][value="2014"])');
  check("2014 rules hide the Gestalt option", !(await p.isVisible("#pcGestaltWrap")));
  await p.click('label.opt:has(input[name=pcEd][value="2024"])');
  await p.click("#pcGestaltWrap label.check");
  check("ticking it shows the variants with Balanced chosen", await p.isVisible("#pcGestaltVariant") && await p.isChecked('input[name=pcGestaltVar][value="balanced"]'));
  check("Gestalt hides the random-forge fields and the creation mode", !(await p.isVisible("#pcClass")) && !(await p.isVisible("#pcModeWrap")) && /Gestalt/.test(await p.textContent("#pcForgeBtn")));

  // cancel leaves nothing behind
  await p.click("#pcForgeBtn");
  check("Gestalt creation uses the same framed panel and selected-step palette",await p.evaluate(()=>{
    const root=document.querySelector("#pcOut"), frame=getComputedStyle(root.querySelector(".card"),"::after");
    return frame.borderImageSource.includes("ru-home-antique-frame")&&frame.opacity==="1"&&frame.pointerEvents==="none"&&
      getComputedStyle(root.querySelector(".cb-step.cur")).backgroundImage.includes("ru-home-antique-red");
  }));
  check("the builder opens in Gestalt mode with seven steps", /Gestalt character/.test(await out(".sheet-h").textContent()) && (await steps()).join() === "Species,Classes,Background,Abilities,Training,Equipment,Review", (await steps()).join());
  await out("[data-cbquit]").click();
  check("cancelling makes no character", await p.evaluate(() => !currentPC && !PCS.roster.length));

  // 1. species
  await p.evaluate(() => forgeOpen());
  check("the Forge form keeps Gestalt ticked after cancelling", await p.isChecked("#pcGestalt"));
  await p.click("#pcForgeBtn");
  await out('[data-cbrace="Dwarf"]').click(); await closeRef();
  await next();
  // 2. classes
  await setNum("[data-gblevel]", 5);
  check("the Artificer is one of the Gestalt classes (owner, 2026-12-01)", await out('[data-gbcls="Artificer"]').count() === 1);
  await out('[data-gbcls="Fighter"]').click(); await closeRef();
  check("after Class A the builder moves on to choosing Class B", await p.isChecked('input[name=gbPick][value="B"]'));
  check("Class A can't also be Class B", await out('[data-gbcls="Fighter"]').isDisabled());
  await out('[data-gbcls="Wizard"]').click(); await closeRef();
  check("level 5 needs both subclasses before Next", !(await nextOn()));
  for (const id of ["A", "B"]) { const sel = out(`[data-gbsub="${id}"]`); const v = await sel.locator("option").nth(1).getAttribute("value"); await sel.selectOption(v); }
  check("both subclasses chosen: Next is enabled", await nextOn());
  await next();
  // 3. background
  await out('[data-cbbg="Sage"]').click(); await closeRef();
  await next();
  // 4. abilities: 32-point buy is the default (recommended)
  check("32-point buy is the default method", await p.isChecked('input[name=gbMethod][value="point-buy-32"]'));
  check("all 8s fail both prerequisites", !(await nextOn()) && (await out(".gb-prereq .bad").count()) === 2);
  for (const [a, v] of [["str", 15], ["dex", 15], ["con", 14], ["int", 15], ["wis", 10]]) await setNum(`[data-gbpb="${a}"]`, v);
  check("spending more than 32 points is refused", !(await nextOn()) && /36 \/ 32/.test(await out("[data-gbspent]").textContent()), await out("[data-gbspent]").textContent());
  await setNum('[data-gbpb="dex"]', 12);
  check("31 points with STR 15 and INT 15 meets both prerequisites", await nextOn() && (await out(".gb-prereq .ok").count()) === 2);
  // scores entered by hand (owner, 2026-12-01): 3 to 20 before background increases
  await p.click('label.opt:has(input[name=gbMethod][value="manual"])');
  for (const [a, v] of [["str", 18], ["dex", 9], ["con", 16], ["int", 17], ["wis", 3], ["cha", 20]]) await setNum(`[data-gbman="${a}"]`, v);
  const manual = await p.evaluate(() => gbBase());
  check("Enter manually: any scores from 3 to 20", JSON.stringify(manual) === JSON.stringify({ str: 18, dex: 9, con: 16, int: 17, wis: 3, cha: 20 }) && await nextOn(), JSON.stringify(manual));
  await setNum('[data-gbman="str"]', 25);
  check("…a score above 20 becomes 20", (await p.evaluate(() => gbBase().str)) === 20);
  // the enhanced array, auto-assigned for both classes
  await p.click('label.opt:has(input[name=gbMethod][value="enhanced-array"])');
  await out("[data-gbauto]").click();
  const enhanced = await p.evaluate(() => gbBase());
  check("the enhanced array is 16, 15, 14, 13, 10, 8, auto-assigned to both classes' needs", JSON.stringify(Object.values(enhanced).sort((a, b) => b - a)) === "[16,15,14,13,10,8]" && enhanced.str === 16 && enhanced.int === 15, JSON.stringify(enhanced));
  await next();
  // 5. training: Balanced saves and skills
  const saveGroups = await p.evaluate(() => [0, 1].map(i => [...document.querySelectorAll(`input[name=gbSave${i}]`)].map(x => x.value)));
  check("Balanced saves: only the classes' own, one from each group (owner, 2026-12-01)", JSON.stringify(saveGroups) === '[["con","wis"],["str","int"]]', JSON.stringify(saveGroups));
  check("…each shows the classes that normally give it", /Constitution \(Fighter\)/.test(await out('label.opt:has(input[name=gbSave0][value="con"])').textContent()) && /Wisdom \(Wizard\)/.test(await out('label.opt:has(input[name=gbSave0][value="wis"])').textContent()));
  await p.click('label.opt:has(input[name=gbSave0][value="con"])');
  await p.click('label.opt:has(input[name=gbSave1][value="int"])');
  check("Balanced class skills: higher of 2 and 2, plus one = 3", /0 \/ 3/.test(await out(".cb-count").first().textContent()));
  const skillBoxes = out("[data-gbsk]");
  for (let i = 0; i < 3; i++) await skillBoxes.nth(i).check();
  await skillBoxes.nth(3).click();
  check("a fourth class skill is refused", !(await skillBoxes.nth(3).isChecked()));
  // Wizard 5 has Scholar: one Expertise (Phase 3). Sage gives Arcana and History.
  check("Wizard 5 asks for its Scholar Expertise before Next", !(await nextOn()) && (await out('[data-gbexp="Wizard"]').count()) > 0);
  await out('[data-gbexp="Wizard"][data-skill="History"]').check();
  check("saves, 3 skills and Scholar chosen: Next is enabled", await nextOn());
  await next();
  // 6. equipment: one class only
  check("two equipment packages are offered, Class A by default", (await out("[data-gbequip]").count()) === 2 && /on/.test(await out('[data-gbequip="A"]').getAttribute("class")));
  await out('[data-gbequip="B"]').click();
  await next();
  // 7. review
  await out("[data-cbname]").fill("Aldric"); await out("[data-cbname]").dispatchEvent("input");
  const head = await out("[data-gbheadline]").textContent();
  check("the review shows both classes, both subclasses, the variant and the edition", /^Level 5 Fighter \/ Wizard • .+ \/ .+ • Gestalt \(Balanced\) • 2024$/.test(head), head);
  check("a legal build can be created", await out("[data-cbcreate]").isEnabled() && !(await out(".gb-issues").count()));
  await out("[data-cbcreate]").click();
  let s = await p.evaluate(() => ({ cur: currentPC, err: CharacterProgression.gestaltRecordError(currentPC), draft: !!document.querySelector("#rosterMain .draft-bar"), reroll: !!document.querySelector("#rosterMain [data-draft=reroll]") }));
  check("the new Gestalt character is a valid version 1 record", s.cur && s.err === "" && s.cur.characterLevel === 5 && s.cur.gestaltVariant === "balanced", s.err);
  check("the tracks hold Fighter 5 and Wizard 5 with source-qualified subclasses", s.cur.classTracks.map(t => `${t.classes[0].classId} ${t.classes[0].level} ${t.classes[0].subclassId.split("|").slice(0, 3).join("|")}`).join() === "Fighter 5 2024|phb-2024|Fighter,Wizard 5 2024|phb-2024|Wizard", JSON.stringify(s.cur.classTracks));
  check("choices are kept: enhanced array, saves, 3 skills, Wizard equipment", s.cur.gestaltOptions.abilityScoreMethod === "enhanced-array" && s.cur.gestaltBuild.saves.join() === "con,int" && s.cur.gestaltBuild.skills.length === 3 && s.cur.gestaltOptions.startingEquipmentTrack === "B", JSON.stringify(s.cur.gestaltBuild));
  check("the draft shows Save and Discard, but not Reroll", s.draft && !s.reroll);
  check("the sheet shows the Gestalt headline", /Level 5 Fighter \/ Wizard • .+ • Gestalt \(Balanced\) • 2024/.test(await p.textContent("#rosterMain [data-gbhead]")));
  // a draft survives a reload, then saving keeps it
  await p.reload(); await p.waitForFunction(() => typeof renderRosterTab === "function");
  check("the unsaved draft survives a reload", await p.evaluate(() => currentPC?.name === "Aldric" && CharacterProgression.isGestalt(currentPC)));
  await p.click("#rosterMain [data-draft=keep]");
  const id = await p.evaluate(() => PCS.roster[0]?.id);
  await p.reload(); await p.waitForFunction(() => typeof renderRosterTab === "function");
  await p.click(`[data-rc="${id}"]`);
  check("the saved character reloads with its build", await p.evaluate(id => { const c = PCS.roster.find(x => x.id === id); return c && CharacterProgression.gestaltRecordError(c) === "" && c.gestaltBuild.skills.length === 3; }, id));

  // Change build: back to level 2, which drops the subclasses
  await p.click("#rosterMain [data-gbedit]");
  check("Change build reopens the builder on Review", /Gestalt character/.test(await out(".sheet-h").textContent()) && /Update build/.test(await out("[data-cbcreate]").textContent()));
  check("its choices are restored", await p.evaluate(() => CB.cls === "Fighter" && CB.clsB === "Wizard" && CB.gMethod === "enhanced-array" && CB.equip === "B" && CB.skills.size === 3));
  await out('[data-cbgo="1"]').click();
  await setNum("[data-gblevel]", 2);
  check("below level 3 there are no subclass choices", (await out("[data-gbsub]").count()) === 0);
  for (let i = 0; i < 5; i++) await next(); // through the remembered choices to Review
  await out("[data-cbcreate]").click();
  s = await p.evaluate(id => { const c = PCS.roster.find(x => x.id === id); return { n: PCS.roster.length, c, err: CharacterProgression.gestaltRecordError(c) }; }, id);
  check("the update keeps the same character, now level 2 with no subclasses", s.n === 1 && s.err === "" && s.c.characterLevel === 2 && s.c.classTracks.every(t => t.classes[0].level === 2 && !t.classes[0].subclassId), JSON.stringify(s.c?.classTracks) + s.err);

  // the Standard builder is unchanged when Gestalt is off
  await p.evaluate(() => forgeOpen());
  check("after a reload the Forge form starts on Standard again", !(await p.isChecked("#pcGestalt")));
  await p.click('label.opt:has(input[name=pcMode][value="custom"])');
  await p.click("#pcForgeBtn");
  check("with Gestalt off, Custom step by step is the old six-step builder", (await steps()).join() === "Race,Class,Background,Abilities,Skills,Details", (await steps()).join());
  // code review 2026-11-30: the Gestalt build above used the enhanced array; Standard must still get the standard array
  const pool = await p.evaluate(() => { Object.assign(CB, { race: "Dwarf", cls: "Fighter", bg: "Sage", method: "array" }); CB.step = 3; cbEnter(); renderCB(); return { pool: CB.pool, assigned: Object.keys(CB.assignIdx).length, rolls: CB.rolls }; });
  check("the Standard builder doesn't inherit the Gestalt build's scores", JSON.stringify(pool.pool) === "[15,14,13,12,10,8]" && pool.assigned === 0 && !pool.rolls, JSON.stringify(pool));
  await out("[data-cbquit]").click();

  // phones: no sideways scrolling on the busiest steps
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  await phone.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const m = await phone.newPage(); m.on("pageerror", e => errs.push(e.message));
  await m.goto(URL + "#character"); await m.waitForFunction(() => typeof renderRosterTab === "function");
  await m.evaluate(() => { CB.gestalt = true; CB.ed = "2024"; cbStart(); Object.assign(CB, { race: "Dwarf", cls: "Fighter", clsB: "Wizard", bg: "Sage", level: 5 }); });
  for (const step of [1, 3, 4, 5, 6]) {
    await m.evaluate(st => { CB.step = st; cbEnter(); renderCB(); }, step);
    const wide = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`phone: step ${step + 1} fits the screen`, wide <= 1, `${wide}px too wide`);
  }

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Gestalt builder checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

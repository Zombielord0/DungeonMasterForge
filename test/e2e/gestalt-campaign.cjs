// Gestalt Phase 10: campaign rules a DM sets, checked when players save; approval, the party cards, gritty resting, backups.
// Run with:  npm run test:gestalt-campaign   (builds the portal with the stand-in sign-in; the local copy on port 8890)
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
/* poll a page with an async check until it's true (waitForFunction treats an async check's Promise as already true) */
const until = async (page, fn, arg = null, timeout = 30000) => { const end = Date.now() + timeout; while (Date.now() < end) { if (await page.evaluate(fn, arg).catch(() => false)) return true; await new Promise(r => setTimeout(r, 1000)); } throw new Error("timed out waiting"); };
const ROOT = path.join(__dirname, "..", ".."), PORT = 8890, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const AB = ["str", "dex", "con", "int", "wis", "cha"];
const gestalt = (id, variant = "balanced") => ({
  id, name: id, ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: variant, characterLevel: 5, race: "Dwarf", bg: "Acolyte", align: "Lawful good",
  classTracks: [["A", "Cleric", "Life Domain"], ["B", "Paladin", "Oath of Devotion"]].map(([t, cls, s]) => ({ id: t, classes: [{ classId: cls, level: 5, subclassId: `2024|phb-2024|${cls}|${s}` }] })),
  gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
  gestaltBuild: { abilities: { method: "point-buy-32", base: { str: 15, dex: 10, con: 14, int: 8, wis: 15, cha: 13 }, bonus: { ...Object.fromEntries(AB.map(a => [a, 0])), wis: 2, cha: 1 } },
    saves: ["wis", "cha"], skills: variant === "heroic" ? ["Medicine", "Persuasion", "Athletics", "Insight"] : ["Medicine", "Persuasion", "Athletics"], hp: { method: "fixed" } },
});
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-gcamp.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-gcamp.js", String(PORT)], { cwd: ROOT });
  await new Promise((res, rej) => { srv.stdout.on("data", d => { if (/running/.test(String(d))) res(); }); srv.on("exit", c => rej(new Error("server exited " + c))); setTimeout(() => rej(new Error("server didn't start")), 20000); });
  const browser = await chromium.launch(), errs = [];
  try {
    const mk = async () => { const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" }); const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
      await p.exposeFunction("__toast", t => (p.__toasts = [...(p.__toasts || []), t])); return p; };
    const ready = p => p.waitForFunction(() => typeof renderTracker === "function" && window.Portal);
    const hook = p => p.evaluate(() => { const t = window.toast; window.toast = m => { window.__toast(String(m)); return t(m); }; });
    const lastToast = async p => { await p.waitForTimeout(150); return (p.__toasts || []).slice(-1)[0] || ""; };
    const toastSince = async (p, n) => { await p.waitForTimeout(150); return (p.__toasts || []).slice(n).join(" | "); };
    const signUp = async (p, name, email) => {
      await p.goto(URL); await ready(p); await p.click("#ruHomeSignIn"); await p.waitForSelector("#gate.open");
      await p.click("text=New here? Create an account");
      await p.fill("#gName", name); await p.fill("#gEmail", email); await p.fill("#gPass", "password123");
      await p.click("#gateForm button[type=submit]");
    };
    /* main (2026-12-01): a player's character reaches the DM once it joins the campaign party */
    const joinParty = (p, id) => p.evaluate(async id => {
      for (let i = 0; i < 50; i++) { const c = PCS.roster.find(x => x.id === id || x.name === id); if (c && (Portal.inParty(c.id) || await Portal.changeParty(c, true))) return true; await new Promise(r => setTimeout(r, 200)); }
      return false;
    }, id);
    const shared = p => p.evaluate(async () => { const me = await (await fetch("/api/me")).json(); return (await (await fetch(`/api/campaigns/${me.campaigns[0].id}/shared`)).json()).journal?.data || null; });
    const tracker = () => dm.evaluate(() => Store.list().find(c => (c.party || []).some(p => p.name === "Pia Wren"))?.id);
    /* set the rules as the DM does (the Sources tab form), then wait for the server and the player's browser */
    const setRules = async (want, mark) => {
      await dm.bringToFront(); await dm.goto(URL + "#tracker"); await ready(dm);
      await dm.evaluate(id => { activeId = id; subTab = "sources"; renderTracker(); }, await tracker());
      await dm.check(`#campaignGestalt input[name=gmode][value=${want.mode}]`);
      for (const v of ["restrained", "balanced", "heroic"]) { const sel = `#campaignGestalt input[name=gvariant][value=${v}]`; if ((want.variants || ["restrained", "balanced", "heroic"]).includes(v)) await dm.check(sel); else await dm.uncheck(sel); }
      for (const [k, n] of [["approval", "gapproval"], ["gritty", "ggritty"]]) { if (want[k]) await dm.check(`#campaignGestalt input[name=${n}]`); else await dm.uncheck(`#campaignGestalt input[name=${n}]`); }
      await dm.click("#campaignGestalt button[type=submit]");
      await until(dm, async () => /gestaltRules/.test(JSON.stringify(await (await fetch("/api/me/docs")).json())), null, 20000);
      const exp = { mode: want.mode, variants: (want.variants || ["restrained", "balanced", "heroic"]).join(), approval: !!want.approval, gritty: !!want.gritty };
      await until(pl, async e => { const me = await (await fetch("/api/me")).json(); const j = (await (await fetch(`/api/campaigns/${me.campaigns[0].id}/shared`)).json()).journal?.data?.gestaltRules; return !!j && j.mode === e.mode && j.variants.join() === e.variants && j.approval === e.approval && j.gritty === e.gritty; }, exp, 70000).catch(() => console.log("rules not shared in time: " + JSON.stringify(exp)));
    };

    const dm = await mk();
    await signUp(dm, "Kit", "kit@example.com"); await dm.waitForSelector("#dmForm");
    await dm.fill("#dCamp", "Velmor"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
    const code = await dm.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0].code);
    const pl = await mk();
    await signUp(pl, "Pia", "pia@example.com"); await pl.waitForSelector("#jCode");
    await pl.fill("#jCode", code); await pl.fill("#jName", "Pia"); await pl.click("#joinForm button[type=submit]"); await pl.click('#partyPick [data-pick="later"]');
    await pl.waitForFunction(() => Portal.cloud && /Characters saved/.test(document.getElementById("storeBadge").textContent), null, { timeout: 15000 });
    await hook(pl);
    await pl.evaluate(() => { currentPC = pcEnsure(generateCharacter({ seed: "PIA", name: "Pia Wren", ed: "2024", cls: "Rogue" })); keepPC(); });
    await joinParty(pl, "Pia Wren");
    await dm.waitForFunction(() => Store.list().some(c => (c.party || []).some(p => p.name === "Pia Wren")), null, { timeout: 20000 });

    // 10.1/10.3 no rules yet: Standard only. A character is the player's own until it joins the party (owner, 2026-12-02):
    // the Forge form offers Gestalt, it saves (to the player's account, not the party), and joining the party is refused
    await pl.bringToFront(); await pl.goto(URL + "#character"); await ready(pl); await hook(pl);
    check("10.3 Standard only: the Forge form still offers Gestalt, for the player's own characters", await pl.evaluate(() => { pcSelectsRefresh(); return !document.getElementById("pcGestaltWrap").classList.contains("ed-hide") && !document.getElementById("pcGestalt").disabled; }));
    await pl.evaluate(g => { currentPC = g; keepPC(); }, gestalt("g-early"));
    const early = await lastToast(pl);
    check("…a Gestalt character saves, and the player is told the party won't take it", /saved to your characters/.test(early) && /can't join this campaign's party/.test(early) && /doesn't allow Gestalt/.test(early) && await pl.evaluate(() => PCS.roster.some(c => c.id === "g-early")), early);
    const mine = await until(pl, async () => { const me = await (await fetch("/api/me")).json(); const l = await (await fetch(`/api/campaigns/${me.campaigns[0].id}/characters`)).json(); return (l.characters || []).some(x => x.id === "g-early"); }, null, 30000).then(() => true).catch(() => false);
    check("…it's kept on the player's account, outside the party", mine && !(await pl.evaluate(() => Portal.inParty("g-early"))));
    const nJoin = (pl.__toasts || []).length;
    const joined = await pl.evaluate(async () => { const c = PCS.roster.find(x => x.id === "g-early"); for (let i = 0; i < 30; i++) { if (await Portal.changeParty(c, true)) return true; if (Portal.inParty(c.id)) return true; await new Promise(r => setTimeout(r, 300)); if ((window.__lastToast || "").includes("allow")) break; } return false; });
    check("…joining the party is refused, with the reason", !joined && /doesn't allow Gestalt/.test(await toastSince(pl, nJoin)) && !(await pl.evaluate(() => Portal.inParty("g-early"))), await toastSince(pl, nJoin));
    await dm.bringToFront(); await dm.goto(URL + "#party"); await ready(dm);
    check("…and the DM never sees it", await dm.evaluate(async () => { await new Promise(r => setTimeout(r, 1500)); return !document.querySelector('#partyCards [data-open="g-early"]'); }));
    // the DM isn't limited by their own rules: the Forge form offers Gestalt, and their own Gestalt character never waits
    await dm.bringToFront(); await dm.goto(URL + "#character"); await ready(dm);
    check("a DM sees Gestalt in the Forge form under the default rules", await dm.evaluate(() => { pcSelectsRefresh(); return !document.getElementById("pcGestaltWrap").classList.contains("ed-hide"); }));

    // Saving settings on an unlinked Tracker cannot silently look like a shared rules update.
    await dm.goto(URL + "#tracker"); await ready(dm);
    await dm.evaluate(() => {
      const unlinked = blankCampaign("Unlinked Tracker");
      Store.save(unlinked); activeId = unlinked.id; subTab = "sources"; renderTracker();
    });
    const modeMixed = "#campaignGestalt input[name=gmode][value=mixed]";
    const saveRulesButton = "#campaignGestalt button[type=submit]";
    const syncStatus = "#campaignGestalt [data-gestalt-sync]";
    check("an unlinked Tracker warns that only the linked Tracker controls the shared party", /not linked to the active shared party/.test(await dm.textContent("#campaignGestalt")));
    await dm.check(modeMixed); await dm.click(saveRulesButton);
    check("an unlinked save is local only; players still see Standard only", /Saved in this Tracker only/.test(await dm.textContent(syncStatus)) && (await shared(pl))?.gestaltRules?.mode === "standard");

    // A linked save sends rules now, reports a failed write accurately, and can be retried without changing the form again.
    const journalRoute = "**/shared/journal";
    const refuseMixed = r => r.request().method() === "PUT" && r.request().postDataJSON()?.data?.gestaltRules?.mode === "mixed"
      ? r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"Temporarily unavailable"}' })
      : r.continue();
    await dm.route(journalRoute, refuseMixed);
    await dm.evaluate(() => { activeId = Portal.linkedTrackerId(); subTab = "sources"; renderTracker(); });
    await dm.check(modeMixed); await dm.click(saveRulesButton);
    await dm.waitForFunction(() => /not synced/.test(document.querySelector("[data-gestalt-sync]")?.textContent || ""));
    check("a failed linked save is never presented as synced; players retain the last confirmed rules", (await shared(pl))?.gestaltRules?.mode === "standard");
    await dm.unroute(journalRoute, refuseMixed);
    await dm.click(saveRulesButton);
    await dm.waitForFunction(() => /rules synced/.test(document.querySelector("[data-gestalt-sync]")?.textContent || ""));
    check("a linked save reports success only once the server accepts the new rules", (await shared(pl))?.gestaltRules?.mode === "mixed");

    // 10.1/10.2/10.4 the DM allows Standard and Gestalt, Balanced only, approval on
    await setRules({ mode: "mixed", variants: ["balanced"], approval: true }, "j.mode === 'mixed' && j.approval === true");
    const sh = await shared(pl);
    check("10.1 the rules are stored with the campaign and shared with players", sh?.gestaltRules?.mode === "mixed" && sh.gestaltRules.variants.join() === "balanced" && sh.gestaltRules.approval === true, JSON.stringify(sh?.gestaltRules));
    check("10.12 the server logs what changed", (sh?.gestaltLog || []).some(x => /Standard and Gestalt/.test(x.text)) && (sh?.gestaltLog || []).some(x => /approval/.test(x.text)), JSON.stringify(sh?.gestaltLog));
    check("10.2 a player can't change the rules", (await pl.evaluate(async () => { const me = await (await fetch("/api/me")).json(); return (await fetch(`/api/campaigns/${me.campaigns[0].id}/shared/journal`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ data: { name: "x", gestaltRules: { mode: "gestalt" } } }) })).status; })) === 403);
    await pl.bringToFront(); await pl.goto(URL + "#character"); await ready(pl); await hook(pl);
    /* Wait for these exact rules, not just "mixed": the earlier mixed-with-all-variants save also matches that, and
       going to the same address doesn't reload, so the final rules may still be one 4-second pulse away. */
    await pl.waitForFunction(() => { const g = Portal.gestaltRules?.(); return g?.mode === "mixed" && g.approval === true && g.variants?.join() === "balanced"; }, null, { timeout: 40000, polling: 500 });
    await pl.evaluate(() => { pcSelectsRefresh(); });
    check("10.3 the Forge form offers Gestalt now (Heroic is still offered: approval lets the DM decide)", await pl.evaluate(() => !document.getElementById("pcGestaltWrap").classList.contains("ed-hide")));
    await pl.evaluate(g => { currentPC = g; keepPC(); }, gestalt("g-bal"));
    await pl.evaluate(() => { RC.id = "g-bal"; pcShow("sheet"); renderRosterTab(); });
    check("10.8 a new Gestalt character is saved; outside the party nothing waits", await pl.evaluate(() => PCS.roster.some(c => c.id === "g-bal")) && !(await pl.$("#rosterMain [data-gbpending]")));
    check("the Gestalt sheet's + Add to campaign party button joins the party", await (async () => { await pl.click('#rosterMain [data-gbact="joinParty"]'); return pl.waitForFunction(() => Portal.inParty("g-bal"), null, { timeout: 15000 }).then(() => true).catch(() => false); })());
    await pl.evaluate(() => renderRosterTab());
    check("…in the party it waits for the DM's approval, and its sheet says so", /Waiting for your DM's approval/.test(await pl.textContent("#rosterMain [data-gbpending]").catch(() => "")));

    // 10.9/10.10 the DM sees it: the Party card with its ruleset, variant and state, and the Tracker party
    await dm.bringToFront(); await dm.goto(URL + "#party"); await ready(dm);
    await dm.waitForSelector('#partyCards [data-open="g-bal"]', { timeout: 30000 });
    const card = await dm.evaluate(() => document.querySelector('#partyCards [data-open="g-bal"]').closest(".party-card-wrap").textContent.replace(/\s+/g, " "));
    check("10.9 the party card shows Gestalt · Balanced and Waiting for approval", /Gestalt · Balanced/.test(card) && /Waiting for approval/.test(card), card);
    const synced = await dm.waitForFunction(() => Store.list().some(c => (c.party || []).some(p => p.pcId === "g-bal" && /Cleric \/ Paladin \(Gestalt\)/.test(p.cls))), null, { timeout: 30000, polling: 1000 }).then(() => true).catch(() => false);
    check("10.10 the Gestalt character syncs to the DM's Tracker party with its classes", synced, await dm.evaluate(() => JSON.stringify(Store.list().map(c => (c.party || []).map(p => [p.pcId, p.cls])))));
    await dm.click('#partyCards [data-gbapprove-party="g-bal"]');
    check("10.8 the DM approves it", await dm.evaluate(() => Store.list().some(c => (c.gestaltRules?.approved || []).includes("g-bal"))));
    await until(pl, async () => { const me = await (await fetch("/api/me")).json(); return ((await (await fetch(`/api/campaigns/${me.campaigns[0].id}/shared`)).json()).journal?.data?.gestaltRules?.approved || []).includes("g-bal"); }, null, 30000);
    check("10.12 …and the approval is logged with the character's name", ((await shared(pl)).gestaltLog || []).some(x => x.text === "Approved g-bal"), JSON.stringify((await shared(pl)).gestaltLog));

    await dm.evaluate(g => { currentPC = g; keepPC(); }, gestalt("g-dm"));
    await joinParty(dm, "g-dm");
    await dm.goto(URL + "#party"); await ready(dm);
    await dm.waitForSelector('#partyCards [data-open="g-dm"]', { timeout: 30000 }).catch(() => {});
    const dmCard = await dm.evaluate(() => document.querySelector('#partyCards [data-open="g-dm"]')?.closest(".party-card-wrap")?.textContent.replace(/\s+/g, " ") || "");
    check("the DM's own Gestalt character is saved and never shows as waiting", /Gestalt · Balanced/.test(dmCard) && !/Waiting|Outside/.test(dmCard), dmCard);

    // 10.13 Gestalt only, approval off: the Standard character made before keeps saving; a new Standard one is refused
    await setRules({ mode: "gestalt", variants: ["balanced"] }, "j.mode === 'gestalt' && j.approval === false");
    await pl.bringToFront(); await pl.goto(URL + "#character"); await ready(pl); await hook(pl);
    await pl.waitForFunction(() => Portal.gestaltRules?.()?.mode === "gestalt", null, { timeout: 40000, polling: 1000 });
    const pia = await pl.evaluate(async () => { const c = PCS.roster.find(x => x.name === "Pia Wren"); const me = await (await fetch("/api/me")).json(); const r = await fetch(`/api/campaigns/${me.campaigns[0].id}/characters/${c.id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ data: { ...c, notes: "still here" }, force: true }) }); return r.status; });
    check("10.13 the Standard character made before keeps saving", pia === 200, String(pia));
    await pl.evaluate(() => { currentPC = pcEnsure(generateCharacter({ seed: "LATE", name: "Late Standard", ed: "2024", cls: "Fighter" })); keepPC(); });
    check("…a new Standard character saves as the player's own, with a note that the party is Gestalt only", /saved to your characters/.test(await lastToast(pl)) && /Gestalt characters only/.test(await lastToast(pl)), await lastToast(pl));
    check("10.3 the Forge form leaves Gestalt to the player and says the party is Gestalt only", await pl.evaluate(() => { pcSelectsRefresh(); return !document.getElementById("pcGestalt").disabled && /party is for Gestalt characters only/.test(document.getElementById("pcGestaltHint").textContent); }));
    await pl.evaluate(g => { currentPC = g; keepPC(); }, gestalt("g-heroic", "heroic"));
    check("10.4 a variant the DM didn't allow saves as the player's own, with the reason the party won't take it", /saved to your characters/.test(await lastToast(pl)) && /heroic Gestalt variant/.test(await lastToast(pl)), await lastToast(pl));

    // before the campaign's rules arrive after a page load, a Gestalt save isn't refused on the page: the server decides (it checks every save)
    await pl.route("**/shared", r => r.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
    await pl.reload(); await ready(pl); await pl.waitForFunction(() => Portal.cloud && PCS.roster.some(c => c.id === "g-bal"), null, { timeout: 30000 }); await hook(pl);
    const n1 = (pl.__toasts || []).length;
    const unknown = await pl.evaluate(() => Portal.gestaltRules() === null);
    await pl.evaluate(g => { currentPC = g; keepPC(); }, gestalt("g-early2"));
    const onServer = await until(pl, async () => { const me = await (await fetch("/api/me")).json(); const l = await (await fetch(`/api/campaigns/${me.campaigns[0].id}/characters`)).json(); return (l.characters || l).some(x => x.id === "g-early2"); }, null, 30000).catch(() => false);
    check("before the rules arrive, a Gestalt save goes to the server to decide (not refused on the page)", unknown && onServer && !/doesn't allow/.test(await toastSince(pl, n1)), `${unknown} ${onServer} ${await toastSince(pl, n1)}`);
    await pl.unroute("**/shared");

    // 10.11 gritty resting
    await setRules({ mode: "gestalt", variants: ["balanced"], gritty: true }, "j.gritty === true");
    await pl.bringToFront(); await pl.goto(URL + "#character"); await ready(pl);
    await pl.waitForFunction(() => Portal.gestaltRules?.()?.gritty === true, null, { timeout: 40000, polling: 1000 });
    await pl.evaluate(() => { RC.id = "g-bal"; pcShow("sheet"); renderRosterTab(); });
    check("10.11 gritty resting (PDF §13): Short Rest (4 hours), Long Rest (24 hours)", /Short Rest \(4 hours\)/.test(await pl.textContent('#rosterMain [data-gbrest="short"]')) && /Long Rest \(24 hours\)/.test(await pl.textContent('#rosterMain [data-gbrest="long"]')));

    // 4.22 the DM's rulings: added on the Sources tab (Enter adds it), shared, logged, shown on the player's sheet; withdrawn again
    await dm.bringToFront(); await dm.goto(URL + "#tracker"); await ready(dm);
    await dm.evaluate(id => { activeId = id; subTab = "sources"; renderTracker(); }, await tracker());
    await dm.fill("#campaignGestalt input[name=gruling]", "Rage and Hex: no Concentration on Hex while raging <b>ever</b>");
    await dm.press("#campaignGestalt input[name=gruling]", "Enter");
    check("4.22 the DM's ruling is listed on the Sources tab", /Rage and Hex/.test(await dm.textContent("#campaignGestalt [data-gbrulings]")));
    await pl.bringToFront();
    const ruled = await pl.waitForFunction(() => (Portal.gestaltRules?.()?.rulings || []).length === 1, null, { timeout: 70000, polling: 1000 }).then(() => true).catch(() => false);
    await pl.evaluate(() => { RC.id = "g-bal"; pcShow("sheet"); renderRosterTab(); });
    const rtext = await pl.textContent("#rosterMain [data-gbrulings]").catch(() => "");
    check("…the player's Gestalt sheet shows it under Your DM's rulings, as text", ruled && /Your DM's rulings/.test(rtext) && /<b>ever<\/b>/.test(rtext) && await pl.evaluate(() => !document.querySelector("#rosterMain [data-gbrulings] b b")), rtext);
    check("…and the server logged it", ((await shared(pl)).gestaltLog || []).some(x => /^DM ruling: Rage and Hex/.test(x.text)));
    await dm.bringToFront(); await dm.click("#campaignGestalt [data-gbruledel]");
    check("…withdrawing it removes it from the list", await dm.evaluate(() => !document.querySelector("#campaignGestalt [data-gbruling]") && Store.list().every(c => !(c.gestaltRules?.rulings || []).length)));

    // 10.14 the DM's backup carries the rules and their log
    const bk = await dm.evaluate(() => backupData()["dmforge.campaigns.v1"] || "");
    check("10.14 the DM's backup has the campaign's Gestalt rules and their log", /"gestaltRules":\{"mode":"gestalt"/.test(bk) && /gestaltRulesLog/.test(bk));
    // 10.5 standalone: on a device without an account, no limits
    const solo = await mk();
    await solo.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await solo.goto(URL + "#character"); await ready(solo);
    check("10.5 without an account, Gestalt characters are offered with every variant", await solo.evaluate(() => !document.getElementById("pcGestaltWrap").classList.contains("ed-hide") && [...document.querySelectorAll("input[name=pcGestaltVar]")].every(x => !x.disabled)));
  } catch (e) { console.error(e); fails++; }
  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); srv.kill();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Gestalt campaign checks passed");
  process.exit(fails ? 1 : 0);
})();

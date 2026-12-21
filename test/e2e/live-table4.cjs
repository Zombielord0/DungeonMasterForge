// The Live table, stage 4, the fight and handouts on the table. Run with:  npm run test:live4
// The DM hosts Velmor; Pia and Rex join by code and connect. The sight maths are checked first on their own.
// Builds the portal with the stand-in sign-in and starts the local copy on port 8883.
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8883, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
/* a player asks the DM to move a token */
const mv = (p, id, x, y, map) => p.evaluate(([id, x, y, map]) => liveSend("dm", { t: "move", map, id, x, y }), [id, x, y, map]);
/* record what a page is sent: scenes, refusals, pings, map headers and pictures */
const hook = p => p.evaluate(() => { window.nScene = 0; window.nopes = []; window.pings = []; window.maps = []; window.blobs2 = [];
  liveOn("scene", m => { window.scene = m; window.nScene++; }); liveOn("nope", m => nopes.push(m)); liveOn("ping", m => pings.push(m)); liveOn("map", m => maps.push(m)); liveOn("blob", m => blobs2.push(m.id)); });
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-live4.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-live4.js", String(PORT)], { cwd: ROOT });
  await new Promise((res, rej) => { srv.stdout.on("data", d => { if (/running/.test(String(d))) res(); }); srv.on("exit", c => rej(new Error("server exited " + c))); setTimeout(() => rej(new Error("server didn't start")), 20000); });
  const browser = await chromium.launch(), errs = [];
  try {
    const mkCtx = () => browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
    const watch = (p, tag) => p.on("pageerror", e => errs.push(tag + ": " + e.message));
    const ready = p => p.waitForFunction(() => typeof renderTracker === "function" && window.Portal);
    const signUp = async (p, name, email) => {
      await p.goto(URL); await ready(p); await p.click("#ruHomeSignIn"); await p.waitForSelector("#gate.open");
      await p.click("text=New here? Create an account");
      await p.fill("#gName", name); await p.fill("#gEmail", email); await p.fill("#gPass", "password123");
      await p.click("#gateForm button[type=submit]");
    };
    const join = async (name, email, code) => {
      const ctx = await mkCtx(), p = await ctx.newPage(); watch(p, name.toLowerCase());
      await signUp(p, name, email); await p.waitForSelector("#jCode");
      await p.fill("#jCode", code); await p.fill("#jName", name); await p.click("#joinForm button[type=submit]"); await p.click('#partyPick [data-pick="later"]');
      await p.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 });
      const id = await p.evaluate(async () => (await (await fetch("/api/me")).json()).user.id);
      return { p, id };
    };
    const dmCtx = await mkCtx(), dm = await dmCtx.newPage(); watch(dm, "dm");
    await signUp(dm, "Kit", "kit@example.com"); await dm.waitForSelector("#dmForm");
    await dm.fill("#dCamp", "Velmor"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
    const code = await dm.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0].code);
    const { p: pl, id: piaId } = await join("Pia", "pia@example.com", code);
    const { p: rex, id: rexId } = await join("Rex", "rex@example.com", code);
    await dm.waitForTimeout(2000);


    // ---- the DM hosts, with Pia's and Rex's tokens, a goblin in sight, an ogre only the DM can see through an alias, and a fight
    await dm.evaluate(([a, b]) => {
      Portal.ownerOf = id => ({ pcPia: a, pcRex: b })[id] || null;
      const c = Store.get(Portal.linkedTrackerId());
      c.party = [{ id: "pa", name: "Pia", pcId: "pcPia" }, { id: "pr", name: "Rex", pcId: "pcRex" }]; Store.save(c); renderCampList();
      location.hash = "map"; $("#mapSeed").value = "LIV4"; renderMap(); selectMapCampaign(c.id); mapMode("run");
      tokAdd("Pia", "pc", null, { partyId: "pa" }); tokAdd("Rex", "pc", null, { partyId: "pr" });
      const d = currentMap, pia = HOST.tokens.find(t => t.name === "Pia");
      tokAdd("Goblin", "foe", null, { foeId: "g1", encounterId: "enc4" }); tokAdd("Ogre", "foe", null, { foeId: "o1", encounterId: "enc4", alias: "Big shape" });
      HOST.fog.fill(0); tokChanged();
      c.encounters = [{ id: "enc4", name: "Ambush", status: "Active", startedAt: Date.now(), round: 2, turn: "pa", pcInit: { pa: 15, pr: 12 }, level: 3,
        enemies: [{ id: "g1", name: "Goblin", stat: "Goblin", cr: 0.25, ac: 15, hp: 7, max: 7, init: 10 }, { id: "o1", name: "Ogre", stat: "Ogre", cr: 2, ac: 11, hp: 59, max: 59, init: 8, note: "secret weakness" }] }];
      Store.save(c);
    }, [piaId, rexId]);
    // ---- the Run screen's setup list (before going live)
    await dm.waitForTimeout(500);
    const su = await dm.evaluate(() => ({ tools: !$("#fogTools").disabled, txt: $("#runSetup").textContent, vis: !$("#liveBox").hidden }));
    check("run screen: the reveal tools work before going live", su.tools === true, JSON.stringify(su));
    check("run screen: the list says nothing is revealed yet and offers fixes", /Nothing revealed/.test(su.txt) && /Reveal all/.test(su.txt) && /Reveal the entrance/.test(su.txt) && /Fight running/.test(su.txt), su.txt);
    await dm.click('[data-run-fix="entrance"]'); await dm.waitForTimeout(300);
    const e1 = await dm.evaluate(() => $("#runSetup").textContent);
    check("run screen: Reveal the entrance shows part of the map", /Revealed: \d+%/.test(e1) && !/Revealed: 100%/.test(e1), e1);
    await dm.click('[data-run-fix="all"]'); await dm.waitForTimeout(300);
    check("run screen: Reveal all makes it 100% and ticks the step", await dm.evaluate(() => /✓ Revealed: 100%/.test($("#runSetup").textContent)));
    check("run screen: a running fight is listed", await dm.evaluate(() => /Fight running: round 2/.test($("#runSetup").textContent)));
    await dm.click("#liveGo");
    await dm.waitForFunction(() => LIVE.role === "dm" && !$("#liveEnd").hidden, null, { timeout: 10000 }).catch(() => { });
    await hook(pl); await hook(rex);
    const jr = await Promise.all([pl.evaluate(() => liveJoin()), rex.evaluate(() => liveJoin())]);
    await pl.waitForFunction(() => window.nScene > 0, null, { timeout: 20000 }).catch(() => { });
    await rex.waitForFunction(() => window.nScene > 0, null, { timeout: 20000 }).catch(() => { });
    check("set-up: both players join the DM's table", jr[0] === true && jr[1] === true, JSON.stringify(jr));
    await dm.waitForTimeout(1200);

    // ---- the turn order
    const f = await pl.evaluate(() => ({ fight: window.scene.fight, turnTok: window.scene.tokens.filter(t => t.turn).map(t => t.name), json: JSON.stringify(window.scene) }));
    check("fight: the player is sent the round and a row for every creature", f.fight && f.fight.round === 2 && f.fight.rows.length === 4, JSON.stringify(f.fight));
    check("fight: whose turn it is is marked in the order and on the token", f.fight.rows.filter(r => r.cur).length === 1 && f.fight.rows.find(r => r.cur).n === "Pia" && f.turnTok.join() === "Pia", JSON.stringify([f.fight, f.turnTok]));
    check("fight: a foe in sight shows its token's name; the aliased one shows only the alias", f.fight.rows.some(r => r.n === "Goblin") && f.fight.rows.some(r => r.n === "Big shape") && !f.json.includes("Ogre") && !f.json.includes("secret weakness"), JSON.stringify(f.fight));
    // the Ogre leaves the table (hidden token): its row leaves the player's turn order (owner, 2026-12-17)
    await dm.evaluate(() => { const o = HOST.tokens.find(t => t.name === "Ogre"); o.hidden = true; tokChanged(); });
    await dm.waitForTimeout(1200);
    const f2 = await pl.evaluate(() => ({ rows: window.scene.fight.rows, json: JSON.stringify(window.scene) }));
    check("fight: a foe the player can't see is left out of the turn order, and never named", f2.rows.length === 3 && !f2.rows.some(r => r.u || r.n === "Unseen creature") && !f2.json.includes("Ogre") && !f2.json.includes("Big shape"), JSON.stringify(f2.rows));
    // a hidden hero's row goes only to its own player
    await dm.evaluate(() => { const r = HOST.tokens.find(t => t.name === "Rex"); r.hidden = true; tokChanged(); });
    await dm.waitForTimeout(1200);
    const hr = await Promise.all([pl.evaluate(() => window.scene.fight.rows.map(r => r.n)), rex.evaluate(() => window.scene.fight.rows.map(r => r.n))]);
    check("fight: a hidden hero's row goes only to its own player", !hr[0].includes("Rex") && hr[1].includes("Rex"), JSON.stringify(hr));
    await dm.evaluate(() => { HOST.tokens.find(t => t.name === "Rex").hidden = false; tokChanged(); });
    // the player's page draws it as text
    const ui = await pl.evaluate(() => { const b = document.getElementById("liveTurns"); return { shown: !b.hidden, text: b.textContent, kids: b.children.length, cur: b.querySelector(".cur") && b.querySelector(".cur").textContent }; });
    check("fight: the player's page lists the order as text with the current turn marked", ui.shown && /Round 2/.test(ui.text) && ui.cur === "Pia", JSON.stringify(ui));
    // a hostile scene is cleaned
    const bad = await pl.evaluate(() => liveFightClean({ round: "x", rows: [{ n: "<img src=x onerror=1>", c: Array(20).fill("a".repeat(99)), cur: 1, s: "Dead" }, null, 5] }));
    check("fight: a malformed fight is cleaned (round, state, conditions)", bad && bad.round === 0 && bad.rows.length === 1 && bad.rows[0].s === "" && bad.rows[0].c.length === 6 && bad.rows[0].c[0].length <= 24 && bad.rows[0].cur === false, JSON.stringify(bad));
    // the fight ends: the strip goes
    await dm.evaluate(() => { const c = Store.get(Portal.linkedTrackerId()); c.encounters[0].status = "Done"; Store.save(c); liveRefresh(); });
    await dm.waitForTimeout(1500);
    const gone = await pl.evaluate(() => ({ f: window.scene.fight, hidden: document.getElementById("liveTurns").hidden, t: window.scene.tokens.some(t => t.turn) }));
    check("fight: when the fight ends the order and the ring go", !gone.f && gone.hidden && !gone.t, JSON.stringify(gone));

    // ---- handouts (the pop-up shows on the table screen, so both players open it)
    for (const p of [pl, rex]) { await p.evaluate(() => { location.hash = "live"; }); await p.waitForFunction(() => document.querySelector("#view-live.active"), null, { timeout: 5000 }).catch(() => { }); }
    await dm.evaluate(() => { const cv = document.createElement("canvas"); cv.width = 300; cv.height = 200; const g = cv.getContext("2d"); g.fillStyle = "#c33"; g.fillRect(0, 0, 300, 200); handoutShow(cv); });
    await pl.waitForFunction(() => window.scene && window.scene.handout && window.blobs2.some(i => String(i).startsWith("handout:")), null, { timeout: 15000 }).catch(() => { });
    await pl.waitForTimeout(500);
    const h1 = await pl.evaluate(() => ({ h: window.scene.handout, blobs: window.blobs2.filter(i => String(i).startsWith("handout:")), shown: !document.getElementById("liveHandout").hidden, w: document.getElementById("liveHandoutCv").width }));
    check("handout: the DM's handout reaches the player and pops up over the table", h1.h && h1.shown && h1.w === h1.h.w && h1.blobs.length >= 1, JSON.stringify(h1));
    const hx = await rex.evaluate(() => !document.getElementById("liveHandout").hidden);
    check("handout: every player gets it", hx === true);
    await pl.click("#liveHandoutClose");
    check("handout: a player can close it; it stays closed on the next scene", await pl.evaluate(() => document.getElementById("liveHandout").hidden));
    await dm.evaluate(() => { tokChanged(); liveRefresh(); }); await dm.waitForTimeout(1200);
    check("handout: still closed after another scene", await pl.evaluate(() => document.getElementById("liveHandout").hidden));
    check("handout: a malformed handout is refused", await pl.evaluate(() => liveHandoutClean({ id: "x".repeat(40), w: 5, h: 5 }) === null && liveHandoutClean({ id: "h1", w: 1.5, h: 5 }) === null && liveHandoutClean({ id: "h1", w: 9000, h: 5 }) === null));
    await dm.evaluate(() => { HOST.show = "map"; handoutUI(); hostSend(); });
    await dm.waitForTimeout(1200);
    check("handout: back to the map takes it away", await pl.evaluate(() => !window.scene.handout && document.getElementById("liveHandout").hidden));
    await dm.evaluate(() => { const cv = document.createElement("canvas"); cv.width = 100; cv.height = 100; handoutShow(cv); });
    await pl.waitForFunction(() => !document.getElementById("liveHandout").hidden, null, { timeout: 15000 }).catch(() => { });
    check("handout: a new handout opens again after one was closed", await pl.evaluate(() => !document.getElementById("liveHandout").hidden));

    // ---- the fight beside the map
    const dock = await dm.evaluate(() => {
      location.hash = "map"; mapMode("run");
      const c = Store.get(Portal.linkedTrackerId());
      c.encounters.push({ id: "enc5", name: "Dock", status: "Active", startedAt: Date.now(), round: 1, turn: "pa", pcInit: { pa: 15, pr: 12 }, level: 3, enemies: [{ id: "g5", name: "Goblin", stat: "Goblin", cr: 0.25, ac: 15, hp: 7, max: 7, init: 10 }] });
      Store.save(c); activeId = c.id; fightOpen("enc5");
      const w = $("#fightWin").getBoundingClientRect(), m = $("#mapWrap").getBoundingClientRect();
      return { docked: document.documentElement.classList.contains("fight-docked"), winLeft: w.left, winW: w.width, vw: innerWidth, mapRight: m.right, mapW: m.width };
    });
    check("fight beside the map: on a wide screen the fight takes the right side and the map stays visible", dock.docked && dock.winLeft > dock.vw * 0.4 && dock.mapW > 200 && dock.mapRight <= dock.winLeft + 2, JSON.stringify(dock));
    check("fight beside the map: closing the Run screen lets go of the dock", await dm.evaluate(() => { mapMode("build"); const a = !document.documentElement.classList.contains("fight-docked") && $("#fightWin").getBoundingClientRect().width >= innerWidth - 2; mapMode("run"); return a && document.documentElement.classList.contains("fight-docked"); }));
    await dm.evaluate(() => fightMinimize(true));
    check("fight beside the map: minimizing gives the screen back", await dm.evaluate(() => !document.documentElement.classList.contains("fight-docked")));
    await dm.setViewportSize({ width: 900, height: 800 }); await dm.evaluate(() => fightMinimize(false)); await dm.waitForTimeout(300);
    check("fight beside the map: on a narrow screen it stays full screen", await dm.evaluate(() => !document.documentElement.classList.contains("fight-docked") && $("#fightWin").getBoundingClientRect().width >= innerWidth - 2));
    check("no page errors", errs.length === 0, errs.join(" | "));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} FAILED` : "\nAll live table stage 4 checks passed"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

// The DM's Campaign Tracker, World, NPCs, custom items and My monsters saved to their account. Run with:  npm run test:sync
// Builds the portal with the stand-in sign-in and starts the local copy (app + API + in-memory database) on port 8896.
// Two browsers stand in for two devices of the same DM.
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8896, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-sync.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-sync.js", String(PORT)], { cwd: ROOT });
  await new Promise((res, rej) => { srv.stdout.on("data", d => { if (/running/.test(String(d))) res(); }); srv.on("exit", c => rej(new Error("server exited " + c))); setTimeout(() => rej(new Error("server didn't start")), 20000); });
  const browser = await chromium.launch(), errs = [];
  try {
    const mk = async tag => { const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" }); const p = await ctx.newPage(); p.on("pageerror", e => errs.push(tag + ": " + e.message)); return p; };
    const ready = p => p.waitForFunction(() => typeof Cloud !== "undefined" && typeof renderTracker === "function");
    const saved = p => p.waitForFunction(() => Cloud.on && !Cloud.offline && !Object.keys(Cloud.meta.dirty).length && !Object.values(Cloud.busy).some(Boolean), null, { timeout: 15000 });
    const signUp = async (p, name, email) => {
      await p.goto(URL); await ready(p); await p.click("#ruHomeSignIn"); await p.waitForSelector("#gate.open");
      await p.click("text=New here? Create an account");
      await p.fill("#gName", name); await p.fill("#gEmail", email); await p.fill("#gPass", "password123");
      await p.click("#gateForm button[type=submit]");
    };
    const signIn = async (p, email) => {
      await p.goto(URL); await ready(p); await p.click("#ruHomeSignIn"); await p.waitForSelector("#gate.open");
      await p.fill("#gEmail", email); await p.fill("#gPass", "password123"); await p.click("#gateForm button[type=submit]");
    };
    const notNow = async p => { await p.waitForSelector("#gLater"); await p.click("#gLater"); };
    const docs = p => p.evaluate(async () => (await (await fetch("/api/me/docs")).json()));
    const camps = p => p.evaluate(() => Store.list().map(c => c.name).sort());

    // 1. A browser with work made without an account
    const A = await mk("A");
    await A.goto(URL); await ready(A);
    await A.evaluate(() => {
      const c = blankCampaign("Home Game"); c.npcs = [{ id: "n1", name: "Sera" }]; Store.save(c);
      W.loaded || worldLoad(); W.places.push({ id: "wp-home", name: "Millbrook", type: "village", parent: null, desc: "" }); worldSave();
      npcLooseSave([{ id: "nl-tom", lib: "nl-tom", name: "Old Tom" }]);
      MB.lib.push({ ...mbBlank(), id: "mm-gloom", name: "Gloom Hound" }); mbSaveLib();
    });
    await A.waitForTimeout(900);

    // 2. the DM signs up there and adds it to the account
    await signUp(A, "Kit", "kit@example.com"); await notNow(A);
    await A.waitForSelector("#modal.open", { timeout: 10000 }).catch(() => {});
    const offer = await A.textContent("#modalMsg").catch(() => "");
    await A.setViewportSize({width:320,height:480});
    check("the real browser-work prompt uses a readable action row at 320px", await A.locator("#modalYes").evaluate(btn=>{
      const r=document.createRange();r.selectNodeContents(btn);
      const row=btn.parentElement, b=btn.getBoundingClientRect(), f=row.getBoundingClientRect();
      return btn.classList.contains("primary")&&r.getClientRects().length===1&&b.height>=44&&b.right<=f.right&&f.right<=innerWidth
        &&getComputedStyle(row).backgroundImage==="none"&&getComputedStyle(row).backgroundColor==="rgba(0, 0, 0, 0)";
    }));
    await A.setViewportSize({width:1280,height:900});
    check("signing in offers to add this browser's work to the account", /1 Tracker campaign, 1 World place, 1 NPC, 1 custom item and monster/.test(offer), offer);
    await A.click("#modalYes");
    await saved(A);
    let d = await docs(A);
    const ids = d.docs.map(x => x.id).sort();
    check("the account now has the campaign, World, NPCs and monsters", ids.some(i => i.startsWith("c-")) && ["mymonsters", "npclib", "world"].every(i => ids.includes(i)), ids.join(", "));
    check("the badge says it's saved to the account", /Saved to your account/.test(await A.textContent("#storeBadge")), await A.textContent("#storeBadge"));
    check("the browser's own copy is set aside for signing out", await A.evaluate(() => !!localStorage.getItem("dmforge.stash.v1")));

    // 3. edits go to the account
    await A.evaluate(() => { const c = Store.list()[0]; c.name = "Home Game: Act II"; Store.save(c); wpNew({ name: "Ravenhold", type: "town" }); worldSave(); });
    await A.waitForTimeout(800); await saved(A);
    d = await docs(A);
    check("a rename reaches the account", d.docs.some(x => x.data && x.data.name === "Home Game: Act II"));
    check("a new World place reaches the account", (d.docs.find(x => x.id === "world").data.places || []).some(p => p.name === "Ravenhold"));

    // 4. a second device sees it all, and isn't asked about its own (empty) browser
    const B = await mk("B");
    await signIn(B, "kit@example.com"); await notNow(B); await saved(B);
    check("device B has the DM's Tracker campaign", (await camps(B)).includes("Home Game: Act II"), (await camps(B)).join(", "));
    check("device B has the World places, NPCs and monsters", await B.evaluate(() => { worldLoad(); return W.places.length === 2 && npcLoose().some(n => n.name === "Old Tom") && MB.lib.some(m => m.name === "Gloom Hound"); }));
    check("device B isn't offered to add an empty browser", await B.locator("#modal.open").count() === 0);

    // 5. both devices change the same campaign: the second one is asked
    const cid = await B.evaluate(() => Store.list()[0].id);
    await B.evaluate(id => { const c = Store.get(id); c.notes = "from B"; Store.save(c); }, cid);
    await B.waitForTimeout(800); await saved(B);
    await A.evaluate(id => { const c = Store.get(id); c.notes = "from A"; Store.save(c); }, cid);
    const conflict = A.locator("#modal.open #modalTitle").filter({hasText:"changed on another device"});
    await conflict.waitFor({timeout:20000});
    check("the second device is asked which version to keep", await conflict.isVisible());
    await A.click("#modalYes"); await saved(A);
    d = await docs(A);
    check("'Keep this device's' saves A's version", d.docs.find(x => x.id === cid).data.notes === "from A");

    // 6. both devices add a World place at once: both are kept
    await A.evaluate(() => { wpNew({ name: "Alpha Keep", type: "castle" }); worldSave(); });
    await B.evaluate(() => { worldLoad(); wpNew({ name: "Beta Fen", type: "wilderness" }); worldSave(); });
    await A.waitForTimeout(800); await saved(A); await saved(B);
    d = await docs(A);
    const names = (d.docs.find(x => x.id === "world").data.places || []).map(p => p.name);
    check("places added on two devices at once are both kept", names.includes("Alpha Keep") && names.includes("Beta Fen"), names.join(", "));

    // A deletion and an unrelated edit from a stale device must both arrive.
    // Use the same four cloud document shapes (including custom item object and arrays).
    await A.evaluate(() => {
      for (const [id, def] of Object.entries(CLOUD_LISTS)) {
        const here = Cloud.local(id);
        const record = (key,name) => id === "items" ? {...ciRecord({...ciNew(),n:name}),id:key} :
          id === "mymonsters" ? {...mbBlank(),id:key,name} : id === "world"
            ? {id:key,name,type:"town",parent:null,desc:""} : {id:key,lib:key,name,role:"Scout"};
        Cloud.setLocal(id, def.make([...def.items(here), record("qa-delete","Delete"), record("qa-edit","Edit")], here));
        Cloud.touch(id);
      }
    });
    await saved(A);
    await B.reload(); await ready(B); await saved(B);
    await A.evaluate(() => {
      for (const [id, def] of Object.entries(CLOUD_LISTS)) {
        const here = Cloud.local(id);
        Cloud.setLocal(id, def.make(def.items(here).filter(x => x.id !== "qa-delete"), here));
        Cloud.touch(id);
      }
    });
    await saved(A);
    await B.evaluate(() => {
      for (const [id, def] of Object.entries(CLOUD_LISTS)) {
        const here = Cloud.local(id);
        Cloud.setLocal(id, def.make(def.items(here).map(x => x.id === "qa-edit" ? {...x,[id === "items" ? "n" : "name"]:"Edited on B"} : x), here));
        Cloud.touch(id);
      }
    });
    await saved(B);
    d = await docs(B);
    for (const id of ["world","npclib","items","mymonsters"]) {
      const data = d.docs.find(x => x.id === id).data;
      const entries = data.places || data.list || data;
      check(`stale browser preserves both the ${id} deletion and independent edit`, !entries.some(x => x.id === "qa-delete") && entries.some(x => x.id === "qa-edit" && (x.n || x.name) === "Edited on B"));
    }

    // 7. a campaign deleted on B disappears from A on its next visit
    await B.evaluate(() => { const c = blankCampaign("Scratch"); Store.save(c); });
    await B.waitForTimeout(800); await saved(B);
    await A.reload(); await ready(A); await saved(A);
    check("A picks up B's new campaign after a reload", (await camps(A)).includes("Scratch"), (await camps(A)).join(", "));
    await B.evaluate(() => Store.remove(Store.list().find(c => c.name === "Scratch").id)); await B.waitForTimeout(500);
    await A.reload(); await ready(A); await saved(A);
    check("a campaign deleted on B is gone from A", !(await camps(A)).includes("Scratch"), (await camps(A)).join(", "));

    // 8. The connection drops. Pin a real stale revision after the list tests
    // above reload B; do not depend on its campaign revision from step 5.
    await B.route("**/api/me/docs**", r => r.abort());
    const beforeOffline = "A saved while B was offline";
    const pinned = await A.evaluate(async ({id, notes}) => {
      const {docs} = await (await fetch("/api/me/docs")).json();
      const row = docs.find(d => d.id === id);
      const reply = await fetch("/api/me/docs/" + id, {
        method:"PUT", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({data:{...row.data,notes},baseVersion:row.version}),
      });
      return reply.status;
    }, {id:cid, notes:beforeOffline});
    check("A's later version is confirmed before B edits offline", pinned === 200 &&
      (await docs(A)).docs.find(x=>x.id===cid)?.data.notes===beforeOffline, String(pinned));
    await B.evaluate(() => { const c = Store.list().find(c => c.name === "Home Game: Act II"); c.quests = [{ id: "q1", name: "Find the bell", status: "Active" }]; Store.save(c); });
    await B.waitForTimeout(3500);
    check("offline: the change is kept on the device", await B.evaluate(() => Object.keys(Cloud.meta.dirty).length === 1));
    await B.reload(); await ready(B); await B.waitForTimeout(1500);
    check("offline reload: the Tracker still opens with the change", await B.evaluate(() => (Store.list().find(c => c.name === "Home Game: Act II").quests || []).length === 1));
    check("offline reload: the badge says it will upload", /will upload/.test(await B.textContent("#storeBadge")), await B.textContent("#storeBadge"));
    await B.unroute("**/api/me/docs**");
    await B.reload(); await ready(B); await saved(B);
    d = await docs(B);
    // B's cached revision is older than the account's, so its edit is kept as a copy.
    const copy = d.docs.find(x => x.data && x.data.name === "Home Game: Act II (copy from this device)");
    check("back online: a change made on an out-of-date copy uploads as a copy", !!copy && (copy.data.quests || []).length === 1, d.docs.map(x => x.data && x.data.name).join(", "));
    check("…and the other device's version is left as it was", d.docs.find(x => x.id === cid).data.notes === beforeOffline && !(d.docs.find(x => x.id === cid).data.quests || []).length);
    // an up-to-date device offline: its change simply uploads
    await B.route("**/api/me/docs**", r => r.abort());
    await B.evaluate(id => { const c = Store.get(id); c.loot = [{ id: "l1", name: "Silver bell" }]; Store.save(c); }, cid);
    await B.waitForTimeout(3500); await B.unroute("**/api/me/docs**");
    await B.reload(); await ready(B); await saved(B);
    d = await docs(B);
    check("back online: a change made offline on an up-to-date copy uploads", (d.docs.find(x => x.id === cid).data.loot || []).length === 1);

    // 8b. an edit made while an upload is still on its way isn't marked as sent when that upload finishes
    await B.route("**/api/me/docs/**", async r => { if (r.request().method() === "PUT") await new Promise(res => setTimeout(res, 2000)); r.continue().catch(() => { }); });
    await B.evaluate(id => { const c = Store.get(id); c.notes = "first edit"; Store.save(c); }, cid);
    await B.waitForFunction(id => Cloud.busy[id], cid, { timeout: 8000 }); // the first upload is on its way (held for 2 s)
    await B.evaluate(id => { const c = Store.get(id); c.notes = "second edit"; Store.save(c);
      window.__snaps = []; const orig = Cloud.saveMeta; Cloud.saveMeta = function () { if (!this.busy[id]) window.__snaps.push(!!this.meta.dirty[id]); return orig.call(this); }; }, cid);
    await B.waitForFunction(() => window.__snaps.length > 0, null, { timeout: 8000 });
    check("an edit made during an upload stays marked as unsent after that upload finishes", await B.evaluate(() => window.__snaps[0] === true), JSON.stringify(await B.evaluate(() => window.__snaps)));
    await B.unroute("**/api/me/docs/**"); await saved(B);
    d = await docs(B);
    check("…and then reaches the account", d.docs.find(x => x.id === cid).data.notes === "second edit");

    // 9. signing out puts the browser's own work back
    await A.click("#acctBtn"); await A.click('#gate [data-g="out"]'); await A.waitForTimeout(1500); await ready(A);
    check("signed out: the browser's own campaign is back as it was", JSON.stringify(await camps(A)) === JSON.stringify(["Home Game"]), (await camps(A)).join(", "));
    check("signed out: the account's places aren't left in this browser", await A.evaluate(() => { worldLoad(); return W.places.map(p => p.name).join() === "Millbrook"; }));
    check("signed out: nothing set aside or waiting", await A.evaluate(() => !localStorage.getItem("dmforge.stash.v1") && !localStorage.getItem("dmforge.sync.v1")));

    // 10. a player account keeps its browser as it is
    const kitCamp = await B.evaluate(async () => (await (await fetch("/api/campaigns", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Velmor" }) })).json()));
    const P = await mk("P");
    await P.goto(URL); await ready(P); await P.evaluate(() => Store.save(blankCampaign("Ava's notes"))); await P.waitForTimeout(800);
    await signUp(P, "Ava", "ava@example.com");
    await P.waitForSelector("#jCode"); await P.fill("#jCode", kitCamp.code); await P.fill("#jName", "Ava"); await P.click("#joinForm button[type=submit]"); await P.click('#partyPick [data-pick="later"]');
    await P.waitForSelector("#gate:not(.open)", { state: "attached" }); await P.waitForTimeout(1500);
    check("a player isn't asked to upload a Tracker", await P.locator("#modal.open").count() === 0 || !/browser's work/.test(await P.textContent("#modalTitle")));
    check("a player's account keeps no Tracker", (await docs(P)).docs.length === 0);
    check("nobody else can read the DM's data", !(await docs(P)).docs.some(x => x.data && x.data.name === "Home Game: Act II"));
    // 11. A player can create privately and send just one independent copy to a different campaign.
    const newCamp = await B.evaluate(async () => (await (await fetch("/api/campaigns", { method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name:"Moon Keep"}) })).json()));
    await P.click("#acctBtn");
    await P.click('#gate [data-g="private"]');
    await P.waitForFunction(() => Portal.privateMode() && location.hash === "#roster");
    const draft = name => P.evaluate(name => {
      currentPC=pcEnsure(generateCharacter({seed:name,ed:"2024",race:"Human",sub:"none",level:1,cls:"Fighter",subclass:"none",bg:"Sage",name}));
      currentPC.name=name; renderPC();
    },name);
    await draft("Private Lantern");
    check("drafts do not have a party-code action", await P.locator("[data-private-share]").count() === 0);
    await P.click('[data-draft="keep"]');
    await P.waitForFunction(() => Portal.flushForReload());
    await draft("Private Shield");
    await P.click('[data-draft="keep"]');
    await P.waitForFunction(() => Portal.flushForReload());
    const privateDocs = page => page.evaluate(async () => (await (await fetch("/api/me/docs?scope=private-characters")).json()).docs);
    const beforePrivate = await privateDocs(P);
    check("both sheets are saved privately without enabling a party", beforePrivate.length===2 && (await docs(P)).docs.length===0);
    await P.reload(); await ready(P);
    await P.waitForFunction(() => window.Portal?.privateMode?.() && PCS.roster.length===2);
    await P.locator("#rosterList [data-rc]").filter({hasText:"Private Lantern"}).click();
    await P.click("[data-private-share]");
    await P.fill("#privateJoinCode","BAD-CODE"); await P.fill("#privateJoinName","Ava");
    await P.click('#privateJoin button[type="submit"]');
    await P.waitForFunction(() => /No campaign/.test(document.querySelector("#privateJoin .gate-err")?.textContent));
    await P.fill("#privateJoinCode",newCamp.code);
    await P.click('#privateJoin button[type="submit"]');
    await P.waitForFunction(() => !document.querySelector("#gate")?.classList.contains("open"));
    const partyDocs = page => page.evaluate(async id => (await (await fetch("/api/campaigns/"+id+"/characters")).json()).characters,newCamp.id);
    const party=await partyDocs(B);
    check("the DM sees only the single selected party copy", party.length===1 && party[0].data.name==="Private Lantern" && party[0].inParty);
    check("the share keeps both originals intact and the player in private mode", (await privateDocs(P)).length===2 && await P.evaluate(() => Portal.privateMode()));
    check("campaign copy uses a different id from its private original", party[0].id!==beforePrivate.find(d=>d.data.name==="Private Lantern").data.id);
    // 12. Separate signed-in browsers edit the same private sheet.
    const Q = await mk("Q");
    await signIn(Q, "ava@example.com");
    await Q.waitForFunction(() => window.Portal?.cloud && Portal.campName()==="Velmor");
    await Q.click("#acctBtn"); await Q.click('#gate [data-g="private"]');
    await Q.waitForFunction(() => Portal.privateMode() && PCS.roster.length===2);
    const originalId = beforePrivate.find(d=>d.data.name==="Private Lantern").data.id;
    const setPrivateName = (page, name) => page.evaluate(({ id, name }) => {
      const c = PCS.roster.find(c => c.id === id);
      c.name = name; pcPersist();
      return document.querySelector("#storeBadge").textContent;
    }, {id:originalId, name});
    const pendingBadge = await setPrivateName(Q, "Lantern from the first browser");
    check("private edits show pending before the account confirms", /pending/.test(pendingBadge));
    const firstSaved = await Q.evaluate(() => Portal.flushForReload());
    check("private save announces account confirmation time", firstSaved && /Private save.*[0-9]/.test(await Q.textContent("#storeBadge"))
      && (await privateDocs(Q)).some(d=>d.data.id===originalId && d.data.name==="Lantern from the first browser"));
    await setPrivateName(P, "Lantern from the second browser");
    await P.evaluate(() => Portal.flushForReload());
    await P.locator("#gate.open [data-pcr=copy]").waitFor();
    check("the second browser is offered recovery rather than overwriting the account", (await privateDocs(P)).find(d=>d.data.id===originalId).data.name==="Lantern from the first browser");
    await P.click("#gate [data-pcr=later]");
    P.once("dialog", dialog => dialog.accept()); // beforeunload warns until the recovery is resolved
    await P.reload(); await ready(P);
    await P.locator("#gate.open [data-pcr=copy]").waitFor();
    check("reload keeps the unsaved private version available", await P.evaluate(id => PCS.roster.find(c=>c.id===id)?.name === "Lantern from the second browser", originalId));
    await P.click("#gate [data-pcr=copy]");
    await P.locator("#gate:not(.open)").waitFor({state:"attached"});
    const recovered = await privateDocs(P);
    check("save as copy keeps both private versions", recovered.find(d=>d.data.id===originalId)?.data.name==="Lantern from the first browser" && recovered.some(d=>d.data.id!==originalId&&d.data.name==="Lantern from the second browser") && recovered.length===3);
    await setPrivateName(Q, "Lantern newest account version"); await Q.evaluate(() => Portal.flushForReload());
    await setPrivateName(P, "Lantern edits to discard");
    await P.evaluate(() => Portal.flushForReload());
    await P.locator("#gate.open [data-pcr=account]").waitFor();
    await P.click("#gate [data-pcr=account]"); await P.locator("#gate:not(.open)").waitFor({state:"attached"});
    check("load account version clears stale edits and returns to a working save path", await P.evaluate(id => PCS.roster.find(c=>c.id===id)?.name === "Lantern newest account version", originalId) && await P.evaluate(() => Portal.flushForReload()));
    await P.click("#acctBtn");
    await P.locator('#gate [data-sw]').filter({hasText:"Moon Keep"}).click();
    await P.waitForFunction(() => window.Portal?.cloud && Portal.campName()==="Moon Keep" && PCS.roster.some(c=>c.name==="Private Lantern"));
    check("switching into the campaign shows the shared copy, not the other private sheet",
      await P.evaluate(() => !Portal.privateMode() && PCS.roster.length===1 && PCS.roster[0].name==="Private Lantern"));

    // 13. Home's campaign switch cannot race an in-flight Tracker save.
    await B.reload(); await ready(B);
    await B.waitForFunction(() => window.Portal?.cloud && Portal.campName() === "Velmor" && !!Store.get(Portal.linkedTrackerId()));
    const pendingId = await B.evaluate(() => Portal.linkedTrackerId());
    let release, entered;
    const hold = new Promise(r => { release = r; }), sawUpload = new Promise(r => { entered = r; });
    const upload = "**/api/me/docs/" + pendingId;
    await B.route(upload, async route => { entered(); await hold; await route.continue(); });
    await B.evaluate(() => {
      const c = Store.get(Portal.linkedTrackerId()); c.notes = "Flushed before Home campaign switch"; Store.save(c);
    });
    await B.locator("#homeMain .home-sw summary").click();
    await B.locator("#homeMain .home-mi").filter({hasText:"Moon Keep"}).click();
    await Promise.race([sawUpload, new Promise((_, reject) => setTimeout(() => reject(Error("Home did not start the pending Tracker upload")), 8000))]);
    check("Home waits for the Tracker upload before switching", await B.evaluate(() => Portal.campName()==="Velmor" && document.readyState==="complete"));
    release();
    await B.waitForFunction(() => window.Portal?.cloud && Portal.campName()==="Moon Keep" && !!Store.get(Portal.linkedTrackerId()));
    check("Tracker notes survive the Home campaign switch", (await docs(B)).docs.find(d=>d.id===pendingId)?.data.notes==="Flushed before Home campaign switch");
    await B.unroute(upload);

    const blockedId = await B.evaluate(() => Portal.linkedTrackerId());
    const blocked = "**/api/me/docs/" + blockedId;
    await B.route(blocked, route => route.fulfill({status:503,json:{error:"Test network save refused"}}));
    await B.evaluate(() => {
      const c = Store.get(Portal.linkedTrackerId()); c.notes = "Keep my pending notes"; Store.save(c);
    });
    await B.click("#acctBtn");
    await B.locator('#gate [data-sw]').filter({hasText:"Velmor"}).click();
    await B.waitForFunction(() => document.body.textContent.includes("Save your changes before switching campaigns."));
    check("Account switch stays put on network failure and preserves pending notes", await B.evaluate(id => Portal.campName()==="Moon Keep" && Store.get(id).notes==="Keep my pending notes", blockedId));
    await B.unroute(blocked);
    await B.evaluate(() => Cloud.flushForReload());


  } finally {
    check("no page errors", errs.length === 0, errs.join(" | "));
    await browser.close(); srv.kill();
  }
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll account sync checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

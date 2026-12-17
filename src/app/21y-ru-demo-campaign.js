/* All demo records are prefixed and held in a tab's disposable memory store. */
function ruDemoSeed() {
  const c = { ...blankCampaign("Lanternwatch · Demo"), ...campaignRulesFromDefaults({ edition:"2024", mode:"mixed", variant:"" }) };
  c.id = "c-ru-demo-lanternwatch";
  c.notes = "Demo only. Explore the flooded vault and recover its lantern before dawn.";
  c.chapters = [{ id:"ch-demo-vault", title:"A light under the flood", note:"Open Dungeon Map for the Lanternwatch Vault.", done:false }];
  c.maps = [{ id:"m-demo-vault", saved:Date.now(), name:"Lanternwatch Vault", seed:"lanternwatch-demo",
    theme:"crypt", style:"parchment", size:"medium", rooms:8, level:1, party:2 }];
  c.quests = [{ id:"q-demo-lantern", title:"Recover the silver lantern", status:"Active", giver:"Keeper Iona", notes:"Search the flooded vault before dawn." }];
  const normal = pcEnsure(generateCharacter({seed:"lanternwatch-scout",ed:"2024",race:"Human",sub:"none",level:1,cls:"Fighter",subclass:"none",bg:"Soldier",name:"Iona Ashbridge"}));
  normal.id = "pc-demo-iona";
  const dual = {
    id:"pc-demo-rowan", name:"Rowan Reed", ed:"2024", ruleset:"gestalt", rulesVersion:GP.GESTALT_RULES_VERSION,
    gestaltVariant:"balanced", characterLevel:1, race:"Dwarf", bg:"Soldier", align:"True neutral",
    classTracks:[{id:"A",classes:[{classId:"Fighter",level:1}]},{id:"B",classes:[{classId:"Cleric",level:1}]}],
    gestaltOptions:{allowMulticlassing:false,abilityScoreMethod:"point-buy-32",startingEquipmentTrack:"A"},
    gestaltBuild:{abilities:{method:"point-buy-32",base:{str:15,dex:11,con:14,int:8,wis:15,cha:9},bonus:{str:1,dex:0,con:0,int:0,wis:2,cha:0}},
      saves:["str","wis"],skills:["Athletics","Perception","Insight"],hp:{method:"fixed"}},
  };
  const issue = GP.gestaltRecordError(dual);
  if (issue) throw new Error("Invalid demo Gestalt record: " + issue);
  c.party = [normal,dual].map(pc => ({id:"p-"+pc.id,pcId:pc.id,name:pc.name,cls:classLine(pc),level:1,notes:"Demo character"}));
  PCS.roster = [normal, dual]; PCS.cur = null; pcWriteLocal(); renderRoster();
  Store.save(c); activeId = c.id;
  if (location.hash === "#tracker") renderTracker();
  const demo = document.createElement("aside");
  demo.className = "card";
  demo.dataset.ruDemo = "";
  demo.style.cssText = "margin:12px max(12px,2vw);overflow-wrap:break-word"; /* break-word, not anywhere: buttons keep whole words */
  demo.innerHTML = `<strong>Lanternwatch demo</strong><p class="hint">Only this tab has these records. Close or reload it to discard your changes.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap">
      <a class="btn sm" href="#tracker">Campaign</a><a class="btn sm" href="#roster">Two demo sheets</a>
      <button class="btn sm" type="button" data-ru-demo-map>Open demo dungeon</button>
      <a class="btn sm" href="/">Exit demo</a>
    </div>
    <details style="margin-top:6px"><summary>Pending approval example</summary>
      <p class="hint">This local example shows the review interaction without sending or changing a real request.</p>
      <p data-ru-demo-status role="status">Pending: Ember Lantern · Wondrous item · submitted by Rowan Reed</p>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button class="btn sm" type="button" data-ru-demo-approval="Approved">Approve demo request</button>
        <button class="btn sm" type="button" data-ru-demo-approval="Declined">Decline demo request</button>
      </div>
    </details>`;
  document.querySelector("main").prepend(demo);
  demo.addEventListener("click", e => {
    if (e.target.closest("[data-ru-demo-map]")) {
      const map = Store.get(c.id)?.maps?.find(m => m.id === "m-demo-vault");
      if (map) mapOpenSaved(map, c.id);
      else toast("The demo map was removed. Reload the demo tab to start over.");
    }
    const action = e.target.closest("[data-ru-demo-approval]");
    if (action) {
      demo.querySelector("[data-ru-demo-status]").textContent = action.dataset.ruDemoApproval + ": Ember Lantern (demo only)";
      demo.querySelectorAll("[data-ru-demo-approval]").forEach(b => { b.disabled = true; });
    }
  });
}
if (window.ruDemoActive) {
  // Wait for local startup so the sample doesn't race Store's initial load.
  addEventListener("load", () => {
    try {
      ruDemoSeed();
      const account = document.getElementById("acctBtn");
      if (account) { account.hidden = true; account.remove(); }
    } catch (e) { console.error(e); toast("Couldn't start the disposable demo. No campaign was shared."); }
  }, { once:true });
}

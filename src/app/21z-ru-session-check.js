/* Read-only table preflight. Use the linked Tracker for signed-in DMs and the
   open Tracker for local play; don't borrow another campaign's status. */
function ruSessionCheckHTML(c) {
  const ed = normalizeSourceRules(c.sourceRules)?.edition;
  const g = CharacterProgression.normalizeGestaltRules(c.gestaltRules);
  const linkedMap = curCampForMap()?.id === c.id;
  const displays = [...(window.ruPresentationDisplays?.() || [])].filter(([kind, s]) =>
    s?.ready && !s.win?.closed && (kind === "fight" ? s.source.cid === c.id : kind === "dungeon" ? linkedMap && ruDungeonDisplayLive() : false));
  const tv = linkedMap && hostLive();
  const liveN = typeof LIVE !== "undefined" && LIVE.role === "dm" && linkedMap ? [...LIVE.peers.values()].filter(p => p && p.state === "open").length : -1;
  const e = curCamp()?.id === c.id && FIGHT.eid ? findEnc(c, FIGHT.eid) : null;
  const fields = [
    ["Campaign", c.name],
    ["Ruleset", ed === "2014" ? "2014 (original 5e)" : ed === "2024" ? "2024 (revised 5e)" : "Open selection"],
    ["Gestalt", g.mode === "gestalt" ? "Gestalt only" : g.mode === "mixed" ? "Standard and Gestalt" : "Standard only"],
    ["Player display", [tv && "Dungeon TV", liveN >= 0 && `Live table (${liveN} player${liveN === 1 ? "" : "s"} connected)`, ...displays.map(([kind]) => kind === "fight" ? "Turn order" : "Dungeon")].filter(Boolean).join(", ") || "No display detected for this campaign"],
    ["Active fight", e ? e.name || e.title || "Encounter in progress" : "No fight open"],
  ];
  return `<dl style="margin:8px 0">${fields.map(([key, value]) => `<div class="row" style="gap:8px;align-items:start;overflow-wrap:anywhere"><dt><b>${esc(key)}</b></dt><dd style="margin:0">${esc(value)}</dd></div>`).join("")}</dl>`;
}
function ruSessionCampaign() {
  if (window.Portal?.signedIn()) return Portal.isDM() ? Store.get(Portal.linkedTrackerId?.()) : null;
  return curCamp();
}
function ruPlayFeaturesMenu() {
  const canPreflight = window.Portal?.signedIn() ? Portal.isDM() : localStorage.getItem("dmforge.offline") === "1";
  const canDemo = ruDemoAllowed() && !window.ruDemoActive;
  let drawer = document.querySelector("#ruPlayFeatureDrawer");
  if (!drawer && (canPreflight || canDemo)) {
    drawer = document.createElement("div"); drawer.id = "ruPlayFeatureDrawer";
    drawer.style.cssText = "display:flex;gap:4px;flex-wrap:wrap;padding:0 12px;flex:0 0 auto";
    document.querySelector("#fside nav").before(drawer);
  }
  const menu = document.querySelector("#ruTopnav .ru-drop:first-of-type .ru-menu");
  for (const host of [menu, drawer].filter(Boolean)) {
    for (const [key, label, visible] of [["check", "DM session check", canPreflight], ["demo", "Open disposable demo", canDemo]]) {
      let button = host.querySelector(`[data-ru-play-feature="${key}"]`);
      if (!button && visible) {
        button = document.createElement("button"); button.type = "button"; button.className = "btn sm";
        button.style.minHeight = "44px"; button.dataset.ruPlayFeature = key; button.textContent = label;
        if (key === "check") button.setAttribute("aria-haspopup", "dialog");
        host.append(button);
      }
      if (button) button.hidden = !visible;
    }
  }
}
function ruSessionCheckUpdate(dialog) {
  const out = dialog.querySelector("[data-ru-session-check-body]");
  const c = ruSessionCampaign();
  const next = c ? ruSessionCheckHTML(c) : '<p class="hint">Open or link a Tracker campaign first. Then check the rules, display and fight here before play.</p>';
  if (out.dataset.contents !== next) { out.dataset.contents = next; out.innerHTML = next; }
}
document.addEventListener("click", e => {
  const button = e.target.closest("[data-ru-play-feature]");
  if (!button) return;
  if (button.dataset.ruPlayFeature === "demo") {
    if (ruDemoAllowed() && !window.ruDemoActive) window.open("/?demo=1#tracker", "_blank", "noopener");
    return;
  }
  const signed = window.Portal?.signedIn();
  if (signed && !Portal.isDM()) return;
  if (!signed && localStorage.getItem("dmforge.offline") !== "1") return;
  button.closest(".ru-drop")?.removeAttribute("open");
  if (button.closest("#fside")) sideClose();
  let dialog = document.querySelector("[data-ru-session-check]");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.dataset.ruSessionCheck = "";
    dialog.className = "card";
    dialog.setAttribute("aria-labelledby", "ruSessionCheckTitle");
    dialog.style.cssText = "margin:auto;width:min(95vw,420px);max-height:85dvh;overflow:auto";
    dialog.innerHTML = '<h2 id="ruSessionCheckTitle">DM session check</h2><div data-ru-session-check-body></div><form method="dialog"><button class="btn" type="submit" autofocus>Close</button></form>';
    document.body.append(dialog);
  }
  ruSessionCheckUpdate(dialog);
  if (!dialog.open) {
    const focus = button.closest(".ru-drop")?.querySelector("summary") || document.getElementById("ruMobileMenu");
    dialog.addEventListener("close", () => focus?.focus({preventScroll:true}), { once:true });
    dialog.showModal();
  }
});
window.setInterval(() => {
  const dialog = document.querySelector("[data-ru-session-check][open]");
  if (dialog && !document.hidden) ruSessionCheckUpdate(dialog);
}, 1000);

/* Share the welcome layout and art for both Home states. Signed-in
   visitors get campaign controls without replacing the role and tool cards. */
const HOME_SHORTCUTS = [
  ["forge", "Forge a new hero"], ["items", "Items"], ["journal", "Journal"], ["feats", "Feats"],
  ["map", "Dungeon Map"], ["monsters", "Monsters"], ["npc", "NPCs"], ["world", "World"],
  ["generate", "Generate an adventure"],
];
const homeCan = v => !window.Portal?.views || Portal.views.includes(v);

function renderHome() {
  const host = $("#homeMain"); if (!host) return;
  const info = window.Portal?.homeInfo ? Portal.homeInfo() : null, camp = info && info.camp;
  const player = !!camp && camp.role === "player";
  host.hidden = !info;
  $("#ruGuestHome").hidden = !!info;
  if (!info) { host.replaceChildren(); return; }
  const guest = $("#ruGuestHome");
  const shortcuts = HOME_SHORTCUTS.filter(([v]) => v === "forge" || homeCan(v))
    .map(([v,label]) => `<button type="button" class="btn" data-home-go="${v}">${esc(label)}</button>`).join("");
  const others = info.campaigns;
  const bar = `<div class="home-cur"><small>${camp ? "Current campaign" : info.privateMode ? "Private characters" : "No campaign open"}</small>
         <b>${camp ? esc(camp.name) : info.privateMode ? "Your own characters" : "Not in a campaign yet"}</b>
         <em>${camp ? (player ? "You are a player" : "You are the Dungeon Master") : "Join one with a code, or weave your own"}</em></div>
       ${others.length > (camp ? 1 : 0) ? `<details class="home-sw"><summary class="btn">⇄ Switch campaign ▾</summary><div class="home-menu" role="list">${others.map(c =>
         `<button type="button" role="listitem" class="home-mi${camp && c.id === camp.id ? " on" : ""}" data-home-camp="${esc(c.id)}"${camp && c.id === camp.id ? ` aria-current="true"` : ""}>${camp && c.id === camp.id ? "✔ " : ""}${esc(c.name)} <i>${c.role === "dm" ? "DM" : "Player" + (c.displayName ? " · " + esc(c.displayName) : "")}</i></button>`).join("")}</div></details>` : ""}
       <button class="btn primary" type="button" data-home-act="new">✦ Weave new destinies</button>`;
  host.innerHTML = `<div class="ru-signed-home">
    <div class="ru-hero ru-signed-hero"></div>
    <div class="ru-features" aria-label="Explore the toolkit"></div>
    <div class="ru-home-campaign">
      <div class="home-camp">${bar}</div>
      <div class="home-foot">
        <button class="linkish" type="button" data-home-act="join">Join a campaign with a code</button>
        <button class="linkish" type="button" data-home-act="out">Sign out</button>
      </div>
      <details class="home-shortcuts">
        <summary>More tools</summary>
        <div class="home-shortcut-grid">${shortcuts}</div>
      </details>
    </div>
  </div>`;

  // The signed-out markup is the source for arrangement, wordmark, icons and labels.
  // Account buttons use the same structure/classes but route through signed-in permissions.
  const card = (source, role = false) => {
    const view = source.getAttribute("href").slice(1), button = document.createElement("button");
    button.type = "button";
    button.className = source.className;
    button.dataset.homeGo = view;
    if (source.dataset.trackerSection) button.dataset.trackerSection = source.dataset.trackerSection;
    button.replaceChildren(...Array.from(source.childNodes, child => child.cloneNode(true)));
    if (view === "tracker" && !homeCan(view)) {
      button.dataset.homeOff = "1";
      button.title = "Weave new destinies to run a campaign of your own";
    }
    if (role && camp && view === (player ? "roster" : "tracker")) button.dataset.homeCurrentRole = "true";
    return button;
  };
  const hero = guest.querySelector(".ru-hero").cloneNode(true);
  const welcome = hero.querySelector("#ruWelcome");
  welcome.removeAttribute("id");
  welcome.textContent = info.name ? `Welcome back, ${info.name}` : "Well met, adventurer!";
  hero.querySelector(".ru-home-access").remove();
  const roles = hero.querySelector(".ru-roles");
  roles.replaceChildren(...Array.from(roles.querySelectorAll("a"), a => card(a, true)));
  host.querySelector(".ru-signed-hero").replaceChildren(...hero.childNodes);
  host.querySelector(".ru-features").replaceChildren(...Array.from(guest.querySelectorAll(".ru-feature"), a => card(a)));

}

$("#homeMain").addEventListener("click", e => {
  const t = e.target.closest("[data-home-go],[data-home-act],[data-home-camp]"); if (!t) return;
  if (t.dataset.homeCamp) { Portal.switchCampaign(t.dataset.homeCamp); return; }
  const act = t.dataset.homeAct;
  if (act === "new" || t.dataset.homeOff) { window.Portal ? Portal.newCampaign() : null; return; }
  if (act === "join") { Portal.joinCampaign(); return; }
  if (act === "out") { Portal.signOut(); return; }
  const v = t.dataset.homeGo; if (!v) return;
  if (v === "tracker" && t.dataset.trackerSection) { sideGo(v, t.dataset.trackerSection); return; }
  if (v === "forge") forgeOpen();
  const want = v === "forge" ? "roster" : v;
  if (location.hash.slice(1) === want) route(); else location.hash = want;
});
/* the switch menu closes when you click elsewhere */
document.addEventListener("click", e => { const d = $(".home-sw[open]"); if (d && !d.contains(e.target)) d.open = false; });
/* route() runs before this file at start-up (14-boot.js): draw the page now if it's open */
window.homeReady = true;
if ($("#view-home").classList.contains("active")) renderHome();

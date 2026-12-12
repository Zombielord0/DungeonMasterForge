/* 22-home.js: the signed-in view of the Home landing page. Signed-out visitors see the artwork in index.html.
   Signed in, it shows the open campaign (switch it, or weave a new one) and two panels of buttons into the tabs:
   Dungeon Master and Player use the same illustrated surfaces as the guest landing page.
   Everybody sees both; a player's DM buttons wait for a campaign of their own. */
const HOME_DM = [
  ["tracker", "Campaign Tracker"], ["map", "Dungeon Map"], ["monsters", "Monsters"],
  ["npc", "NPCs"], ["world", "World"], ["generate", "Generate an adventure"],
];
const HOME_PC = [
  ["roster", "My Characters"], ["forge", "Forge a new hero"], ["spells", "Spells"],
  ["items", "Items"], ["journal", "Journal"], ["feats", "Feats"],
];
const homeCan = v => !window.Portal?.views || Portal.views.includes(v);

function renderHome() {
  const host = $("#homeMain"); if (!host) return;
  const info = window.Portal?.homeInfo ? Portal.homeInfo() : null, camp = info && info.camp;
  const player = !!camp && camp.role === "player";
  host.hidden = !info;
  $("#ruGuestHome").hidden = !!info;
  if (!info) { host.replaceChildren(); return; }
  // Use the build's fingerprinted artwork from the guest view in both states.
  const guestArt = $("#ruGuestHome .ru-hero-art img").getAttribute("src");
  const dmIcon = $('#ruGuestHome a[href="#tracker"] img').getAttribute("src");
  const pcIcon = $('#ruGuestHome a[href="#roster"] img').getAttribute("src");
  const tiles = (list, dim) => list.filter(([v]) => v !== "journal" || (window.Portal?.views && Portal.views.includes("journal")))
    .map(([v, label], i) => {
      const off = dim || (v !== "forge" && !homeCan(v));
      return `<button type="button" class="ru-ornate home-tile${i === 0 && !off ? " go ru-primary" : ""}${off ? " off" : ""}" data-home-go="${v}" data-view="${v === "forge" ? "roster" : v}"${off ? ` data-home-off="1" title="Weave new destinies to run a campaign of your own"` : ""}><span class="ru-signed-icon" aria-hidden="true"></span><strong>${esc(label)}</strong></button>`;
    }).join("");
  const dmOff = HOME_DM.every(([v]) => !homeCan(v)); /* a player in a campaign: the DM tools are for a campaign of their own */
  const dmPanel = `<section class="home-path ru-ornate${camp && !player ? " mine" : ""}" aria-labelledby="homeDmH">
      <h2 id="homeDmH"><img class="ru-home-role-icon" src="${esc(dmIcon)}" alt=""> Dungeon Master${camp && !player ? ` <span class="home-tag">Your role</span>` : ""}</h2>
      <p>${dmOff ? "Weave new destinies to run a campaign of your own" : "Run the game for your players"}</p>
      <div class="home-tiles">${tiles(HOME_DM, dmOff)}</div></section>`;
  const pcPanel = `<section class="home-path ru-ornate${player ? " mine" : ""}" aria-labelledby="homePcH">
      <h2 id="homePcH"><img class="ru-home-role-icon" src="${esc(pcIcon)}" alt=""> Player${player ? ` <span class="home-tag">Your role</span>` : ""}</h2>
      <p>Build and play your heroes</p>
      <div class="home-tiles">${tiles(HOME_PC, false)}</div></section>`;
  const others = info.campaigns;
  const bar = `<div class="home-cur"><small>${camp ? "Current campaign" : info.privateMode ? "Private characters" : "No campaign open"}</small>
         <b>${camp ? esc(camp.name) : info.privateMode ? "Your own characters" : "Not in a campaign yet"}</b>
         <em>${camp ? (player ? "You are a player" : "You are the Dungeon Master") : "Join one with a code, or weave your own"}</em></div>
       ${others.length > (camp ? 1 : 0) ? `<details class="home-sw"><summary class="btn">⇄ Switch campaign ▾</summary><div class="home-menu" role="list">${others.map(c =>
         `<button type="button" role="listitem" class="home-mi${camp && c.id === camp.id ? " on" : ""}" data-home-camp="${esc(c.id)}"${camp && c.id === camp.id ? ` aria-current="true"` : ""}>${camp && c.id === camp.id ? "✔ " : ""}${esc(c.name)} <i>${c.role === "dm" ? "DM" : "Player" + (c.displayName ? " · " + esc(c.displayName) : "")}</i></button>`).join("")}</div></details>` : ""}
       <button class="btn primary" type="button" data-home-act="new">✦ Weave new destinies</button>`;
  host.innerHTML = `<div class="home-wrap ru-signed-home">
    <div class="ru-hero ru-signed-hero">
      <div class="ru-hero-art"><img class="home-emblem" src="${esc(guestArt)}" alt="" width="460" height="210"></div>
      <div class="ru-hero-copy">
        <h1>${info.name ? `Welcome back, ${esc(info.name)}` : "Welcome, adventurer"}</h1>
        <div class="ru-rule" aria-hidden="true"><span>◆</span></div>
        <div class="home-camp">${bar}</div>
      </div>
    </div>
    <div class="home-paths">${player ? pcPanel + dmPanel : dmPanel + pcPanel}</div>
    <p class="home-foot"><button class="linkish" type="button" data-home-act="join">Join a campaign with a code</button> · <button class="linkish" type="button" data-home-act="out">Sign out</button></p>
  </div>`;
}

$("#homeMain").addEventListener("click", e => {
  const t = e.target.closest("[data-home-go],[data-home-act],[data-home-camp]"); if (!t) return;
  if (t.dataset.homeCamp) { Portal.switchCampaign(t.dataset.homeCamp); return; }
  const act = t.dataset.homeAct;
  if (act === "new" || t.dataset.homeOff) { window.Portal ? Portal.newCampaign() : null; return; }
  if (act === "join") { Portal.joinCampaign(); return; }
  if (act === "out") { Portal.signOut(); return; }
  const v = t.dataset.homeGo; if (!v) return;
  if (v === "forge") forgeOpen();
  const want = v === "forge" ? "roster" : v;
  if (location.hash.slice(1) === want) route(); else location.hash = want;
});
/* the switch menu closes when you click elsewhere */
document.addEventListener("click", e => { const d = $(".home-sw[open]"); if (d && !d.contains(e.target)) d.open = false; });
/* route() runs before this file at start-up (14-boot.js): draw the page now if it's open */
window.homeReady = true;
if ($("#view-home").classList.contains("active")) renderHome();

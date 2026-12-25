/* 14-boot.js: The collapsible toolbar, routing between tabs (route), and start-up. */

/* ======================= Minimizable toolbar ======================= */
const hdrPhone = matchMedia("(max-width:600px)");
let hdrHold = 0, hdrPinned = false; // hdrPinned: "Show tabs" pressed while the laptop header was shrunk by scrolling; stays full until back at the top // until then, scrolling doesn't move the header (the page shifts when the full header opens)
function hdrSync() {
  const H = document.documentElement, mini = hdrPhone.matches ? !H.classList.contains("hdr-full") : H.classList.contains("hdr-mini") || H.classList.contains("hdr-auto"), btn = document.getElementById("hdrToggle");
  const label = "toolbar"; /* the tabs are in the side menu since 2026-11-24 */
  /* the words sit in their own span so narrow phones can show just the arrow (QA-7); the full label stays for screen readers */
  const words = mini ? `Show ${label}` : `Hide ${label}`, arrow = document.createElement("span"), word = document.createElement("span");
  arrow.textContent = mini ? "▾" : "▴"; word.className = "hdr-word"; word.textContent = " " + words;
  btn.replaceChildren(arrow, word); btn.setAttribute("aria-label", words);
  btn.setAttribute("aria-expanded", String(!mini));
  btn.title = mini ? `Show the ${label}` : "Hide the toolbar to give this tab more room";
}
document.getElementById("hdrToggle").addEventListener("click", () => {
  const H = document.documentElement;
  if (hdrPhone.matches) { hdrHold = performance.now() + 500; H.classList.toggle("hdr-full"); H.classList.remove("hdr-away"); hdrSync(); return; } // phones: just for this visit
  if (H.classList.contains("hdr-auto")) { hdrPinned = true; H.classList.remove("hdr-auto"); document.querySelector("header").style.marginBottom = ""; hdrSync(); } // laptops: open the header shrunk by scrolling (the tabs moved to the side menu on 2026-11-24, so this button only shows on phones)
});
hdrPhone.addEventListener("change", () => { document.documentElement.classList.remove("hdr-away", "hdr-full", "hdr-auto"); document.querySelector("header").style.marginBottom = ""; hdrPinned = false; hdrSync(); }); /* hdr-auto is the laptop's slim header: never on phones */
/* Phones: the header slides away when scrolling down past its height or while typing in a box, and comes back after
   scrolling up 24px or more, or near the top of the page. */
/* Laptops and tablets: the header shrinks to one slim bar (the "Hide tabs" look) after scrolling down, and comes back near the top.
   The gap between 40 and 260 px stops it flicking back and forth as the page shifts. */
function hdrShrink(y) {
  const H = document.documentElement, was = H.classList.contains("hdr-auto");
  if (y < 40) hdrPinned = false;
  const now = !hdrPinned && (y > 260 || (was && y >= 40));
  if (now === was) return;
  /* keep the header's full space while it's slim (that space has scrolled off the top), so nothing below it moves */
  const head = document.querySelector("header"), full = head.getBoundingClientRect().height;
  H.classList.toggle("hdr-auto", now);
  head.style.marginBottom = now ? Math.max(0, full - head.getBoundingClientRect().height) + "px" : "";
  hdrSync();
}
/* --hdr-live: the header's height right now, so sticky side panels sit just under it and fit the screen */
(function hdrMeasure() { const h = document.querySelector("header"); if (!h || !window.ResizeObserver) return; const set = () => document.documentElement.style.setProperty("--hdr-live", Math.round(h.getBoundingClientRect().height) + "px"); new ResizeObserver(set).observe(h); set(); })();
(function hdrAuto() {
  const H = document.documentElement, head = document.querySelector("header");
  let lastY = scrollY, up = 0, typing = false;
  const set = v => H.classList.toggle("hdr-away", v);
  const field = e => e && e.matches && e.matches("input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select") && !e.closest("header, #gate");
  addEventListener("scroll", () => {
    const y = scrollY, d = y - lastY; lastY = y;
    // Home keeps the approved wordmark and artwork alignment. Let its content
    // scroll in short windows without switching to the compact tool header.
    if (H.classList.contains("on-home")) { set(false); return; }
    if (!hdrPhone.matches) { set(false); hdrShrink(y); return; }
    if (performance.now() < hdrHold) return;
    if (!document.getElementById("newsPanel").hidden) { set(false); return; } // What's new opens from the header
    if (typing) { set(true); return; }
    if (y < 80) { up = 0; set(false); return; }
    if (d > 0) { up = 0; if (y > head.offsetHeight) set(true); }
    else if (d < 0) { up -= d; if (up >= 24) set(false); }
  }, { passive: true });
  document.addEventListener("focusin", e => { if (field(e.target)) { typing = true; if (hdrPhone.matches) set(true); } });
  document.addEventListener("focusout", e => { if (field(e.target)) typing = false; });
})();

const mobileMore = $("#mobileMore");
function mobileNavSync(view) {
  const tabs = new Map($$("#fside nav a[data-view]:not([hidden])").map(a => [a.dataset.view, a]));
  const shortcuts = document.body.classList.contains("portal-player")
    ? [["roster", "Sheet"], ["spells", "Spells"], ["journal", "Journal"]]
    : document.body.classList.contains("portal-dm")
      ? [["tracker", "Encounter"], ["party", "Party"], ["compendium", "Compendium"]]
      : [["roster", "Sheet"], ["spells", "Spells"], ["tracker", "Encounter"]];
  const link = (key, label, shortcut = false) => `<a href="#${esc(key)}"${key === view ? ' aria-current="page"' : ""}${shortcut && key === "tracker" ? " data-mobile-encounters" : ""}>${esc(label)}</a>`;
  const available = shortcuts.filter(([key]) => tabs.has(key));
  const quickLinks = $("#mobileNavLinks");
  const focused = quickLinks.contains(document.activeElement) ? document.activeElement.getAttribute("href") : null;
  quickLinks.innerHTML = available.map(([key, label]) => link(key, label, true)).join("");
  if (focused) [...quickLinks.children].find(a => a.getAttribute("href") === focused)?.focus({ preventScroll: true });
  mobileMore.classList.toggle("on", !available.some(([key]) => key === view));
  syncSheetTableNav();
}
mobileMore.addEventListener("click", () => sideOpen(mobileMore)); /* More opens the side menu as a panel (2026-11-24) */
function mobileNavigate(e) {
  const link = e.target.closest("a");
  if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (link.hasAttribute("data-mobile-encounters")) {
    e.preventDefault();
    sideGo("tracker", "encounters");
    return;
  }
  sideClose();
  if (location.hash === link.hash) {
    // Sheet is a play shortcut, even when the Characters gallery shares this URL.
    if (link.hash === "#roster") window.ruRosterBeforeRoute?.();
    window.scrollTo({ top: 0, behavior: "instant" });
  }
}
$("#mobileNavLinks").addEventListener("click", mobileNavigate);

/* ======================= Routing ======================= */
/* phones: with a character open, fold "Your characters" so the sheet comes first (2026-11-24); it's one tap to open */
let rosterFoldedFor = null; /* fold once per character opened, so a later sync or redraw never shuts a list the player opened */
function rosterFoldPhone() { const c = rosterCur(); if (!hdrPhone.matches || !PCS.roster.length || !c || $("#forgeBox").open || CB.on || rosterFoldedFor === c.id) return; rosterFoldedFor = c.id; $("#rosterBox").open = false; }
/* a list the player opens themselves stays open for that character */
$("#rosterBox > summary").addEventListener("click", () => { const c = rosterCur(); if (c) rosterFoldedFor = c.id; });
$("#skipLink").addEventListener("click", () => { const v = $("section.view.active"); if (!v) return; v.tabIndex = -1; v.focus(); v.scrollIntoView({ block: "start" }); });
let rosterAutoForge = false;
$("#forgeBox").addEventListener("click", () => { rosterAutoForge = false; });
$("#forgeBox").addEventListener("input", () => { rosterAutoForge = false; });
function rosterAfterLoad() {
  // The older Character link may have opened Forge while the account's characters were still loading.
  // Close only that automatic opening, never a Forge the player has touched or an active builder.
  if (!rosterAutoForge || !PCS.roster.length) return;
  rosterAutoForge = false;
  if (!CB.on) forgeOpen(false);
}
/* Each tab has its own room of the dungeon behind it (owner, 2026-12-09): the pictures are src/backdrop/room-*.webp, the
   styling picks one from <html data-room>, and the in-art firelight (15-torch.js) follow the "forge-room" event.
   A tab not listed here shows the corridor. */
const ROOM_OF = {
  spells: "library", compendium: "library", feats: "library", homebrew: "library",
  monsters: "beasthall",
  tracker: "warroom", generate: "warroom", "dm-settings": "warroom", party: "armoury", requests: "library", admin: "library",
  roster: "armoury", character: "armoury", items: "armoury",
  npc: "tavern", journal: "journal", whispers: "chat",
  world: "maproom", map: "maproom",
};
function roomSet(v) {
  const room = ROOM_OF[v] || "corridor", h = document.documentElement;
  if (h.dataset.room === room) return;
  h.dataset.room = room;
  window.dispatchEvent(new Event("forge-room"));
}
let encounterShortcutPending = false;
function route() {
  if (location.hash !== "#npc") { NL.selected = ""; NL.generating = false; }
  if (typeof window.ruRosterBeforeRoute === "function") window.ruRosterBeforeRoute(); // internal routes keep the original sheet
  const views = (window.Portal && Portal.views) || ["home", "generate", "npc", "world", "monsters", "character", "roster", "compendium", "spells", "feats", "items", "map", "tracker", "homebrew", "requests", ...(window.Portal?.admin?.() ? ["admin"] : []), ...(!window.Portal?.privateMode?.() ? ["dm-settings"] : [])];
  let v = !window.Portal?.homeGuest?.() && views.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
  /* Characters and My Characters are one tab (#roster) since 2026-11-19; #character (old links, a player's home) opens it with the forge form */
  if (v === "character") {
    v = "roster";
    if (!PCS.roster.length && !currentPC && !$("#forgeBox").open) {
      rosterAutoForge = true;
      forgeOpen();
    }
  }
  if (FIGHT.sheet && v !== "roster") fightClose();
  /* the address says #roster too: refreshes after level-up, dialogs and homebrew changes check location.hash */
  if (v === "roster" && location.hash !== "#roster") history.replaceState(null, "", "#roster");
  const previous = $("section.view.active");
  $$("section.view").forEach(s => s.classList.toggle("active", s.id === "view-" + v));
  if (previous && previous.id !== "view-" + v) {
    window.scrollTo({ top: 0, behavior: "instant" });
    document.documentElement.classList.remove("hdr-away");
  }
  $$("nav a").forEach(a => a.classList.toggle("active", a.dataset.view === v));
  $$("#fside nav a[data-view]").forEach(a => {
    if (a.dataset.view === v && !a.hidden) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (v === "map" && !currentMap) { mapRestoreLast(); renderMap(); }
  if (v === "map") mapEnter(); else mapLeave(); /* Your maps, Build or Run (03e-map-modes.js) */
  if (v === "map") mapPlaceFill();
  if (v !== "dm-settings") $("#dmSettingsMain").replaceChildren();
  if (v === "tracker") renderTracker();
  if (v === "dm-settings") renderDMSettings();
  if (v === "npc") { worldAdopt(); renderNpcLib(); }
  if (v === "world") renderWorld();
  if (v === "compendium") compendiumSearch();
  if (v === "spells") renderSpells();
  if (v === "items") renderItems();
  if (v === "roster") { pcSelectsRefresh(); if (!CB.on) pcShow("sheet"); renderRosterTab(); rosterFoldPhone(); }
  if (typeof fightBarSync === "function") fightBarSync();
  if (v === "homebrew") renderHomebrew();
  if (v === "feats") renderFeats();
  if (v === "party" && window.Portal) Portal.renderParty();
  if (v === "whispers" && window.Portal) Portal.renderWhispers();
  if (v === "journal" && window.Portal) Portal.renderJournal();
  if (v === "requests") renderRequests();
  if (v === "admin") renderAdmin(); /* 23-admin.js */
  if (v === "home" && window.homeReady) renderHome(); /* 22-home.js */
  roomSet(v);
  /* the Home screen stands alone: no side menu or phone bar until someone picks where to start (owner, 2026-12-09) */
  document.documentElement.classList.toggle("on-home", v === "home");
  if (v === "home") {
    document.documentElement.classList.remove("fside-open");
    if (!hdrPhone.matches) hdrShrink(0);
  }
  liveViewRoute(v); /* the players' table, full screen (03h-live-player.js) */
  hdrSync();
  mobileNavSync(v);
  if (window.sideReady) sideSync(v); /* the side menu (21-sidebar.js) starts after the first route() */
  if (encounterShortcutPending) {
    encounterShortcutPending = false;
    if (v === "tracker") {
      const fight = liveFight(curCamp());
      const activeCard = fight && document.getElementById("enc-" + fight.id);
      const encounter = activeCard || $(".ru-enc-work") || $(".ru-encounter-intro");
      if (encounter) {
        encounter.setAttribute("tabindex", "-1");
        encounter.focus({ preventScroll: true });
        if (!activeCard || !fightJump(fight.id)) {
          encounter.scrollIntoView({ block: "start", behavior: "instant" });
        }
      }
    }
  }
}
window.addEventListener("hashchange", route);
let sheetViewportPending = false;
function syncRosterViewport() {
  const main = $("#rosterMain");
  if (!$("#view-roster").classList.contains("active") || main.hidden) {
    sheetViewportPending = false;
    syncSheetTableNav();
    return;
  }
  // The two layouts rebuild the sheet. Wait for the current edit to commit before
  // replacing its control (some inputs, like ability scores, save on change).
  const field = document.activeElement;
  if (main.contains(field) && field.matches('input:not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable="true"]')) {
    sheetViewportPending = true;
    return;
  }
  sheetViewportPending = false;
  renderRosterMain();
}
hdrPhone.addEventListener("change", syncRosterViewport);
$("#rosterMain").addEventListener("focusout", () => {
  if (sheetViewportPending) setTimeout(syncRosterViewport, 0);
});

/* ======================= Boot ======================= */
hbLoadLocal(); // the campaign's homebrew replaces this once signed in
pcRestore();
route();
renderCampList();
Store.init().then(() => { try { worldAdopt(); } catch (e) { console.warn(e); } renderCampList(); pcAdoptRemote(); itemsAdopt(); pcSelectsRefresh(); if (location.hash === "#compendium") compendiumSearch(); if (location.hash === "#tracker") renderTracker(); if (location.hash === "#dm-settings" && !$("#dmSettingsMain #campaignSources")) renderDMSettings(); if (location.hash === "#roster") { rosterAfterLoad(); renderRosterTab(); rosterFoldPhone(); } });

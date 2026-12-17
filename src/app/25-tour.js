/* 25-tour.js: the guided tour for new players (2026-12-14, owner's request).
   Each step opens its tab and spotlights a real control on it (the search box, the Create button...) with a line on how
   to use it. Next / Back / Skip. It starts by itself the first time a signed-in player opens the site, and "? How to use"
   in the header plays it again. Only the tabs this person can open are in it. Skipping or finishing returns to the page
   the person started on. Remembered in dmforge.tour.v1 ("1" = seen); a display choice, so not in backups. */
const TOUR_KEY = "dmforge.tour.v1";
/* view: the tab to open; sels: what to spotlight there (the first one showing); sel: a control in the header */
const TOUR_STEPS = [
  { title: "Welcome to Realms Unbound", text: "This short tour opens each place you will use and shows how it works. Skip it any time and replay it later with “? How to use” at the top of the page." },
  { view: "roster", sels: ["#fside nav"], phoneSels: ["#ruMobileMenu"], title: "The menu", text: "Every tab is in this menu. On a phone, open it with the ☰ button at the top left. We'll visit the main ones now." },
  { view: "roster", sels: ["#ruRosterCreate", "#pcForgeBtn", "#view-roster h2"], title: "Characters", text: "Your adventurers live here. Build a new character with the Forge button; Import brings one in from another app. Open a character to track hit points, roll attacks and cast spells; your DM sees your changes." },
  { view: "spells", sels: ["#spQ"], title: "Spells", text: "Type a spell name in the search box, or tap a level below it to narrow the list. Tap any spell to read its full rules, and use “More filters” to pick by class or school." },
  { view: "compendium", sels: ["#compendiumQuery"], title: "Compendium", text: "The rulebook. Search for a class, species, monster or rule, then use Edition and Type to narrow it down. Pick a result in the list to read it." },
  { view: "items", sels: ["#itQ"], title: "Items", text: "Search weapons, armour, gear and magic items. Open an item to see what it does and what it costs, and use Filters to narrow the list." },
  { view: "feats", sels: ["#ftQ"], title: "Feats", text: "Search feats and read what each needs. Choose a character below to see only the feats they can take." },
  { view: "journal", sels: ["#ruTabSearch-journal", "#journalMain"], title: "Journal", text: "What your DM shares with the party: quests, session recaps and notes. Check here when you forget what happened last session." },
  { view: "whispers", sels: ["#whispersMain"], title: "Chat", text: "Talk to the whole party, or send a private message to your DM. A number appears on the menu when you have something new to read." },
  { sel: "#newsBtn", title: "What's new", text: "The bell lights up when the site gets something new." },
  { sel: "#tourBtn", title: "Need this again?", text: "Press “? How to use” whenever you want to see the tour again." }
];
const TOUR = { i: 0, steps: [], opener: null, home: "", run: 0 };
const tourSeen = () => { try { return localStorage.getItem(TOUR_KEY) === "1"; } catch (e) { return true; } };
const tourMark = () => { try { localStorage.setItem(TOUR_KEY, "1"); } catch (e) { /* private browsing */ } };
/* on the page and reachable: not hidden, and not parked below the end of the page (a collapsed phone panel) */
const tourShowing = el => { if (!el || el.hidden || !el.getClientRects().length) return false; const r = el.getBoundingClientRect(); return r.top + scrollY < document.documentElement.scrollHeight - 4 && r.right > 0 && r.left < innerWidth; };
const tourDrawer = () => typeof sideDrawer === "function" && sideDrawer();
/* can this person open the tab? the side menu shows its link (Portal.views and the players' tabs decide that) */
function tourCan(view) {
  const a = document.querySelector(`#fside nav a[data-view="${view}"]`);
  return !!a && !a.hidden && (!window.sideCan || sideCan(view));
}
function tourBuild() {
  return TOUR_STEPS.filter(s => s.view ? tourCan(s.view) : s.sel ? tourShowing(document.querySelector(s.sel)) : true);
}
function tourTarget(s) {
  if (s.sel) return document.querySelector(s.sel);
  for (const q of (tourDrawer() && s.phoneSels) || s.sels || []) { const el = document.querySelector(q); if (tourShowing(el)) return el; }
  return null;
}
function tourEnd() {
  tourMark(); TOUR.run++;
  document.getElementById("tourLayer")?.remove();
  removeEventListener("keydown", tourKey, true); removeEventListener("resize", tourPlace); removeEventListener("scroll", tourPlace, true);
  /* back to the page the person was on */
  if (TOUR.home && (location.hash.slice(1) || "home") !== TOUR.home) location.hash = TOUR.home;
  const o = TOUR.opener; TOUR.opener = null; if (o && document.contains(o)) o.focus();
}
function tourKey(e) {
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); tourEnd(); }
  else if (e.key === "ArrowRight") { e.preventDefault(); tourGo(1); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); tourGo(-1); }
  else if (e.key === "Tab") { /* keep focus inside the card */
    const f = [...document.querySelectorAll("#tourCard button")]; if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (!document.getElementById("tourCard").contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  }
}
function tourGo(d) {
  const n = TOUR.i + d;
  if (n >= TOUR.steps.length) return tourEnd();
  if (n < 0) return;
  TOUR.i = n; tourRender();
}
function tourPlace() {
  const layer = document.getElementById("tourLayer"); if (!layer) return;
  const s = TOUR.steps[TOUR.i], spot = document.getElementById("tourSpot"), card = document.getElementById("tourCard");
  const el = tourTarget(s), ok = tourShowing(el);
  layer.classList.toggle("nospot", !ok);
  if (!ok) { spot.hidden = true; card.style.left = card.style.top = ""; card.classList.add("tour-center"); return; }
  card.classList.remove("tour-center");
  let r = el.getBoundingClientRect(), pad = 5;
  /* a target below or above the screen (a phone's long page) is scrolled into view first, so the spotlight can be seen */
  if (r.top < 0 || r.bottom > innerHeight) { el.scrollIntoView({ block: "center", behavior: "instant" }); r = el.getBoundingClientRect(); }
  spot.hidden = false;
  Object.assign(spot.style, { top: r.top - pad + "px", left: r.left - pad + "px", width: r.width + pad * 2 + "px", height: Math.min(r.height, innerHeight * .6) + pad * 2 + "px" });
  const cw = Math.min(card.offsetWidth || 340, innerWidth - 16), ch = card.offsetHeight || 200;
  const below = innerHeight - r.bottom - 14, above = r.top - 14, rightRoom = innerWidth - r.right - 16;
  let left, top;
  if (rightRoom >= cw && r.width < innerWidth * .5) { left = r.right + 16; top = r.top + r.height / 2 - ch / 2; }       /* beside a menu item */
  else if (below >= ch + 8) { left = r.left; top = r.bottom + 14; }                                                  /* under a search box */
  else if (above >= ch + 8) { left = r.left; top = r.top - ch - 14; }
  else { left = 8; top = r.top > innerHeight / 2 ? 8 : innerHeight - ch - 8; }                                           /* no room beside it: the far end of the screen, not on top of it */
  left = Math.min(Math.max(8, left), innerWidth - cw - 8); top = Math.min(Math.max(8, top), innerHeight - ch - 8);
  Object.assign(card.style, { left: left + "px", top: top + "px" });
}
/* open the step's tab, wait for it to draw, then place the card (a later Next cancels an earlier wait) */
function tourShow(run) {
  const s = TOUR.steps[TOUR.i];
  let tries = 0;
  const t = setInterval(() => {
    if (run !== TOUR.run) return clearInterval(t);
    const on = !s.view || ($("section.view.active")?.id === "view-" + s.view), el = on && tourTarget(s);
    if ((el && tourShowing(el)) || ++tries > 12) {
      clearInterval(t);
      if (el && tourShowing(el)) el.scrollIntoView({ block: "center", behavior: "instant" });
      tourPlace();
    }
  }, 120);
}
function tourRender() {
  const s = TOUR.steps[TOUR.i], last = TOUR.i === TOUR.steps.length - 1, card = document.getElementById("tourCard");
  const run = ++TOUR.run;
  if (s.view) { if (tourDrawer() && typeof sideClose === "function") sideClose(); if (location.hash.slice(1) !== s.view) location.hash = s.view; }
  card.innerHTML = `<p class="tour-count">${TOUR.i + 1} of ${TOUR.steps.length}</p><h2 id="tourTitle">${esc(s.title)}</h2><p>${esc(s.text)}</p>
    <div class="tour-btns"><button type="button" class="btn sm" data-tour="skip">${last ? "Close" : "Skip tour"}</button><span></span>
    ${TOUR.i ? `<button type="button" class="btn sm" data-tour="back">Back</button>` : ""}<button type="button" class="btn sm primary ru-primary" data-tour="next">${last ? "Done" : "Next"}</button></div>`;
  card.setAttribute("aria-labelledby", "tourTitle");
  tourPlace(); tourShow(run);
  card.querySelector('[data-tour="next"]').focus({ preventScroll: true });
}
function tourStart(opener) {
  if (document.getElementById("tourLayer")) return;
  TOUR.steps = tourBuild(); TOUR.i = 0; TOUR.opener = opener || null; TOUR.home = location.hash.slice(1) || "home";
  if (!TOUR.steps.length) return;
  const layer = document.createElement("div");
  layer.id = "tourLayer";
  layer.innerHTML = `<div id="tourShade"></div><div id="tourSpot" hidden></div><div id="tourCard" role="dialog" aria-modal="true"></div>`;
  document.body.appendChild(layer);
  layer.addEventListener("click", e => {
    const b = e.target.closest("[data-tour]");
    if (b) { const a = b.dataset.tour; if (a === "next") tourGo(1); else if (a === "back") tourGo(-1); else tourEnd(); }
  });
  addEventListener("keydown", tourKey, true); addEventListener("resize", tourPlace); addEventListener("scroll", tourPlace, true);
  tourRender();
}
(function tourBoot() {
  const btn = document.getElementById("tourBtn"); if (!btn) return;
  btn.addEventListener("click", () => tourStart(btn));
  /* first visit: a signed-in player gets the tour by itself, once the menu shows their tabs.
     Automated browsers (the checks sign in as players) don't get it by itself, unless a check asks: window.TOUR_FORCE */
  if (tourSeen() || (navigator.webdriver && !window.TOUR_FORCE)) return;
  let tries = 0;
  const t = setInterval(() => {
    if (tourSeen() || ++tries > 40) return clearInterval(t);
    if (document.body.classList.contains("portal-player") && tourCan("roster")) { clearInterval(t); tourStart(null); }
  }, 500);
})();

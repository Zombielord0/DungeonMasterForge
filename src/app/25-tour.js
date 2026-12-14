/* 25-tour.js: the guided tour for new players (2026-12-14, owner's request).
   A spotlight walks through the side menu one tab at a time (Next / Back / Skip). It starts by itself the first time
   a signed-in player opens the site, and "? How to use" in the header plays it again for anyone. Only the tabs this
   person can open are in it. On phones, where the menu is a drawer, each step is a centred card instead of a spotlight.
   Remembered in dmforge.tour.v1 ("1" = seen); a display choice, so not in backups. */
const TOUR_KEY = "dmforge.tour.v1";
const TOUR_STEPS = [
  { title: "Welcome to Realms Unbound", text: "This quick tour shows where to find things. You can skip it now and replay it any time with “? How to use” at the top of the page." },
  { view: "roster", title: "Characters", text: "Your character sheets. Hit points, attacks, spells, gear and dice rolls all live here, and your DM sees changes as you make them." },
  { view: "spells", title: "Spells", text: "Look up any spell, see which ones you have prepared, and cast them from your sheet." },
  { view: "compendium", title: "Compendium", text: "The rulebook. Search classes, species, backgrounds, monsters and more when you need to check a rule." },
  { view: "items", title: "Items", text: "Weapons, armour, gear and magic items, with their rules and prices." },
  { view: "feats", title: "Feats", text: "Browse every feat and what it needs." },
  { view: "journal", title: "Journal", text: "What your DM shares with the party: session recaps, quests and notes. Check here if you forgot what happened." },
  { view: "whispers", title: "Chat", text: "Message your DM privately, or talk to the whole party." },
  { sel: "#newsBtn", title: "What's new", text: "The bell lights up when the site gets something new." },
  { sel: "#tourBtn", title: "Need this again?", text: "Press “? How to use” whenever you want to see the tour again." }
];
const TOUR = { i: 0, steps: [], opener: null };
const tourSeen = () => { try { return localStorage.getItem(TOUR_KEY) === "1"; } catch (e) { return true; } };
const tourMark = () => { try { localStorage.setItem(TOUR_KEY, "1"); } catch (e) { /* private browsing */ } };
function tourVisible(el) { return !!el && !el.hidden && el.getClientRects().length > 0; }
function tourTarget(s) {
  if (s.sel) { const el = document.querySelector(s.sel); return tourVisible(el) ? el : null; }
  if (!s.view) return null;
  const a = document.querySelector(`#fside nav a[data-view="${s.view}"]`);
  return a && !a.hidden && (!window.sideCan || sideCan(s.view)) ? a : null;
}
/* the steps this person can use: a menu tab they can open, or a header button that is showing */
function tourBuild() {
  return TOUR_STEPS.filter(s => (!s.view && !s.sel) || (s.view && tourTarget(s)) || (s.sel && tourTarget(s)));
}
function tourEnd() {
  tourMark();
  document.getElementById("tourLayer")?.remove();
  removeEventListener("keydown", tourKey, true); removeEventListener("resize", tourPlace);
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
  const drawer = typeof sideDrawer === "function" && sideDrawer();
  const el = s.view && drawer ? null : tourTarget(s);
  layer.classList.toggle("nospot", !el);
  if (!el) { spot.hidden = true; card.style.cssText = ""; card.classList.add("tour-center"); return; }
  card.classList.remove("tour-center");
  const r = el.getBoundingClientRect(), pad = 5;
  spot.hidden = false;
  Object.assign(spot.style, { top: r.top - pad + "px", left: r.left - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
  const cw = Math.min(card.offsetWidth || 320, innerWidth - 16), ch = card.offsetHeight || 200;
  /* beside a left-hand menu item, below a header button */
  let left = r.right + 16, top = r.top + r.height / 2 - ch / 2;
  if (s.sel || left + cw > innerWidth - 8) { left = Math.min(Math.max(8, r.right - cw), innerWidth - cw - 8); top = r.bottom + 14; }
  top = Math.min(Math.max(8, top), innerHeight - ch - 8);
  Object.assign(card.style, { left: left + "px", top: top + "px" });
}
function tourRender() {
  const s = TOUR.steps[TOUR.i], last = TOUR.i === TOUR.steps.length - 1, drawer = typeof sideDrawer === "function" && sideDrawer();
  const card = document.getElementById("tourCard");
  const where = s.view && drawer ? `<p class="tour-where">Open it from the ☰ menu at the top left.</p>` : "";
  card.innerHTML = `<p class="tour-count">${TOUR.i + 1} of ${TOUR.steps.length}</p><h2 id="tourTitle">${esc(s.title)}</h2><p>${esc(s.text)}</p>${where}
    <div class="tour-btns"><button type="button" class="btn sm" data-tour="skip">${last ? "Close" : "Skip tour"}</button><span></span>
    ${TOUR.i ? `<button type="button" class="btn sm" data-tour="back">Back</button>` : ""}<button type="button" class="btn sm primary ru-primary" data-tour="next">${last ? "Done" : "Next"}</button></div>`;
  card.setAttribute("aria-labelledby", "tourTitle");
  tourPlace();
  card.querySelector('[data-tour="next"]').focus();
}
function tourStart(opener) {
  if (document.getElementById("tourLayer")) return;
  TOUR.steps = tourBuild(); TOUR.i = 0; TOUR.opener = opener || null;
  if (!TOUR.steps.length) return;
  const layer = document.createElement("div");
  layer.id = "tourLayer";
  layer.innerHTML = `<div id="tourShade"></div><div id="tourSpot" hidden></div><div id="tourCard" role="dialog" aria-modal="true"></div>`;
  document.body.appendChild(layer);
  layer.addEventListener("click", e => {
    const b = e.target.closest("[data-tour]");
    if (b) { const a = b.dataset.tour; if (a === "next") tourGo(1); else if (a === "back") tourGo(-1); else tourEnd(); }
  });
  addEventListener("keydown", tourKey, true); addEventListener("resize", tourPlace);
  tourRender();
}
(function tourBoot() {
  const btn = document.getElementById("tourBtn"); if (!btn) return;
  btn.addEventListener("click", () => tourStart(btn));
  /* first visit: a signed-in player gets the tour by itself, once the menu shows their tabs */
  /* automated browsers (the checks sign in as players) don't get it by itself, unless a check asks: window.TOUR_FORCE */
  if (tourSeen() || (navigator.webdriver && !window.TOUR_FORCE)) return;
  let tries = 0;
  const t = setInterval(() => {
    if (tourSeen() || ++tries > 40) return clearInterval(t);
    if (document.body.classList.contains("portal-player") && tourTarget({ view: "roster" })) { clearInterval(t); tourStart(null); }
  }, 500);
})();

/* 22-ru-shell.js: the Realms Unbound top bar and Home page (2026-12-09).
   Marks the open tab, hides links to tabs this person can't open (a player's DM tools, the players' tabs offline),
   and closes a drop-down after a choice, on Escape or on a click elsewhere. */
(function () {
  const bar = document.getElementById("ruTopnav"); if (!bar) return;
  const target = a => (a.getAttribute("href") || "").startsWith("#") ? a.getAttribute("href").slice(1) : "";
  /* a tab is open to this person when the side menu shows its link (Portal.views and the players' tabs decide that) */
  const can = v => { if (!v || v === "home") return true; const s = document.querySelector(`#fside nav a[data-view="${v}"]`); return !!s && !s.hidden && sideCan(v); };
  const closeAll = keep => bar.querySelectorAll(".ru-drop[open]").forEach(d => { if (d !== keep) d.removeAttribute("open"); });
  function sync() {
    const v = ($("section.view.active")?.id || "view-home").replace("view-", "");
    for (const a of document.querySelectorAll(".ru-topnav a[href^='#'], #view-home a[href^='#']")) a.hidden = !can(target(a));
    const brand = document.querySelector("header > .ru-brand");
    if (v === "home") brand?.setAttribute("aria-current", "page");
    else brand?.removeAttribute("aria-current");
    bar.querySelectorAll("[data-ru]").forEach(a => a.classList.toggle("active", a.dataset.ru === v));
    bar.querySelectorAll(".ru-drop").forEach(d => d.querySelector("summary").classList.toggle("active", v !== "tracker" && [...d.querySelectorAll(".ru-menu a")].some(a => target(a) === v)));
  }
  addEventListener("hashchange", () => { closeAll(); setTimeout(sync); });
  /* signing in changes which tabs show: watch the side menu's links and the page's role classes */
  new MutationObserver(() => sync()).observe(document.querySelector("#fside nav"), { subtree: true, attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(() => sync()).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  $("#ruGuestHome").addEventListener("click", e => {
    const link = e.target.closest("a[data-tracker-section]");
    if (link && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && can("tracker")) {
      e.preventDefault();
      sideGo("tracker", link.dataset.trackerSection);
    }
  });
  bar.addEventListener("click", e => { if (e.target.closest(".ru-menu a")) closeAll(); });
  document.addEventListener("click", e => { if (!e.target.closest(".ru-drop")) closeAll(); });
  document.addEventListener("keydown", e => { if (e.key !== "Escape") return; const d = bar.querySelector(".ru-drop[open]"); if (d) { d.removeAttribute("open"); d.querySelector("summary").focus(); } });
  bar.addEventListener("toggle", e => { if (e.target.open) closeAll(e.target); }, true);
  sync(); setTimeout(sync);
})();

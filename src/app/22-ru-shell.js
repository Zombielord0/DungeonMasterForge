/* 22-ru-shell.js: the Realms Unbound top bar (2026-12-09): marks the open tab, and closes a drop-down after a choice. */
(function () {
  const bar = document.getElementById("ruTopnav"); if (!bar) return;
  const sync = () => {
    const v = (location.hash.slice(1) === "character" ? "roster" : location.hash.slice(1)) || ($("section.view.active")?.id || "").replace("view-", "") || "home";
    const home = v === "home", camp = v === "tracker";
    bar.querySelectorAll("[data-ru]").forEach(a => a.classList.toggle("active", (a.dataset.ru === "home" && home) || (a.dataset.ru === "tracker" && camp)));
    bar.querySelectorAll(".ru-drop").forEach(d => { d.removeAttribute("open"); d.querySelector("summary").classList.toggle("active", [...d.querySelectorAll(".ru-menu a")].some(a => a.getAttribute("href") === "#" + v) && !home && !camp); });
  };
  addEventListener("hashchange", sync); sync();
  document.addEventListener("click", e => { if (!e.target.closest(".ru-drop")) bar.querySelectorAll(".ru-drop[open]").forEach(d => d.removeAttribute("open")); });
  /* opening one drop-down closes the other */
  bar.addEventListener("toggle", e => { if (e.target.open) bar.querySelectorAll(".ru-drop[open]").forEach(d => { if (d !== e.target) d.removeAttribute("open"); }); }, true);
})();

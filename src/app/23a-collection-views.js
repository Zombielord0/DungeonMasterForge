/* Local presentation preferences. Change the layout in place so filters, focus,
   opened rules, editors and selected records aren't rebuilt when switching. */
(() => {
  const key = "dmforge.collectionViews.v1";
  const controls = [...document.querySelectorAll("[data-ru-view-picker]")];
  const photoState = event => {
    if (event.target.matches?.("img.ru-catalog-photo"))
      event.target.toggleAttribute("data-photo-ready", event.type === "load" && event.target.naturalWidth > 0);
  };
  document.addEventListener("load", photoState, true);
  document.addEventListener("error", photoState, true);
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch { saved = {}; }
  if (typeof saved !== "object" || Array.isArray(saved)) saved = {};
  for (const picker of controls) {
    const host = picker.closest(".view");
    const id = host.id.slice(5), valid = value => value === "grid" || value === "list";
    picker.innerHTML = '<button type="button" class="btn sm" data-view-mode="grid">Grid</button><button type="button" class="btn sm" data-view-mode="list">List</button>';
    const apply = mode => {
      host.dataset.ruCollection = mode;
      for (const button of picker.children)
        button.setAttribute("aria-pressed", String(button.dataset.viewMode === mode));
    };
    apply(valid(saved[id]) ? saved[id] : picker.dataset.ruViewPicker);
    picker.addEventListener("click", event => {
      const mode = event.target.closest("button")?.dataset.viewMode;
      if (!valid(mode)) return;
      saved[id] = mode; apply(mode);
      try { localStorage.setItem(key, JSON.stringify(saved)); } catch { }
    });
  }
})();

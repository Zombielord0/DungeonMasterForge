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

/* Search on collections that do not already have a native text filter. Use
   card labels, not private notes, and never rebuild editors or live records. */
(() => {
  const libraries = {
    map: ["#mapLibGrid", ".map-card:not(.map-card-new)", "h3, p"],
    tracker: ["#campList", "[data-camp]", "b, small"],
    requests: ["#rqMain", ".rq-card", ".rq-head"],
    homebrew: ["#hbSide", "[data-hbsel]", "b, small"],
    party: ["#partyMain", ".party-card-wrap, .party-grid > .party-card", "b, .pc-line"],
    journal: ["#journalMain", ".lore-card, .j-list > li", ":scope > summary, :scope > b"]
  };
  const tokens = value => value.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().trim().split(/\s+/).filter(Boolean);
  for (const bar of document.querySelectorAll("[data-ru-card-search]")) {
    const [rootSelector, cards, captions] = libraries[bar.dataset.ruCardSearch];
    const host = document.querySelector(rootSelector), input = bar.querySelector("input"), result = bar.querySelector("[role=status]");
    if (!host) continue;
    let pending = false;
    const refresh = () => {
      pending = false;
      const query = tokens(input.value);
      let matches = 0;
      for (const card of host.querySelectorAll(cards)) {
        const label = tokens([...card.querySelectorAll(captions)].map(el => el.textContent).join(" ")).join(" ");
        const keep = query.every(word => label.includes(word));
        card.toggleAttribute("data-ru-search-miss", !keep);
        if (keep) matches++;
      }
      const count = query.length ? matches ? `${matches} ${matches === 1 ? "match" : "matches"}` : "No matches" : "";
      if (result.textContent !== count) result.textContent = count;
    };
    input.addEventListener("input", refresh);
    new MutationObserver(() => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(refresh);
    }).observe(host, {childList:true,subtree:true});
  }
})();

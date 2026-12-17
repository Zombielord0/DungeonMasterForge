/* Table View arranges the existing sheet controls into phone tabs. It only stores a presentation preference. */
const SHEET_TABS = ["play", "spells", "skills", "gear", "more"];
const SHEET_TAB_PREF = "dmforge.tableTab.v1";
const sheetTabBar = $("#sheetTableTabs");

function sheetTabPreferences() {
  try {
    const prefs = JSON.parse(localStorage.getItem(SHEET_TAB_PREF) || "{}");
    return new Map(Object.entries(prefs || {}));
  } catch { return new Map(); }
}

function restoreSheetFightReturn() {
  const back = $("#fightSheetReturn"), jump = $("#sheetJump");
  if (back.parentElement !== jump) jump.prepend(back);
}

let lastPhoneTable = null;
function sheetTableState(main, c) {
  const panels = $("#sheetTablePanels", main);
  if (!c) return {};
  if (panels?.dataset.character) {
    lastPhoneTable = {
      id: panels.dataset.character, tab: panels.dataset.active,
      open: new Set($$("details[data-table-details][open]", panels).map(d => d.dataset.tableDetails)),
    };
  }
  // The wide layout has no table panels; restore the active tab and open groups on a return to portrait.
  return lastPhoneTable?.id === c.id ? lastPhoneTable : {};
}

function sheetTableDetails(key, title, open) {
  const details = document.createElement("details"), summary = document.createElement("summary");
  details.dataset.tableDetails = key;
  details.open = !!open?.has(key);
  summary.textContent = title;
  details.append(summary);
  return details;
}

function createSheetTable(c) {
  const wrap = document.createElement("div");
  wrap.id = "sheetTablePanels";
  wrap.dataset.character = c.id;
  const panels = new Map(SHEET_TABS.map(tab => {
    const panel = document.createElement("section");
    panel.id = "sheet-panel-" + tab;
    panel.dataset.sheetPanel = tab;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", "sheet-tab-" + tab);
    panel.tabIndex = 0;
    wrap.append(panel);
    return [tab, panel];
  }));
  return { wrap, panels };
}

function finishSheetTable(c, main, state, wrap, spells) {
  const deleteButton = $("[data-delete-character]", wrap);
  const more = wrap.querySelector('[data-sheet-panel="more"]');
  if (deleteButton && more) {
    const actions = document.createElement("div");
    actions.className = "actions";
    actions.append(deleteButton);
    more.append(actions);
  }
  if (!spells.firstElementChild) {
    const empty = document.createElement("p");
    empty.className = "card muted";
    empty.textContent = "This character has no spells.";
    spells.append(empty);
  }
  // Reuse the encounter return button and its existing handler.
  $(".table-strip-actions", main).append($("#fightSheetReturn"));
  main.append(wrap);
  selectSheetTableTab(state.tab || sheetTabPreferences().get(c.id) || "play");
}

function applySheetTable(c, main, state) {
  const { wrap, panels } = createSheetTable(c);
  const setup = sheetTableDetails("setup", "Character setup", state.open);
  const features = sheetTableDetails("features", "Features & traits", state.open);
  const notes = sheetTableDetails("notes", "Notes & backstory", state.open);
  const more = { setup, features, notes };
  panels.get("more").append(setup, features, notes);

  /* The character details sit inside the header card; on phones they keep their own "Character setup" fold. */
  const nestedSetup = $('[data-table-vitals] [data-table-more="setup"]', main);
  if (nestedSetup) setup.append(nestedSetup);
  const nodes = [...main.children].flatMap(node => node.classList.contains("sheet-boxes") ? [...node.children] : [node]);
  for (const node of nodes) {
    if (node.matches(".mobile-sheet-quick, .draft-bar, .box-reset")) continue;
    if (node.id === "rollDock") { panels.get("play").append(node); continue; }
    if (node.hasAttribute("data-table-readiness")) { panels.get("more").prepend(node); continue; }
    const group = panels.get(node.dataset.tableGroup);
    const destination = group || more[node.dataset.tableMore] || features;
    destination.append(node);
  }
  $(".sheet-boxes", main)?.remove();

  const play = panels.get("play"), vitals = $("[data-table-vitals]", play);
  const skills = panels.get("skills"), proficiency = $("[data-table-proficiency]", skills);
  const training = sheetTableDetails("proficiency", "Proficiencies & languages", state.open);
  training.append(proficiency);
  skills.append(training);
  /* Phones show the same header card as laptops (owner, 2026-12-17): overview, scores with saves, vitals,
     conditions and rests stay together at the top of Play. Only the character details move to More. */
  const actions = document.createElement("div");
  actions.className = "table-play-actions";
  actions.append($("#rollDock", play));
  play.prepend(vitals, actions, $("#sec-attacks", play), $("[data-table-abilities]", play));
  // The full conditions list keeps its own fold on phones, opened when it matters.
  // Its title names what is on, as the strip does, because the strip is tucked under the card.
  const active = [...CONDS.filter(([key]) => condOn(c, key)).map(([, label]) => label), ...(exhOf(c) ? ["Exhaustion " + exhOf(c)] : []), ...(c.conc?.spell ? ["Concentrating: " + c.conc.spell] : [])];
  const conditions = sheetTableDetails("conditions", ["Conditions & concentration", ...active].join(" · "), state.open);
  conditions.append($("#sec-conditions", vitals));
  $(".sheet-head-foot", vitals).before(conditions);
  if (c.hpCur === 0 || c.concCheck) conditions.open = true;
  const style = $("[data-fstyle]", play)?.closest(".field");
  if (style) setup.append(style);

  const gear = panels.get("gear");
  const equipped = $("[data-table-equipped]", gear);
  gear.prepend(equipped, $("#sec-magic-items", gear));
  equipped.append($(".rc-coins", gear));
  const armor = sheetTableDetails("armor", "Armor class details", state.open);
  armor.append($("#rcACLine", equipped));
  equipped.append(armor);
  finishSheetTable(c, main, state, wrap, panels.get("spells"));
}

function applyGestaltSheetTable(c, main, state) {
  const original = $(".gb-sheet", main);
  if (!original) return; // Error and missing-homebrew sheets still show their original messages.
  const { wrap, panels } = createSheetTable(c);
  wrap.classList.add("gb-sheet");
  const setup = sheetTableDetails("setup", "Character details", state.open);
  const features = sheetTableDetails("features", "Features & traits", state.open);
  const training = sheetTableDetails("proficiency", "Proficiencies & languages", state.open);
  const vitals = sheetTableDetails("vitals", "Combat details, resources & rests", state.open);
  if (gbHpCur(c) === 0 || c.concCheck) vitals.open = true;
  const play = panels.get("play"), skills = panels.get("skills"), gear = panels.get("gear"), spells = panels.get("spells");
  for (const node of [...original.children]) {
    if (node.hasAttribute("data-gbpending")) { main.insertBefore(node, original); continue; }
    let target = setup;
    if (node.matches("#sec-gbscores, #sec-gbatk, #sec-gbturn")) target = play;
    else if (node.matches("#sec-gbcombat, #sec-gbres")) target = vitals;
    else if (node.matches("#sec-spells")) target = spells;
    else if (node.matches("[data-table-proficiency]")) target = training;
    else if (node.dataset.tableGroup === "skills") target = skills;
    else if (node.matches("#sec-gbgear, #sec-gbitems")) target = gear;
    else if (node.matches(".sec:not([data-gblevel])")) target = features;
    target.append(node);
  }
  play.append(vitals);
  skills.insertAdjacentHTML("afterbegin", '<button type="button" class="btn sm gb-setup-jump" data-jump="gbscores">Saving throws in Character setup</button>');
  skills.append(training);
  panels.get("more").insertAdjacentHTML("beforeend", '<button type="button" class="btn sm gb-setup-jump" data-jump="gbscores">Character setup on Play</button>');
  panels.get("more").append(setup, features);
  original.remove();
  finishSheetTable(c, main, state, wrap, spells);
}

function growSheetTextareas(box) {
  $$("textarea", box).filter(t => t.getClientRects().length).forEach(autoGrow);
}

function selectSheetTableTab(tab, { remember = false, scroll = false } = {}) {
  const wrap = $("#sheetTablePanels");
  if (!wrap) return;
  if (!SHEET_TABS.includes(tab)) tab = "play";
  const changed = wrap.dataset.active !== tab;
  wrap.dataset.active = tab;
  for (const key of SHEET_TABS) {
    const active = key === tab, button = $("#sheet-tab-" + key);
    button.tabIndex = active ? 0 : -1;
    button.setAttribute("aria-selected", String(active));
    $("#sheet-panel-" + key).hidden = !active;
  }
  if (remember) {
    const c = rosterCur();
    if (c && !pcIsDraft(c)) {
      const prefs = sheetTabPreferences();
      prefs.set(c.id, tab);
      try { localStorage.setItem(SHEET_TAB_PREF, JSON.stringify(Object.fromEntries(prefs))); } catch { }
    }
  }
  if (scroll) {
    setSheetSwitcher(false, false);
    if (changed) {
      window.scrollTo({ top: 0, behavior: "instant" });
      document.documentElement.classList.remove("hdr-away");
    }
  }
  growSheetTextareas($("#sheet-panel-" + tab));
}

function revealSheetTableTarget(target) {
  const panel = target?.closest("[data-sheet-panel]");
  if (!panel) return;
  selectSheetTableTab(panel.dataset.sheetPanel, { remember: true });
  for (let el = target.parentElement; el && el !== panel; el = el.parentElement) {
    if (el.matches("details[data-table-details]")) el.open = true;
  }
  growSheetTextareas(panel);
}

function setSheetSwitcher(open, focus = true) {
  const toggle = $("[data-sheet-switch]"), body = document.body;
  const returnFocus = focus && $("#pcSide").contains(document.activeElement);
  body.classList.toggle("table-switcher-open", open);
  $("#sheetToolsClose").hidden = !open;
  toggle?.setAttribute("aria-expanded", String(open));
  if (open) {
    $("#rosterBox").open = true;
    if (focus) ($("#rosterList [data-rc].on") || $("#pcSide summary"))?.focus({ preventScroll: true });
  } else if (returnFocus) toggle?.focus({ preventScroll: true });
}

function syncSheetTableNav() {
  const active = hdrPhone.matches && $("#view-roster").classList.contains("active") &&
    !$("#rosterMain").hidden && !!$("#sheetTablePanels");
  const body = document.body, menu = $("#mobileMore");
  body.classList.toggle("phone-table", active);
  sheetTabBar.hidden = !active;
  $("#mobileNavLinks").hidden = active;
  menu.textContent = active ? "Menu" : "More";
  if (active) menu.setAttribute("aria-label", "Realms Unbound tools menu");
  else menu.removeAttribute("aria-label");
  if (!active) setSheetSwitcher(false, false);
  else $("[data-sheet-switch]")?.setAttribute("aria-expanded", String(body.classList.contains("table-switcher-open")));
}

sheetTabBar.addEventListener("click", e => {
  const button = e.target.closest("[data-sheet-tab]");
  if (button) selectSheetTableTab(button.dataset.sheetTab, { remember: true, scroll: true });
});
sheetTabBar.addEventListener("keydown", e => {
  const index = SHEET_TABS.indexOf(e.target.dataset.sheetTab);
  if (index === -1) return;
  const last = SHEET_TABS.length - 1;
  const next = { ArrowLeft: index ? index - 1 : last, ArrowRight: index === last ? 0 : index + 1, Home: 0, End: last }[e.key];
  if (next === undefined) return;
  e.preventDefault();
  selectSheetTableTab(SHEET_TABS[next], { remember: true, scroll: true });
  $("#sheet-tab-" + SHEET_TABS[next]).focus({ preventScroll: true });
});

document.addEventListener("click", e => {
  if (!document.body.classList.contains("phone-table")) return;
  const open = document.body.classList.contains("table-switcher-open");
  if (e.target.closest("[data-sheet-switch]") && $("#view-roster").classList.contains("ru-roster-only")) {
    $("#ruRosterBack").click();
    return;
  }
  if (e.target.closest("[data-sheet-switch], #sheetToolsClose")) setSheetSwitcher(!open);
  else if (open && !e.target.closest("#pcSide, dialog, [role=dialog], #actModal")) setSheetSwitcher(false, false);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && document.body.classList.contains("table-switcher-open") &&
    !$("dialog[open], [aria-modal=true].open, #actModal.open")) setSheetSwitcher(false);
});
$("#rosterMain").addEventListener("toggle", e => {
  if (e.target.matches("details[data-table-details][open]")) growSheetTextareas(e.target);
}, true);

/* On the Play tab the header card carries the portrait, HP, AC and initiative (owner, 2026-12-17), so the sticky
   strip takes no room there and stays tucked away while the card's overview is on screen. Scrolled past it, the
   strip slides back in over the page, so the HP buttons stay in reach. Other tabs keep the strip as before. */
let sheetStripFrame = 0;
function syncSheetStrip() {
  sheetStripFrame = 0;
  const strip = $("#rosterMain .mobile-sheet-quick"), wrap = $("#sheetTablePanels");
  if (!strip) return;
  const overview = wrap?.dataset.active === "play" ? $("#sheet-panel-play #ruSheetSummary:not([hidden])") : null;
  const float = !!overview && document.body.classList.contains("phone-table");
  strip.classList.toggle("strip-float", float);
  if (!float) { strip.classList.remove("strip-tucked"); strip.inert = false; return; }
  strip.style.setProperty("--ru-strip-h", strip.offsetHeight + "px");
  // Tucked while the HP/AC plates are still below the strip's own sticky top.
  const plates = $(".ru-sheet-vitals", overview) || overview, top = parseFloat(getComputedStyle(strip).top) || 0;
  const tucked = plates.getBoundingClientRect().bottom > top + strip.offsetHeight / 2;
  // Keep keyboard focus: a focused strip control hands it to the matching plate before the strip goes inert.
  if (tucked && strip.contains(document.activeElement)) {
    const kind = document.activeElement.matches("[data-table-hp], [data-table-gb-hp], [data-quick-hp], [data-gbhpcur]") ? "hp" : "";
    ($(`[data-ru-edit="${kind}"]`, overview) || $("button", overview) || $("#sheet-panel-play"))?.focus({ preventScroll: true });
  }
  strip.classList.toggle("strip-tucked", tucked);
  strip.inert = tucked;
}
function queueSheetStrip() { if (!sheetStripFrame) sheetStripFrame = requestAnimationFrame(syncSheetStrip); }
addEventListener("scroll", queueSheetStrip, { passive: true });
addEventListener("resize", queueSheetStrip);
new MutationObserver(queueSheetStrip).observe($("#rosterMain"), { childList: true, subtree: true, attributes: true, attributeFilter: ["data-active", "hidden"] });
new MutationObserver(queueSheetStrip).observe(document.body, { attributes: true, attributeFilter: ["class"] });

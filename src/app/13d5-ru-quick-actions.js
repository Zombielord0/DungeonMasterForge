/* Device-only phone preferences, shared by the Standard and Gestalt sheets. */
const RU_PHONE_ACTIONS = Object.freeze({ hp: "HP", rolls: "Rolls", initiative: "Initiative", short: "Short rest", long: "Long rest" });
const RU_PHONE_ACTIONS_KEY = "dmforge.ru.phoneActions.v1";
function ruPhoneActions() {
  let list;
  try { list = JSON.parse(localStorage.getItem(RU_PHONE_ACTIONS_KEY)); } catch {}
  return Array.isArray(list) ? [...new Set(list.filter(k => typeof k === "string" && Object.hasOwn(RU_PHONE_ACTIONS, k)))] : [];
}
function ruPhoneActionButton(attr, value, label, text = label, disabled = false) {
  return `<button class="btn sm" style="min-height:44px;min-width:44px;white-space:nowrap;overflow-wrap:normal" type="button" ${attr}="${value}" aria-label="${label}"${disabled ? " disabled" : ""}>${text}</button>`;
}
function ruPhoneActionsHTML() {
  const list = ruPhoneActions();
  return `<div data-ru-phone-pins${list.length ? "" : " hidden"}>
    <div class="row" role="group" aria-label="Pinned sheet actions" style="flex-wrap:wrap;gap:4px">
      ${list.map(k => ruPhoneActionButton("data-ru-phone-action", k, RU_PHONE_ACTIONS[k])).join("")}
    </div></div>`;
}
function ruPhoneEditor(dialog, key, actionName) {
  const list = ruPhoneActions(), button = ruPhoneActionButton;
  const editor = (k, i) => `<div class="row" style="flex-wrap:wrap;gap:4px;justify-content:space-between"><b>${RU_PHONE_ACTIONS[k]}</b>
    <span>${i < 0 ? button("data-ru-pin", k, "Pin " + RU_PHONE_ACTIONS[k], "Pin") :
      button("data-ru-move", k + ":up", "Move " + RU_PHONE_ACTIONS[k] + " earlier", "↑", i === 0) +
      button("data-ru-move", k + ":down", "Move " + RU_PHONE_ACTIONS[k] + " later", "↓", i === list.length - 1) +
      button("data-ru-unpin", k, "Unpin " + RU_PHONE_ACTIONS[k], "Remove")}</span></div>`;
  const out = dialog.querySelector("[data-ru-phone-editor]");
  out.innerHTML = list.map(editor).join("") + Object.keys(RU_PHONE_ACTIONS).filter(k => !list.includes(k)).map(k => editor(k, -1)).join("");
  if (key) {
    const control = [...out.querySelectorAll("button")].find(el => !el.disabled &&
      (actionName && el.dataset.ruMove === actionName || el.dataset.ruUnpin === key || el.dataset.ruPin === key));
    (control || dialog.querySelector("[data-ru-pins-done]")).focus();
  }
}
document.addEventListener("click", e => {
  const b = e.target.closest("button:is([data-ru-phone-action],[data-ru-open-pins],[data-ru-pin],[data-ru-unpin],[data-ru-move])");
  if (!b) return;
  if (b.hasAttribute("data-ru-open-pins")) {
    let dialog = document.querySelector("[data-ru-pins-dialog]");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.dataset.ruPinsDialog = "";
      dialog.className = "card"; dialog.setAttribute("aria-labelledby","ruPinsTitle");
      dialog.style.cssText = "margin:auto;width:min(95vw,420px);max-height:85dvh;overflow:auto";
      dialog.innerHTML = '<h2 id="ruPinsTitle">Customize quick actions</h2><p class="hint">Pins and their order are saved in this browser.</p><div data-ru-phone-editor></div><form method="dialog"><button class="btn" type="submit" data-ru-pins-done autofocus>Done</button></form>';
      document.body.append(dialog);
    }
    ruPhoneEditor(dialog);
    dialog.addEventListener("close", () => document.querySelector("[data-ru-open-pins]")?.focus({preventScroll:true}), { once:true });
    dialog.showModal(); return;
  }
  const action = b.dataset.ruPhoneAction;
  if (action) {
    const strip = b.closest(".mobile-sheet-quick");
    // The native Gestalt handler owns its initiative calculation and roll log.
    if (!strip || action === "initiative" && strip.querySelector("[data-gbhpcur]")) return;
    const main = strip.closest("#rosterMain") || document;
    const aims = {
      hp: "[data-quick-hp]", rolls: "[data-rdtoggle]",
      initiative: "[data-ru-initiative], [data-roll='init']",
      short: "[data-rest='short'], [data-gbrest='short']",
      long: "[data-rest='long'], [data-gbrest='long']",
    };
    if (!Object.hasOwn(aims,action)) return;
    const controls = [...main.querySelectorAll(aims[action])];
    const target = controls.find(el => el.getClientRects().length) || controls[0];
    if (!target) { toast("That action isn't available on this sheet."); return; }
    if (action === "hp") { target.focus(); target.select(); }
    else target.click();
    return;
  }
  const dialog = b.closest("[data-ru-pins-dialog][open]");
  if (!dialog) return;
  let list = ruPhoneActions();
  const key = b.dataset.ruPin || b.dataset.ruUnpin || b.dataset.ruMove?.split(":")[0];
  if (!Object.hasOwn(RU_PHONE_ACTIONS, key)) return;
  if (b.hasAttribute("data-ru-pin") && !list.includes(key)) list.push(key);
  else if (b.hasAttribute("data-ru-unpin")) list = list.filter(k => k !== key);
  else if (b.hasAttribute("data-ru-move")) {
    const from = list.indexOf(key), to = from + (b.dataset.ruMove.endsWith(":up") ? -1 : 1);
    if (from >= 0 && to >= 0 && to < list.length) [list[from], list[to]] = [list[to], list[from]];
  }
  try { localStorage.setItem(RU_PHONE_ACTIONS_KEY, JSON.stringify(list)); }
  catch { toast("Couldn't save quick actions in this browser."); return; }
  const pins = document.querySelector("#rosterMain [data-ru-phone-pins]");
  if (pins) pins.outerHTML = ruPhoneActionsHTML();
  ruPhoneEditor(dialog,key,b.dataset.ruMove);
});

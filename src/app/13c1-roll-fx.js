/* 13c1-roll-fx.js: the dice roll animation (2026-12-16).
   rollLog (13c) calls rollFx for every roll. The die that was rolled tumbles for about a third of a second, then
   the result pops: a natural 20 glows gold and a natural 1 shakes red. All the motion together stays under 600 ms,
   the result then rests a moment and fades. It never blocks: the roll is logged, the dock redrawn and the roll shared
   first, and the picture ignores the pointer. It only plays on the screen that rolled; nothing is sent to the TV, the live table
   or other players. Off when the device asks for less motion, off by default on phones, and switched with
   "Roll animations" in the roll dock (dmforge.rollFx.v1, "on" or "off": a choice for this device, not backed up). */
const ROLL_FX_KEY = "dmforge.rollFx.v1";
const ROLL_FX_PHONE = "(max-width:600px), (pointer:coarse) and (max-width:950px)";
const ROLL_FX_TIMES = Object.freeze({ tumble: 330, land: 220, rest: 1400, fade: 150 });
const ROLL_FX_SHAPES = {
  4: `<polygon points="50,6 94,88 6,88"/><path class="rfx-edge" d="M50,6V62L6,88M50,62L94,88"/>`,
  6: `<rect x="10" y="10" width="80" height="80" rx="12"/>`,
  8: `<polygon points="50,4 94,50 50,96 6,50"/><path class="rfx-edge" d="M6,50H94"/>`,
  10: `<polygon points="50,4 94,42 50,96 6,42"/><path class="rfx-edge" d="M6,42L50,58L94,42M50,58V96"/>`,
  12: `<polygon points="50,4 95,37 78,92 22,92 5,37"/><polygon class="rfx-edge" points="50,26 72,42 64,70 36,70 28,42"/>`,
  20: `<polygon points="50,3 91,26 91,74 50,97 9,74 9,26"/><polygon class="rfx-edge" points="50,24 76,68 24,68"/>`
};
let rollFxNow = null;

const rollFxReduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function rollFxChoice() {
  try { const v = localStorage.getItem(ROLL_FX_KEY); return v === "on" || v === "off" ? v : ""; } catch { return ""; }
}
/* reduced motion always wins; otherwise the device's own choice, or on for laptops and off for phones */
function rollFxOn() {
  if (rollFxReduced()) return false;
  const v = rollFxChoice();
  return v ? v === "on" : !matchMedia(ROLL_FX_PHONE).matches;
}
function rollFxToggleHTML() {
  const reduced = rollFxReduced();
  return `<label class="check rd-share"><input type="checkbox" data-rollfx ${rollFxOn() ? "checked" : ""} ${reduced ? "disabled" : ""}><span>Roll animations${reduced ? " (off: this device asks for less motion)" : ""}</span></label>`;
}

/* what to show for a roll log entry, or null when it wasn't a dice roll (a failed check, a ✦ note, an undo) */
function rollFxPlan(e, hint = {}) {
  if (!e || e.fail) return null;
  if (Array.isArray(e.d) && e.d.length) {
    const faces = e.d.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 20);
    if (faces.length !== e.d.length) return null;
    const raw = e.mode === "adv" ? Math.max(...faces) : e.mode === "dis" ? Math.min(...faces) : faces[0];
    const total = typeof e.total === "number" && e.total !== raw ? e.total : null;
    // a wider critical range (Champion's 19) glows gold too, as the toast calls it a critical hit
    return { sides: 20, faces, keep: faces.indexOf(raw), total, nat20: raw === 20 || !!e.crit, nat1: raw === 1 };
  }
  if (typeof e.total !== "number" || !Number.isFinite(e.total)) return null;
  const named = String(e.label || "") + " " + String(e.note || "");
  const sides = +hint.die || +(named.match(/\b\d*d(4|6|8|10|12|20|100)\b/) || [])[1] || 0;
  if (!sides) return null;
  // a total can be bigger than one die, so the die lands blank and the total pops beside it
  return { sides, faces: [null], keep: 0, total: e.total, nat20: false, nat1: false };
}

function rollFxClear() {
  if (!rollFxNow) return;
  rollFxNow.timers.forEach(clearTimeout);
  rollFxNow.el.remove();
  rollFxNow = null;
}
/* sits just above the roll dock's button, or above the toast when the dock isn't on screen */
function rollFxPlace(el) {
  const t = document.querySelector("#rollDock [data-rdtoggle]");
  const r = t && t.getClientRects().length ? t.getBoundingClientRect() : null;
  if (r && r.top > 90 && r.bottom <= innerHeight) {
    el.style.right = Math.max(8, Math.round(innerWidth - r.right)) + "px";
    el.style.bottom = Math.round(innerHeight - r.top + 10) + "px";
  } else el.classList.add("rfx-center");
}
function rollFxShow(p) {
  rollFxClear();
  const shape = ROLL_FX_SHAPES[p.sides] || ROLL_FX_SHAPES[p.sides === 100 ? 10 : 6];
  const el = document.createElement("div");
  el.className = "roll-fx" + (p.nat20 ? " nat20" : "") + (p.nat1 ? " nat1" : "");
  el.setAttribute("aria-hidden", "true");
  el.dataset.sides = String(p.sides);
  el.innerHTML = p.faces.map((_, i) => `<span class="rfx-die${i === p.keep ? "" : " rfx-dim"}"><svg viewBox="0 0 100 100">${shape}</svg><b></b></span>`).join("")
    + (p.total == null ? "" : `<b class="rfx-total">${esc(String(p.total))}</b>`);
  rollFxPlace(el);
  document.body.append(el);
  const now = rollFxNow = { el, timers: [] }, later = (ms, fn) => now.timers.push(setTimeout(fn, ms));
  const nums = [...el.querySelectorAll(".rfx-die b")], top = p.sides === 100 ? 100 : p.sides;
  // the faces flicker while the die tumbles; the real number shows as it lands
  const flicker = () => nums.forEach(n => { n.textContent = String(1 + Math.floor(Math.random() * top)); });
  flicker();
  for (let ms = 75; ms < ROLL_FX_TIMES.tumble - 40; ms += 75) later(ms, flicker);
  later(ROLL_FX_TIMES.tumble, () => { nums.forEach((n, i) => { n.textContent = p.faces[i] == null ? "" : String(p.faces[i]); }); el.classList.add("rfx-land"); });
  later(ROLL_FX_TIMES.rest, () => el.classList.add("rfx-out"));
  later(ROLL_FX_TIMES.rest + ROLL_FX_TIMES.fade, () => { if (rollFxNow === now) rollFxClear(); });
}
/* called by rollLog after the roll is logged; a problem here must never get in the way of the roll itself */
function rollFx(e, hint) {
  try {
    if (document.hidden || !rollFxOn()) return;
    const plan = rollFxPlan(e, hint || {});
    if (plan) rollFxShow(plan);
  } catch (err) { console.warn("roll animation skipped", err); }
}

document.addEventListener("change", e => {
  const box = e.target.closest && e.target.closest("[data-rollfx]");
  if (!box) return;
  try { localStorage.setItem(ROLL_FX_KEY, box.checked ? "on" : "off"); } catch {}
  if (!box.checked) rollFxClear();
  toast(box.checked ? "Rolls now tumble on this screen" : "Rolls show without animation on this screen");
});

/* 25-fx.js: small, short animations (2026-12-16): the dice tumble when a roll is made, a coloured burst when a spell is cast,
   and a floating number when damage or healing is applied in a fight. Pure decoration: nothing here changes a result, and nothing is sent to players.
   Off when the device asks for reduced motion, or when the ✨ button (roll dock) turns them off (dmforge.fx.v1 = "off"; a choice for this device, not in backups). */
const FX_KEY = "dmforge.fx.v1";
const FX_SCHOOL = { Abjuration: "#5aa9e6", Conjuration: "#c9a0ff", Divination: "#e6e0ff", Enchantment: "#ff8fd0", Evocation: "#ff7a2f", Illusion: "#b58cff", Necromancy: "#7fd35a", Transmutation: "#e8c44a" };
function fxOn() {
  try { if (localStorage.getItem(FX_KEY) === "off") return false; } catch (_) { /* storage blocked: keep them on */ }
  return !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
}
function fxLayer() {
  let l = document.getElementById("fxLayer");
  if (!l) { l = document.createElement("div"); l.id = "fxLayer"; l.setAttribute("aria-hidden", "true"); document.body.appendChild(l); }
  return l;
}
function fxSpawn(el, ms) { fxLayer().appendChild(el); setTimeout(() => el.remove(), ms); return el; }
/* a roll just logged by rollLog: e is the log entry */
function fxRoll(e) {
  if (!fxOn() || !e) return;
  if (/^Cast /.test(e.label || "")) { fxCast(e.school); return; }
  if (e.dmg) { fxNumber(`${e.total}`, "dmg", null); return; }
  const final = e.d ? (e.keep ?? e.total) : e.total;
  if (final === undefined || final === null || typeof e.total === "string") return;
  if (!(final >= 1 && final <= 20)) { fxNumber(String(final), "total", null); return; } /* damage, healing and sums are not a d20 */
  const el = document.createElement("div");
  el.className = "fx-roll" + (e.nat20 || e.crit ? " fx-nat20" : "") + (e.fumble ? " fx-nat1" : "");
  el.innerHTML = `<div class="fx-die"><span></span></div>`;
  const num = el.querySelector("span"), sides = 20; let n = 0;
  num.textContent = "?";
  const t = setInterval(() => { num.textContent = 1 + Math.floor(Math.random() * sides); if (++n >= 6) { clearInterval(t); num.textContent = String(final); el.classList.add("fx-done"); } }, 70);
  fxSpawn(el, 1700);
}
function fxCast(school) {
  if (!fxOn()) return;
  const el = document.createElement("div");
  el.className = "fx-cast"; el.style.setProperty("--fx-c", FX_SCHOOL[school] || "#f3d7a0");
  fxSpawn(el, 900);
}
/* a number that floats up from an element (or from the middle of the screen) */
function fxNumber(text, kind, anchor) {
  if (!fxOn()) return;
  const el = document.createElement("div");
  el.className = "fx-num fx-" + kind; el.textContent = (kind === "heal" ? "+" : kind === "dmg" ? "−" : "") + text;
  const r = anchor && anchor.getBoundingClientRect && anchor.getBoundingClientRect();
  el.style.left = (r ? r.left + r.width / 2 : innerWidth / 2) + "px"; el.style.top = (r ? r.top : innerHeight * .4) + "px";
  fxSpawn(el, 1100);
}
/* damage and healing buttons in the Tracker and fight window: read the amount before the click is handled (capture phase) */
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest('[data-ea="dmg"], [data-ea="heal"], [data-pg]'); if (!b || !fxOn()) return;
  const heal = b.dataset.ea === "heal" || b.dataset.pg === "heal";
  const sel = b.dataset.mid ? `[data-amt="${CSS.escape(b.dataset.mid)}"]` : b.dataset.pc ? `[data-pgamt="${CSS.escape(b.dataset.pc)}"]` : null;
  const inp = sel && (b.closest("#fightWin") || document).querySelector(sel), v = Math.abs(parseInt(inp && inp.value) || 0);
  if (!v) return;
  fxNumber(String(v), heal ? "heal" : "dmg", b);
  const row = b.closest("tr, .fight-row"); if (row) { row.classList.remove("fx-hit", "fx-heal"); void row.offsetWidth; row.classList.add(heal ? "fx-heal" : "fx-hit"); }
}, true);
/* the ✨ switch in the roll dock */
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest("[data-fxtoggle]"); if (!b) return;
  let off = false; try { off = localStorage.getItem(FX_KEY) === "off"; localStorage.setItem(FX_KEY, off ? "on" : "off"); } catch (_) { /* ignore */ }
  b.setAttribute("aria-pressed", String(off)); b.classList.toggle("off", !off); document.documentElement.classList.toggle("fx-off", !off);
  toast(off ? "Roll and fight effects on" : "Roll and fight effects off");
});

try { if (localStorage.getItem(FX_KEY) === "off") document.documentElement.classList.add("fx-off"); } catch (_) { /* ignore */ }

/* 13c1-fx.js: small animations for rolls, fights and spells (2026-12-16). CSS only, no libraries.
   One switch for all of them: fxOn(). Reduced motion always turns them off; otherwise "Animations" (in the open Rolls
   dock and the fight window) sets dmforge.fx.v1 to "on" or "off" for this device (not backed up), and with no choice
   they're on for laptops and off for phones. Every effect is under 600 ms of motion (except the rolling die, about a second), ignores the pointer, is hidden
   from screen readers, and runs after the change it shows has happened, so it never holds anything up. They only play
   on the screen where the thing happened: nothing is sent to the TV, the live table or other players.
   - Rolls: rollLog (13c) calls rollFx (a d20 is a 3D icosahedron of 20 CSS triangles that rolls to the middle of the screen). A real-looking die is thrown in from the left edge of the screen, bounces and spins across it for about a second and settles on its spot, then the result pops: a
     natural 20 (or another critical hit) glows gold and a natural 1 shakes red. The result rests a moment and fades.
   - Fights: fightRender (05b) calls fxFightRows, which compares each row's HP with the last drawing: a hit flashes red
     and shakes with a floating "−N", healing floats a green "+N", the HP bar drains smoothly, a foe dropping to 0
     shows a fading skull, and a new turn glows gold.
   - Spells: castGo (13c) calls fxSpell after a cast goes through: for about a second the middle of the screen shows a
     glowing magic circle in the school's colour that flashes and throws sparks, with the spell's name under it. */
const FX_KEY = "dmforge.fx.v1";
const FX_PHONE = "(max-width:600px), (pointer:coarse) and (max-width:950px)";
const ROLL_FX_TIMES = Object.freeze({ tumble: 900, land: 220, rest: 2100, fade: 200 });
const ROLL_FX_SHAPES = {
  4: `<polygon points="50,6 94,88 6,88"/><path class="rfx-facet f1" d="M50,6V62L6,88Z"/><path class="rfx-facet f2" d="M50,62L94,88L50,6Z"/><path class="rfx-edge" d="M50,6V62L6,88M50,62L94,88"/>`,
  6: `<rect x="10" y="10" width="80" height="80" rx="12"/><path class="rfx-facet f1" d="M10 22Q10 10 22 10H78Q90 10 90 22V45Q50 58 10 45Z"/>`,
  8: `<polygon points="50,4 94,50 50,96 6,50"/><path class="rfx-facet f1" d="M50,4L94,50H6Z"/><path class="rfx-edge" d="M6,50H94"/>`,
  10: `<polygon points="50,4 94,42 50,96 6,42"/><path class="rfx-facet f1" d="M50,4L94,42L50,58L6,42Z"/><path class="rfx-edge" d="M6,42L50,58L94,42M50,58V96"/>`,
  12: `<polygon points="50,4 95,37 78,92 22,92 5,37"/><polygon class="rfx-facet f1" points="50,4 95,37 72,42 50,26 28,42 5,37"/><polygon class="rfx-edge" points="50,26 72,42 64,70 36,70 28,42"/>`,
  20: `<polygon points="50,3 91,26 91,74 50,97 9,74 9,26"/><polygon class="rfx-facet f1" points="50,3 91,26 76,68 50,24"/><polygon class="rfx-facet f2" points="9,26 50,24 24,68"/><polygon class="rfx-facet f3" points="24,68 76,68 50,97 9,74"/><polygon class="rfx-edge" points="50,24 76,68 24,68"/><path class="rfx-edge" d="M50,3V24M91,26L76,68M9,26L24,68M91,74L76,68M9,74L24,68M50,97V68"/>`
};
let rollFxNow = null;

/* ---- the 3D d20: a real icosahedron built from 20 CSS triangles ---- */
const D20_R = 78;
let d20Geo = null;
function d20Build() {
  if (d20Geo) return d20Geo;
  const f = (1 + Math.sqrt(5)) / 2, raw = [];
  for (const a of [-1, 1]) for (const b of [-f, f]) { raw.push([0, a, b], [a, b, 0], [b, 0, a]); }
  const len = v => Math.hypot(...v), V = raw.map(v => v.map(c => c / len(v) * D20_R));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const edge = Math.min(...V.slice(1).map(v => dist(V[0], v)));
  const faces = [];
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++)
    if ([dist(V[i], V[j]), dist(V[j], V[k]), dist(V[i], V[k])].every(d => Math.abs(d - edge) < 0.01)) faces.push([i, j, k]);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = v => { const l = len(v); return v.map(c => c / l); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const out = faces.map(([i, j, k]) => {
    const c = [0, 1, 2].map(n => (V[i][n] + V[j][n] + V[k][n]) / 3), nrm = norm(c), apex = V[i];
    // y axis runs from the apex down to the opposite edge, so the number reads upright; x = y × z keeps it unmirrored
    const y = norm(sub(c, apex)), z = nrm, x = cross(y, z);
    return { c, n: nrm, x, y, z, d: dot(c, nrm) };
  });
  // opposite faces add up to 21
  const num = new Array(out.length).fill(0), order = [];
  out.forEach((a, i) => { if (!num[i]) { const o = out.findIndex((b, j) => j !== i && !num[j] && dot(a.n, b.n) < -0.99); order.push([i, o]); } });
  order.forEach(([i, o], n) => { num[i] = n + 1; num[o] = 21 - (n + 1); });
  out.forEach((f, i) => { f.num = num[i]; });
  return d20Geo = { edge, faces: out };
}
const m3 = {
  mul: (a, b) => a.map((r, i) => [0, 1, 2].map(j => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j])),
  rot(axis, ang) {
    const [x, y, z] = axis, c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
    return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]];
  },
  css: r => `matrix3d(${r[0][0].toFixed(4)},${r[1][0].toFixed(4)},${r[2][0].toFixed(4)},0,${r[0][1].toFixed(4)},${r[1][1].toFixed(4)},${r[2][1].toFixed(4)},0,${r[0][2].toFixed(4)},${r[1][2].toFixed(4)},${r[2][2].toFixed(4)},0,0,0,0,1)`
};
/* the cube's orientation when face `value` points at the player: the face's own axes line up with the screen's, then a slight tilt so it still looks solid */
function d20Final(value) {
  const g = d20Build(), f = g.faces.find(q => q.num === value) || g.faces[0];
  const Mt = [[f.x[0], f.x[1], f.x[2]], [f.y[0], f.y[1], f.y[2]], [f.z[0], f.z[1], f.z[2]]];
  return m3.mul(m3.mul(m3.rot([1, 0, 0], -0.2), m3.rot([0, 1, 0], 0.14)), Mt);
}
function d20HTML() {
  const g = d20Build(), w = g.edge, h = w * Math.sqrt(3) / 2;
  return `<span class="rfx-cube">` + g.faces.map((f, i) => {
    const tr = `matrix3d(${f.x[0].toFixed(4)},${f.x[1].toFixed(4)},${f.x[2].toFixed(4)},0,${f.y[0].toFixed(4)},${f.y[1].toFixed(4)},${f.y[2].toFixed(4)},0,${f.z[0].toFixed(4)},${f.z[1].toFixed(4)},${f.z[2].toFixed(4)},0,${(f.c[0]).toFixed(2)},${(f.c[1]).toFixed(2)},${(f.c[2]).toFixed(2)},1)`;
    const shade = 0.82 + ((i * 7) % 5) * 0.06;
    return `<span class="rfx-face" style="width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;margin:${(-2 * h / 3).toFixed(1)}px 0 0 ${(-w / 2).toFixed(1)}px;transform-origin:50% 66.667%;transform:${tr};--sh:${shade.toFixed(2)}"><span><i>${f.num}</i></span></span>`;
  }).join("") + `</span>`;
}


const fxReduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function fxChoice() {
  try { const v = localStorage.getItem(FX_KEY); return v === "on" || v === "off" ? v : ""; } catch { return ""; }
}
/* reduced motion always wins; otherwise the device's own choice, or on for laptops and off for phones */
function fxWanted() {
  if (fxReduced()) return false;
  const v = fxChoice();
  return v ? v === "on" : !matchMedia(FX_PHONE).matches;
}
const fxOn = () => fxWanted() && !document.hidden;
function fxToggleHTML(cls = "check rd-share") {
  const reduced = fxReduced();
  return `<label class="${cls}"><input type="checkbox" data-fxtoggle ${fxWanted() ? "checked" : ""} ${reduced ? "disabled" : ""}><span>Animations${reduced ? " (off: this device asks for less motion)" : ""}</span></label>`;
}

/* the shared helper: put a short effect class on an element and, for some kinds, a floating piece over it.
   kind: "hit", "heal", "down", "turn" or "spell"; o.text is a floating number; o.tint a spell school;
   o.ago picks an effect up that many ms in, when a redraw has replaced the element it was playing on. */
const FX_KINDS = Object.freeze({ hit: "fx-hit", heal: "fx-heal", down: "fx-down", turn: "fx-turn" });
const FX_LIFE = 600;
function fx(kind, el, o = {}) {
  if (!el || !el.isConnected || !fxOn()) return null;
  if (kind === "spell") return fxBurst(el, o.tint, o.name);
  const cls = FX_KINDS[kind]; if (!cls) return null;
  const lag = Math.max(0, Math.min(FX_LIFE, +o.ago || 0)), delay = lag ? -lag + "ms" : "";
  el.classList.remove(cls); void el.offsetWidth;
  /* each effect keeps its own delay (--fx-hit-d …) and its own cleanup, so a hit and a turn glow on one row don't clash */
  const dvar = "--" + cls + "-d";
  if (kind !== "down") el.style.setProperty(dvar, delay || "0s");
  el.classList.add(cls);
  const token = {}; el.__fx = { ...el.__fx, [cls]: token };
  let piece = null;
  if (o.text != null || kind === "down") {
    piece = document.createElement("span");
    piece.className = kind === "down" ? "fx-skull" : "fx-float " + (kind === "heal" ? "fx-float-heal" : "fx-float-hit");
    piece.setAttribute("aria-hidden", "true");
    piece.textContent = kind === "down" ? "☠" : String(o.text);
    piece.style.animationDelay = delay;
    if (getComputedStyle(el).position === "static") el.classList.add("fx-host");
    el.append(piece);
  }
  setTimeout(() => {
    piece?.remove();
    if (el.__fx?.[cls] === token) { el.classList.remove(cls); el.style.removeProperty(dvar); }
  }, FX_LIFE + 40 - lag);
  return piece || el;
}

/* what to show for a roll log entry, or null when it wasn't a dice roll (a failed check, a ✦ note, an undo) */
function rollFxPlan(e, hint = {}) {
  if (!e || e.fail) return null;
  if (Array.isArray(e.d) && e.d.length) {
    const faces = e.d.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 20);
    if (faces.length !== e.d.length) return null;
    const raw = e.mode === "adv" ? Math.max(...faces) : e.mode === "dis" ? Math.min(...faces) : faces[0];
    const total = typeof e.total === "number" ? e.total : raw;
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
function rollFxShow(p) {
  rollFxClear();
  const shape = ROLL_FX_SHAPES[p.sides] || ROLL_FX_SHAPES[p.sides === 100 ? 10 : 6];
  const el = document.createElement("div");
  el.className = "roll-fx" + (p.nat20 ? " nat20" : "") + (p.nat1 ? " nat1" : "");
  el.setAttribute("aria-hidden", "true");
  el.dataset.sides = String(p.sides);
  const d3 = p.sides === 20;
  el.innerHTML = p.faces.map((v, i) => d3
      ? `<span class="rfx-die rfx-3d${i === p.keep ? "" : " rfx-dim"}" data-face="${v}">${d20HTML()}</span>`
      : `<span class="rfx-die${i === p.keep ? "" : " rfx-dim"}"><svg viewBox="0 0 100 100">${shape}</svg><b></b></span>`).join("")
    + (p.total == null ? "" : `<b class="rfx-total">${esc(String(p.total))}</b>`);
  document.body.append(el);
  const now = rollFxNow = { el, timers: [] }, later = (ms, fn) => now.timers.push(setTimeout(fn, ms));
  const nums = [...el.querySelectorAll(".rfx-die:not(.rfx-3d) b")], top = p.sides === 100 ? 100 : p.sides;
  rollFxThrow(el);
  // the faces flicker while the die tumbles; the real number shows as it lands
  const flicker = () => nums.forEach(n => { n.textContent = String(1 + Math.floor(Math.random() * top)); });
  flicker();
  for (let ms = 90; ms < ROLL_FX_TIMES.tumble - 120; ms += 90) later(ms, flicker);
  later(ROLL_FX_TIMES.tumble, () => { nums.forEach((n, i) => { n.textContent = p.faces[i] == null ? "" : String(p.faces[i]); }); el.classList.add("rfx-land"); });
  later(ROLL_FX_TIMES.rest, () => el.classList.add("rfx-out"));
  later(ROLL_FX_TIMES.rest + ROLL_FX_TIMES.fade, () => { if (rollFxNow === now) rollFxClear(); });
}
/* throws each die in from the left edge of the screen to the middle of it (a d20 is a real 3D solid that tumbles and comes to rest on its rolled face): it bounces and spins on three axes along the way, slows and
   settles flat on its spot. Positions are worked out as a run of short keyframes (a decaying bounce, a spin that
   eases to nothing), so it needs no animation library. */
function rollFxThrow(el) {
  if (!el.animate) return;
  const dice = [...el.querySelectorAll(".rfx-die")], N = 36, bounces = 3;
  dice.forEach((die, k) => {
    const r = die.getBoundingClientRect(), dx = -(r.left + r.width + 40 + k * 60), h = Math.min(130, Math.max(60, innerHeight * 0.16));
    const spin = (k % 2 ? -1 : 1), frames = [], cube = die.querySelector(".rfx-cube");
    if (cube) {
      const fin = d20Final(+die.dataset.face || 1), ax = [0.62 * spin, 0.74, 0.27], an = Math.hypot(...ax), axis = ax.map(c => c / an), cf = [];
      for (let i = 0; i <= N; i++) { const t = i / N, left = Math.pow(1 - t, 2.1); cf.push({ transform: m3.css(m3.mul(m3.rot(axis, left * Math.PI * 7), fin)), offset: t }); }
      cube.animate(cf, { duration: ROLL_FX_TIMES.tumble, delay: k * 70, easing: "linear", fill: "both" });
    }
    for (let i = 0; i <= N; i++) {
      const t = i / N, ease = 1 - Math.pow(1 - t, 2.1), left = 1 - ease;
      const hop = Math.abs(Math.sin(t * bounces * Math.PI)) * Math.pow(1 - t, 1.4);
      const y = -h * hop, sc = 1 + 0.35 * hop;
      frames.push({ transform: cube ? `translate3d(${(dx * left).toFixed(1)}px,${y.toFixed(1)}px,0) scale(${sc.toFixed(3)})` : `translate3d(${(dx * left).toFixed(1)}px,${y.toFixed(1)}px,0) scale(${sc.toFixed(3)}) rotateX(${(spin * 720 * left).toFixed(0)}deg) rotateY(${(540 * left).toFixed(0)}deg) rotateZ(${(spin * 900 * left).toFixed(0)}deg)`, offset: t });
    }
    die.animate(frames, { duration: ROLL_FX_TIMES.tumble, delay: k * 70, easing: "linear", fill: "both" });
  });
}
/* called by rollLog after the roll is logged; a problem here must never get in the way of the roll itself */
function rollFx(e, hint) {
  try {
    if (!fxOn()) return;
    const plan = rollFxPlan(e, hint || {});
    if (plan) rollFxShow(plan);
  } catch (err) { console.warn("roll animation skipped", err); }
}

document.addEventListener("change", e => {
  const box = e.target.closest && e.target.closest("[data-fxtoggle]");
  if (!box) return;
  try { localStorage.setItem(FX_KEY, box.checked ? "on" : "off"); } catch {}
  for (const other of document.querySelectorAll("[data-fxtoggle]")) other.checked = box.checked;
  if (!box.checked) rollFxClear();
  toast(box.checked ? "Animations on for this screen" : "Animations off for this screen");
});

/* ---- fights: what changed since the fight window was last drawn ---- */
/* live: the effects still playing, so a second redraw straight after the first (rerenderEnc, renderTracker,
   area effects) puts them back on the new rows instead of wiping them */
const FX_FIGHT = { eid: null, hp: new Map(), turn: null, live: [] };
function fxRowHP(w) {
  if (w.t === "foe") return { hp: +w.m.hp || 0, max: +w.m.max || 0 };
  if (w.pc) return { hp: fightCharacterHP(w.pc), max: +w.pc.hp || 0 };
  return null;
}
/* the bar starts from the old width and slides to the new one (ago: already that far into the slide) */
function fxDrain(bar, was, now, ago = 0) {
  if (!bar || !was.max || !now.max) return;
  const to = bar.style.width, pct = v => Math.max(0, Math.min(100, Math.round(v.hp / v.max * 100)));
  bar.style.transition = "none"; bar.style.width = pct(was) + "%"; void bar.offsetWidth;
  bar.style.transition = ""; bar.style.transitionDelay = ago ? -ago + "ms" : "";
  bar.classList.add("fx-drain"); bar.style.width = to;
  setTimeout(() => { bar.classList.remove("fx-drain"); bar.style.transitionDelay = ""; }, Math.max(0, FX_LIFE - ago));
}
function fxFightPlay(x, row, ago) {
  const el = row(x.key); if (!el) return;
  if (x.kind === "down") { fx("down", el.querySelector(".fight-main"), { ago }); return; }
  if (x.kind === "turn") { fx("turn", el, { ago }); return; }
  fxDrain(el.querySelector(".hpbar span"), x.was, x.now, ago);
  fx(x.kind, el, { text: x.text, ago });
}
/* called at the end of fightRender: the first drawing of a fight only remembers, later ones animate the changes */
function fxFightRows(e, box, all, turnKey) {
  try {
    /* a new window (just opened, reopened after closing, or back from a hero's sheet) only remembers,
       so changes made while it was shut or hidden don't replay */
    const fresh = FX_FIGHT.eid !== e.id || box.dataset.fxSeen !== "1", prev = FX_FIGHT.hp, prevTurn = FX_FIGHT.turn;
    box.dataset.fxSeen = "1"; FX_FIGHT.eid = e.id; FX_FIGHT.hp = new Map(); FX_FIGHT.turn = turnKey;
    for (const w of all) { const v = fxRowHP(w); if (v) FX_FIGHT.hp.set(w.key, v); }
    if (fresh || FIGHT.minimized || !fxOn()) { FX_FIGHT.live = []; return; }
    const t = performance.now(), added = [];
    for (const [key, now] of FX_FIGHT.hp) {
      const was = prev.get(key);
      if (!was || was.hp === now.hp) continue;
      const diff = now.hp - was.hp;
      added.push({ key, kind: diff < 0 ? "hit" : "heal", text: diff < 0 ? "−" + -diff : "+" + diff, was, now, start: t });
      if (key.startsWith("foe:") && was.hp > 0 && now.hp <= 0 && now.max) added.push({ key, kind: "down", start: t });
    }
    if (turnKey && prevTurn && prevTurn !== turnKey) added.push({ key: turnKey, kind: "turn", start: t });
    /* a new effect on a row replaces the old one of the same sort; ones nearly over aren't put back */
    const same = (a, b) => a.key === b.key && (a.kind === b.kind || (a.kind !== "down" && a.kind !== "turn" && b.kind !== "down" && b.kind !== "turn"));
    FX_FIGHT.live = [...FX_FIGHT.live.filter(x => t - x.start < FX_LIFE - 50 && !added.some(n => same(n, x))), ...added];
    const row = key => box.querySelector(`.fight-row[data-fkey="${CSS.escape(key)}"]`);
    for (const x of FX_FIGHT.live) fxFightPlay(x, row, t - x.start);
  } catch (err) { console.warn("fight animation skipped", err); }
}

/* ---- spells: a short burst tinted by the school ([shape, colour]) ---- */
const FX_SCHOOLS = Object.freeze({
  abjuration: ["ripple", "#5aa9ff"], conjuration: ["swirl", "#f2c14e"], divination: ["ripple", "#d6e6ff"],
  enchantment: ["burst", "#ff7ad1"], evocation: ["burst", "#ff8a2b"], illusion: ["swirl", "#b28cff"],
  necromancy: ["burst", "#6fd36a"], transmutation: ["swirl", "#3fd0c0"]
});
/* the school's sign in the middle of the magic circle (viewBox -100..100) */
const FX_GLYPHS = Object.freeze({
  burst: `<polygon points="0,-62 14,-20 59,-19 23,8 36,50 0,25 -36,50 -23,8 -59,-19 -14,-20"/>`,
  ripple: `<polygon points="0,-60 52,30 -52,30"/><polygon points="0,60 52,-30 -52,-30"/>`,
  swirl: `<path d="M0,0 m0,-8 a8,8 0 1 1 -8,8 a16,16 0 1 1 16,16 a28,28 0 1 1 -28,-28 a42,42 0 1 1 42,42"/>`
});
const FX_SPELL_LIFE = 1400;
/* a cast takes the middle of the screen for about a second: the veil dims the page in the school's colour, a magic
   circle spins up, flashes, throws sparks and shows the spell's name, then everything fades. el is only checked for
   being on the page; the effect is always centred on the screen. */
function fxBurst(el, school, name) {
  const key = String(school || "").toLowerCase(), [shape, colour] = FX_SCHOOLS[key] || ["burst", "#e39a3b"];
  document.querySelectorAll(".fx-spell").forEach(old => old.remove());
  const layer = document.createElement("div");
  layer.className = "fx-spell fx-spell-" + shape;
  layer.setAttribute("aria-hidden", "true");
  layer.dataset.school = key;
  layer.style.setProperty("--fx-c", colour);
  const ticks = Array.from({ length: 24 }, (_, i) => `<line x1="0" y1="-${i % 2 ? 84 : 80}" x2="0" y2="-90" transform="rotate(${i * 15})"/>`).join("");
  const sparks = Array.from({ length: 18 }, (_, i) => `<b style="--a:${Math.round(i * 20 + Math.random() * 12)}deg;--d:${Math.round(120 + Math.random() * 90)}%"></b>`).join("");
  layer.innerHTML = `<span class="fxs-veil"></span><span class="fxs-stage"><span class="fxs-flash"></span>`
    + `<svg class="fxs-sigil" viewBox="-100 -100 200 200"><g class="fxs-outer"><circle r="92"/><circle r="78"/>${ticks}</g>`
    + `<g class="fxs-inner"><circle r="66" stroke-dasharray="6 8"/>${FX_GLYPHS[shape] || FX_GLYPHS.burst}</g></svg>`
    + `<span class="fxs-sparks">${sparks}</span></span>`
    + (name ? `<span class="fxs-name"><b>${esc(String(name))}</b>${key ? `<small>${esc(key)}</small>` : ""}</span>` : "");
  document.body.append(layer);
  setTimeout(() => layer.remove(), FX_SPELL_LIFE);
  return layer;
}
/* called by castGo after a cast went through: over the open spell window, or else the spell's bubble on the sheet */
function fxSpell(school, ed, name) {
  try {
    if (!name || !fxOn()) return;
    const open = document.querySelector("#actModal.open #actBox");
    const bubble = [...document.querySelectorAll("#rcPrepared [data-spell]")].find(b => b.dataset.spell === ed + "|" + name && b.getClientRects().length);
    const target = open || bubble;
    fx("spell", target || document.body, { tint: school, name });
  } catch (err) { console.warn("spell animation skipped", err); }
}

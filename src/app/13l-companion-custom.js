/* ---- Customized artificer companions (request from a player, 2026-12-16) ----
   A DM can allow a custom Steel Defender or Homunculus Servant. The player changes its name, size, AC, speed, hit points
   and ability scores, writes its description, adds their own effects (free text with optional dice) and adds art.
   Saved on the character as c.companionCustom[key]; blank fields keep the rules value. Keys:
     steel, steel24  Battle Smith Steel Defender (2014 Tasha's, 2024 Forge of the Artificer)
     homunculus      2014 Homunculus Servant infusion
     homunculus24    2024 Homunculus Servant spell (Forge of the Artificer)
   companionStats (13b) applies the changes, so the sheet card, HP limits and the fight window all use them.
   Everything here is player text shown to the DM and the party: it is cleaned when read (ccGet, cached per saved object) and always
   written with esc(); the art must pass picOk and CC_PIC_MAX. */
const CC_KEYS = ["steel", "steel24", "homunculus", "homunculus24"];
const CC_SIZES = ["Tiny", "Small", "Medium", "Large", "Huge"];
const CC_PIC_MAX = 40000;
/* Stay under the server's 300 KB sheet limit, with room for the rest of the sheet. */
const CC_SHEET_MAX = 280000;
const CC_MAX_EFFECTS = 10;
const CC_DICE_RE = /^(\d{1,2})d(4|6|8|10|12|20)([+-]\d{1,2})?$/;
const CC_SCORE_LABELS = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];

function ccText(v, max) {
  return typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max) : "";
}
/* A whole number in [lo, hi], or null for blank. `bad` names a field that was filled in wrongly. */
function ccInt(v, lo, hi, label, errors) {
  if (v === "" || v === null || v === undefined) return null;
  const n = typeof v === "number" ? v : String(v).trim() === "" ? NaN : Number(v);
  if (Number.isInteger(n) && n >= lo && n <= hi) return n;
  if (errors) errors.push(`${label} must be a whole number from ${lo} to ${hi}.`);
  return null;
}
/* Clean one saved customization. With `errors`, each mistake is described there (the editor); without, bad parts are dropped. */
function ccClean(raw, errors) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = {};
  const name = ccText(raw.name, 60); if (name) o.name = name;
  if (CC_SIZES.includes(raw.size)) o.size = raw.size;
  const ac = ccInt(raw.ac, 1, 30, "AC", errors); if (ac !== null) o.ac = ac;
  const hpSet = ccInt(raw.hpSet, 1, 999, "Hit point maximum", errors); if (hpSet !== null) o.hpSet = hpSet;
  const hpAdd = ccInt(raw.hpAdd, -999, 999, "Extra hit points", errors); if (hpAdd) o.hpAdd = hpAdd;
  const speed = ccText(raw.speed, 80); if (speed) o.speed = speed;
  if (Array.isArray(raw.scores)) {
    const s = CC_SCORE_LABELS.map((label, i) => ccInt(raw.scores[i], 1, 30, label, errors));
    if (s.some(x => x !== null)) o.scores = s;
  }
  const desc = ccText(raw.desc, 2000); if (desc) o.desc = desc;
  if (Array.isArray(raw.effects)) {
    const fx = [];
    raw.effects.slice(0, CC_MAX_EFFECTS).forEach((e, i) => {
      if (!e || typeof e !== "object" || Array.isArray(e)) return;
      const name = ccText(e.name, 60), text = ccText(e.text, 500), dice = ccText(e.dice, 12).replace(/\s+/g, "").toLowerCase();
      if (!name && !text && !dice) return;
      const out = { name: name || "Effect " + (i + 1), text };
      if (dice) {
        if (CC_DICE_RE.test(dice)) out.dice = dice;
        else if (errors) errors.push(`Effect ${i + 1}: dice must look like 2d6 or 3d8+2.`);
      }
      if (out.dice) out.kind = e.kind === "heal" ? "heal" : "damage";
      fx.push(out);
    });
    if (fx.length) o.effects = fx;
  }
  if (typeof raw.pic === "string" && raw.pic) {
    if (picOk(raw.pic) && raw.pic.length <= CC_PIC_MAX) o.pic = raw.pic;
    else if (errors) errors.push("That picture can't be used. Choose another one.");
  }
  return Object.keys(o).length ? o : null;
}
/* Cleaned once per saved object: the sheet and the fight window read it often. */
const CC_CACHE = new WeakMap();
function ccGet(c, key) {
  const all = c && c.companionCustom;
  if (!all || typeof all !== "object" || !CC_KEYS.includes(key) || !Object.hasOwn(all, key)) return null;
  const raw = all[key];
  if (!raw || typeof raw !== "object") return ccClean(raw);
  if (!CC_CACHE.has(raw)) CC_CACHE.set(raw, ccClean(raw));
  return CC_CACHE.get(raw);
}
/* A sheet from the campaign: keep only the known keys, cleaned (pcIncoming). */
function ccIncoming(d) {
  if (!d || typeof d !== "object" || d.companionCustom === undefined) return;
  const out = {};
  if (d.companionCustom && typeof d.companionCustom === "object" && !Array.isArray(d.companionCustom))
    for (const key of CC_KEYS) { const x = Object.hasOwn(d.companionCustom, key) ? ccClean(d.companionCustom[key]) : null; if (x) out[key] = x; }
  if (Object.keys(out).length) d.companionCustom = out; else delete d.companionCustom;
}
/* The rules stat block with the player's changes on top. `custom` carries what has no rules field. */
function ccApply(c, key, s) {
  const x = ccGet(c, key);
  if (!s || !x) return s;
  const o = { ...s, custom: { rulesName: s.name, desc: x.desc || "", effects: x.effects || [], pic: x.pic || "" } };
  if (x.name) o.name = x.name;
  if (x.size) o.size = x.size;
  if (x.ac !== undefined) o.ac = x.ac;
  if (x.speed) o.speed = x.speed;
  if (x.scores) o.scores = (s.scores || []).map((v, i) => Number.isInteger(x.scores[i]) ? x.scores[i] : v);
  o.hp = Math.max(1, (x.hpSet !== undefined ? x.hpSet : s.hp) + (x.hpAdd || 0));
  return o;
}

/* ---- the 2024 Homunculus Servant spell (Forge of the Artificer, p. 21), at spell level `sl` ---- */
function ccHomunculus24Rules(c, sl = 2) {
  const p = +c.prof || 2, atk = Number.isFinite(+c.spell?.atk) && c.spell?.atk !== "" ? +c.spell.atk : p + (+c.mods?.int || 0);
  return { name: "Homunculus Servant", hp: 5 + 5 * sl, ac: 13, hd: sl + "d4", speed: "20 ft; fly 30 ft", size: "Tiny", scores: [4, 15, 12, 10, 10, 7], hit: atk, damage: "1d6" + sgn(sl), type: "force", attacks: 1, notes: [
    "Force Strike: melee (reach 5 ft) or ranged (30 ft) attack with your spell attack modifier.",
    `Magic Bond: adds the spell level (${sl}) to its ability checks and saves.`,
    "Immune to Poison damage and to Exhaustion and Poisoned. Darkvision 60 ft. Telepathy with you up to 1 mile.",
    "Evasion while not Incapacitated. Channel Magic (Reaction): delivers your Touch spells while within 120 ft of you.",
    "Shares your Initiative and acts right after you. Without a command it Dodges and keeps out of danger."] };
}
const ccHasHomunculus24 = c => edOf(c) === "2024" && (c.prepared || []).some(p => p.ed === "2024" && p.n === "Homunculus Servant");
/* The rules stat block for `key`, or null when the character doesn't have that companion. */
function ccRules(c, key) {
  if (!c || !CC_KEYS.includes(key)) return null;
  if (key === "homunculus24") return edOf(c) === "2024" ? ccHomunculus24Rules(c) : null;
  const d = SUB_COMPANIONS[key]; if (!d || companionLevel(c, key) < d.lv) return null;
  return companionRulesStats(c, key, c.subCompanions?.[key]?.form || d.forms[0]);
}
const ccStats = (c, key) => ccApply(c, key, ccRules(c, key));

/* ---- on the sheet ---- */
function ccOpenButton(key, label = "Customize") {
  return `<button type="button" class="btn sm" data-cc-open="${esc(key)}">${esc(label)}</button>`;
}
function ccExtrasHTML(key, s) {
  const x = s && s.custom; if (!x) return "";
  const pic = picOk(x.pic) ? `<img class="cc-art" src="${esc(x.pic)}" alt="Art of ${esc(s.name)}" width="96" height="96">` : "";
  const desc = x.desc ? `<p class="cc-desc">${esc(x.desc).replace(/\n/g, "<br>")}</p>` : "";
  const fx = x.effects.map((e, i) => `<li><b>${esc(e.name)}.</b> ${esc(e.text)}${e.dice ? ` <button type="button" class="btn sm" data-cc-roll="${esc(key)}" data-cc-index="${i}">Roll ${esc(e.dice)}${e.kind === "heal" ? " healing" : ""}</button>` : ""}</li>`).join("");
  return `<div class="cc-extra">${pic}${desc}${fx ? `<ul class="plain cc-effects">${fx}</ul>` : ""}<p class="hint">Customized for your table from the ${esc(x.rulesName)} rules.</p></div>`;
}
function ccHomunculusCardHTML(c) {
  if (!ccHasHomunculus24(c)) return "";
  const s = ccStats(c, "homunculus24"); if (!s) return "";
  return `<div class="abl" data-cc-card="homunculus24"><div class="abl-h"><b>Homunculus Servant spell</b><span class="sp"></span>${ccOpenButton("homunculus24")}</div><div class="ft-desc">
    <p><b>${esc(s.name)}</b> · ${esc(s.size)} · AC ${s.ac} · ${esc(s.speed)} · HP ${s.hp} at spell level 2</p>
    <p>${esc(s.scores.join(" / "))} (STR / DEX / CON / INT / WIS / CHA)</p><p>Force Strike ${sgn(s.hit)} · ${esc(s.damage + " " + s.type)}</p>
    <p>${s.notes.map(esc).join("<br>")}</p>${ccExtrasHTML("homunculus24", s)}
    <p class="hint">Cast Homunculus Servant from the Spells box to summon it. A higher slot adds 5 HP and 1 Force Strike damage for each level above 2.</p></div></div>`;
}
/* In the spell window of the 2024 Homunculus Servant (castDialog). */
function ccSpellHTML(c, sp, ed) {
  if (!c || ed !== "2024" || sp?.n !== "Homunculus Servant" || sp?.src !== "efota" || edOf(c) !== "2024") return "";
  const s = ccStats(c, "homunculus24"); if (!s) return "";
  return `<div class="cc-spell"><p><b>Your homunculus:</b> ${esc(s.name)} · ${esc(s.size)} · AC ${s.ac} · ${esc(s.speed)} · HP ${s.hp} at level 2</p>${ccExtrasHTML("homunculus24", s)}${ccOpenButton("homunculus24", "Customize homunculus")}</div>`;
}
function ccRoll(c, key, i) {
  const s = ccStats(c, key), e = s?.custom?.effects?.[i];
  if (!e || !e.dice) return "That effect has no dice to roll.";
  return roll(s.name + " · " + e.name, e.dice, e.kind === "heal" ? "heal" : "damage", e.text.slice(0, 200));
}

/* ---- the editor (in the ability dialog, #actBox) ---- */
function ccEditorHTML(c, key, base, d) {
  const v = x => x === null || x === undefined ? "" : esc(String(x));
  const scores = CC_SCORE_LABELS.map((label, i) => `<label class="field">${label}<input type="number" min="1" max="30" step="1" data-cc-score="${i}" value="${v(d.scores?.[i])}" placeholder="${v(base.scores?.[i])}"></label>`).join("");
  const effects = (d.effects || []).map((e, i) => `<fieldset class="cc-effect" data-cc-effect="${i}"><legend>Effect ${i + 1}</legend>
      <label class="field">Name<input data-cc-ef="name" maxlength="60" value="${v(e.name)}" placeholder="Goes boom"></label>
      <label class="field">What it does<textarea data-cc-ef="text" maxlength="500" rows="2" placeholder="When it is set on fire, punctured or hit by a critical, it explodes.">${v(e.text)}</textarea></label>
      <div class="row cc-row"><label class="field">Dice to roll (optional)<input data-cc-ef="dice" maxlength="12" value="${v(e.dice)}" placeholder="3d6"></label>
      <label class="field">The roll is<select data-cc-ef="kind"><option value="damage">Damage</option><option value="heal"${e.kind === "heal" ? " selected" : ""}>Healing</option></select></label></div>
      <button type="button" class="btn sm" data-cc-del="${i}">Remove effect</button></fieldset>`).join("");
  const pic = ACTX.cc.pic;
  return `<h3 id="actTitle">Customize ${esc(base.name)}</h3>
    <p class="hint">For a version your DM allows. Blank fields keep the rules value shown in grey. Changes save with this character.</p>
    <label class="field">Name<input id="ccName" maxlength="60" value="${v(d.name)}" placeholder="${v(base.name)}"></label>
    <div class="row cc-row"><label class="field">Size<select id="ccSize"><option value="">Rules (${esc(base.size)})</option>${CC_SIZES.map(z => `<option${d.size === z ? " selected" : ""}>${z}</option>`).join("")}</select></label>
      <label class="field">AC<input id="ccAc" type="number" min="1" max="30" step="1" value="${v(d.ac)}" placeholder="${v(base.ac)}"></label>
      <label class="field">Speed<input id="ccSpeed" maxlength="80" value="${v(d.speed)}" placeholder="${v(base.speed)}"></label></div>
    <div class="row cc-row"><label class="field">Hit point maximum<input id="ccHpSet" type="number" min="1" max="999" step="1" value="${v(d.hpSet)}" placeholder="${v(base.hp)} (rules)"></label>
      <label class="field">Extra hit points (+ or −)<input id="ccHpAdd" type="number" min="-999" max="999" step="1" value="${v(d.hpAdd)}" placeholder="0"></label></div>
    <p class="hint">Leave the maximum blank to keep the rules hit points, which grow with your level. Extra hit points are added on top.</p>
    <fieldset class="cc-scores"><legend>Ability scores</legend><div class="cc-score-grid">${scores}</div></fieldset>
    <label class="field">Description<textarea id="ccDesc" maxlength="2000" rows="3" placeholder="What it looks like and how it acts">${v(d.desc)}</textarea></label>
    <h4 class="cc-h">Custom effects</h4>${effects || `<p class="hint">No custom effects yet.</p>`}
    ${(d.effects || []).length < CC_MAX_EFFECTS ? `<button type="button" class="btn sm" data-cc-add>Add an effect</button>` : ""}
    <h4 class="cc-h">Art</h4><div class="cc-pic">${picOk(pic) ? `<img class="cc-art" src="${esc(pic)}" alt="Art for ${esc(d.name || base.name)}" width="96" height="96"><button type="button" class="btn sm" data-cc-picdel>Remove art</button>` : `<span class="muted">No art</span>`}
      <label class="btn sm">${picOk(pic) ? "Change art" : "Add art"}<input type="file" accept="image/*" data-cc-pic hidden></label></div>
    <div class="cc-foot"><p class="hint cc-status" role="status" data-cc-status></p>
    <div class="row" style="justify-content:flex-end;margin-top:12px;flex-wrap:wrap">${ccGet(ACTX.c, key) ? `<button class="btn" type="button" data-cc-reset style="flex:0 0 auto">Reset to the rules</button>` : ""}<button class="btn" type="button" data-actclose style="flex:0 0 auto">Cancel</button><button class="btn primary" type="button" data-cc-save style="flex:0 0 auto">Save</button></div></div>`;
}
function ccRead() {
  const box = $("#actBox"), val = sel => box.querySelector(sel)?.value ?? "";
  return {
    name: val("#ccName"), size: val("#ccSize"), ac: val("#ccAc"), speed: val("#ccSpeed"), hpSet: val("#ccHpSet"), hpAdd: val("#ccHpAdd"),
    scores: [...box.querySelectorAll("[data-cc-score]")].map(i => i.value), desc: val("#ccDesc"),
    effects: [...box.querySelectorAll("[data-cc-effect]")].map(f => { const g = k => f.querySelector(`[data-cc-ef="${k}"]`)?.value ?? ""; return { name: g("name"), text: g("text"), dice: g("dice"), kind: g("kind") }; }),
    pic: ACTX.cc?.pic || ""
  };
}
function ccRender(draft) {
  const { c, key } = ACTX.cc, base = ccRules(c, key); if (!base) return;
  ACTX.cc.resetArmed = false;
  const box = $("#actBox"), top = box.scrollTop; /* keep the place when adding or removing an effect */
  box.innerHTML = ccEditorHTML(c, key, base, draft);
  box.scrollTop = top;
}
function ccOpen(c, key) {
  const base = ccRules(c, key);
  if (!base) { toast("This companion isn't available on this character."); return; }
  const saved = ccGet(c, key) || {};
  ACTX.c = c; ACTX.cc = { c, key, pic: saved.pic || "", resetArmed: false };
  actDialog(ccEditorHTML(c, key, base, saved));
  $("#actBox").classList.add("cc-box");
}
function ccSave() {
  const { c, key } = ACTX.cc, errors = [], clean = ccClean(ccRead(), errors);
  if (errors.length) { $("[data-cc-status]").textContent = errors.join(" "); return; }
  const all = c.companionCustom && typeof c.companionCustom === "object" && !Array.isArray(c.companionCustom) ? { ...c.companionCustom } : {};
  if (clean) all[key] = clean; else delete all[key];
  const next = Object.keys(all).length ? all : undefined;
  const size = x => new TextEncoder().encode(JSON.stringify(x)).length, grown = size({ ...c, companionCustom: next });
  if (grown > CC_SHEET_MAX && grown > size(c)) {
    $("[data-cc-status]").textContent = clean?.pic
      ? "This character sheet is too full to save more art. Remove a picture here or from another companion, then save again."
      : "This character sheet is too large to save. Remove some art or notes, then save again.";
    return;
  }
  const before = companionState(c, key);
  if (next) c.companionCustom = next; else delete c.companionCustom;
  ccFitHP(c, key, before);
  pcRecompute(c); pcPersist(); actClose();
  toast(clean ? `Saved ${clean.name || ccRules(c, key)?.name || "your companion"}.` : "Nothing to change: it uses the rules.");
}
/* A new maximum: a companion at full HP stays full; otherwise its HP is kept within the new maximum. */
function ccFitHP(c, key, before) {
  const x = c.subCompanions?.[key], after = before && companionState(c, key);
  if (!x || !after || !Number.isFinite(+x.hp)) return;
  if (before.current > 0 && before.current === before.hp) x.hp = after.hp;
  else x.hp = Math.min(Math.trunc(+x.hp), after.hp);
}
function ccReset() {
  const { c, key } = ACTX.cc, before = companionState(c, key);
  if (c.companionCustom && Object.hasOwn(c.companionCustom, key)) {
    const rest = { ...c.companionCustom }; delete rest[key];
    if (Object.keys(rest).length) c.companionCustom = rest; else delete c.companionCustom;
  }
  ccFitHP(c, key, before);
  pcRecompute(c); pcPersist(); actClose();
  toast(`${ccRules(c, key)?.name || "The companion"} is back to the rules.`);
}
/* Art: shrunk in the browser to a small data URL, like portraits. */
function ccPic(input) {
  const f = input.files && input.files[0]; input.value = ""; if (!f || !ACTX.cc) return;
  const cc = ACTX.cc;
  picShrink(f, 192).then(u => {
    if (ACTX.cc !== cc || !$("#actModal.open [data-cc-save]")) return;
    if (!picOk(u) || u.length > CC_PIC_MAX) { $("[data-cc-status]").textContent = "That picture is too large. Try a smaller one."; return; }
    const draft = ccRead(); cc.pic = u; draft.pic = u; ccRender(draft);
  }).catch(() => { const s = $("[data-cc-status]"); if (s) s.textContent = "Couldn't use that picture. Try a different image."; });
}
/* Clicks inside the ability dialog; true when handled. */
function ccDialogClick(e) {
  const open = e.target.closest("[data-cc-open]");
  if (open) { if (ACTX.c) ccOpen(ACTX.c, open.dataset.ccOpen); return true; }
  if (!ACTX.cc || !$("#actBox [data-cc-save]")) return false;
  if (e.target.closest("[data-cc-save]")) { ccSave(); return true; }
  if (e.target.closest("[data-cc-add]")) { const d = ccRead(); if (d.effects.length < CC_MAX_EFFECTS) d.effects.push({ name: "", text: "", dice: "", kind: "damage" }); ccRender(d); $("#actBox [data-cc-effect]:last-of-type input")?.focus(); return true; }
  const del = e.target.closest("[data-cc-del]");
  if (del) { const d = ccRead(); d.effects.splice(+del.dataset.ccDel, 1); ccRender(d); return true; }
  if (e.target.closest("[data-cc-picdel]")) { ACTX.cc.pic = ""; ccRender(ccRead()); return true; }
  const reset = e.target.closest("[data-cc-reset]");
  if (reset) {
    if (!ACTX.cc.resetArmed) { ACTX.cc.resetArmed = true; reset.textContent = "Press again to reset"; $("[data-cc-status]").textContent = "This removes the name, numbers, effects and art you set."; return true; }
    ccReset(); return true;
  }
  return false;
}

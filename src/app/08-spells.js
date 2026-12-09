/* 08-spells.js: Spells tab: the spell browser. */

/* ======================= Spell browser (SRD 5.1 / 5.2) ======================= */
const SP = { data: null, ed: "2024", levels: new Set(), open: new Set(), expandAll: false, all: false };
const SAVE_ABBR = { STR: "Strength", DEX: "Dexterity", CON: "Constitution", INT: "Intelligence", WIS: "Wisdom", CHA: "Charisma" };
const ordinal = n => n === 0 ? "Cantrip" : n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th") + " level";
function spTimeCat(t) {
  const x = t.toLowerCase();
  if (x.includes("bonus action")) return "Bonus Action";
  if (x.startsWith("reaction") || x.startsWith("1 reaction")) return "Reaction";
  if (x.startsWith("action") || x.startsWith("1 action")) return "Action";
  return "Longer";
}
// Tasha's 2014 base class list. Names here match existing catalog entries.
const ARTIFICER_SPELLS = new Set([
  "Acid Splash", "Booming Blade", "Create Bonfire", "Dancing Lights", "Fire Bolt", "Frostbite", "Green-Flame Blade",
  "Guidance", "Light", "Lightning Lure", "Mage Hand", "Magic Stone", "Mending", "Message", "Poison Spray",
  "Prestidigitation", "Ray of Frost", "Resistance", "Shocking Grasp", "Spare the Dying", "Sword Burst", "Thorn Whip", "Thunderclap",
  "Absorb Elements", "Alarm", "Catapult", "Cure Wounds", "Detect Magic", "Disguise Self", "Expeditious Retreat",
  "Faerie Fire", "False Life", "Feather Fall", "Grease", "Identify", "Jump", "Longstrider", "Purify Food and Drink", "Sanctuary", "Snare", "Tasha's Caustic Brew", "Caustic Brew",
  "Aid", "Alter Self", "Arcane Lock", "Blur", "Continual Flame", "Darkvision", "Enhance Ability", "Enlarge/Reduce",
  "Heat Metal", "Invisibility", "Lesser Restoration", "Levitate", "Magic Mouth", "Magic Weapon", "Protection from Poison",
  "Pyrotechnics", "Rope Trick", "See Invisibility", "Skywrite", "Spider Climb", "Web",
  "Blink", "Catnap", "Create Food and Water", "Dispel Magic", "Elemental Weapon", "Flame Arrows", "Fly", "Glyph of Warding",
  "Haste", "Intellect Fortress", "Protection from Energy", "Revivify", "Tiny Servant", "Water Breathing", "Water Walk",
  "Arcane Eye", "Elemental Bane", "Fabricate", "Freedom of Movement", "Leomund's Secret Chest", "Secret Chest", "Mordenkainen's Faithful Hound",
  "Faithful Hound", "Mordenkainen's Private Sanctum", "Private Sanctum", "Otiluke's Resilient Sphere", "Resilient Sphere",
  "Stone Shape", "Stoneskin", "Summon Construct", "Animate Objects", "Bigby's Hand", "Arcane Hand", "Creation", "Greater Restoration",
  "Skill Empowerment", "Transmute Rock", "Wall of Stone"
].map(name => name.toLowerCase()));
const REVISED_ARTIFICER_SPELLS = new Set([
  // Eberron: Forge of the Artificer, base-class cantrip table (revised printing).
  "acid splash", "dancing lights", "elementalism", "fire bolt", "guidance", "light", "mage hand", "mending",
  "message", "poison spray", "prestidigitation", "ray of frost", "resistance", "shocking grasp", "spare the dying",
  "thunderclap", "true strike",
  "cure wounds", "detect magic", "expeditious retreat", "faerie fire", "feather fall", "grease", "identify",
  "alarm", "disguise self", "false life", "jump", "longstrider", "purify food and drink", "sanctuary",
  "aid", "alter self", "arcane lock", "arcane vigor", "blur", "continual flame", "darkvision", "dragon's breath", "enhance ability", "enlarge/reduce",
  "heat metal", "invisibility", "lesser restoration", "levitate", "magic mouth", "magic weapon", "protection from poison",
  "rope trick", "see invisibility", "spider climb", "web", "blink", "create food and water", "dispel magic", "fly", "glyph of warding",
  "haste", "protection from energy", "revivify", "water breathing", "water walk", "arcane eye", "fabricate", "faithful hound",
  "freedom of movement", "private sanctum", "resilient sphere", "secret chest", "stone shape", "stoneskin", "summon construct", "animate objects", "arcane hand",
  "creation", "greater restoration", "wall of stone"
]);
// These exact legacy printings are searchable class references, not prepare/cast records.
const ARTIFICER_REFERENCE_PRINTINGS = new Map([
  ["booming blade", "tce"], ["green-flame blade", "tce"], ["lightning lure", "tce"], ["sword burst", "tce"],
  ["tasha's caustic brew", "tce"], ["intellect fortress", "tce"], ["summon construct", "tce"],
  ["frostbite", "xge"], ["thunderclap", "xge"], ["catapult", "xge"], ["catnap", "xge"],
  ["thorn whip", "phb-2014"], ["elemental weapon", "phb-2014"], ["create bonfire", "xge"],
  ["magic stone", "xge"], ["snare", "xge"], ["pyrotechnics", "xge"], ["skywrite", "xge"],
  ["flame arrows", "xge"], ["tiny servant", "xge"], ["elemental bane", "xge"],
  ["skill empowerment", "xge"], ["transmute rock", "xge"],
]);
function spPrep(s, ed, i) {
  s.id = ed + "-" + i;
  const artificerSpells = ed === "2014" ? ARTIFICER_SPELLS : REVISED_ARTIFICER_SPELLS;
  const name = s.n.toLowerCase().replaceAll("’", "'");
  const source = ARTIFICER_REFERENCE_PRINTINGS.get(name);
  // Tag exact legacy references without turning them into preparation choices or tagging other printings.
  const eligible = source && spellRulesIncomplete(s)
    ? ed === "2014" && s.src === source && s.ed === "2014"
    : !s.referenceOnly && artificerSpells.has(name);
  if (!s.hb && eligible && !s.c.includes("Artificer")) {
    s.c.push("Artificer");
  }
  s.tc = spTimeCat(s.t);
  s.ts = s.tc === "Longer" ? s.t : s.tc;
  if (s.sv) s.save = SAVE_ABBR[s.sv] || s.sv;
  else { const m = s.d.match(/(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/i); s.save = m ? cap1(m[1].toLowerCase()) : ""; }
  if (!s.at && /(melee|ranged) spell attack/i.test(s.d)) s.at = /ranged spell attack/i.test(s.d) ? "ranged" : "melee";
  s.hay = [s.n, ...(s.aliases || [])].join(" ").toLowerCase();
  s.hayD = s.hay + " " + (s.d + " " + s.h).toLowerCase();
  return s;
}
function spLoad() {
  if (SP.data) return;
  const raw = dmData("spellData");
  // Resolve the named book references to their canonical playable SRD spell for search.
  for (const s of raw["2014"].filter(s => s.srdSpell)) {
    const canonical = raw["2014"].find(x => x.n === s.srdSpell && !x.src && !x.ref);
    if (canonical) canonical.aliases = [...new Set([...(canonical.aliases || []), s.n])];
  }
  for (const ed of Object.keys(raw)) raw[ed].forEach((s, i) => spPrep(s, ed, i));
  SP.data = raw;
  hbSpellsApply();
  const all = [...raw["2014"], ...raw["2024"]];
  const fillSel = (id, vals) => vals.forEach(v => $(id).insertAdjacentHTML("beforeend", `<option>${esc(v)}</option>`));
  fillSel("#spClass", [...new Set(all.flatMap(s => s.c))].sort());
  fillSel("#spSchool", [...new Set(all.map(s => s.s))].sort());
  fillSel("#spDmg", [...new Set(all.map(s => s.dt).filter(Boolean))].sort());
  $("#spBook").innerHTML = bookOptions(all);
}
const FAV_KEY = "dmforge.favspells";
let favs = new Set(); try { favs = new Set(JSON.parse(localStorage.getItem(FAV_KEY) || "[]")); } catch { }
const favKey = s => SP.ed + ":" + s.n;
function toggleFav(s) { const k = favKey(s); favs.has(k) ? favs.delete(k) : favs.add(k); try { localStorage.setItem(FAV_KEY, JSON.stringify([...favs])); } catch { } }

function spFiltered() {
  const q = $("#spQ").value.trim().toLowerCase(), inD = $("#spInDesc").checked;
  const cls = $("#spClass").value, sch = $("#spSchool").value, tm = $("#spTime").value, conc = $("#spConc").value;
  const dmg = $("#spDmg").value, sv = $("#spSave").value, book = $("#spBook").value, rit = $("#spRitual").checked, noM = $("#spNoM").checked, fav = $("#spFav").checked;
  const words = q.split(/\s+/).filter(Boolean);
  const policy = currentSourceRules();
  let list = SP.data[SP.ed].filter(s => !s.pend && !s.shadow && (!policy?.strict || sourceAllowed(policy, s.src, s.hb)) &&
    (!words.length || words.every(w => (inD ? s.hayD : s.hay).includes(w))) &&
    (!SP.levels.size || SP.levels.has(s.l)) && (!cls || s.c.includes(cls)) && (!sch || s.s === sch) &&
    (!tm || s.tc === tm) && (conc === "" || s.co === +conc) && (!dmg || s.dt === dmg) &&
    (!sv || (sv === "attack" ? !!s.at : s.save === sv)) && (!rit || s.ri) && (!noM || !s.cp.includes("M")) && (!fav || favs.has(favKey(s))) && bookOk(s, book));
  const byName = (a, b) => a.n.localeCompare(b.n);
  list.sort($("#spSort").value === "name" ? byName : (a, b) => a.l - b.l || byName(a, b));
  return list;
}
function spFormat(text) {
  // escape, then light markdown: **bold**, pipe tables, bullet lists
  const paras = text.split(/\n\s*\n|\n(?=\s*[-*] )|\n(?=\|)/).map(p => p.trim()).filter(Boolean);
  let h = "", table = [], list = [];
  const inline = t => esc(t).replace(/\*\*\*(.+?)\*\*\*/g, "<b><i>$1</i></b>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/_(.+?)_/g, "<i>$1</i>");
  const flushT = () => { if (!table.length) return; h += `<table class="sp-table">${table.map((r, i) => `<tr>${r.map(c => i === 0 ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</table>`; table = []; };
  const flushL = () => { if (!list.length) return; h += `<ul class="plain">${list.map(x => `<li>${inline(x)}</li>`).join("")}</ul>`; list = []; };
  for (const p of paras) {
    if (p.startsWith("|")) { flushL(); if (/^\|[\s|:-]+\|$/.test(p)) continue; table.push(p.replace(/^\||\|$/g, "").split("|").map(c => c.trim())); continue; }
    flushT();
    if (/^[-*] /.test(p)) { list.push(p.slice(2)); continue; }
    flushL(); h += `<p>${inline(p).replace(/\n/g, "<br>")}</p>`;
  }
  flushT(); flushL();
  return h;
}
function spDetail(s, { edition = SP.ed, actions = true } = {}) {
  const comps = s.cp.split("").join(", ") + (s.m ? ` (${s.m})` : "");
  const higher=summonHigherRules(s,edition);
  return `<div class="sp-detail">
    <div class="muted"><i>${s.l ? `Level ${s.l} ${esc(s.s)}` : `${esc(s.s)} cantrip`}${s.ri ? " (ritual)" : ""}${s.c.length ? ` · ${esc(s.c.join(", "))}` : ""}</i></div>
    <div class="sp-stats"><div><span>Casting time</span>${esc(s.t)}${s.ri ? " or ritual" : ""}</div><div><span>Range</span>${esc(s.r)}</div><div><span>Components</span>${esc(comps)}</div><div><span>Duration</span>${s.co && !/concentration/i.test(s.du) ? "Concentration, " : ""}${esc(s.du)}</div></div>
    ${s.srdSpell ? `<p class="hint">Full rules from SRD 5.1 (called ${esc(s.srdSpell)} there).</p>` : spellRulesIncomplete(s)?`<p class="hint">Reference only — complete rules are not available for preparation or casting.</p>`:""}
    ${spFormat(s.d)}
    ${higher ? `<p><b><i>${edition === "2024" ? "Using a Higher-Level Spell Slot." : "At Higher Levels."}</i></b> ${spFormat(higher).replace(/^<p>|<\/p>$/g, "")}</p>` : ""}
    ${summonSpiritHTML(s, edition)}
    ${conditionLinksHTML(edition, s.d + " " + (higher || ""))}
    ${bookLine(s)}
    ${actions ? `<div class="actions"><button class="btn sm" data-sp="copy" data-id="${s.id}">Copy spell</button><button class="btn sm" data-sp="fav" data-id="${s.id}">${favs.has(favKey(s)) ? "★ Remove favorite" : "☆ Add favorite"}</button>${spPrepBtn(s)}</div>` : ""}
  </div>`;
}
function prepSpellInfoButton(s) {
  return `<button type="button" class="prep-spell-info" data-prep-spell-info="${esc(s.id)}" aria-haspopup="dialog" aria-label="Spell details: ${esc(s.n)}"><b>${esc(s.n)}</b> <span class="prep-spell-info-link" aria-hidden="true">Details</span></button>`;
}
$("#rosterMain").addEventListener("click", event => {
  const trigger = event.target.closest("[data-prep-spell-info]");
  if (!trigger) return;
  const id = trigger.dataset.prepSpellInfo, ed = id.split("-")[0];
  const s = spFind(id);
  if (s) characterReference(s.n, `<p class="hint">${esc(ed)} rules · Viewing details doesn’t prepare or cast the spell.</p>${spDetail(s, { edition: ed, actions: false })}`, trigger);
});
function spRow(s) {
  const open = SP.expandAll || SP.open.has(s.id), fav = favs.has(favKey(s));
  return `<div class="sp-row sch-${String(s.s || "").toLowerCase()} ${open ? "open" : ""}" data-id="${s.id}">
    <div class="sp-head" data-sp="toggle" data-id="${s.id}" role="button" tabindex="0" aria-expanded="${open}">
      <button class="sp-star ${fav ? "on" : ""}" data-sp="fav" data-id="${s.id}" title="${fav ? "Remove favorite" : "Add favorite"}" aria-label="Favorite">${fav ? "★" : "☆"}</button>
      <b class="sp-name">${esc(s.n)}</b>
      <span class="sp-meta">${esc(s.s)}</span>
      <span class="sp-meta hide-sm">${esc(s.ts.length > 22 ? s.tc + "*" : s.ts)}</span>
      <span class="sp-meta hide-sm">${esc(s.r)}</span>
      <span class="sp-tags">${s.hb ? `<span class="tag gold" title="Homebrew spell">Homebrew</span>` : ""}${bookTag(s)}${spellRulesIncomplete(s)&&!s.srdSpell?`<span class="tag" title="Complete rules unavailable">Reference</span>`:""}${s.co ? `<span class="tag" title="Concentration">C</span>` : ""}${s.ri ? `<span class="tag" title="Ritual">R</span>` : ""}${s.dt ? `<span class="tag hide-sm">${esc(s.dt)}</span>` : ""}${spTargetPC() && isPrep(spTargetPC(),s.n,SP.ed,s) ? `<span class="tag gold" title="Prepared for ${esc(spTargetPC().name)}">✦</span>` : ""}</span>
    </div>
    ${open ? spDetail(s) : ""}
  </div>`;
}
/* The Spells tab starts folded to one line (owner, 2026-12-09): the list shows once a level is picked, a search typed or a
   filter set, or after "Open all". spShowingText says what's on show, with a Clear link. */
const spLvName = l => l === 0 ? "cantrips" : ordinal(l).replace(/ level$/, "");
function spBrowsing() { return !!($("#spQ").value.trim() || SP.levels.size || SP.all || (typeof spFilterCount === "function" && spFilterCount())); }
function spShowingText() {
  const parts = [], lv = [...SP.levels].sort((a, b) => a - b), q = $("#spQ").value.trim();
  if (lv.length) { const named = lv.map(spLvName), only0 = lv.length === 1 && lv[0] === 0; parts.push(only0 ? "cantrips" : named.join(", ") + (lv.some(l => l > 0) ? " level" : "")); }
  if (q) parts.push(`“${esc(q.slice(0, 40))}”`);
  const n = typeof spFilterCount === "function" ? spFilterCount() - lv.length : 0;
  if (n > 0) parts.push(`${n} filter${n > 1 ? "s" : ""}`);
  if (!parts.length && SP.all) parts.push("every spell");
  return parts.length ? `Showing ${parts.join(" · ")} · <a href="#spells" data-sp-clear>Clear</a>` : "";
}
function renderSpells() {
  spLoad(); renderSpTargets(); SP.ed = lockCampaignEdition("spEd", SP.ed);
  const list = spFiltered(), total = SP.data[SP.ed].length, browsing = spBrowsing();
  $("#spShowing").innerHTML = browsing ? spShowingText() : "";
  $("#spCountCard").hidden = !browsing;
  if (!browsing) {
    $("#spList").innerHTML = `<div class="card sp-fold"><button type="button" class="sp-fold-open" data-sp-all aria-expanded="false"><span class="sp-fold-t"><span aria-hidden="true">▸</span> Spells</span> <small>${list.length.toLocaleString("en-US")} spells. Pick a level or search to see them.</small> <b>Open all</b></button></div>`;
    return;
  }
  $("#spCount").innerHTML = `Showing <b>${list.length}</b> of ${total} ${SP.ed} spells (SRD ${SP.ed === "2024" ? "5.2" : "5.1"} and extra books)`;
  if (!list.length) { $("#spList").innerHTML = `<div class="card empty"><h2>No spells found</h2><p>Loosen a filter or clear them all.</p></div>`; return; }
  let h = "", last = null;
  const byLevel = $("#spSort").value === "level";
  for (const s of list) {
    if (byLevel && s.l !== last) { if (last !== null) h += `</div>`; h += `<div class="sec sp-group"><div class="sec-h"><h3>${s.l === 0 ? "Cantrips" : ordinal(s.l) + " spells"}</h3><span class="sp"></span><span class="muted" style="font-size:14px">${list.filter(x => x.l === s.l).length}</span></div>`; last = s.l; }
    h += spRow(s);
  }
  if (byLevel) h += `</div>`; else h = `<div class="sec sp-group">${h}</div>`;
  $("#spList").innerHTML = h;
}
function spText(s) {
  return `${s.n}\n${s.l ? `Level ${s.l} ${s.s}` : `${s.s} cantrip`}${s.c.length ? ` (${s.c.join(", ")})` : ""}\nCasting Time: ${s.t}${s.ri ? " or Ritual" : ""}\nRange: ${s.r}\nComponents: ${s.cp.split("").join(", ")}${s.m ? ` (${s.m})` : ""}\nDuration: ${s.co && !/concentration/i.test(s.du) ? "Concentration, " : ""}${s.du}\n\n${s.d.replace(/\*\*/g, "")}${s.h ? `\n\n${edition === "2024" ? "Using a Higher-Level Spell Slot" : "At Higher Levels"}: ${s.h}` : ""}`;
}
const spFind = id => SP.data[id.split("-")[0]][+id.split("-")[1]];
function syncSpellLevelButtons() {
  $$("#spLevels .chip").forEach(button => {
    const selected = SP.levels.has(+button.dataset.l);
    button.classList.toggle("on", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}
let spTimer = null;
const spRerender = () => { clearTimeout(spTimer); spTimer = setTimeout(renderSpells, 110); };
(function initSpells() {
  $("#spForm").addEventListener("input", e => { if (e.target.name === "spEd") { SP.ed = e.target.value; SP.open.clear(); } spRerender(); });
  $("#spLevels").addEventListener("click", e => { const c = e.target.closest(".chip"); if (!c) return; const l = +c.dataset.l; SP.levels.has(l) ? SP.levels.delete(l) : SP.levels.add(l); syncSpellLevelButtons(); renderSpells(); });
  $("#spReset").addEventListener("click", () => {
    $("#spQ").value = ""; ["#spClass", "#spSchool", "#spTime", "#spConc", "#spDmg", "#spSave", "#spBook"].forEach(id => $(id).value = "");
    ["#spInDesc", "#spRitual", "#spNoM", "#spFav"].forEach(id => $(id).checked = false);
    SP.levels.clear(); SP.all = false; syncSpellLevelButtons(); renderSpells();
  });
  $("#spExpand").addEventListener("click", () => { SP.expandAll = !SP.expandAll; if (!SP.expandAll) SP.open.clear(); $("#spExpand").textContent = SP.expandAll ? "Collapse all" : "Expand all"; renderSpells(); });
  const act = async (e) => {
    const b = e.target.closest("[data-sp]"); if (!b) return; const s = spFind(b.dataset.id);
    if (b.dataset.sp === "fav") { e.stopPropagation(); toggleFav(s); }
    else if (b.dataset.sp === "prep") { e.stopPropagation(); spPrepToggle(s); }
    else if (b.dataset.sp === "copy") { try { await navigator.clipboard.writeText(spText(s)); toast(`${s.n} copied`); } catch { toast("Couldn't copy here"); } return; }
    else { SP.open.has(s.id) ? SP.open.delete(s.id) : SP.open.add(s.id); if (SP.expandAll && !SP.open.has(s.id)) { SP.expandAll = false; $("#spExpand").textContent = "Expand all"; } }
    const selector = `#spList .sp-row[data-id="${s.id}"]`, row = $(selector);
    if (row) {
      const focused = row.contains(document.activeElement);
      const kind = document.activeElement?.dataset.sp;
      row.outerHTML = spRow(s);
      if (focused) ($(selector + ` [data-sp="${kind || "toggle"}"]`) || $(selector + " .sp-head"))?.focus({ preventScroll: true });
    }
    if (b.dataset.sp === "fav" && $("#spFav").checked) renderSpells();
  };
  $("#spList").addEventListener("click", e => { if (e.target.closest("[data-sp-all]")) { SP.all = true; renderSpells(); setTimeout(() => $("#spList .fold-all, #spList .fold-btn")?.focus({ preventScroll: true })); return; } act(e); });
  $("#spShowing").addEventListener("click", e => { if (e.target.closest("[data-sp-clear]")) { e.preventDefault(); $("#spReset").click(); $("#spQ").focus({ preventScroll: true }); } });
  $("#spList").addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches(".sp-head")) { e.preventDefault(); act(e); } });
})();
function openSpellsFor(cls, maxLevel, hasCantrips) {
  spLoad();
  $("#spReset").click();
  $("#spClass").value = cls;
  for (let l = hasCantrips ? 0 : 1; l <= maxLevel; l++) SP.levels.add(l);
  syncSpellLevelButtons();
  location.hash = "spells"; renderSpells();
}

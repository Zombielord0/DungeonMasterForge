/* Sorcerer origin features on the sheet (2026-12-17, Sorcerer QA): Shadow Magic, Storm Sorcery, Divine Soul, Aberrant Mind,
   Wild Magic Surge and its helpers. This file only adds entries to SUB_ABL (07a) and ACT (13b), which both exist already, and
   defines sorcererPassives(c, F), called from pcFx (13b), for the always-on resistances and notes.
   Feature names are the printed ones, so a 2014 character and a 2024 character keeping an older origin share the entries. */
const sorcOrigin = (c, ...names) => Math.max(0, ...names.map(n => characterSubclassLevel(c, "Sorcerer", n)));
const sorcRes = (n, mx, rc) => [n, mx, rc];

Object.assign(SUB_ABL, {
  /* Shadow Magic (Xanathar's) and Shadow Sorcery (Rise of the Hollow Wizard) */
  "Strength of the Grave": { book: true, when: "When reduced to 0 HP", res: sorcRes("Strength of the Grave", () => 1, "long"),
    text: c => "When damage would drop you to 0 hit points and it isn't radiant damage or a critical hit, make a Charisma save (DC 5 + the damage taken). On a success you drop to " + (c.subclass === "Shadow Sorcery" ? "Charisma modifier + Sorcerer level" : "1") + " hit points instead. Once you succeed you can't use it again until you finish a long rest." },
  "Power of Shadow": { book: true, when: "When reduced to 0 HP", res: sorcRes("Strength of the Grave", () => 1, "long"),
    text: () => "Eyes of the Dark: Darkvision 120 feet and Blindsight 10 feet; you see normally through Darkness your spells create. Strength of the Grave: if damage would drop you to 0 hit points and not kill you outright, make a Charisma save (DC 5 + the damage taken); on a success you have your Charisma modifier + Sorcerer level hit points instead. After you succeed you can't use it again until a long rest." },
  "Hound of Ill Omen": { book: true, when: "Bonus action", uses: "sorc",
    text: () => "Spend 3 Sorcery Points to summon a hound of ill omen against one creature you can see within 120 feet. It uses the dire wolf's statistics but is Medium and a monstrosity, with temporary hit points equal to half your Sorcerer level. It moves through creatures and objects as difficult terrain (5 force damage if it ends its turn inside an object), always knows its target's location, appears within 30 feet of the target, moves only toward the target and attacks only it (opportunity attacks only against it). While it is within 5 feet of the target, the target has disadvantage on saves against your spells. It lasts 5 minutes or until it or its target drops to 0." },
  "Beasts of Ill Omen": { book: true, when: "Bonus action", uses: "sorc",
    text: () => "Spend 3 Sorcery Points to cast Summon Beast as a bonus action without a slot, without preparing it and without Material components. The beast looks made of shadow, and enemies within 5 feet of it have disadvantage on saves against your spells. You may make the casting not require Concentration; its duration is then 1 minute, ending early if you cast it again." },
  "Shadow Walk": { book: true, when: "Bonus action, in dim light or darkness",
    text: () => "While you are in dim light or darkness, teleport up to 120 feet to an unoccupied space you can see that is also in dim light or darkness." },
  "Umbral Form": { book: true, when: "Bonus action", uses: "sorc", resRules: "2024", res: sorcRes("Umbral Form (free use)", () => 1, "long"),
    text: c => c.subclass === "Shadow Sorcery"
      ? "While Innate Sorcery is active you can adopt a shadowy form until it ends or you end it (no action). You move through creatures and objects as difficult terrain (1d10 force damage if you end your turn inside one) and have resistance to all damage except force and radiant. Once used, you can't use it again until a long rest unless you spend 6 Sorcery Points (no action)."
      : "Spend 6 Sorcery Points as a bonus action to become a shadow for 1 minute: resistance to all damage except force and radiant, and you move through creatures and objects as difficult terrain (5 force damage if you end your turn inside an object). It ends early if you are incapacitated, die, or dismiss it as a bonus action." },
  "Eyes of the Dark": { book: true, when: "Passive",
    text: c => c.subclass === "Shadow Sorcery"
      ? "Darkvision 120 feet and Blindsight 10 feet. You see normally through any area of Darkness a spell you cast creates."
      : "Darkvision 120 feet. From Sorcerer level 3 you know Darkness (it doesn't count against your spells known) and can cast it with 2 Sorcery Points or a slot. Cast with points, you can see through its darkness." },
  /* Storm Sorcery */
  "Tempestuous Magic": { book: true, when: "Bonus action, before or after casting",
    text: () => "Immediately before or after you cast a spell of level 1 or higher, fly up to 10 feet without provoking opportunity attacks." },
  "Heart of the Storm": { book: true, when: "Passive",
    text: c => "Resistance to lightning and thunder damage (applied to your sheet). When you start casting a level 1+ spell that deals lightning or thunder damage, creatures of your choice you can see within 10 feet take lightning or thunder damage (your choice) equal to " + Math.floor(Math.max(1, sorcOrigin(c, "Storm Sorcery")) / 2) + " (half your Sorcerer level)." },
  "Storm Guide": { book: true, when: "Action / bonus action",
    text: () => "If it is raining, use an action to stop the rain in a 20-foot-radius sphere around you (end it as a bonus action). If it is windy, use a bonus action each round to choose the wind's direction in a 100-foot-radius sphere until the end of your next turn." },
  "Storm's Fury": { book: true, when: "Reaction, when hit by a melee attack",
    text: () => "Deal lightning damage equal to your Sorcerer level to the attacker, who also makes a Strength save against your spell save DC or is pushed up to 20 feet away." },
  "Wind Soul": { book: true, when: "Action", res: sorcRes("Wind Soul", () => 1, "short"),
    text: c => "Immunity to lightning and thunder damage and a magical flying speed of 60 feet (applied to your sheet). As an action, reduce your flying speed to 30 feet for 1 hour and give " + Math.max(1, 3 + c.mods.cha) + " creatures within 30 feet a magical flying speed of 30 feet for 1 hour. Once used, you can't do so again until a short or long rest." },
  /* Divine Soul */
  "Empowered Healing": { book: true, when: "When healing dice are rolled", uses: "sorc",
    text: () => "When you or an ally within 5 feet rolls dice to determine healing from a spell, spend 1 Sorcery Point to reroll any number of those dice once (not while incapacitated). Once per turn." },
  "Otherworldly Wings": { book: true, when: "Bonus action",
    text: () => "Manifest spectral wings for a flying speed of 30 feet. They last until you are incapacitated, die, or dismiss them as a bonus action." },
  "Unearthly Recovery": { book: true, when: "Bonus action, below half hit points", res: sorcRes("Unearthly Recovery", () => 1, "long"),
    text: () => "As a bonus action with fewer than half your hit points, regain hit points equal to half your hit point maximum. Once used, you can't use it again until a long rest." },
  /* Aberrant Mind */
  "Psychic Defenses": { book: true, when: "Passive",
    text: () => "Resistance to psychic damage (applied to your sheet) and advantage on saves against being charmed or frightened." },
  /* Wild Magic (both editions) */
  "Wild Magic Surge": { when: "After casting a Sorcerer spell" },
  "Controlled Chaos": { when: "Whenever a surge table roll is called for" },
  "Spell Bombardment": { when: "On spell damage" }
});

/* ---- the Wild Magic Surge tables, read from the book text ---- */
const SURGE_TABLES = {};
function surgeParse(text) {
  const rows = [];
  for (const line of String(text || "").split("\n")) {
    const m = line.trim().match(/^(\d\d)\s*[–-]\s*(\d\d)\s*[.:]\s*(.+)$/);
    if (m) rows.push({ lo: +m[1] || 100, hi: +m[2] || 100, text: m[3].trim() });
  }
  return rows;
}
function surgeTable(ed) {
  if (SURGE_TABLES[ed]) return SURGE_TABLES[ed];
  if (ed === "2024") {
    const row = (SUB_FEATS["2024|Wild Magic Sorcery"] || []).find(r => r[1] === "Wild Magic Surge");
    return (SURGE_TABLES[ed] = surgeParse(row && row[2]));
  }
  return null;
}
/* The 2014 table is in the Player's Handbook reference, which loads on first use: ask early, use it when it is here. */
let surgeLoading = false;
function surgeLoad2014() {
  if (SURGE_TABLES["2014"] || surgeLoading || typeof compendiumCatalog !== "function") return;
  surgeLoading = true;
  compendiumCatalog("forge-book-references-2014", "bookReferences2014").then(rows => {
    const ref = (rows || []).find(r => r.kind === "Subclass" && r.name === "Wild Magic" && r.src === "phb-2014");
    const row = ref && (ref.details || []).find(d => d[0] === "Wild Magic (1st level)");
    const t = row ? surgeParse(row[1]) : [];
    if (t.length) SURGE_TABLES["2014"] = t;
  }).catch(() => { surgeLoading = false; });
}
function surgeRoll(c, ed) {
  const t = ed === "2014" ? SURGE_TABLES["2014"] : surgeTable(ed);
  if (!t || !t.length) { surgeLoad2014(); return null; }
  const n = rollDice("1d100").total, row = t.find(r => n >= r.lo && n <= r.hi);
  return { n, text: row ? row.text : "(no entry)" };
}
const surgeRange = r => String(r.lo).padStart(2, "0") + "–" + String(r.hi === 100 ? 0 : r.hi).padStart(2, "0");

let umbralPaid = false;
const umbralRes = c => c.subclass === "Shadow Sorcery" ? pcResources(c).find(x => x.key === subAblKey("Umbral Form")) : null;
const umbralFree = c => { const r = umbralRes(c); return !!r && resLeft(c, r) > 0; };
Object.assign(ACT, {
  "Power of Shadow": { kind: "instant", use: c => "Strength of the Grave: Charisma save DC 5 + the damage taken; on a success you drop to " + Math.max(1, c.mods.cha + sorcOrigin(c, "Shadow Sorcery")) + " hit points instead." },
  "Wild Magic Surge": {
    kind: "instant", noCost: true,
    choices: c => {
      const ed = edOf(c), o = [["check", ed === "2024" ? "Roll the d20 (20 = surge)" : "Roll the d20 (1 = surge)"], ["table", "Roll on the surge table now"]];
      if (sorcOrigin(c, "Wild Magic", "Wild Magic Sorcery") >= 14) o.push(["twice", "Controlled Chaos: roll twice, keep one"]);
      const tides = pcResources(c).find(r => r.key === subAblKey("Tides of Chaos"));
      if (tides && resLeft(c, tides) < 1) o.push(["tides", ed === "2024" ? "Cast a slotted spell with Tides of Chaos spent (surge restores it)" : "DM calls a surge while Tides of Chaos is spent (restores it)"]);
      return o;
    },
    use: (c, ch) => {
      const ed = edOf(c), subEd = ed;
      if (ed === "2014") surgeLoad2014();
      const one = () => surgeRoll(c, subEd);
      if (ch === "check") {
        const d = rollDice("1d20").total, hit = ed === "2024" ? d === 20 : d === 1;
        if (!hit) return "Wild Magic Surge check: d20 = " + d + ". No surge.";
        const r = one(); return r ? "Wild Magic Surge check: d20 = " + d + ", a surge! Table d100 = " + r.n + ": " + r.text : "Surge! The table is still loading; try Roll on the surge table.";
      }
      if (ch === "tides") {
        const t = pcResources(c).find(x => x.key === subAblKey("Tides of Chaos"));
        if (t) c.used[t.key] = 0;
        const r = one(); return r ? "Tides of Chaos restored. Surge d100 = " + r.n + ": " + r.text : "Tides of Chaos restored. The table is still loading; roll again.";
      }
      if (ch === "twice") {
        const a = one(), b = one();
        return a && b ? "Controlled Chaos: d100 = " + a.n + ": " + a.text + "  OR  d100 = " + b.n + ": " + b.text + " (use either)." : "The table is still loading; try again.";
      }
      const r = one(); return r ? "Wild Magic Surge: d100 = " + r.n + ": " + r.text : "The table is still loading; try again.";
    }
  },
  "Tamed Surge": {
    kind: "instant", noCost: false,
    choices: c => (surgeTable("2024") || []).filter(r => r.hi < 100).map(r => [surgeRange(r), surgeRange(r) + ": " + r.text.slice(0, 80)]),
    use: (c, ch) => { const r = (surgeTable("2024") || []).find(x => surgeRange(x) === ch); return r ? "Tamed Surge, " + surgeRange(r) + ": " + r.text : "Choose a surge effect (not the final row)."; }
  },
  "Tempestuous Magic": { kind: "instant", noCost: true, use: () => "Tempestuous Magic: fly up to 10 feet, no opportunity attacks." },
  "Storm's Fury": { kind: "instant", noCost: true, use: c => "Storm's Fury: " + Math.max(1, sorcOrigin(c, "Storm Sorcery")) + " lightning damage to the attacker; Strength save DC " + (8 + c.prof + c.mods.cha) + " or pushed up to 20 feet." },
  "Wind Soul": { kind: "instant", use: c => "Wind Soul: your flying speed is 30 feet for 1 hour; up to " + Math.max(1, 3 + c.mods.cha) + " creatures within 30 feet gain a magical flying speed of 30 feet for 1 hour." },
  "Hound of Ill Omen": { kind: "instant", cost: 3, use: c => "Hound of Ill Omen summoned with " + Math.floor(sorcOrigin(c, "Shadow Magic") / 2) + " temporary hit points; it lasts 5 minutes." },
  "Beasts of Ill Omen": { kind: "instant", cost: 3, use: () => "Summon Beast cast as a bonus action (3 Sorcery Points): the beast is made of shadow." },
  "Shadow Walk": { kind: "instant", noCost: true, use: () => "Shadow Walk: teleport up to 120 feet to a dim or dark space you can see." },
  "Umbral Form": {
    kind: "toggle", cost: c => c.subclass !== "Shadow Sorcery" ? 6 : umbralFree(c) ? 1 : 0,
    block: c => { umbralPaid = c.subclass === "Shadow Sorcery" && !umbralFree(c); if (!umbralPaid) return ""; const R = pcResources(c).find(x => x.key === "sorc"); return R && resLeft(c, R) >= 6 ? "" : "Umbral Form is used up; restoring it takes 6 Sorcery Points."; },
    start: c => { if (umbralPaid) { umbralPaid = false; c.used.sorc = (+c.used.sorc || 0) + 6; return "Umbral Form active (6 Sorcery Points restored its use)."; } return "Umbral Form active."; },
    fx: () => ({ res: DMG_LIST.filter(t => t !== "radiant"), notes: ["Umbral Form: resistance to all damage except force and radiant; you move through creatures and objects as difficult terrain."] })
  },
  "Empowered Healing": { kind: "instant", cost: 1, use: () => "Empowered Healing: reroll any of the healing dice once (once per turn)." },
  "Otherworldly Wings": { kind: "toggle", noCost: true, fx: () => ({ fly: 30, notes: ["Otherworldly Wings: 30-foot flying speed until dismissed."] }) },
  "Unearthly Recovery": {
    kind: "instant",
    use: c => { const n = typeof healSelf === "function" ? healSelf(c, Math.floor(c.hp / 2)) : Math.floor(c.hp / 2); return "Unearthly Recovery: regained " + n + " hit points (needs fewer than half your hit points)."; }
  }
});

/* Always-on effects, called from pcFx */
function sorcererPassives(c, F) {
  if (sorcOrigin(c, "Wild Magic") > 0) surgeLoad2014();
  if (typeof sorcererXPassives === "function") sorcererXPassives(c, F);
  if (sorcOrigin(c, "Storm Sorcery") >= 6) {
    F.res.add("lightning"); F.res.add("thunder");
    F.notes.push("Heart of the Storm: lightning or thunder spells of level 1+ also hit creatures within 10 feet for " + Math.floor(sorcOrigin(c, "Storm Sorcery") / 2) + " damage.");
  }
  if (sorcOrigin(c, "Storm Sorcery") >= 18) {
    F.res.add("lightning"); F.res.add("thunder");
    F.notes.push("Wind Soul: immune to lightning and thunder damage; 60-foot flying speed.");
    if (F.fly == null || F.fly === 0) F.fly = 60;
  }
  if (sorcOrigin(c, "Aberrant Mind", "Aberrant Sorcery") >= 6) {
    F.res.add("psychic");
    F.notes.push("Psychic Defenses: advantage on saves against being charmed or frightened.");
  }
}

/* Draconic Presence costs 5 Sorcery Points */
if (ACT["Draconic Presence"]) ACT["Draconic Presence"].cost = c => sorcOrigin(c, "Draconic Bloodline") >= 18 ? 5 : 1;

/* ---------- Metamagic in the cast window ---------- */
const SORC_META = {
  quickened: ["Quickened Spell", "Cast a 1-action spell as a bonus action"],
  subtle: ["Subtle Spell", "No verbal or somatic components"],
  careful: ["Careful Spell", "Chosen creatures auto-succeed on the save (up to your Cha modifier, min 1)"],
  distant: ["Distant Spell", "Double the range (touch becomes 30 ft)"],
  empowered: ["Empowered Spell", "Reroll up to your Cha modifier (min 1) damage dice"],
  extended: ["Extended Spell", "Double the duration (max 24 hours)"],
  heightened: ["Heightened Spell", "One target has disadvantage on its first save"],
  seeking: ["Seeking Spell", "Reroll a missed spell attack or a failed-save target (2024)"],
  transmuted: ["Transmuted Spell", "Swap the damage type (2024)"],
  twinned: ["Twinned Spell", "A second target"]
};
const SORC_TYPES = ["acid", "cold", "fire", "lightning", "poison", "thunder"];
function sorcMetaCost(c, id, sp) {
  const ed = edOf(c);
  if (id === "quickened") return 2;
  if (id === "heightened") return ed === "2024" ? 2 : 3;
  if (id === "twinned") return ed === "2024" ? 1 : Math.max(1, sp.l);
  return 1;
}
function sorcMetaIds(c) {
  if (classFeatureLevel(c, "Sorcerer") < 2) return [];
  const mine = choiceOf(c, "Metamagic") || [], ed = edOf(c);
  return Object.keys(SORC_META).filter(id => mine.includes(id) && (ed === "2024" || !["seeking", "transmuted"].includes(id)));
}
function sorcMetaApotheosis(c) {
  return edOf(c) === "2024" && classFeatureLevel(c, "Sorcerer") >= 20 && isActive(c, "Innate Sorcery") && !c.apotheosisUsedThisTurn;
}
function sorcMetaLimit(c) {
  return edOf(c) === "2024" && classFeatureLevel(c, "Sorcerer") >= 7 && isActive(c, "Innate Sorcery") ? 2 : 1;
}
function sorcMetaExempt(c, id) { return id === "empowered" || (edOf(c) === "2024" && id === "seeking"); }
function sorcMetaHTML(c, sp, ed) {
  if (ed !== edOf(c)) return "";
  const ids = sorcMetaIds(c);
  if (!ids.length) return "";
  const R = pcResources(c).find(r => r.key === "sorc"), left = R ? resLeft(c, R) : 0;
  const rows = ids.map(id => `<label class="hint" style="display:block"><input type="checkbox" data-castmeta="${id}"> <b>${esc(SORC_META[id][0])}</b> (${sorcMetaCost(c, id, sp)} SP): ${esc(SORC_META[id][1])}</label>`).join("");
  const typ = ids.includes("transmuted") ? `<label class="hint">Transmuted to <select id="castMetaType">${SORC_TYPES.map(t => `<option>${t}</option>`).join("")}</select></label>` : "";
  const free = sorcMetaApotheosis(c) ? `<label class="hint"><input type="checkbox" id="castMetaFree"> Arcane Apotheosis: the costliest option is free this turn</label>` : "";
  return `<fieldset class="cast-meta" style="border:1px solid var(--line,#6b5a2a);margin:.4rem 0;padding:.3rem .5rem"><legend>Metamagic · ${left} Sorcery Points left</legend>${rows}${typ}${free}</fieldset>`;
}
/* Reads the ticks. Returns null (none ticked), {err}, or {ids,cost,free,notes}. Does not spend anything. */
function sorcMetaRead(c, sp, ed, P) {
  if (ed !== edOf(c)) return null;
  const ids = $$("[data-castmeta]:checked").map(b => b.dataset.castmeta).filter(id => sorcMetaIds(c).includes(id));
  if (!ids.length) return null;
  const limit = sorcMetaLimit(c), counted = ids.filter(id => !sorcMetaExempt(c, id)).length;
  if (counted > limit) return { err: "Only " + limit + " Metamagic option" + (limit > 1 ? "s" : "") + " per spell (Empowered" + (edOf(c) === "2024" ? " and Seeking" : "") + " can be added)." };
  let cost = ids.reduce((s, id) => s + sorcMetaCost(c, id, sp), 0), free = 0;
  if ($("#castMetaFree")?.checked && sorcMetaApotheosis(c)) { free = Math.max(...ids.map(id => sorcMetaCost(c, id, sp))); cost -= free; }
  const R = pcResources(c).find(r => r.key === "sorc");
  if (!R || resLeft(c, R) < cost) return { err: "Not enough Sorcery Points (" + cost + " needed)." };
  const notes = ids.map(id => SORC_META[id][0] + ": " + SORC_META[id][1] + ".");
  if (ids.includes("transmuted")) {
    const t = $("#castMetaType")?.value;
    if (P && P.type && SORC_TYPES.includes(String(P.type).toLowerCase()) && t) { notes[ids.indexOf("transmuted")] = "Transmuted Spell: damage becomes " + t + "."; P.type = t; }
    else notes[ids.indexOf("transmuted")] = "Transmuted Spell: only for acid, cold, fire, lightning, poison or thunder damage; nothing changed.";
  }
  if (ids.includes("empowered")) notes[ids.indexOf("empowered")] += " Reroll up to " + Math.max(1, c.mods.cha) + " dice.";
  return { ids, cost, free, notes };
}
function sorcMetaCommit(c, m) {
  if (!m || m.err) return [];
  c.used = c.used || {};
  c.used.sorc = (+c.used.sorc || 0) + m.cost;
  if (m.free) c.apotheosisUsedThisTurn = true;
  return ["Metamagic (" + m.cost + " Sorcery Points" + (m.free ? ", " + m.free + " free from Arcane Apotheosis" : "") + "): " + m.notes.join(" ")];
}

/* ---------- Elemental Affinity (Draconic) ---------- */
function sorcAffinityType(c) {
  if (edOf(c) === "2024") {
    const lv = draconicSorceryOwner(c)?.level || 0;
    return lv >= 6 ? String((choiceOf(c, "Elemental Affinity") || [])[0] || "").toLowerCase() : "";
  }
  if (sorcOrigin(c, "Draconic Bloodline") < 6) return "";
  const anc = (choiceOf(c, "Dragon Ancestor") || [])[0] || c.ancestry;
  return DRAGON_ANCESTRY[anc]?.type || "";
}
function sorcAffinityDice(c, P, dice) {
  const r = sorcAffinityDice0(c, P, dice);
  const bomb = P && P.dice && !P.heal && (sorcOrigin(c, "Wild Magic") >= 18 || sorcOrigin(c, "Wyrd Magic") >= 18);
  if (bomb) r.note = (r.note ? r.note + " " : "") + (sorcOrigin(c, "Wyrd Magic") >= 18 ? "Magical Deluge" : "Spell Bombardment") + ": once per turn, if any damage die shows its maximum, re-roll one such die and add it.";
  return r;
}
function sorcAffinityDice0(c, P, dice) {
  const t = sorcAffinityType(c);
  if (!t || !P || P.heal || !dice || String(P.type || "").toLowerCase() !== t) return { dice, note: "" };
  const m = String(dice).match(/^(\d+d\d+)([+-]\d+)?$/);
  if (!m) return { dice, note: "" };
  const add = Math.max(0, c.mods.cha), flat = (+m[2] || 0) + add;
  return { dice: m[1] + (flat ? (flat > 0 ? "+" : "") + flat : ""), note: "Elemental Affinity: +" + add + " (Charisma) added to one " + t + " damage roll." };
}

/* ---------- Psionic Sorcery (Aberrant Mind) ---------- */
const PSIONIC_SPELLS = ["Arms of Hadar", "Calm Emotions", "Detect Thoughts", "Dissonant Whispers", "Mind Sliver", "Hunger of Hadar", "Sending", "Evard's Black Tentacles", "Black Tentacles", "Summon Aberration", "Rary's Telepathic Bond", "Telepathic Bond", "Telekinesis"];
function sorcPsionicOption(c, sp, ed) {
  if (ed !== edOf(c) || !sp.l || sorcOrigin(c, "Aberrant Mind", "Aberrant Sorcery") < 6 || !PSIONIC_SPELLS.includes(sp.n)) return null;
  const R = pcResources(c).find(r => r.key === "sorc"), left = R ? resLeft(c, R) : 0;
  return ["psionic", "Psionic Sorcery (" + sp.l + " SP)", left + " Sorcery Points left", left < sp.l];
}

/* ---------- Elemental Affinity resistance (2014 only: 1 Sorcery Point for 1 hour) ---------- */
function sorcererAbilities(c, add, ed) {
  if (ed === "2014" && sorcOrigin(c, "Draconic Bloodline") >= 6 && sorcAffinityType(c))
    add("Elemental Affinity: resistance", "With a spell of that type", "Spend 1 Sorcery Point for resistance to " + sorcAffinityType(c) + " damage for 1 hour.", "sorc");
}
ACT["Elemental Affinity: resistance"] = {
  kind: "toggle", cost: 1,
  fx: c => ({ res: [sorcAffinityType(c)].filter(Boolean), notes: ["Elemental Affinity: resistance to " + sorcAffinityType(c) + " for 1 hour."] })
};

/* ---------- Spellfire Sorcery (Forgotten Realms: Heroes of Faerûn, 2024) ---------- */
Object.assign(SUB_ABL, {
  "Absorb Spells": { book: true, when: "When your Counterspell works", text: () => "Counterspell is always prepared. When a target fails its save against your Counterspell, regain 1d4 Sorcery Points." },
  "Honed Spellfire": { book: true, when: "Passive", text: () => "Spellfire Burst improves: Bolstering Flames adds your Sorcerer level to the Temporary Hit Points, and Radiant Fire's damage becomes 1d8." },
  "Crown of Spellfire": { book: true, when: "With Innate Sorcery", res: sorcRes("Crown of Spellfire", () => 1, "long"), text: () => "When you use Innate Sorcery you can infuse it with spellfire: Burning Life Force (spend up to Cha-modifier Hit Dice to reduce damage from a hit), Fly Speed 60 feet with hover, and Spell Avoidance (no damage on a successful half-damage save, half on a failure). Once per Long Rest, or spend 5 Sorcery Points to restore it." }
});
Object.assign(ACT, {
  "Spellfire Burst": {
    kind: "instant", noCost: true,
    choices: () => [["bolstering", "Bolstering Flames (Temporary Hit Points)"], ["radiant", "Radiant Fire (damage to a creature within 30 ft)"]],
    use: (c, ch) => {
      const lv = sorcOrigin(c, "Spellfire Sorcery"), honed = lv >= 14;
      if (ch === "radiant") return "Radiant Fire: one creature you can see within 30 feet takes " + rollDice(honed ? "1d8" : "1d4").total + " Fire or Radiant damage (your choice).";
      return "Bolstering Flames: you or a creature within 30 feet gains " + (rollDice("1d4").total + c.mods.cha + (honed ? lv : 0)) + " Temporary Hit Points. Once per turn, after spending 1+ Sorcery Points on a Magic action or Bonus Action.";
    }
  },
  "Crown of Spellfire": {
    kind: "toggle", noCost: false, cost: 1,
    fx: () => ({ fly: 60, notes: ["Crown of Spellfire: Fly Speed 60 ft (hover); Burning Life Force and Spell Avoidance while Innate Sorcery lasts."] })
  }
});

/* ---------- Extra-book origins: Tome of Heroes, Tal'Dorei Campaign Setting, Open5e (both editions) ---------- */
const sorcX = (c, n) => characterSubclassLevel(c, "Sorcerer", n);
const pb = c => c.prof;
Object.assign(SUB_ABL, {
  /* Cold-Blooded */
  "Insinuating Serpent": { book: true, when: "When a target saves against your enchantment or illusion", text: () => "The target is charmed by you until the start of your next turn even though it saved." },
  "Spirit Venom": { book: true, when: "Reaction, start of your turn", text: () => "Spend your reaction to sap a charmed, frightened, paralyzed, restrained or stunned creature within 30 feet; see the feature text." },
  "Mirrored Lamina": { book: true, when: "Reaction, after a failed save", text: () => "Force the caster to make a save against your spell save DC or suffer the same effect; see the feature text." },
  /* Hungering */
  "Feast of Arcana": { book: true, when: "After a spell drops a foe to 0 HP", text: () => "Regain 1 spent Sorcery Point (spell level 1+)." },
  "Glutton for Punishment": { book: true, when: "Reaction", text: c => "Intentionally fail a save against a hostile damaging spell: regain " + Math.max(1, Math.floor(c.mods.cha / 2)) + " Sorcery Points." },
  "Greedy Heart": { book: true, when: "Passive", text: () => "Making slots and using Metamagic each cost 1 less Sorcery Point (minimum 1)." },
  /* Resonant Body */
  "Signature Sound": { book: true, when: "No slot", res: sorcRes("Signature Sound (alarm)", () => 1, "long"), text: () => "Cast alarm (audible only) once without a slot or components per Long Rest. At 3rd level you can spend 3 Sorcery Points to cast shatter or thunderwave." },
  "Sonic Savant": { book: true, when: "Passive", text: () => "Metamagic on thunder, deafening, silence or sound spells: 1-point options cost 0, others cost 1 less (minimum 1)." },
  "Sound and Fury": { book: true, when: "On casting a damage spell", res: sorcRes("Sound and Fury", c => pb(c), "long"), text: () => "Change a damage spell's damage type to thunder, or impose deafened instead of another condition." },
  "Resounding Spellcasting": { book: true, when: "Passive", text: () => "A creature that saves against your thunder cantrip still takes half damage but suffers no extra effect." },
  /* Rifthopper */
  "Shift Space": { book: true, when: "Once per turn", text: () => "Spend up to half your speed to teleport that many feet to a space you can see. At 3rd level, spend all your speed and a 2nd+ level slot to teleport farther (see the distance table)." },
  "Teleport Object": { book: true, when: "Action", text: () => "Teleport an object of up to 5 pounds within 30 feet into your hand, or from your hand to a space you can see within 30 feet." },
  "Tactical Swap": { book: true, when: "Reaction", text: () => "Swap places with a willing creature you can see within 60 feet when it starts its turn or is attacked." },
  "Familiar Locations": { book: true, when: "Action", text: c => "After an hour in a place, teleport yourself and " + Math.max(1, c.mods.cha) + " willing creatures there later." },
  "Dimensional Ambler": { book: true, when: "Action", text: c => "Take yourself and " + Math.max(1, c.mods.cha) + " willing creatures to the Astral or Ethereal Plane." },
  /* Spore Sorcery */
  "Spore Transmission": { book: true, when: "Bonus action", text: () => "Create a telepathic link with a creature within 30 feet." },
  "Spore's Protection": { book: true, when: "Reaction", text: () => "When a melee attacker targets you, it has disadvantage; if it hits you gain 10 temporary hit points." },
  "Spore Form": { book: true, when: "Action", res: sorcRes("Spore Form", () => 1, "long"), text: c => "Immune to poison damage and the poisoned condition. Radiate spores in 20 feet for 1 minute: allies heal and foes take poison damage equal to " + Math.max(1, c.mods.cha) + " each turn (double for your Spore Transmission target)." },
  /* Wastelander */
  "Aberrant Physiology": { book: true, when: "Reaction, when you are crit", res: sorcRes("Aberrant Physiology", c => pb(c), "long"), text: () => "Turn a critical hit against you into a normal hit; any critical-hit effects are cancelled." },
  "Absorb Arcana": { book: true, when: "Reaction, after a successful save", text: () => "Spend Sorcery Points equal to the spell's level to take no damage from a spell you saved against." },
  "Spontaneous Transformation": { book: true, when: "Bonus action", res: sorcRes("Spontaneous Transformation", () => 1, "short"), text: () => "Gain a second Alien Alteration and its evolved form for 1 minute." },
  /* Runechild */
  "Glyphs of Aegis": { book: true, when: "Reaction", text: () => "Expend charged runes: reduce damage by 1d6 per rune. From 6th level, expend one as an action to give a touched creature a one-use 1d6 glyph." },
  "Runic Torrent": { book: true, when: "On casting a spell", text: () => "Expend charged runes equal to the spell's level to ignore resistance and immunity to its damage type." },
  "Arcane Exemplar Form": { book: true, when: "Bonus action", res: sorcRes("Arcane Exemplar Form", () => 1, "long"), text: () => "Expend 6+ charged runes: for 3 rounds (+1 per extra rune) fly 40 ft, +2 spell save DC, resistance to spell damage, regain HP equal to spell level when casting." },
  /* Wyrd Magic */
  "Wyrd Weaver": { book: true, when: "No action", res: sorcRes("Wyrd Weaver", () => 1, "long"), text: () => "Give yourself advantage on one ability check, attack roll or saving throw. Regained at once if the GM has you roll on the Flood of Chaos table for a 1st-level or higher spell." },
  "Tip the Scales of Fate": { book: true, when: "Reaction", uses: "sorc", text: () => "Spend 2 Sorcery Points: roll 1d4 and add it to or subtract it from another creature's check, attack or save." },
  "Magical Deluge": { book: true, when: "Once per turn", text: () => "After rolling spell damage, re-roll one die showing its maximum and add both results." }
});
Object.assign(ACT, {
  "Feast of Arcana": { kind: "instant", noCost: true, use: c => { c.used = c.used || {}; c.used.sorc = Math.max(0, (+c.used.sorc || 0) - 1); return "Feast of Arcana: regained 1 Sorcery Point."; } },
  "Glutton for Punishment": { kind: "instant", noCost: true, use: c => { const n = Math.max(1, Math.floor(c.mods.cha / 2)); c.used = c.used || {}; c.used.sorc = Math.max(0, (+c.used.sorc || 0) - n); return "Glutton for Punishment: regained " + n + " Sorcery Points."; } },
  "Tip the Scales of Fate": { kind: "instant", cost: 2, use: () => "Tip the Scales of Fate: roll 1d4 = " + rollDice("1d4").total + "; add it to or subtract it from the creature's roll." },
  "Spore's Protection": { kind: "instant", noCost: true, use: c => { const ok = giveTemp(c, 10); return "Spore's Protection: the attacker has disadvantage. If it hits, " + (ok ? "you gain 10 temporary hit points (added now; remove them if it misses)." : "keep your current temporary hit points (they don't stack)."); } },
  "Absorb Arcana": {
    kind: "instant", noCost: true,
    choices: () => [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [String(n), "Level " + n + " spell (" + n + " Sorcery Points)"]),
    use: (c, ch) => { const n = +ch || 1, R = pcResources(c).find(r => r.key === "sorc"); if (!R || resLeft(c, R) < n) return "Not enough Sorcery Points (" + n + " needed)."; c.used.sorc = (+c.used.sorc || 0) + n; return "Absorb Arcana: the spell deals no damage to you (" + n + " Sorcery Points spent)."; }
  },
  "Aberrant Physiology": { kind: "instant", use: () => "Aberrant Physiology: the critical hit becomes a normal hit." },
  "Spontaneous Transformation": { kind: "toggle", fx: () => ({ notes: ["Spontaneous Transformation: a second Alien Alteration and its evolved form for 1 minute."] }) },
  "Spore Form": { kind: "toggle", fx: () => ({ notes: ["Spore Form: 20-foot spores; allies heal, foes take poison damage each turn."] }) },
  "Arcane Exemplar Form": { kind: "toggle", fx: () => ({ fly: 40, notes: ["Arcane Exemplar Form: +2 spell save DC, resistance to spell damage, heal on casting; you can't move or act until after your next turn when it ends."] }) },
  "Signature Sound": { kind: "instant", use: () => "Signature Sound: alarm cast without a slot (audible only)." },
  "Sound and Fury": { kind: "instant", use: () => "Sound and Fury: the spell's damage becomes thunder, or deafened replaces its condition." },
  "Wyrd Weaver": { kind: "instant", use: () => "Wyrd Weaver: advantage on one ability check, attack roll or saving throw." }
});
const SORC_X_PASSIVES = {
  "Resonant Body": c => { const l = sorcX(c, "Resonant Body"); return { res: l >= 14 ? [] : l >= 3 ? ["thunder"] : [], imm: l >= 14 ? ["thunder"] : [], notes: ["Immune to deafened; tremorsense 10 ft" + (l >= 6 ? " (grows with level, see feature text)" : "") + "; advantage on saves against thunder damage."] }; },
  "Cold-Blooded": () => ({ notes: ["Ophidian Metabolism: advantage on saving throws against poison and disease."] }),
  "Hungering": () => ({ notes: ["Thirsty Soul: killing a hostile heals you (to half HP maximum at most)."] }),
  "Spore Sorcery": c => sorcX(c, "Spore Sorcery") >= 18 ? { imm: ["poison"], notes: ["Spore Form: immune to poison damage and the poisoned condition."] } : null
};
function sorcererXPassives(c, F) {
  for (const [name, fn] of Object.entries(SORC_X_PASSIVES)) {
    if (!sorcX(c, name)) continue;
    const r = fn(c); if (!r) continue;
    (r.res || []).forEach(t => F.res.add(t));
    (r.imm || []).forEach(t => F.notes.push("Immune to " + t + " damage."));
    (r.notes || []).forEach(n => F.notes.push(n));
  }
}

/* ---------- Runechild: Essence Runes (charged / inert) ---------- */
const runeMax = c => sorcX(c, "Runechild");
const runeCharged = c => Math.max(0, Math.min(runeMax(c), +c.runesCharged || 0));
Object.assign(SUB_ABL, {
  "Essence Runes": { book: true, when: "Bonus action", text: c => "You have " + runeMax(c) + " Essence Runes (one per Sorcerer level); " + runeCharged(c) + " are charged now. Spend Sorcery Points to charge that many as a bonus action; charged runes power your Runechild features and go inert when used." }
});
Object.assign(ACT, {
  "Essence Runes": {
    kind: "instant", noCost: true,
    choices: c => {
      const inert = runeMax(c) - runeCharged(c), ch = runeCharged(c), out = [];
      for (let n = 1; n <= Math.min(inert, 9); n++) out.push(["charge:" + n, "Charge " + n + " rune" + (n > 1 ? "s" : "") + " (" + n + " Sorcery Point" + (n > 1 ? "s" : "") + ")"]);
      if (!out.length || ch === 0) out.push(["charge1free", "Charge 1 rune as an action (no Sorcery Points, none charged)"]);
      for (let n = 1; n <= Math.min(ch, 9); n++) out.push(["spend:" + n, "Spend " + n + " charged rune" + (n > 1 ? "s" : "")]);
      return out;
    },
    use: (c, ch) => {
      const max = runeMax(c), cur = runeCharged(c), R = pcResources(c).find(r => r.key === "sorc"), [kind, v] = String(ch || "").split(":"), n = +v || 1;
      c.used = c.used || {};
      if (kind === "charge") {
        if (cur + n > max) return "Only " + (max - cur) + " inert runes left.";
        if (!R || resLeft(c, R) < n) return "Not enough Sorcery Points (" + n + " needed).";
        c.used.sorc = (+c.used.sorc || 0) + n; c.runesCharged = cur + n;
        return "Charged " + n + " rune" + (n > 1 ? "s" : "") + ": " + c.runesCharged + " of " + max + " charged.";
      }
      if (ch === "charge1free") {
        const noSp = !R || resLeft(c, R) === 0;
        if (cur > 0 || !noSp || cur >= max) return "Only allowed with no Sorcery Points and no charged runes.";
        c.runesCharged = 1; return "Charged 1 rune as an action.";
      }
      if (kind === "spend") { if (n > cur) return "Only " + cur + " charged."; c.runesCharged = cur - n; return "Spent " + n + " charged rune" + (n > 1 ? "s" : "") + ": " + c.runesCharged + " of " + max + " charged."; }
      return "Choose an option.";
    }
  }
});

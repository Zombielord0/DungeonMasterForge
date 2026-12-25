/* 10g-summon-creatures.js: C6.3 (2026-12-08). Spells and companions that bring a real stat block into a fight:
   Animate Dead and Create Undead (both rule sets), Find Familiar (both), the 2014 Find Steed and the 2014 Conjure spells,
   plus familiars, steeds and beast companions saved on a sheet. The creatures are encounter allies (no XP) that keep
   their published stat block (summoned.creature), so the fight window shows it and counts its defenses and saves.
   Counts follow the spells' SRD text; the 2024 Conjure spells make area effects, not creatures. Notes: docs/features/dm-tools.md. */
const SUMMON_TIER_MAX = cr => cr <= 0.25 ? 8 : cr <= 0.5 ? 4 : cr <= 1 ? 2 : cr <= 2 ? 1 : 0;
const SUMMON_CREATURE_SPELLS = {
  "Animate Dead": { eds: ["2014", "2024"], own: true, rule: "A Skeleton or a Zombie, plus two more for each slot level above 3.",
    pick: (m, slot) => ["Skeleton", "Zombie"].includes(m.n) ? 1 + 2 * (slot - 3) : 0 },
  "Create Undead": { eds: ["2014", "2024"], own: true, rule: "Three Ghouls; four at level 7; five Ghouls or two Ghasts or Wights at level 8; six Ghouls, three Ghasts or Wights, or two Mummies at level 9.",
    pick: (m, slot) => ({ 6: { Ghoul: 3 }, 7: { Ghoul: 4 }, 8: { Ghoul: 5, Ghast: 2, Wight: 2 }, 9: { Ghoul: 6, Ghast: 3, Wight: 3, Mummy: 2 } }[Math.min(9, slot)] || {})[m.n] || 0 },
  "Find Familiar": { eds: ["2014", "2024"], own: true, rule: "One familiar from the spell's list; it rolls its own initiative and can't attack.",
    pick: (m, slot, pc, ed) => compRule(pc, "familiar", ed).test(m) ? 1 : 0 },
  "Find Steed": { eds: ["2014"], shared: true, rule: "One steed (warhorse, pony, camel, elk or mastiff); as your controlled mount it acts on your turn.",
    pick: m => STEEDS_2014.includes(m.n) ? 1 : 0 },
  "Conjure Animals": { eds: ["2014"], own: true, rule: "One beast of CR 2 or lower, two of CR 1, four of CR 1/2 or eight of CR 1/4; twice as many at level 5, three times at 7, four times at 9. They roll initiative as a group.",
    pick: (m, slot) => m.type === "beast" ? SUMMON_TIER_MAX(m.cr) * (slot >= 9 ? 4 : slot >= 7 ? 3 : slot >= 5 ? 2 : 1) : 0 },
  "Conjure Woodland Beings": { eds: ["2014"], own: true, rule: "One fey creature of CR 2 or lower, two of CR 1, four of CR 1/2 or eight of CR 1/4; twice as many at level 6, three times at 8. They roll initiative as a group.",
    pick: (m, slot) => m.type === "fey" ? SUMMON_TIER_MAX(m.cr) * (slot >= 8 ? 3 : slot >= 6 ? 2 : 1) : 0 },
  "Conjure Minor Elementals": { eds: ["2014"], own: true, rule: "One elemental of CR 2 or lower, two of CR 1, four of CR 1/2 or eight of CR 1/4; twice as many at level 6, three times at 8. They roll initiative as a group.",
    pick: (m, slot) => m.type === "elemental" ? SUMMON_TIER_MAX(m.cr) * (slot >= 8 ? 3 : slot >= 6 ? 2 : 1) : 0 },
  "Conjure Elemental": { eds: ["2014"], own: true, rule: "One elemental of CR 5 or lower, one higher for each slot level above 5.",
    pick: (m, slot) => m.type === "elemental" && m.cr <= slot ? 1 : 0 },
  "Conjure Fey": { eds: ["2014"], own: true, rule: "One fey creature or beast of CR 6 or lower, one higher for each slot level above 6.",
    pick: (m, slot) => ["fey", "beast"].includes(m.type) && m.cr <= slot ? 1 : 0 },
  "Conjure Celestial": { eds: ["2014"], own: true, rule: "One celestial of CR 4 or lower (CR 5 with a level 9 slot).",
    pick: (m, slot) => m.type === "celestial" && m.cr <= (slot >= 9 ? 5 : 4) ? 1 : 0 },
};
/* summoning spells from the open-licensed extra books (C6.3b, 2026-12-08), keyed by name and checked against the spell's
   book (src). Only spells whose creatures are in the Forge's monster lists; counts follow each spell's text and its
   higher-level scaling. prefer: the book a creature comes from when two lists share the name. */
const SUMMON_BY_NAME = (table, slot, m) => { const row = table.filter(([lv]) => slot >= lv).pop(); return row ? row[1][m.n] || 0 : 0; };
const SUMMON_EXTRA_SPELLS = {
  "Animate Ghoul": { src: "deepm", own: true, rule: "A ghoul under your control; a ghast with a level 4 slot or higher.",
    pick: (m, slot) => SUMMON_BY_NAME([[2, { Ghoul: 1 }], [4, { Ghast: 1 }]], slot, m) },
  "Animate Greater Undead": { src: "deepm", own: true, rule: "A Minotaur Skeleton or an Ogre Zombie, plus one more for each slot level above 6.",
    pick: (m, slot) => ["Minotaur Skeleton", "Ogre Zombie"].includes(m.n) ? 1 + (slot - 6) : 0 },
  "Conjure Beast Pack": { src: "spells-that-dont-suck", oneKind: true, rule: "Eight Small or Tiny beasts of CR 1/4 or lower, all the same kind (six if they fly), plus two for each slot level above 3. They act right after you.",
    pick: (m, slot) => m.type === "beast" && m.cr <= 0.25 && ["tiny", "small"].includes(String(m.size).toLowerCase()) ? (/\bfly\b/i.test(String(m.speed)) ? 6 : 8) + 2 * (slot - 3) : 0 },
  "Conjure Construct": { src: "toh", own: true, rule: "One construct of CR 5 or lower, one higher for each slot level above 6.",
    pick: (m, slot) => m.type === "construct" && m.cr <= 5 + Math.max(0, slot - 6) ? 1 : 0 },
  "Conjure Fey Hound": { src: "deepm", own: true, prefer: { "Hound of the Night": "tob-2023" }, rule: "A Hound of the Night; two with a level 7 slot, three with a level 9 slot.",
    pick: (m, slot) => m.n === "Hound of the Night" ? (slot >= 9 ? 3 : slot >= 7 ? 2 : 1) : 0 },
  "Conjure Greater Spectral Dead": { src: "deepm", own: true, rule: "A Wraith, a Spectral Guardian or a Wolf Spirit Swarm; with a level 9 slot, a Deathwisp or two Ghosts instead.",
    pick: (m, slot) => SUMMON_BY_NAME([[7, { Wraith: 1, "Spectral Guardian": 1, "Wolf Spirit Swarm": 1 }], [9, { Deathwisp: 1, Ghost: 2 }]], slot, m) },
  "Conjure Minor Voidborn": { src: "deepm", own: true, rule: "Fiends or aberrations: one of CR 2, two of CR 1, four of CR 1/2 or eight of CR 1/4; twice as many with a level 7 slot, three times with a level 9 slot. They roll initiative as a group.",
    pick: (m, slot) => ["fiend", "aberration"].includes(m.type) ? SUMMON_TIER_MAX(m.cr) * (slot >= 9 ? 3 : slot >= 7 ? 2 : 1) : 0 },
  "Conjure Scarab Swarm": { src: "deepm", own: true, rule: "Two swarms of beetles; one initiative roll for both.",
    pick: (m, slot, pc, ed) => m.n === (ed === "2014" ? "Swarm of Beetles" : "Swarm of Insects") ? 2 : 0 },
  "Conjure Shadow Titan": { src: "deepm", own: true, rule: "A shadow titan: a Stone Giant whose camouflage works in dim light and whose thrown rocks deal cold damage.",
    pick: m => m.n === "Stone Giant" ? 1 : 0 },
  "Conjure Spectral Dead": { src: "deepm", own: true, prefer: { Shroud: "tob-2023" }, rule: "A Shroud; two Shrouds or a Specter with a level 3 slot; four Shrouds or a Will-o'-Wisp with level 4 or higher.",
    pick: (m, slot) => SUMMON_BY_NAME([[2, { Shroud: 1 }], [3, { Shroud: 2, Specter: 1 }], [4, { Shroud: 4, "Will-o'-Wisp": 1 }]], slot, m) },
  "Conjure Undead": { src: "deepm", own: true, rule: "A Shadow; a Wight or a Shadow with a level 4 slot; a Ghost, a Shadow or a Wight with level 5 or higher.",
    pick: (m, slot) => SUMMON_BY_NAME([[3, { Shadow: 1 }], [4, { Shadow: 1, Wight: 1 }], [5, { Shadow: 1, Wight: 1, Ghost: 1 }]], slot, m) },
  "Conjure Voidborn": { src: "deepm", own: true, rule: "One fiend or aberration of CR 6 or lower, one higher for each slot level above 7.",
    pick: (m, slot) => ["fiend", "aberration"].includes(m.type) && m.cr <= 6 + Math.max(0, slot - 7) ? 1 : 0 },
  "Create Ring Servant": { src: "deepm", own: true, prefer: { "Ring Servant": "ccdx" }, rule: "A Ring Servant made from two metal rings.",
    pick: m => m.n === "Ring Servant" ? 1 : 0 },
  "Summon Eldritch Servitor": { src: "deepm", own: true, prefer: { "Ghast of Leng": "ccdx", Shantak: "ccdx", "Hound of Tindalos": "ccdx", Nightgaunt: "ccdx" },
    rule: "Two Ghasts of Leng or a Shantak; four Ghasts or a Hound of Tindalos with a level 7 or 8 slot; five Ghasts or a Nightgaunt with a level 9 slot. You make a Charisma save to keep them friendly.",
    pick: (m, slot) => SUMMON_BY_NAME([[5, { "Ghast of Leng": 2, Shantak: 1 }], [7, { "Ghast of Leng": 4, "Hound of Tindalos": 1 }], [9, { "Ghast of Leng": 5, Nightgaunt: 1 }]], slot, m) },
};
function summonSpellDef(name, src) { return src ? (SUMMON_EXTRA_SPELLS[name]?.src === src ? SUMMON_EXTRA_SPELLS[name] : null) : SUMMON_CREATURE_SPELLS[name] || null; }
const SUMMON_AREA_2024 = ["Conjure Animals", "Conjure Woodland Beings", "Conjure Minor Elementals", "Conjure Elemental", "Conjure Fey", "Conjure Celestial"];
function summonCreatureNote(name, ed) {
  return ed === "2024" && SUMMON_AREA_2024.includes(name) ? "In the 2024 rules this spell makes an area effect, not creatures, so nothing joins the turn order." : "";
}
/* the stat blocks a cast may bring, each with how many: [{mon, max}] */
function summonCreatureOptions(name, ed, slot, pc, src = "") {
  const def = summonSpellDef(name, src);
  if (!def || def.eds && !def.eds.includes(ed) || !Number.isInteger(slot)) return [];
  /* book spells may bring book creatures; one entry per name: the preferred book, else the SRD one */
  const opts = (dmData("monsterData")[ed] || []).filter(m => !m.archiveMonster && (src || !m.src) && !monsterReferenceOnly(m) && m.hp > 0)
    .map(m => ({ mon: m, max: def.pick(m, slot, pc, ed) })).filter(o => o.max > 0);
  const best = new Map();
  for (const o of opts) {
    const want = def.prefer?.[o.mon.n], cur = best.get(o.mon.n), rank = x => want ? (x.mon.src === want ? 0 : 1) : (x.mon.src ? 1 : 0);
    if (want && o.mon.src !== want && !opts.some(x => x.mon.n === o.mon.n && x.mon.src === want) ? false : !cur || rank(o) < rank(cur)) best.set(o.mon.n, o);
  }
  return [...best.values()].sort((a, b) => a.mon.cr - b.mon.cr || a.mon.n.localeCompare(b.mon.n));
}
const summonGroupInit = mon => rollDice("1d20" + sgn(mod(+(mon.scores || [])[1] || 10)));
/* the encounter rows for a cast: null when the cast is already in this fight or the input is out of range */
function summonCreatureRecords(c, e, owner, cast, mon, count, o = {}) {
  if (!cast?.id || !mon || !owner || e?.status !== "Active" || !c.party?.some(p => p.id === owner.id && p.pcId === cast.pcId)) return null;
  if (!Number.isInteger(count) || count < 1 || count > 24) return null;
  /* more from the same cast (C6.3b): only within the same "up to N" group (cap), never past N, one kind if the spell says so */
  const prior = e.enemies.filter(m => m.summoned?.castId === cast.id && !m.summoned.ended);
  if (prior.length && (!o.cap || prior[0].summoned.cap !== o.cap || prior.length + count > o.cap || o.oneKind && prior.some(m => m.stat !== mon.n))) return null;
  if (o.cap && count > o.cap) return null;
  const init = o.ownInit ? (prior.length ? prior[0].init : Number.isFinite(o.init) ? o.init : summonGroupInit(mon).total) : "";
  const same = prior.filter(m => m.stat === mon.n).length, numbered = count > 1 || same > 0;
  return Array.from({ length: count }, (_, i) => ({ id: uid("summoned"), name: numbered ? `${mon.n} ${same + i + 1}` : mon.n, stat: mon.n, statEdition: cast.edition, statRef: bsPrintingRef(mon, cast.edition),
    cr: mon.cr, xp: 0, ac: foeAC(mon), hp: mon.hp, max: mon.hp, init, cond: "", boss: false,
    summoned: { castId: cast.id, ownerId: owner.id, pcId: cast.pcId, spell: cast.spell, source: "", edition: cast.edition, slot: cast.slot, creature: true,
      ownInit: !!o.ownInit, duringOwner: !!o.duringOwner, cap: o.cap || null, concentration: cast.concentration || null, endRound: null, ended: false } }));
}
/* the card in the cast window */
function summonCreatureHTML(pc, sp, ed, slot, concentration) {
  ACTX.summonCreatures = null;
  if (!sp || sp.hb) return "";
  const note = sp.src ? "" : summonCreatureNote(sp.n, ed); if (note) return `<p class="hint">${esc(note)}</p>`;
  /* book creatures come with the extra monsters, fetched the first time they're needed: show a placeholder, then the card */
  if (sp.src && summonSpellDef(sp.n, sp.src) && !extraMonstersReady) {
    const token = uid("wait"); /* only this cast's placeholder is filled in, never a later cast's (C6 review) */
    dmLoadExtraMonsters().then(ok => { const box = $(`[data-summon-wait="${token}"]`); if (box && ACTX.c === pc) box.outerHTML = ok ? summonCreatureHTML(pc, sp, ed, slot, concentration) || "" : `<p class="hint">The book creatures couldn't load. Add them to the fight by hand.</p>`; });
    return `<p class="hint" data-summon-wait="${esc(token)}">Loading the creatures this spell can bring…</p>`;
  }
  const def = summonSpellDef(sp.n, sp.src || ""), opts = summonCreatureOptions(sp.n, ed, slot, pc, sp.src || ""); if (!def || !opts.length) return "";
  const choices = summonTrackChoices(pc);
  if (!choices.length) return `<p class="hint">${esc(def.rule)} To add them to a fight, start an encounter in a campaign this character is in.</p>`;
  ACTX.summonCreatures = { id: uid("castCreature"), pcId: pc.id, spell: sp.n, src: sp.src || "", edition: ed, slot, concentration: concentration || null, added: false, own: !!def.own, shared: !!def.shared, oneKind: !!def.oneKind, eid: null };
  return `<div class="card"><h3>Add to the fight</h3><p class="hint">${esc(def.rule)} ${def.own ? "Their initiative is rolled once for the group." : def.shared ? "It acts on your turn." : "They act right after you."} They join as allies with their own stat block and give no XP.${def.oneKind ? "" : " You can mix kinds from the same “up to” group: add one kind, then the next."}</p>
  <label>Encounter<select id="summonCreatureEncounter">${choices.map(({ c, e }) => `<option value="${esc(JSON.stringify([c.id, e.id]))}">${esc(c.name + " — " + e.name)}</option>`).join("")}</select></label>
  <label>Creature<select id="summonCreatureMon">${opts.map(o => `<option value="${esc(bsPrintingRef(o.mon, ed))}" data-max="${o.max}">${esc(o.mon.n)}${o.mon.src ? ` (${esc(o.mon.src)})` : ""} · CR ${esc(crLabel(o.mon.cr))} · up to ${o.max}</option>`).join("")}</select></label>
  <label>How many<input id="summonCreatureCount" type="number" min="1" max="${opts[0].max}" step="1" value="${opts[0].max}"></label>
  <button type="button" class="btn sm primary" data-summon-creatures>Add to the fight</button><p role="status" data-summon-creatures-status></p></div>`;
}
/* the "How many" box follows the chosen creature's maximum */
document.addEventListener("change", ev => {
  if (ev.target?.id !== "summonCreatureMon") return;
  const count = $("#summonCreatureCount"), left = +count?.dataset.left || Infinity, max = Math.min(+ev.target.selectedOptions[0]?.dataset.max, left);
  if (count && max > 0) { count.max = String(max); count.value = String(max); }
});
function summonCreatureApply() {
  const cast = ACTX.summonCreatures, pc = ACTX.c, status = $("[data-summon-creatures-status]"), say = msg => { if (status) status.textContent = msg; };
  if (!cast || cast.added || pc?.id !== cast.pcId) return say("These creatures are already in the fight, or the cast is unavailable.");
  if (cast.concentration && (pc.conc?.since !== cast.concentration || pc.conc?.spell !== cast.spell)) return say("This spell's concentration has ended.");
  let ids; try { ids = JSON.parse($("#summonCreatureEncounter").value); } catch { return say("Choose an encounter."); }
  const choice = summonTrackChoices(pc).find(({ c, e }) => c.id === ids[0] && e.id === ids[1]); if (!choice) return say("That encounter isn't active any more.");
  if (cast.eid && cast.eid !== choice.e.id) return say("This cast's creatures are in another fight; add the rest there.");
  const opt = summonCreatureOptions(cast.spell, cast.edition, cast.slot, pc, cast.src).find(o => bsPrintingRef(o.mon, cast.edition) === $("#summonCreatureMon").value);
  const n = Number($("#summonCreatureCount").value);
  const prior = choice.e.enemies.filter(m => m.summoned?.castId === cast.id && !m.summoned.ended), left = opt ? opt.max - prior.length : 0;
  if (opt && prior.length && prior[0].summoned.cap !== opt.max) return say(`This cast already brought creatures from the “up to ${prior[0].summoned.cap}” group; pick another from that group.`);
  if (opt && cast.oneKind && prior.some(m => m.stat !== opt.mon.n)) return say("This spell brings one kind of creature.");
  if (!opt || !Number.isInteger(n) || n < 1 || n > left) return say(`Choose a creature and a number from 1 to ${Math.max(1, left)}.`);
  const rows = summonCreatureRecords(choice.c, choice.e, choice.owner, cast, opt.mon, n, { ownInit: cast.own, duringOwner: cast.shared, cap: opt.max, oneKind: cast.oneKind });
  if (!rows) return say("They're already in this fight.");
  const before = combatSnapshot(choice.e); choice.e.enemies.push(...rows); combatRecord(choice.e, before, "Summoned " + n + " × " + opt.mon.n);
  Store.save(choice.c); cast.eid = choice.e.id;
  const more = opt.max - prior.length - n, count = $("#summonCreatureCount");
  if (more <= 0) { cast.added = true; $("[data-summon-creatures]").disabled = true; }
  else if (count) { count.dataset.left = String(more); count.max = String(more); count.value = String(more); }
  say(`Added ${n > 1 ? n + " × " : ""}${opt.mon.n} to ${choice.e.name}${cast.own ? ` at initiative ${rows[0].init}` : ""}.${more > 0 ? ` You can add ${more} more from the same group.` : ""} No extra spell slot spent.`);
  rerenderEnc(choice.c, choice.e);
}
/* a familiar, steed or beast companion saved on a sheet joins a fight once, with its current HP (not copied back) */
function compFightRecord(c, e, owner, pc, x, init) {
  const mon = compFind(x);
  if (!mon || x.kind === "wild" || e?.status !== "Active" || !c.party?.some(p => p.id === owner?.id && p.pcId === pc?.id)) return null;
  if (e.enemies.some(m => !m.summoned?.ended && m.hp > 0 && m.summoned?.pcId === pc.id && m.summoned?.card === x.id)) return null; /* a fallen one can join again once healed */
  const ed = x.ed === "2014" ? "2014" : "2024", own = x.kind === "familiar", hp = Math.max(0, Math.min(+x.max || mon.hp, Number.isFinite(+x.hp) ? +x.hp : mon.hp));
  if (!hp) return null;
  return { id: uid("summoned"), name: x.nick || mon.n, stat: mon.n, statEdition: ed, statRef: bsPrintingRef(mon, ed), cr: mon.cr, xp: 0, ac: foeAC(mon), hp, max: +x.max || mon.hp,
    init: own ? (Number.isFinite(init) ? init : summonGroupInit(mon).total) : "", cond: "", boss: false,
    summoned: { castId: uid("card"), card: x.id, ownerId: owner.id, pcId: pc.id, spell: COMP_KIND[x.kind] || "Companion", source: "", edition: ed, slot: null, creature: true,
      ownInit: own, duringOwner: !own, concentration: null, endRound: null, ended: false } };
}
function compFightAdd(pc, cardId) {
  const x = (pc.companions || []).find(y => y.id === cardId), choices = summonTrackChoices(pc);
  if (!x || !choices.length) { toast("Start an encounter in a campaign this character is in first."); return; }
  const add = choice => {
    const m = compFightRecord(choice.c, choice.e, choice.owner, pc, x);
    if (!m) { toast(`${x.nick || x.n} is already in that fight, or has no hit points left.`); return; }
    const before = combatSnapshot(choice.e); choice.e.enemies.push(m); combatRecord(choice.e, before, "Added " + m.name);
    Store.save(choice.c); toast(`${m.name} joined ${choice.e.name}${m.summoned.ownInit ? ` at initiative ${m.init}` : " on your turn"}. HP changes in the fight aren't copied back to the sheet.`);
    rerenderEnc(choice.c, choice.e);
  };
  if (choices.length === 1) { add(choices[0]); return; }
  ACTX.c = pc; ACTX.compFight = { cardId, add };
  actDialog(`<h3 id="actTitle">Add ${esc(x.nick || x.n)} to a fight</h3><label>Encounter<select id="compFightEncounter">${choices.map(({ c, e }) => `<option value="${esc(JSON.stringify([c.id, e.id]))}">${esc(c.name + " — " + e.name)}</option>`).join("")}</select></label>
    <button type="button" class="btn primary" data-comp-fight-go>Add</button> <button class="btn" type="button" data-actclose>Close</button>`);
}
function compFightGo() {
  const job = ACTX.compFight, pc = ACTX.c; if (!job || !pc) return;
  let ids; try { ids = JSON.parse($("#compFightEncounter").value); } catch { return; }
  const choice = summonTrackChoices(pc).find(({ c, e }) => c.id === ids[0] && e.id === ids[1]); if (!choice) return;
  ACTX.compFight = null; actClose(); job.add(choice);
}

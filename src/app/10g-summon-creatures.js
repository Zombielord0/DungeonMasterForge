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
const SUMMON_AREA_2024 = ["Conjure Animals", "Conjure Woodland Beings", "Conjure Minor Elementals", "Conjure Elemental", "Conjure Fey", "Conjure Celestial"];
function summonCreatureNote(name, ed) {
  return ed === "2024" && SUMMON_AREA_2024.includes(name) ? "In the 2024 rules this spell makes an area effect, not creatures, so nothing joins the turn order." : "";
}
/* the stat blocks a cast may bring, each with how many: [{mon, max}] */
function summonCreatureOptions(name, ed, slot, pc) {
  const def = SUMMON_CREATURE_SPELLS[name];
  if (!def || !def.eds.includes(ed) || !Number.isInteger(slot)) return [];
  return (dmData("monsterData")[ed] || []).filter(m => !m.src && !monsterReferenceOnly(m) && m.hp > 0)
    .map(m => ({ mon: m, max: def.pick(m, slot, pc, ed) })).filter(o => o.max > 0).sort((a, b) => a.mon.cr - b.mon.cr || a.mon.n.localeCompare(b.mon.n));
}
const summonGroupInit = mon => rollDice("1d20" + sgn(mod(+(mon.scores || [])[1] || 10)));
/* the encounter rows for a cast: null when the cast is already in this fight or the input is out of range */
function summonCreatureRecords(c, e, owner, cast, mon, count, o = {}) {
  if (!cast?.id || !mon || !owner || e?.status !== "Active" || !c.party?.some(p => p.id === owner.id && p.pcId === cast.pcId)) return null;
  if (!Number.isInteger(count) || count < 1 || count > 24 || e.enemies.some(m => m.summoned?.castId === cast.id)) return null;
  const init = o.ownInit ? (Number.isFinite(o.init) ? o.init : summonGroupInit(mon).total) : "";
  return Array.from({ length: count }, (_, i) => ({ id: uid("summoned"), name: count > 1 ? `${mon.n} ${i + 1}` : mon.n, stat: mon.n, statEdition: cast.edition, statRef: bsPrintingRef(mon, cast.edition),
    cr: mon.cr, xp: 0, ac: foeAC(mon), hp: mon.hp, max: mon.hp, init, cond: "", boss: false,
    summoned: { castId: cast.id, ownerId: owner.id, pcId: cast.pcId, spell: cast.spell, source: "", edition: cast.edition, slot: cast.slot, creature: true,
      ownInit: !!o.ownInit, duringOwner: !!o.duringOwner, concentration: cast.concentration || null, endRound: null, ended: false } }));
}
/* the card in the cast window */
function summonCreatureHTML(pc, sp, ed, slot, concentration) {
  ACTX.summonCreatures = null;
  if (!sp || sp.src || sp.hb) return "";
  const note = summonCreatureNote(sp.n, ed); if (note) return `<p class="hint">${esc(note)}</p>`;
  const def = SUMMON_CREATURE_SPELLS[sp.n], opts = summonCreatureOptions(sp.n, ed, slot, pc); if (!def || !opts.length) return "";
  const choices = summonTrackChoices(pc);
  if (!choices.length) return `<p class="hint">${esc(def.rule)} To add them to a fight, start an encounter in a campaign this character is in.</p>`;
  ACTX.summonCreatures = { id: uid("castCreature"), pcId: pc.id, spell: sp.n, edition: ed, slot, concentration: concentration || null, added: false, own: !!def.own, shared: !!def.shared };
  return `<div class="card"><h3>Add to the fight</h3><p class="hint">${esc(def.rule)} ${def.own ? "Their initiative is rolled once for the group." : "It acts on your turn."} They join as allies with their own stat block and give no XP.</p>
  <label>Encounter<select id="summonCreatureEncounter">${choices.map(({ c, e }) => `<option value="${esc(JSON.stringify([c.id, e.id]))}">${esc(c.name + " — " + e.name)}</option>`).join("")}</select></label>
  <label>Creature<select id="summonCreatureMon">${opts.map(o => `<option value="${esc(bsPrintingRef(o.mon, ed))}" data-max="${o.max}">${esc(o.mon.n)} · CR ${esc(crLabel(o.mon.cr))} · up to ${o.max}</option>`).join("")}</select></label>
  <label>How many<input id="summonCreatureCount" type="number" min="1" max="${opts[0].max}" step="1" value="${opts[0].max}"></label>
  <button type="button" class="btn sm primary" data-summon-creatures>Add to the fight</button><p role="status" data-summon-creatures-status></p></div>`;
}
/* the "How many" box follows the chosen creature's maximum */
document.addEventListener("change", ev => {
  if (ev.target?.id !== "summonCreatureMon") return;
  const max = +ev.target.selectedOptions[0]?.dataset.max, count = $("#summonCreatureCount");
  if (count && max > 0) { count.max = String(max); count.value = String(max); }
});
function summonCreatureApply() {
  const cast = ACTX.summonCreatures, pc = ACTX.c, status = $("[data-summon-creatures-status]"), say = msg => { if (status) status.textContent = msg; };
  if (!cast || cast.added || pc?.id !== cast.pcId) return say("These creatures are already in the fight, or the cast is unavailable.");
  if (cast.concentration && (pc.conc?.since !== cast.concentration || pc.conc?.spell !== cast.spell)) return say("This spell's concentration has ended.");
  let ids; try { ids = JSON.parse($("#summonCreatureEncounter").value); } catch { return say("Choose an encounter."); }
  const choice = summonTrackChoices(pc).find(({ c, e }) => c.id === ids[0] && e.id === ids[1]); if (!choice) return say("That encounter isn't active any more.");
  const opt = summonCreatureOptions(cast.spell, cast.edition, cast.slot, pc).find(o => bsPrintingRef(o.mon, cast.edition) === $("#summonCreatureMon").value);
  const n = Number($("#summonCreatureCount").value);
  if (!opt || !Number.isInteger(n) || n < 1 || n > opt.max) return say(`Choose a creature and a number from 1 to ${opt?.max || 1}.`);
  const rows = summonCreatureRecords(choice.c, choice.e, choice.owner, cast, opt.mon, n, { ownInit: cast.own, duringOwner: cast.shared });
  if (!rows) return say("They're already in this fight.");
  const before = combatSnapshot(choice.e); choice.e.enemies.push(...rows); combatRecord(choice.e, before, "Summoned " + n + " × " + opt.mon.n);
  Store.save(choice.c); cast.added = true; $("[data-summon-creatures]").disabled = true;
  say(`Added ${n > 1 ? n + " × " : ""}${opt.mon.n} to ${choice.e.name}${cast.own ? ` at initiative ${rows[0].init}` : ""}. No extra spell slot spent.`);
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

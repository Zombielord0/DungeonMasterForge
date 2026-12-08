/* 07dc-gestalt-encounter.js: encounter balancing for parties with Gestalt characters (Phase 11, rules §§12–13).
   The Tracker's own rating (encMath: the encounter's level × party size) stays as it is for every party. When the party
   has a Gestalt character, each encounter also shows its rating for this party: every character's own level, a Gestalt
   character counting as its variant's weight (the DM sets these on the Sources tab, c.gestaltEncounter), plus what brings
   it back to its Standard difficulty. XP to award is unchanged: always the monsters' own XP (11.13). */
const GB_ENC_DIFF = ["Easy", "Medium", "Hard", "Deadly"];
/* the party as encounter members (11.1, 11.2): null when it has no Gestalt character */
function gbEncMembers(c, e) {
  const P = partyChars(c); if (!P.some(x => x.pc && CharacterProgression.isGestalt(x.pc))) return null;
  const lv = clamp(+e.level || c.currentLevel || 1, 1, 20);
  return P.map(({ pc }) => pc ? { level: totalLv(pc), gestalt: CharacterProgression.isGestalt(pc) } : { level: lv, gestalt: false });
}
/* whether a stat block has legendary actions (either edition's Monster Manual) */
function gbHasLegend(stat) {
  const n = String(stat || "").toLowerCase(), D = dmData("monsterData");
  return ["2024", "2014"].some(ed => (D[ed] || []).some(m => m.n.toLowerCase() === n && m.legend && m.legend !== "[]" && (m.legend.length || 0) > 0));
}
/* the Standard rating's words; in a 2024 campaign it's the 2014 rating the Gestalt rules compare with (C6 round 2) */
const gbStdLabel = (rating, revised) => `Standard rating ${rating}${revised ? " (2014 rules)" : ""}`;
/* Gestalt ratings use the 2014 multiplied total, also in 2024 campaigns (C6 review fix) */
function gbEncMath(c, e, M = encMath(c, e)) {
  if (M?.revised) M = encMath(c, e, { classic: true });
  const members = gbEncMembers(c, e); if (!members) return null;
  const thr = GP.encounterThresholds(members, THR, c.gestaltEncounter), rating = M.raw ? GP.encounterRating(M.adj, thr) : "—";
  const enemies = e.enemies.filter(m => !m.fungal), kinds = new Map();
  enemies.filter(m => !m.boss).forEach(m => { const k = kinds.get(m.stat) || { stat: m.stat, cr: m.cr, n: 0 }; k.n++; kinds.set(m.stat, k); });
  const main = [...kinds.values()].sort((a, b) => b.n - a.n || xpOf(a.cr) - xpOf(b.cr))[0] || null;
  const lone = enemies.length === 1 ? enemies[0] : null, boss = enemies.find(m => m.boss) || lone;
  const sug = M.raw && GB_ENC_DIFF.includes(M.rating) && rating !== M.rating
    ? GP.encounterSuggestions({ target: M.rating, thr, raw: M.raw, count: enemies.length, each: main ? xpOf(main.cr) : 0, mult }) : null;
  return { members, thr, rating, gestalt: members.filter(m => m.gestalt).length, main, boss, sug, legend: boss ? gbHasLegend(boss.stat) : false };
}
/* the short line on the encounter card (11.7) */
function gbEncMetaHTML(c, e, M) {
  const rev = !!M?.revised; if (rev) M = encMath(c, e, { classic: true });
  const G = gbEncMath(c, e, M); if (!G) return "";
  const fix = G.sug ? [G.sug.extra && G.main ? `+${G.sug.extra} ${G.main.stat}` : "", `+${G.sug.hpPct}% monster HP`].filter(Boolean).join(" or ") : "";
  return `<div class="enc-meta enc-gb" data-gbenc><span class="r ${esc(G.rating)}">${esc(G.rating)}</span> <span>for this Gestalt party (${G.gestalt} Gestalt of ${G.members.length}) · ${esc(gbStdLabel(M.rating, rev))}</span>
    <span class="muted">Budget: Medium ${G.thr.medium.toLocaleString()} · Hard ${G.thr.hard.toLocaleString()} · Deadly ${G.thr.deadly.toLocaleString()}</span>${fix ? `<span data-gbencfix>To keep it ${esc(M.rating)}: ${esc(fix)}</span>` : ""}</div>`;
}
/* the "Gestalt party" part of How to run this encounter (11.8–11.12) */
function gbEncGuide(c, e, M) {
  const rev = !!M?.revised; if (rev) M = encMath(c, e, { classic: true });
  const G = gbEncMath(c, e, M); if (!G) return null;
  const out = [`Rated ${G.rating} for this party, ${M.rating} by the Standard ${rev ? "2014 " : ""}rules. Each character counts at their own level; Gestalt characters count as ${gbEncWeightsText(GP.normalizeEncounterWeights(c.gestaltEncounter))} of a normal character, by their level (change these on the Sources tab).`];
  if (G.sug) {
    out.push(`To keep it ${M.rating} (adjusted XP ${G.sug.needed.toLocaleString()}, now ${G.sug.adj.toLocaleString()}), pick one:`);
    if (G.sug.extra && G.main) out.push(`Add ${G.sug.extra} more ${G.main.stat} (CR ${crLabel(G.main.cr)}).`);
    out.push(`Raise every enemy's hit points by ${G.sug.hpPct}% (enemies last longer, without hitting harder).`);
    out.push(`Raise damage cautiously: at most +${G.sug.dmgPct}% (for example +1 or +2 on each hit), and only after hit points; damage is what drops characters.`);
  } else if (G.rating === M.rating) out.push("No change needed: it's the same difficulty for this party.");
  if (G.boss) out.push(G.legend
    ? `${G.boss.name}'s stat block has legendary actions and resistances: use every one. A Gestalt party takes more actions each round, so a lone boss falls fast without them.`
    : `${G.boss.name} acts once a round against a party that takes more actions. Give it 1 to 3 legendary actions a round (an attack or a move, after another creature's turn), lair actions on initiative 20, or a few minions.`);
  out.push("Hazards and goals test a Gestalt party without more hit points: a hazard that hits each round (rising water, falling rocks), or a second goal (protect someone, close the portal in 3 rounds, grab the relic).");
  out.push(`XP to award stays the monsters' own: ${M.raw.toLocaleString()} XP, shared as usual.`);
  return ["Gestalt party", out];
}
/* the DM's weights, in the Gestalt rules form (11.6) */
/* "×1.25 (levels 1–4), ×1.5 (levels 5–10), …" */
const gbEncWeightsText = W => Object.entries(W).map(([k, v]) => `×${v} (${GP.GESTALT_ENCOUNTER_BANDS[k]})`).join(", ");
function gbEncWeightsHTML(c) {
  const W = GP.normalizeEncounterWeights(c.gestaltEncounter), cap = s => s[0].toUpperCase() + s.slice(1);
  return `<fieldset><legend>Encounter difficulty: how much one Gestalt character counts as, by level</legend>${Object.keys(GP.GESTALT_ENCOUNTER_WEIGHTS).map(v => `<label class="lbl" style="display:inline-block;margin-right:10px">${esc(cap(GP.GESTALT_ENCOUNTER_BANDS[v]))} ×<input type="number" name="gweight-${v}" min="1" max="3" step="0.05" value="${esc(W[v])}" style="width:80px"></label>`).join("")}
    <p class="hint">1 = a normal character. Starting values from the Gestalt rules (§12): ${esc(gbEncWeightsText(GP.GESTALT_ENCOUNTER_WEIGHTS))}. Encounter cards show both ratings; XP awards don't change.</p></fieldset>`;
}
/* random encounters sized for the party (11.4): a party with Gestalt characters counts as this many normal characters */
function gbEncPartySize(c, lv, diff) {
  const members = gbEncMembers(c, { level: lv }); if (!members) return partySize(c);
  return GP.encounterThresholds(members, THR, c.gestaltEncounter)[diff] / THR[diff][clamp(lv, 1, 20) - 1];
}

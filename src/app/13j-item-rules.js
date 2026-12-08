/* ---- C7 (2026-12-08): the numbers of core SRD magic items whose wording the sheet can't read on its own ----
   Ability-score items, spell attack and DC bonuses, AC from staffs and robes, armor training, Mithral, Sun Blade,
   extra damage, +N ammunition and fly speed. Only core SRD catalog rows count (no book `src`, not custom or a
   reference-only row), and only while the item works: equipped, quantity above 0, attuned when it needs it
   (inventoryEffectActive). test/item-rules.test.mjs checks every rule against the catalog wording. */
const GIANT_STR = { hill: 21, stone: 23, frost: 23, fire: 25, cloud: 27, storm: 29 };
const IOUN_SCORE = { agility: "dex", fortitude: "con", insight: "wis", intellect: "int", leadership: "cha", strength: "str" };
/* the variant an item row is: its chosen variant, else a word in brackets at the end of its name ("Ioun Stone (Agility)") */
const itemVariant = i => String(i?.variant || (String(i?.n || "").match(/\(([^()]+)\)\s*$/) || [])[1] || "").trim().toLowerCase();
/* items with more than one kind, and the kinds to choose from in Item details */
const ITEM_VARIANTS = { "belt of giant strength": ["Hill", "Frost", "Stone", "Fire", "Cloud", "Storm"], "ioun stone": ["Absorption", "Agility", "Awareness", "Fortitude", "Greater Absorption", "Insight", "Intellect", "Leadership", "Mastery", "Protection", "Regeneration", "Reserve", "Strength", "Sustenance"] };
const itemVariantChoices = ref => (ref && !ref.src && ref.kind !== "custom" && ITEM_VARIANTS[String(ref.n || "").toLowerCase()]) || [];
function itemRuleOf(i, ref) {
  if (!ref || ref.src || ref.kind === "custom" || ref.referenceOnly || itemRulesIncomplete(ref)) return null;
  const n = String(ref.n || "").trim().toLowerCase(), v = itemVariant(i);
  let m;
  if (n === "gauntlets of ogre power") return { set: { str: 19 } };
  if (n === "headband of intellect") return { set: { int: 19 } };
  if (n === "amulet of health") return { set: { con: 19 } };
  if ((m = n.match(/^belt of (hill|stone|frost|fire|cloud|storm) giant strength$/))) return { set: { str: GIANT_STR[m[1]] } };
  if (n === "belt of giant strength") { const k = (v.match(/\b(hill|stone|frost|fire|cloud|storm)\b/) || [])[1]; return k ? { set: { str: GIANT_STR[k] } } : { needsVariant: true }; }
  if (n === "belt of dwarvenkind") return { add: { con: [2, 20] } };
  if ((m = n.match(/^ioun stone of (agility|fortitude|insight|intellect|leadership|strength)$/))) return { add: { [IOUN_SCORE[m[1]]]: [2, 20] } };
  if (n === "ioun stone") { const k = Object.keys(IOUN_SCORE).find(x => v === x); return k ? { add: { [IOUN_SCORE[k]]: [2, 20] } } : v ? null : { needsVariant: true }; }
  if (n === "robe of the archmagi") return { baseAC: { base: 15, dex: true, cap: null }, spellAtk: 2, spellDC: 2 };
  if (n === "staff of power") return { ac: 2, spellAtk: 2 };
  if (n === "staff of the magi") return { spellAtk: 2 };
  if ((m = n.match(/^wand of the war mage,? \+([1-3])$/))) return { spellAtk: +m[1] };
  if (n === "elven chain") return { trained: true };
  if (n === "mithral armor") return { noStr: true, noStealth: true };
  if (n === "sun blade") return { finesse: true, dmgType: "radiant", extra: "1d8 radiant vs undead" };
  if (n === "flame tongue") return { extra: i?.lit ? "2d6 fire" : "", tag: i?.lit ? "" : "Flame Tongue: ignite in Item details for +2d6 fire", toggle: "lit" };
  if (n === "frost brand") return { extra: "1d6 cold" };
  if (n === "mace of disruption") return { extra: "2d6 radiant vs fiends and undead" };
  if ((m = n.match(/^ammunition,? \+([1-3])$/))) return { ammo: +m[1] };
  /* 2014: a fly speed equal to your walking speed while worn; 2024: 4 charges, a Magic action and 1 charge for 30 ft for an hour */
  if (n === "winged boots") return ref.ed === "2024" ? { flyNote: "Fly 30 ft for 1 hour: Magic action and 1 charge (Winged Boots)" } : { fly: true };
  return null;
}
/* the rule of an item that is working now (ammunition works while carried: it is used from a quiver, not worn) */
function itemRuleActive(i, ref) {
  const rule = itemRuleOf(i, ref);
  if (!rule) return null;
  if (rule.ammo) return +i.qty > 0 ? rule : null;
  return inventoryEffectActive(i, ref) ? rule : null;
}
/* every working item rule on a character: [{ i, ref, rule }] */
function itemRulesOn(c) {
  const ed = edOf(c);
  return (c.inv || []).flatMap(i => { if (!i) return []; const ref = inventoryCatalogItem(i, ed), rule = itemRuleActive(i, ref); return rule ? [{ i, ref, rule }] : []; });
}
/* ability scores with items: the higher of the item's score and your own, and +N items up to their maximum.
   Returns { scores, from: { ab: item name } } for the scores an item changed. */
function itemScores(c) {
  const base = {}, from = {};
  AB.forEach(a => base[a] = +c.scores?.[a] || 10);
  const out = { ...base };
  const R = itemRulesOn(c);
  for (const { i, rule } of R) for (const [a, [n, max]] of Object.entries(rule.add || {})) { const v = Math.max(out[a], Math.min(max, out[a] + n)); if (v > out[a]) { out[a] = v; from[a] = i.n; } }
  for (const { i, rule } of R) for (const [a, v] of Object.entries(rule.set || {})) if (v > out[a]) { out[a] = v; from[a] = i.n; }
  return { scores: out, from };
}
/* the score the rules use now (an item's score when it is higher) */
const effScore = (c, a) => (c.itemScores && c.itemScores[a]) || +c.scores?.[a] || 10;
/* spell attack and spell save DC from items held or worn */
function itemSpellBonus(c) {
  let atk = 0, dc = 0;
  for (const { rule } of itemRulesOn(c)) { atk += rule.spellAtk || 0; dc += rule.spellDC || 0; }
  return { atk, dc };
}
/* a weapon attack's item rule: Sun Blade's finesse and radiant damage, extra damage lines */
function itemRuleForAttack(i, ref) { return itemRuleActive(i, ref) || {}; }
/* the ammunition a ranged weapon fires, from its name */
const weaponAmmoKind = n => /crossbow/i.test(n) ? "bolt" : /bow$/i.test(n) ? "arrow" : /sling/i.test(n) ? "bullet" : /blowgun/i.test(n) ? "needle" : "";
/* +N ammunition: one extra attack row per magic ammunition the weapon can fire */
function itemAmmoRows(c, attacks) {
  const ammo = itemRulesOn(c).filter(x => x.rule.ammo);
  if (!ammo.length) return [];
  const rows = [];
  for (const a of attacks.filter(x => x.ammoUser)) {
    const kind = weaponAmmoKind(a.weaponName || "");
    for (const { i, rule } of ammo) {
      const named = (String(i.n || "") + " " + itemVariant(i)).toLowerCase().match(/\b(arrow|bolt|bullet|needle)s?\b/);
      if (named && named[1] !== kind) continue;
      rows.push({ ...a, name: `${a.name} with ${i.n}`, hit: a.hit + rule.ammo, mod: a.mod + rule.ammo, magic: (a.magic || 0) + rule.ammo, ammoRow: true, itemDamage: a.itemDamage, altNote: [a.altNote, `${+i.qty} left; no longer magic once it hits`].filter(Boolean).join(", ") });
    }
  }
  return rows;
}
/* Constitution items change maximum HP: c.hpItemAdj is the part of c.hp an item gives, so it can be taken off again */
function itemHpApply(c) {
  const con = effScore(c, "con"), baseMod = mod(+c.scores?.con || 10), adj = (mod(con) - baseMod) * totalLv(c), old = +c.hpItemAdj || 0;
  if (adj === old) return;
  c.hp = Math.max(1, (+c.hp || 0) - old + adj);
  if (+c.hpCur > c.hp) c.hpCur = c.hp;
  if (adj) c.hpItemAdj = adj; else delete c.hpItemAdj;
}

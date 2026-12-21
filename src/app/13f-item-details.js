/* Item reference and effects derived from the character's current inventory. */
function inventoryCatalogItem(i, ed) {
  if (i.itemRules?.kind === "custom") {
    const snapshot = i.itemRules;
    return { ...snapshot, n: snapshot.n || i.n, st: Array.isArray(snapshot.st) ? snapshot.st.filter(row => Array.isArray(row) && row.length >= 2) : [] };
  }
  const ref = i.ref && itFind(i.ref);
  // Keep the saved source identity; do not substitute another edition's charged contract.
  if (ref && (!/^20(14|24)-/.test(i.ref) || i.ref.startsWith(ed+"-"))) return ref;
  if(ref && /^20(14|24)-/.test(i.ref)) return {...ref,referenceOnly:true};
  const name = String(i.n || "").trim().toLowerCase();
  itLoad();
  const standard = IT.data[ed].find(x => !x.archiveManual && x.n.toLowerCase() === name);
  if (standard || i.ref || !name) return standard || null;
  const custom = IT.custom.filter(x => String(x.n).trim().toLowerCase() === name);
  return custom.length === 1 ? custom[0] : null;
}

function inventoryRulesSnapshot(x) {
  if (!x || x.kind !== "custom") return undefined;
  return { kind: x.kind, id: x.id, n: x.n, cat: x.cat, type: x.type, rk: x.rk, r: x.r, att: x.att, cons: x.cons, st: x.st, w: x.w, c: x.c, d: x.d,
    combat: x.combat, referenceOnly: x.referenceOnly, rulesSummary: x.rulesSummary, manualEffects: x.manualEffects,
    maxCharges: x.maxCharges, chargeRecharge: x.chargeRecharge, spellChargeCosts: x.spellChargeCosts, spellSaveDC: x.spellSaveDC, chargeActions: x.chargeActions };
}
function updateCustomItemCopies(item) {
  const snapshot = inventoryRulesSnapshot(item), saved = JSON.stringify(snapshot);
  let changed = false;
  for (const c of PCS.roster) {
    const copies = (c.inv || []).filter(i => i.ref === item.id && JSON.stringify(i.itemRules) !== saved);
    if (!copies.length) continue;
    for (const i of copies) {
      i.itemRules = snapshot;
      i.att = !!item.att;
      if (!i.att) i.attuned = false;
      if (item.c) i.value = item.c; /* QA3-3: the price follows an edit */
    }
    pcRecompute(c);
    changed = true;
  }
  if (changed) pcPersist();
}

function itemArmorClassFormula(text) {
  const match = String(text ?? "").trim().match(/^(\d{1,2})(?:\s*\+\s*((?:your\s+)?dex(?:terity)?(?:\s+modifier)?)(?:\s*\(max(?:imum)?(?:\s+of)?\s+(\d{1,2})\))?)?$/i);
  if (!match || +match[1] < 1) return null;
  return { base: +match[1], dex: !!match[2], cap: match[3] == null ? null : +match[3] };
}
function itemArmorClassText(formula) {
  return formula.base + (formula.dex ? ` + Dex modifier${formula.cap == null ? "" : ` (max ${formula.cap})`}` : "");
}
function itemArmorClassValue(formula, dex) {
  return formula.base + (formula.dex ? Math.min(dex, formula.cap ?? Infinity) : 0);
}
const customItemBaseArmorType = type => type === "Armor" || type === "Wondrous Item";
// Older Lore cards can place their typed armor header after several flavor paragraphs.
function customItemArmorHeading(ref) {
  if (ref?.kind !== "custom" || !customItemBaseArmorType(ref.cat) || itemRulesIncomplete(ref)) return null;
  const name = String(ref.n || "").trim();
  const lines = String(ref.d || "").replace(/[*_]/g, "").split(/\r?\n/);
  for (let line of lines) {
    line = line.trim().replace(/^[-#]+\s+/, "");
    if (name && line.toLowerCase().startsWith(name.toLowerCase() + ".")) line = line.slice(name.length + 1).trim();
    const heading = line.match(/^armou?r\s*\(([^)]+)\)\s*,\s*(?:common|uncommon|rare|very rare|legendary|artifact)\b/i);
    if (heading) return "Armor (" + heading[1] + ")";
  }
  return null;
}
function customItemCombat(ref) {
  if (ref?.kind !== "custom" || ref.cons || itemRulesIncomplete(ref) || ref.manualEffects) return {};
  const saved = ref.combat || {};
  const bonus = value => Number.isInteger(value) && value >= 0 && value <= 3 ? value : undefined;
  const rules = String(ref.d || "").replace(/[*_]/g, "")
    // Older item cards sometimes use a period instead of a colon after the stat heading.
    .replace(/(^|[\r\n])([ \t]*(?:[-#]+[ \t]+)?(?:base[ \t]+)?(?:armou?r class|AC)(?:[ \t]*\((?:AC|base)\))?)\.[ \t]*(?=\d)/gi, "$1$2: ");
  // Read complete passive declarations on items saved before the builder had combat fields.
  const name = String(ref.n || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const subject = `(?:it|(?:this|the) (?:item|armou?r|cloak(?:[- ]dress)?|dress|ring|rod|staff|weapon|shield)${name ? `|(?:the )?${name}` : ""})`;
  const wear = `(?:while (?:worn|held|equipped${ref.att ? "|attuned" : ""})|while (?:wearing|holding|wielding|you wear(?: or carry)?|you hold|you wield|you are wearing|you are holding|you are wielding) ${subject})`;
  const equippedClause = new RegExp(`^${wear},\\s*|\\s+${wear}$`, "gi");
  const clauses = rules.split(/[\r\n]+|[.!?](?:\s+|$)/).map(s => s.trim().replace(/^[-#]+\s+/, "")).filter(Boolean);
  let baseAC = itemArmorClassFormula(saved.baseAC), armorBonus = bonus(saved.armorBonus), saveBonus = bonus(saved.saveBonus);
  for (const [index, clause] of clauses.entries()) {
    const passive = clause.replace(equippedClause, "");
    if (!baseAC && customItemBaseArmorType(ref.cat)) {
      const baseRule = clause.replace(/\s+without armou?r$/i, "").replace(equippedClause, "");
      const previous = clauses[index - 1] || "";
      const typedArmorHeader = customItemArmorHeading(ref);
      const statHeader = index === 0 || (index <= 3 && /^(?:armou?r|wondrous item)\b/i.test(previous))
        || (typedArmorHeader && /^armou?r\s*\([^)]+\)\s*,\s*(?:common|uncommon|rare|very rare|legendary|artifact)\b/i.test(previous));
      const ac = baseRule.match(/^your (?:base )?(?:armou?r class|AC)(?:\s*\(AC\))? (?:is equal to|is|equals|becomes) (.+)$/i)
        || baseRule.match(/^you (?:have|gain) (?:a )?(?:base )?(?:armou?r class|AC)(?:\s*\(AC\))? of (.+)$/i)
        || (statHeader || baseRule !== clause ? baseRule.match(/^(?:base\s+)?(?:armou?r class|AC)(?:\s*\((?:base|AC)\))?(?:\s*[:=]\s*|\s+)(.+)$/i) : null);
      baseAC = itemArmorClassFormula(ac?.[1]);
    }
    const protection = passive.match(/^(?:you (?:have|gain|get) (?:a )?)?\+([1-3]) (?:bonus )?to (?:armou?r class|AC)( and (?:saving throws|saves))?$/i)
      || passive.match(/^(?:armou?r class|AC)(?: bonus)?\s*:\s*\+([1-3])$/i);
    if (protection) {
      armorBonus ??= +protection[1];
      if (protection[2]) saveBonus ??= +protection[1];
    }
  }
  const hit = String(saved.extraDamage || "").match(/^(\d{1,2}d\d{1,2}) ([a-z]+)$/)
    || rules.match(/(?:^|\n\s*)This (?:weapon|staff) deals an extra (\d{1,2}d\d{1,2}) ([a-z]+) damage to any target it hits\.(?:\s|$)/i);
  return { baseAC, armorBonus, saveBonus, weaponBonus: bonus(saved.weaponBonus),
    extraDamage: hit && DMG_TYPES.includes(hit[2].toLowerCase()) ? `${hit[1]} ${hit[2].toLowerCase()}` : "" };
}
const inventoryIsStaff = ref => ref?.cat === "Staff" || /^Staff\b/i.test(ref?.type || "");
function inventoryStaffIsWeapon(ref) {
  if (ref?.combat?.staffWeapon === false || itemRulesIncomplete(ref)) return false;
  return !/\b(?:can(?:not|['’]t)|may not) be (?:used|wielded) as (?:a )?(?:(?:nonmagical|magic(?:al)?|normal) )?(?:quarterstaff|weapon)\b/i.test(ref?.d || "");
}

function inventoryNeedsAttunement(i, ref) {
  return Boolean(i.att || ref?.att || (i.artificerInfusion && LEGACY_INFUSION_CONTRACTS[i.artificerInfusion.name]?.att));
}

/* A character's alignment as typed in the free-text box: "Lawful good", "LG", "neutral-good",
   "Good" or "True neutral". Unknown parts stay null; a blank box gives both null. */
function characterAlignment(text) {
  const raw = String(text || "").trim().toLowerCase().replace(/[-_/]+/g, " ").replace(/\s+/g, " ");
  if (/\b(?:not|non|no|any|un)\b|\bnon(?=[a-z])|\bun(?=aligned)/.test(raw)) return { law: null, moral: null }; /* "not good", "nonlawful", "any": not a single alignment */
  const short = raw.replace(/\s/g, "").match(/^([lnc])([gne])$/);
  if (short) return { law: { l: "lawful", n: "neutral", c: "chaotic" }[short[1]], moral: { g: "good", n: "neutral", e: "evil" }[short[2]] };
  if (/^(?:true |pure )?neutral$|^tn$|^n$/.test(raw)) return { law: "neutral", moral: "neutral" };
  const law = raw.match(/\b(lawful|chaotic)\b/)?.[1] || (/\bneutral (?:good|evil)\b/.test(raw) || /^neutral\b/.test(raw) && /\b(?:good|evil)\b/.test(raw) ? "neutral" : null);
  const moral = raw.match(/\b(good|evil)\b/)?.[1] || (/\b(?:lawful|chaotic) neutral\b/.test(raw) ? "neutral" : null);
  return { law, moral };
}

/* Requirements the sheet can't judge (a deity, a sword's own alignment, its creator):
   attunement is allowed and this note tells the player to check with the DM. */
function inventoryAttunementNote(c, ref) {
  if (!c || ref?.kind !== "magic" || itemRulesIncomplete(ref)) return "";
  const requirement = String(ref.att || "").trim().match(/^(?:Required )?by (?:a |an )?(.+)$/i)?.[1];
  if (!requirement || inventoryAttunementRule(requirement)) return "";
  return `Ask your DM: ${ref.n} requires attunement by ${/^(?:a|an|its|the)\b/i.test(requirement) ? "" : /^[aeiou]/i.test(requirement) ? "an " : "a "}${requirement}.`;
}

/* The requirement as a check the sheet can make, or null when it can't. */
function inventoryAttunementRule(requirement) {
  const req = String(requirement || "").trim();
  if (/^spellcaster$/i.test(req)) return { kind: "spellcaster" };
  if (/^humanoid$/i.test(req)) return { kind: "any" };
  if (/^dwarf(?: or a creature attuned to a belt of dwarvenkind)?$/i.test(req)) return { kind: "dwarf", belt: /belt/i.test(req) };
  const moral = req.match(/^(?:creature of (good|evil) alignment|(good|evil) creature)$/i);
  if (moral) return { kind: "moral", moral: (moral[1] || moral[2]).toLowerCase() };
  if (/^nonlawful creature$/i.test(req)) return { kind: "nonlawful" };
  const elf = req.match(/^(lawful|neutral|chaotic) (good|neutral|evil) elf or half-elf$/i);
  if (elf) return { kind: "elf", law: elf[1].toLowerCase(), moral: elf[2].toLowerCase() };
  if (/\b(?:creature|alignment|worshiper|creator|its)\b/i.test(req)) return null;
  const names = req.split(/,|\bor\b/i).map(name => name.trim().replace(/^(?:a|an)\s+/i, "")).filter(Boolean);
  const classes = names.map(name => Object.keys(CLASS_DATA).find(cls => cls.toLowerCase() === name.toLowerCase()));
  return classes.length && classes.every(Boolean) ? { kind: "class", classes } : null;
}

function inventoryAttunementIssue(c, ref) {
  if (!c || ref?.kind !== "magic" || itemRulesIncomplete(ref)) return "";
  const requirement = String(ref.att || "").trim().match(/^(?:Required )?by (?:a |an )?(.+)$/i)?.[1];
  const rule = requirement && inventoryAttunementRule(requirement);
  if (!rule || rule.kind === "any") return "";
  // Tasha's Artificer 14: Magic Item Savant waives only class, species,
  // spell and level requirements. It does not waive alignment or the item cap.
  // Revised Advanced Artifice dropped the prerequisite exception.
  const legacySavant = edOf(c) === "2014" && clsLv(c, "Artificer") >= 14;
  const align = characterAlignment(c.align), blank = !String(c.align || "").trim();
  const alignHint = blank ? " Fill in the character's alignment first." : "";
  const lawHint = blank ? alignHint : !align.law ? " Give a full alignment, like Chaotic good." : "";
  if (rule.kind === "spellcaster") {
    const classSpell = pcCastClasses(c).some(cls => cls.cantrips || cls.max > 0);
    const featureSpell = (c.prepared || []).some(prepared => {
      if (!prepared.bookGrant || prepared.reference || prepared.ed !== edOf(c)) return false;
      if (!(prepared.sources || []).some(source => ["class", "subclass", "species", "feat"].includes(source.kind))) return false;
      return !spellRulesIncomplete(savedSpellRecord(prepared));
    });
    return legacySavant || classSpell || featureSpell ? "" : "Requires the ability to cast a spell from a trait or feature.";
  }
  if (rule.kind === "dwarf") {
    const belt = rule.belt && (c.inv || []).some(i => i.attuned && +i.qty > 0 && /^belt of dwarvenkind$/i.test(String(inventoryCatalogItem(i, edOf(c))?.n || i.n || "").trim()));
    return legacySavant || c.race === "Dwarf" || belt ? "" : rule.belt ? "Requires a Dwarf character, or one attuned to a Belt of Dwarvenkind." : "Requires a Dwarf character.";
  }
  if (rule.kind === "moral") return align.moral === rule.moral ? "" : `Requires a character of ${rule.moral} alignment.${alignHint}`;
  if (rule.kind === "nonlawful") return align.law && align.law !== "lawful" ? "" : `Requires a character who isn't lawful.${lawHint}`;
  if (rule.kind === "elf") {
    const species = legacySavant || ["Elf", "Half-Elf"].includes(c.race);
    const fits = align.law === rule.law && align.moral === rule.moral;
    const named = (rule.law === "neutral" && rule.moral === "neutral" ? "true neutral" : rule.law + " " + rule.moral);
    return species && fits ? "" : !species ? "Requires an Elf or Half-Elf character." : `Requires a ${named} character.${alignHint}`;
  }
  return legacySavant || rule.classes.some(cls => clsLv(c, cls) > 0) ? "" : `Requires a ${rule.classes.join(", ").replace(/, ([^,]+)$/, " or $1")} class level.`;
}

function inventoryAttunementControl(i, ed) {
  return inventoryNeedsAttunement(i, inventoryCatalogItem(i, ed))
    ? `<input type="checkbox" data-rinv="attuned" data-iid="${esc(i.id)}" ${i.attuned ? "checked" : ""} aria-label="Attuned">`
    : '<span class="muted">—</span>';
}

function inventoryEffectActive(i, ref) {
  return !itemRulesIncomplete(ref) && +i.qty > 0 && i.eq && (!inventoryNeedsAttunement(i, ref) || i.attuned);
}

function inventoryActiveRuleText(i, ref, ed) {
  if (!inventoryEffectActive(i, ref)) return "";
  // Core 2024 catalog rows use the SRD. Explicitly cited SRD contracts may use either edition;
  // sourced DMG/supplement records stay manual until rights and transcription are certified.
  const rulesSource = String(ref?.rulesSource || "");
  const certified2014 = ed === "2014" && /^SRD 5\.1(?:\s|$)/i.test(rulesSource);
  const certified2024 = ed === "2024" && (/^SRD 5\.2\.1(?:\s|$)/i.test(rulesSource) || !ref?.src);
  if (ref?.kind !== "custom" && !certified2014 && !certified2024) return "";
  let text = String(ref?.d || "").replace(/<[^>]*>/g, " ").replace(/[*_]/g, "");
  // Multi-variant records (for example, Ioun Stones) need a selected variant name;
  // otherwise a benefit belonging to one variant would apply to every item copy.
  const variants = [...text.matchAll(/(^|\n)\s*([A-Z][^.\n]{1,45})\s+\((?:Common|Uncommon|Rare|Very Rare|Legendary|Artifact)\)\./g)];
  if (variants.length > 1) {
    const label = (String(i.n || "") + " " + String(i.variant || "")).toLowerCase(), selected = variants.find(m => label.includes(m[2].trim().toLowerCase()));
    if (!selected) return "";
    const next = variants.find(m => m.index > selected.index);
    text = text.slice(selected.index, next?.index ?? text.length);
  }
  // The revised Ring of Elemental Command has one wearer benefit per linked plane.
  // Never read all four sections as simultaneous effects: require an explicit plane in the inventory name.
  if (/^ring of elemental command$/i.test(String(ref?.n || "").trim())) {
    const entries = [...text.matchAll(/^\s*(Air|Earth|Fire|Water):\s*/gim)];
    if (entries.length > 1) {
      const plane = String(i.n || "").match(/\((air|earth|fire|water)\)/i)?.[1];
      const selected = entries.find(m => m[1].toLowerCase() === plane?.toLowerCase());
      if (!selected) return "";
      const prefix = text.slice(0, entries[0].index), next = entries.find(m => m.index > selected.index);
      text = prefix + text.slice(selected.index, next?.index ?? text.length);
    }
  }
  return text;
}

function inventoryInitiativeAdvantageSources(c, ed = edOf(c)) {
  return (c.inv || []).flatMap(i => {
    const ref = inventoryCatalogItem(i, ed), text = inventoryActiveRuleText(i, ref, ed);
    if (!text) return [];
    const direct = /\b(?:gain|gains|has|have)\s+advantage\s+on\s+(?:(?:your|its)\s+)?initiative(?:\s+rolls?)?\b/i;
    const combined = /\b(?:gain|gains|has|have)\s+advantage\s+on\b[^.!?;\n]{0,140}\band\s+on\s+(?:(?:your|its)\s+)?(?:rolls?\s+for\s+)?initiative(?:\s+rolls?)?\b/i;
    return direct.test(text) || combined.test(text)
      ? [String(i.n || ref.n || "Magic item")]
      : [];
  });
}

function inventorySkillAdvantageSources(c, skill, ability, ed = edOf(c)) {
  if (!skill || SKILLS[skill] !== ability) return [];
  const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const direct = new RegExp(`\\badvantage on [A-Z][a-z]+ \\(${escaped}\\) checks(?=\\s*(?:[.,;]|and\\b|or\\b|$))`, "i");
  const continued = new RegExp(`\\badvantage on [^.!?;]{0,140}\\band\\s+[A-Z][a-z]+ \\(${escaped}\\) checks(?=\\s*(?:[.,;]|and\\b|or\\b|$))`, "i");
  return (c.inv || []).flatMap(i => {
    const ref = inventoryCatalogItem(i, ed), text = inventoryActiveRuleText(i, ref, ed);
    // No inventory form selector exists yet. Do not apply an advantage clause that is
    // explicitly granted only in one or more named item forms (e.g. a transforming staff).
    const formScoped = text && (/\bforms?\s+(?:only\s+)?(?:grant|give|provide)\s+advantage on\b/i.test(text) ||
      /\badvantage on\b[^.!?;]{0,100}\b(?:only\s+)?in (?:the )?[^.!?;]{0,40}\bforms?\b/i.test(text));
    return text && !formScoped && (direct.test(text) || continued.test(text))
      ? [String(i.n || ref.n || "Magic item")]
      : [];
  });
}

function inventorySpellSaveAdvantageSources(c, ed = edOf(c)) {
  const pattern = /\badvantage on (?:saving throws|saves) against spells\b/i;
  return (c.inv || []).flatMap(i => {
    const ref = inventoryCatalogItem(i, ed), text = inventoryActiveRuleText(i, ref, ed);
    return text && pattern.test(text) ? [String(i.n || ref.n || "Magic item")] : [];
  });
}

function inventoryEnhancement(i, ref, target) {
  if(itemRulesIncomplete(ref))return 0;
  if (ref?.kind === "custom") {
    const combat = customItemCombat(ref), value = target === "armor" ? combat.armorBonus : combat.weaponBonus;
    if (value !== undefined || target === "armor" || ref.cons) return value ?? 0;
  }
  // Explicit, equal weapon bonuses are safe; reaction-only or other special effects stay manual.
  if(target==="weapon" && Number.isInteger(ref?.attackBonus) && ref.attackBonus===ref.damageBonus && ref.attackBonus>=0 && ref.attackBonus<=3)return ref.attackBonus;
  if(target==="armor" && Number.isInteger(ref?.armorBonus) && ref.armorBonus>=0 && ref.armorBonus<=3)return ref.armorBonus;
  if(ref?.manualEffects)return 0;
  const rules = String(ref?.d || "");
  const match = target === "weapon"
    ? rules.match(/\+([1-3]) bonus to (?:its |weapon )?attack (?:rolls )?and damage rolls/i)
    : rules.match(/\+([1-3]) bonus to (?:Armor Class|AC)(?=\s*(?:[.,]|while))/i);
  const named = (String(i.n || "") + " " + (i.note || "")).match(/\+([1-3])\b/);
  return Number(match?.[1] || named?.[1] || 0);
}

// Explicit item resources only: no inferred charges from prose or class spell slots.
// Existing characters start uninitialized; the DM/player confirms their current charge count.
// Single physical charged items need individual inventory rows.
function itemChargeContract(ref){
 if(!ref||itemRulesIncomplete(ref)||!Number.isSafeInteger(ref.maxCharges)||ref.maxCharges<1||ref.maxCharges>100)return null;
 const recharge=ref.chargeRecharge;
 const finite=recharge?.at==="none";
 if(!recharge||!finite&&recharge.at!=="dawn"||!finite&&(![0,2,3,4,6,8,10,12,20].includes(recharge.dice)||!Number.isSafeInteger(recharge.add)||recharge.add<0||recharge.add>ref.maxCharges)||finite&&(recharge.dice!==0||recharge.add!==0))return null;
 const count=recharge.count??(recharge.dice?1:0);
 if(!Number.isSafeInteger(count)||count<0||count>10||(recharge.dice?count<1:count!==0))return null;
 const recovery=ref.lastChargeRecovery;
 if(recovery&&(![3,4,6,8,10,12,20].includes(recovery.dice)||!Number.isSafeInteger(recovery.add)||recovery.add<0||recovery.add>ref.maxCharges))return null;
 if(ref.lastChargeNonmagicalValue!=null&&(!ref.lastChargeNonmagical||typeof ref.lastChargeNonmagicalValue!=="string"||!/^\d+(?:\.\d+)? gp$/i.test(ref.lastChargeNonmagicalValue)))return null;
 if([ref.lastChargeVanish,ref.lastChargeQuarterstaff,ref.lastChargePlusTwo,ref.lastChargeNonmagical,ref.lastChargeDestroy].filter(Boolean).length>1)return null;
 const actions=[...Object.entries(ref.chargeActions||{}).map(([name,cost])=>({name,cost,kind:"action"})),...Object.entries(ref.chargeReactionActions||{}).map(([name,cost])=>({name,cost,kind:"reaction"})),...Object.entries(ref.spellChargeCosts||{}).map(([name,cost])=>({name,cost,kind:"spell"}))];
 if(typeof ref.chargeDailyAction==="string"&&ref.chargeDailyAction.trim())actions.push({name:ref.chargeDailyAction,cost:0,kind:"daily"});
 if(ref.chargeDailyCosts&&typeof ref.chargeDailyCosts==="object")for(const [name,cost] of Object.entries(ref.chargeDailyCosts))actions.push({name,cost,kind:"dailyCharge"});
 if(!actions.length||actions.some(a=>!a.name||!Number.isSafeInteger(a.cost)||a.cost<0||a.cost>ref.maxCharges))return null;
 return {key:JSON.stringify([ref.id,ref.ed,ref.src,ref.n,ref.maxCharges]),max:ref.maxCharges,recharge,actions,vanish:ref.lastChargeVanish===true,destroy:ref.lastChargeDestroy===true,quarterstaff:ref.lastChargeQuarterstaff===true,plusTwo:ref.lastChargePlusTwo===true,nonmagical:ref.lastChargeNonmagical===true,nonmagicalValue:ref.lastChargeNonmagicalValue||"",recovery,count,strike:ref.chargeRetributiveStrike===true,absorb:ref.chargeAbsorption===true,dc:ref.spellSaveDC};
}
function itemChargeState(i,ref){
 const q=itemChargeContract(ref);
 if(!q||+i.qty!==1)return null;
 const s=i.itemCharge;
 return s?.key===q.key&&Number.isSafeInteger(s.left)&&s.left>=0&&s.left<=q.max?s:null;
}
function itemChargeInitialize(i,ref,left){
 const q=itemChargeContract(ref);
 if(!q||+i.qty!==1||itemChargeState(i,ref)||!Number.isSafeInteger(left)||left<0||left>q.max)return false;
 if(left===0&&q.nonmagical){itemChargeNonmagical(i,ref);return true;}
 i.itemCharge={key:q.key,left};return true;
}
function itemChargeAdjust(i,ref,left){
 const q=itemChargeContract(ref),s=itemChargeState(i,ref);
 if(!q||!s||+i.qty!==1||!Number.isSafeInteger(left)||left<0||left>q.max||left===s.left)return null;
 const before=s.left;s.left=left;
 const becameNonmagical=q.nonmagical&&left===0;
 if(becameNonmagical)itemChargeNonmagical(i,ref);
 return {before,left,delta:left-before,...(becameNonmagical?{becameNonmagical:true}:{})};
}
// Replace the physical inventory object in place, keeping its row identity and historical note.
function itemChargeOrdinaryStaff(i,ref){
 const gear=eqGear(ref.ed,"Quarterstaff");
 if(!gear||gear.kind!=="gear"||!gear.id)return false;
 const old={name:i.n,note:i.note||"",ref:i.ref};
 Object.assign(i,{ref:gear.id,n:gear.n,w:gear.w||0,value:gear.c,att:false,attuned:false,note:"",depletedFrom:old});
 for(const k of ["itemRules","itemCharge","baseWeapon","baseArmor","artificerOrigin","artificerInfusion","artificerTinkering"])delete i[k];
 return true;
}
// Staff of Power loses all other properties but retains its +2 weapon bonus.
function itemChargePlusTwoStaff(i,ref){
 const gear=eqGear(ref.ed,"Quarterstaff");
 itLoad();
 const canonical=IT.data[ref.ed].filter(x=>x.kind==="magic"&&!x.src&&!itemRulesIncomplete(x)&&x.n===(ref.ed==="2014"?"Weapon, +2":"Weapon +2"));
 if(!gear||canonical.length!==1||!canonical[0].id)return false;
 const old={name:i.n,note:i.note||"",ref:i.ref};
 Object.assign(i,{ref:canonical[0].id,n:"Quarterstaff +2",baseWeapon:gear.n,w:gear.w||0,value:canonical[0].c,att:false,attuned:false,note:"",depletedFrom:old});
 for(const k of ["itemRules","itemCharge","baseArmor","artificerOrigin","artificerInfusion","artificerTinkering"])delete i[k];
 return true;
}
function itemChargeNonmagical(i,ref){
 const old={name:i.n,note:i.note||"",ref:i.ref};
 Object.assign(i,{ref:"",n:ref.n+" (nonmagical)",value:ref.lastChargeNonmagicalValue||"",att:false,attuned:false,note:"",depletedFrom:old});
 for(const k of ["itemRules","itemCharge","baseWeapon","baseArmor","artificerOrigin","artificerInfusion","artificerTinkering"])delete i[k];
}
function itemChargeRoll(die,count,roll){
 let total=0;
 for(let k=0;k<count;k++){const v=roll(die);if(!Number.isSafeInteger(v)||v<1||v>die)return null;total+=v;}
 return total;
}
function itemChargeAvailable(i,ref,s,a){
 const active=ref?.chargeUseWhileCarried===true
  ? !itemRulesIncomplete(ref)&&+i.qty>0&&(!inventoryNeedsAttunement(i,ref)||i.attuned)
  : inventoryEffectActive(i,ref);
 return !!(s&&a&&active&&s.left>=a.cost&&(a.kind!=="daily"||!s.dailyUsed)&&(a.kind!=="dailyCharge"||!(s.dailyChargeUsed===true||s.dailyChargeUsed?.includes(a.name))));
}
function itemChargeUse(i,ref,index,roll){
 const q=itemChargeContract(ref),s=itemChargeState(i,ref),a=q?.actions[index];
 if(!itemChargeAvailable(i,ref,s,a))return null;
 let vanished=false,converted=false,retainedPlusTwo=false,becameNonmagical=false,recovered=0,lastRoll=null;
 if((q.vanish||q.quarterstaff||q.plusTwo||q.recovery)&&a.cost>0&&s.left===a.cost){
  lastRoll=roll(20);
  if(!Number.isSafeInteger(lastRoll)||lastRoll<1||lastRoll>20)return null;
  vanished=q.vanish&&lastRoll===1;
  if(q.quarterstaff&&lastRoll===1){if(!itemChargeOrdinaryStaff(i,ref))return null;converted=true;}
  if(q.plusTwo&&lastRoll===1){if(!itemChargePlusTwoStaff(i,ref))return null;retainedPlusTwo=true;}
  if(q.recovery&&lastRoll===20){const n=itemChargeRoll(q.recovery.dice,1,roll);if(n===null)return null;recovered=Math.min(q.max,n+q.recovery.add);}
 }
 s.left=s.left-a.cost+recovered;
 if(a.kind==="daily")s.dailyUsed=true;
 if(a.kind==="dailyCharge"){if(!Array.isArray(s.dailyChargeUsed))s.dailyChargeUsed=[];s.dailyChargeUsed.push(a.name);}
 if(vanished){i.qty=0;i.eq=false;i.attuned=false;}
 const destroyed=q.destroy&&s.left===0;
 if(destroyed){i.qty=0;i.eq=false;i.attuned=false;}
 if(q.nonmagical&&s.left===0){itemChargeNonmagical(i,ref);becameNonmagical=true;}
 return {name:a.name,kind:a.kind,cost:a.cost,left:s.left,vanished,destroyed,converted,retainedPlusTwo,becameNonmagical,recovered,lastRoll,dc:q.dc};
}
function itemChargeDawn(i,ref,roll){
 const q=itemChargeContract(ref),s=itemChargeState(i,ref);
 if(!s||(q.recharge.at!=="dawn"&&!(q.recharge.at==="none"&&(s.dailyChargeUsed===true||s.dailyChargeUsed?.length)))||(s.left>=q.max&&!s.dailyUsed&&!(s.dailyChargeUsed===true||s.dailyChargeUsed?.length)))return null;
 const needsCharges=q.recharge.at==="dawn"&&s.left<q.max,r=needsCharges?itemChargeRoll(q.recharge.dice,q.count,roll):0;
 if(r===null)return null;
 const gained=needsCharges?Math.min(q.max-s.left,r+q.recharge.add):0;s.left+=gained;
 const dailyReset=!!s.dailyUsed;delete s.dailyUsed;
 const dailyChargeReset=!!(s.dailyChargeUsed===true||s.dailyChargeUsed?.length);delete s.dailyChargeUsed;
 return {gained,left:s.left,dailyReset,dailyChargeReset};
}

/* Charged items with no tracked charges yet (IDEA-2): new items from the Items tab or loot start full, and the
   inventory offers to fill the rest. Imported and hand-typed items wait, since their charges may be partly spent. */
function itemChargeUnset(c){
 return (c?.inv||[]).filter(i=>{if(!i||+i.qty!==1)return false;const ref=inventoryCatalogItem(i,edOf(c));return !!itemChargeContract(ref)&&!itemChargeState(i,ref);});
}
function itemChargeStartFull(i,ref,roll=n=>1+Math.floor(Math.random()*n)){
 const q=itemChargeContract(ref);
 if(!q||+i.qty!==1||itemChargeState(i,ref))return false;
 /* items found with a rolled amount (Necklace of Fireballs 1d6 + 3 beads, Ring of Spell Storing 1d6 - 1 levels) */
 const st=ref.chargeStart,dice=[4,6,8,10,12,20].includes(st?.dice)&&Number.isSafeInteger(st.add)?itemChargeRoll(st.dice,1,roll):null;
 return itemChargeInitialize(i,ref,dice===null?q.max:Math.max(0,Math.min(q.max,dice+st.add)));
}
async function itemChargeFillAsk(c){
 const L=itemChargeUnset(c);if(!L.length)return;
 if(!await confirmBox("Fill item charges?","Set "+(L.length===1?L[0].n+"'s charges":"the charges of "+L.length+" items")+" to full? Items found with a rolled amount, like a Necklace of Fireballs, roll it. Check with your DM if an item was found partly used.","Fill charges"))return;
 const n=L.filter(i=>itemChargeStartFull(i,inventoryCatalogItem(i,edOf(c)))).length;
 pcPersist();renderRosterMain();toast(n===1?"1 item's charges set to full.":n+" items' charges set to full.");
}

/* A new dawn for every magic item a character carries (IDEA-1, 2026-12-08): charged items roll their recharge,
   once-per-dawn uses come back. Dawn is a campaign event, not a rest, so the sheet always asks first. */
function itemDawnTargets(c){
 return (c?.inv||[]).filter(i=>{
  if(!i||+i.qty<=0)return false;
  const ref=inventoryCatalogItem(i,edOf(c)),q=itemChargeContract(ref),s=itemChargeState(i,ref),d=itemDailyState(i,ref);
  const charges=!!(q&&s&&(q.recharge.at==="dawn"&&s.left<q.max||s.dailyUsed||s.dailyChargeUsed===true||s.dailyChargeUsed?.length));
  return charges||!!(d&&d.used.length);
 });
}
function itemDawnAll(c,roll=n=>1+Math.floor(Math.random()*n)){
 const lines=[];
 for(const i of itemDawnTargets(c)){
  const ref=inventoryCatalogItem(i,edOf(c)),bits=[];
  const r=itemChargeState(i,ref)?itemChargeDawn(i,ref,roll):null;
  if(r?.gained)bits.push("+"+r.gained+" charge"+(r.gained===1?"":"s")+" ("+r.left+" now)");
  if(r?.dailyReset||r?.dailyChargeReset)bits.push("daily use back");
  if(itemDailyDawn(i,ref))bits.push("daily powers back");
  if(bits.length)lines.push((i.n||ref?.n||"Item")+": "+bits.join(", "));
 }
 return lines;
}
async function itemDawnAsk(c,afterRest){
 const n=itemDawnTargets(c).length;if(!n)return false;
 const yes=await confirmBox(afterRest?"Has a new dawn come?":"Record a new dawn?",
  (afterRest?"Magic items recharge at dawn, not after a rest. ":"")+"Recharge "+(n===1?"1 magic item":n+" magic items")+" now? Charges are rolled for you.","Recharge items");
 if(!yes)return false;
 const lines=itemDawnAll(c);if(!lines.length)return false;
 pcPersist();renderRosterMain();toast("New dawn. "+lines.join(" · ")+".");return true;
}

// Effects on creatures are intentionally DM-resolved; these functions commit only
// the physical item's resource and destruction state after confirmation.
function itemChargeStrike(i,ref){
 const q=itemChargeContract(ref),s=itemChargeState(i,ref);
 if(!q?.strike||!s||!inventoryEffectActive(i,ref))return null;
 const charges=s.left;
 s.left=0;i.qty=0;i.eq=false;i.attuned=false;
 return {destroyed:true,charges,ed:ref.ed};
}
function itemChargeAbsorb(i,ref,level){
 const q=itemChargeContract(ref),s=itemChargeState(i,ref);
 if(!q?.absorb||!s||!inventoryEffectActive(i,ref)||!Number.isSafeInteger(level)||level<0||level>9)return null;
 const total=s.left+level;
 if(total>q.max){
  s.left=0;i.qty=0;i.eq=false;i.attuned=false;
  return {destroyed:true,charges:total,previous:total-level,absorbed:level,left:0};
 }
 s.left=total;
 return {destroyed:false,absorbed:level,left:s.left};
}


// Lifetime absorption and current energy are different quantities. No rest or dawn
// replenishes this resource, and spending energy never restores absorption capacity.

// Independent per-property dawn pools. Each physical item keeps its own state.
// Existing characters explicitly confirm which abilities have already been used.
function itemDailyContract(ref){
 if(!ref||itemRulesIncomplete(ref)||!ref.dailyAbilities||!["2014","2024"].includes(ref.ed))return null;
 const abilities=Object.entries(ref.dailyAbilities);
 if(!abilities.length||abilities.length>20||abilities.some(([k,label])=>!/^[a-z][a-z0-9-]*$/.test(k)||typeof label!=="string"||!label.trim()))return null;
 return {key:JSON.stringify([ref.id,ref.ed,ref.src,ref.n,"daily-abilities",abilities.map(([k])=>k).sort()]),abilities};
}
function itemDailyState(i,ref){
 const q=itemDailyContract(ref),s=i.itemDaily;
 return q&&+i.qty===1&&s?.key===q.key&&Array.isArray(s.used)&&new Set(s.used).size===s.used.length&&s.used.every(k=>q.abilities.some(([id])=>id===k))?s:null;
}
function itemDailyInitialize(i,ref,used){
 const q=itemDailyContract(ref);
 if(!q||+i.qty!==1||itemDailyState(i,ref)||!inventoryEffectActive(i,ref)||!Array.isArray(used)||new Set(used).size!==used.length||used.some(k=>!q.abilities.some(([id])=>id===k)))return false;
 i.itemDaily={key:q.key,used:[...used]};return true;
}
function itemDailyUse(i,ref,id){
 const q=itemDailyContract(ref),s=itemDailyState(i,ref);
 if(!s||!inventoryEffectActive(i,ref)||!q.abilities.some(([k])=>k===id)||s.used.includes(id))return false;
 s.used.push(id);return true;
}
function itemDailyDawn(i,ref){
 const s=itemDailyState(i,ref);
 if(!s||!s.used.length)return false;
 s.used=[];return true;
}
function itemDailyHTML(i,ref){
 const q=itemDailyContract(ref);
 if(!q)return "";
 if(+i.qty!==1)return '<p class="hint">Track each physical item in its own inventory row.</p>';
 const s=itemDailyState(i,ref),active=inventoryEffectActive(i,ref);
 if(!s){
  if(!active)return '<p class="hint">Equip and attune to initialize daily abilities.</p>';
  return '<p class="hint">Confirm current daily uses with the DM. Check only properties already expended since the last dawn.</p>'+q.abilities.map(([k,label])=>'<label><input type="checkbox" data-item-daily-start="'+esc(k)+'"> '+esc(label)+'</label>').join("")+'<button class="btn sm" type="button" data-item-daily-init>Confirm daily uses</button>';
 }
 return '<p class="hint">Each property has an independent use. Resolve its effect manually. Dawn resets all uses; a long rest does not automatically reset them.</p><div class="actions">'+q.abilities.map(([k,label])=>'<button class="btn sm" type="button" data-item-daily-use="'+esc(k)+'" '+(!active||s.used.includes(k)?'disabled':'')+'>'+esc(label)+(s.used.includes(k)?' (used)':' (available)')+'</button>').join("")+'<button class="btn sm" type="button" data-item-daily-dawn '+(!s.used.length?'disabled':'')+'>Record dawn: restore daily abilities</button></div>';
}

function rodEnergyKey(ref){
 return ref?.lifetimeAbsorption===true&&!itemRulesIncomplete(ref)&&["2014","2024"].includes(ref.ed)?JSON.stringify([ref.id,ref.ed,ref.src,ref.n,"lifetime-energy"]):null;
}
function rodEnergyState(i,ref){
 const key=rodEnergyKey(ref),s=i.rodEnergy;
 return key&&+i.qty===1&&s?.key===key&&Number.isSafeInteger(s.absorbed)&&Number.isSafeInteger(s.stored)&&s.absorbed>=0&&s.absorbed<=50&&s.stored>=0&&s.stored<=s.absorbed?s:null;
}
function rodEnergyOrdinary(i,ref){
 const gear=eqGear(ref.ed,"Rod");
 if(!gear||gear.kind!=="gear"||!gear.id)return false;
 const old={name:i.n,note:i.note||"",ref:i.ref};
 Object.assign(i,{ref:gear.id,n:gear.n,w:gear.w||0,value:gear.c,att:false,attuned:false,note:"",depletedFrom:old});
 for(const k of ["itemRules","rodEnergy","itemCharge","baseWeapon","baseArmor","artificerOrigin","artificerInfusion","artificerTinkering"])delete i[k];
 return true;
}
function rodEnergyInitialize(i,ref,absorbed,stored){
 const key=rodEnergyKey(ref);
 if(!key||+i.qty!==1||!inventoryEffectActive(i,ref)||rodEnergyState(i,ref)||!Number.isSafeInteger(absorbed)||!Number.isSafeInteger(stored)||absorbed<0||absorbed>50||stored<0||stored>absorbed)return false;
 if(absorbed===50&&stored===0)return rodEnergyOrdinary(i,ref);
 i.rodEnergy={key,absorbed,stored};return true;
}
function rodEnergyAbsorb(i,ref,level){
 const s=rodEnergyState(i,ref);
 if(!s||!inventoryEffectActive(i,ref)||!Number.isSafeInteger(level)||level<0||level>9||s.absorbed===50||s.absorbed+level>50)return null;
 s.absorbed+=level;s.stored+=level;
 return {absorbed:s.absorbed,stored:s.stored};
}
function rodEnergySlotLimit(c){
 return Math.min(5,Math.max(0,...pcResources(c).filter(r=>r.max>0).map(r=>r.key==="pact"?Number(r.name.match(/level (\d+)/i)?.[1])||0:/^slot[1-9]$/.test(r.key)?Number(r.key.slice(4)):0)));
}
function rodEnergySpend(c,i,ref,level){
 const s=rodEnergyState(i,ref);
 if(!s||!inventoryEffectActive(i,ref)||!Number.isSafeInteger(level)||level<1||level>rodEnergySlotLimit(c)||level>s.stored)return null;
 const stored=s.stored-level;
 if(s.absorbed===50&&stored===0){
  if(!rodEnergyOrdinary(i,ref))return null;
  return {stored:0,converted:true};
 }
 s.stored=stored;return {stored,converted:false};
}
function rodEnergyHTML(c,i,ref){
 if(!rodEnergyKey(ref))return "";
 if(+i.qty!==1)return '<p class="hint">Track each physical Rod of Absorption in a separate inventory row.</p>';
 if(!inventoryEffectActive(i,ref))return '<p class="hint">Equip and attune to this rod before recording its energy.</p>';
 const s=rodEnergyState(i,ref);
 if(!s)return '<p class="hint">Confirm both lifetime absorbed levels and currently stored levels with the DM. A new rod typically starts with 1d10 stored levels, which count toward its lifetime total.</p><div class="actions"><label>Lifetime absorbed (0–50)<input type="number" min="0" max="50" step="1" data-rod-total></label><label>Currently stored<input type="number" min="0" max="50" step="1" data-rod-stored></label><button class="btn sm" type="button" data-rod-init>Set energy history</button></div>';
 const cap=rodEnergySlotLimit(c),max=Math.min(cap,s.stored);
 return '<p><b>Stored spell energy: '+s.stored+' levels</b> · Lifetime absorbed: '+s.absorbed+' / 50 · Remaining capacity: '+(50-s.absorbed)+'</p><p class="hint">Absorb only a spell targeting you alone without an area of effect, using your Reaction. No automatic spell cancellation, spell-slot restoration or dawn recharge. Spend energy in place of a slot only for a known or prepared spell of an eligible level.</p><div class="actions"><label>Incoming spell level<input type="number" min="0" max="'+Math.min(9,50-s.absorbed)+'" step="1" data-rod-in value="1"></label><button class="btn sm" type="button" data-rod-absorb '+(s.absorbed===50?'disabled':'')+'>Record absorption</button><label>Spell slot level<input type="number" min="1" max="'+Math.max(1,max)+'" step="1" data-rod-out value="1"></label><button class="btn sm" type="button" data-rod-spend '+(!max?'disabled':'')+'>Record spell cast using energy</button></div>';
}

function itemConsumableReady(i,ref){
 // Exclude scroll families, ammunition and other uncertain uses: player must resolve
 // exact single-use potion or level-specific scroll rules before recording consumption.
 return !!ref&&!itemRulesIncomplete(ref)&&ref.cons===true&&Number.isSafeInteger(+i.qty)&&+i.qty>0&&(!inventoryNeedsAttunement(i,ref)||i.attuned)&&
  (ref.cat==="Potion"||(/^Spell Scroll \((?:Level [1-9]|Cantrip)\)$/.test(ref.n)&&ref.cat==="Scroll"));
}
function itemConsume(i,ref){
 if(!itemConsumableReady(i,ref))return false;
 i.qty=+i.qty-1;if(i.qty===0){i.eq=false;i.attuned=false;}return true;
}
function inventoryItemResourceHTML(i,ref){
 const q=itemChargeContract(ref),s=itemChargeState(i,ref);
 let html="";
 if(q){
  if(+i.qty!==1)html='<p class="hint">Charge tracking requires one physical item per inventory row. Separate multiple copies before tracking charges.</p>';
  else if(!s)html='<div class="actions"><label>Current charges (confirm with DM)<input type="number" min="0" max="'+q.max+'" step="1" data-item-charge-start value="'+q.max+'"></label><button class="btn sm" type="button" data-item-init>Set current charges</button></div>';
  else html='<div><p><b>Charges: '+s.left+' / '+q.max+'</b></p><p class="hint">Resolve the effect using the item rules. These controls track charges only, not spell slots, targeting, concentration, or duration.'+(q.recharge.at==="dawn"?' Dawn is a campaign event, not a long rest.':' These charges do not recharge.')+'</p><div class="actions">'+q.actions.map((a,k)=>'<button class="btn sm" type="button" data-item-use="'+k+'" '+(itemChargeAvailable(i,ref,s,a)?'':'disabled')+'>'+esc(a.name)+' ('+(a.kind==="daily"?(s.dailyUsed?"used until dawn":"once per dawn"):a.kind==="dailyCharge"?((s.dailyChargeUsed===true||s.dailyChargeUsed?.includes(a.name))?"used until dawn":a.cost+(a.cost===1?' charge':' charges')+', once per dawn'):a.cost+(a.cost===1?' charge':' charges'))+')</button>').join("")+(q.recharge.at==="dawn"||q.actions.some(a=>a.kind==="dailyCharge")?'<button class="btn sm" type="button" data-item-dawn '+(s.left===q.max&&!s.dailyUsed&&!(s.dailyChargeUsed===true||s.dailyChargeUsed?.length)?'disabled':'')+'>'+(q.recharge.at==="dawn"?"Record dawn recharge":"Record dawn reset")+'</button>':'')+'<label>DM-confirmed current charges<input type="number" min="0" max="'+q.max+'" step="1" value="'+s.left+'" data-item-charge-adjust></label><button class="btn sm" type="button" data-item-adjust>Record manual charge change</button></div></div>';
 }
 if(s&&(q.strike||q.absorb)){
  const disabled=inventoryEffectActive(i,ref)?"":"disabled";
  if(q.absorb)html+='<p class="hint">Spell Absorption: confirm the spell targets only you, the Reaction is available, and the spell is canceled. Overflow destroys the staff; resolve the blast using the printed rules.</p><div class="actions"><label>Absorbed spell level (0–9)<input type="number" min="0" max="9" step="1" data-item-absorb-level value="1"></label><button class="btn sm" type="button" data-item-absorb '+disabled+'>Record spell absorption</button></div>';
  if(q.strike)html+='<p class="hint">Retributive Strike destroys the staff. Resolve planar travel, saving throws and blast damage using its edition-specific rules; no creature HP changes automatically.</p><button class="btn sm" type="button" data-item-strike '+disabled+'>Record Retributive Strike</button>';
 }
 if(itemConsumableReady(i,ref))html+='<p class="hint">Resolve the potion or scroll manually first. Record consumption only when the rules expend it.</p><button class="btn sm" type="button" data-item-consume>Record one consumed</button>';
 return html;
}
function inventoryDetailsButton(i, label = "Item details") {
  return `<button class="btn sm" type="button" data-item-details="${esc(i.id)}" aria-label="${esc(label + (i.n ? " for " + i.n : ""))}">${esc(label)}</button>`;
}

function inventoryInfusionDescription(c,i){
  const {name,damageType}=i.artificerInfusion,spec=LEGACY_INFUSION_CONTRACTS[name];
  const bonus=[["armor","AC"],["weapon","weapon attack and damage rolls"],["focus","spell attack rolls"]]
    .filter(([kind])=>spec[kind]).map(([kind,label])=>"+"+spec[kind](artificerInfusionLevel(c))+" to "+label+".");
  const selected=INFUSION_RESISTANCES.includes(damageType)?"Resistance to "+damageType+" damage.":"";
  return [...bonus,spec.text,selected].filter(Boolean).join(" ");
}

function inventoryEffectsHTML(c) {
  const entries = (c.inv || []).flatMap(i => {
    if(+i.qty<=0)return [];
    const tinkering=i.artificerTinkering;
    if(edOf(c)==="2014"&&clsLv(c,"Artificer")>=1&&tinkering?.owner===c.id&&ARTIFICER_TINKER_PROPERTIES[tinkering.kind]){
      return ['<details><summary>'+esc(i.n)+' · Magical Tinkering</summary><p>'+esc(ARTIFICER_TINKER_PROPERTIES[tinkering.kind])+'</p></details>'];
    }
    if(artificerInfusions(c).includes(i)&&LEGACY_INFUSION_CONTRACTS[i.artificerInfusion.name]){
      const name=i.artificerInfusion.name,spec=LEGACY_INFUSION_CONTRACTS[name],att=spec?.att&&!i.attuned;
      return ['<details><summary>'+esc(i.n)+' · '+esc(name)+'</summary><p>'+esc(inventoryInfusionDescription(c,i))+(att?' Requires attunement.':'')+(!i.eq?' Carried.':'')+'</p></details>'];
    }
    if (!i.eq) return [];
    const ref = inventoryCatalogItem(i, edOf(c));
    if (!ref || ref.kind === "gear" || !ref.d || itemRulesIncomplete(ref)) return [];
    const needsAttunement = inventoryNeedsAttunement(i, ref) && !i.attuned;
    return [`<details><summary><b>${esc(i.n)}</b>${needsAttunement ? ' <span class="tag">Requires attunement</span>' : ""}</summary>
      ${itemRuleNotice(ref) ? `<p class="hint">${esc(itemRuleNotice(ref))}</p>` : ""}
      ${inventoryEffectActive(i, ref) && ref.kind !== "custom" && !inventoryActiveRuleText(i, ref, edOf(c)) ? '<p class="hint">The sheet adds this item\'s armor, score and spell bonuses for you. Apply its other benefits (advantage, resistances and the like) by hand.</p>' : ""}
      ${spFormat(String(ref.d))}
      ${inventoryDetailsButton(i, "Item details")}
    </details>`];
  });
  return entries.join("") || '<p class="muted">Equip a magic item to see its abilities here.</p>';
}

function inventoryWeaponChoices(ref, ed) {
  if (ref?.archiveManual) return [];
  if (ref?.cat !== "Weapon" && !/^Weapon\b/i.test(String(ref?.type || ""))) return [];
  const type = String(ref.type || "").toLowerCase();
  const qualifier = type.match(/^weapon\s*\(([^)]+)\)/)?.[1];
  const matches = IT.data[ed].filter(eqIsWeapon);
  const sword = x => /sword|rapier|scimitar/.test(x.n.toLowerCase());
  const axe = x => /axe/.test(x.n.toLowerCase());
  switch (qualifier) {
    case "any": case "any weapon": return matches;
    case "any simple or martial": return matches.filter(x => /^(simple|martial) /i.test(x.cat));
    case "any melee weapon": return matches.filter(x => /\bmelee\b/i.test(x.cat));
    case "any ranged weapon": return matches.filter(x => /\branged\b/i.test(x.cat));
    case "any axe": return matches.filter(axe);
    case "any axe or sword": return matches.filter(x => axe(x) || sword(x));
    case "any sword": return matches.filter(sword);
    case "any sword that deals slashing damage":
      return matches.filter(x => sword(x) && x.st.some(([k, v]) => k === "Damage" && /slashing/i.test(v)));
    default: {
      if (!qualifier && /^weapon(?:,|$)/.test(type)) return matches;
      const names = (qualifier || "").split(/,\s*(?:or\s+)?|\s+or\s+/);
      return matches.filter(x => names.includes(x.n.toLowerCase()));
    }
  }
}

function inventoryArmorChoices(ref, ed) {
  if (ref?.archiveManual) return [];
  const qualifier = String(ref?.type || "").toLowerCase().match(/^armor\s*\(([^)]+)\)/)?.[1];
  if (!qualifier) return [];
  const [included, excluded] = qualifier.replace(/^any\s+/, "").split(/,\s*(?:except|but not)\s+/);
  const names = included.split(/,\s*(?:or\s+)?|\s+or\s+/);
  const normalize = name => name.replace(/-/g, " ").replace(/ armor$/, "");
  return IT.data[ed].filter(x => {
    if (!eqIsArmor(x)) return false;
    const name = normalize(x.n.toLowerCase());
    return (!excluded || name !== normalize(excluded))
      && names.some(choice => normalize(choice) === name || choice === armorKind(x));
  });
}

function openInventoryDetails(c, i, trigger) {
  const ed = edOf(c), ref = inventoryCatalogItem(i, ed);
  const resourceItem=()=>artificerInfusionChargeItem(c,i)||inventoryCatalogItem(i,edOf(c));
  const infused=artificerInfusions(c).includes(i)&&LEGACY_INFUSION_CONTRACTS[i.artificerInfusion.name];
  const weapon = eqWeaponOf(i, ed), armor = eqArmorOf(i, ed);
  const stats = ref ? itStats({ ...ref, att: String(ref.att || "") }) : [];
  const selectedAttack = (c.attacks || []).find(a => a.iid === i.id);
  for (const gear of [weapon, armor]) {
    if (gear && gear !== ref) stats.push(...gear.st);
  }
  const enhancement = weapon ? inventoryEnhancement(i, ref, "weapon") : armor ? inventoryEnhancement(i, ref, "armor") : 0;
  const combat = customItemCombat(ref);
  if (combat.baseAC) stats.push(["Base Armor Class", itemArmorClassText(combat.baseAC)]);
  if (!armor && combat.armorBonus) stats.push(["Armor Class bonus", sgn(combat.armorBonus)]);
  if (combat.saveBonus) stats.push(["Saving throw bonus", sgn(combat.saveBonus)]);
  if (selectedAttack) {
    stats.push(["Your attack", sgn(selectedAttack.hit) + " to hit"]);
    stats.push(["Your damage", selectedAttack.dmg + " " + selectedAttack.type + (selectedAttack.itemDamage ? " + " + selectedAttack.itemDamage : "")]);
  }
  if (enhancement) stats.push(["Enhancement", "+" + enhancement + (weapon ? " to attack and damage" : " to AC")]);
  const needsAttunement = inventoryNeedsAttunement(i, ref);
  const status = +i.qty <= 0 ? "Quantity is zero" : !i.eq ? "Carried"
    : needsAttunement && !i.attuned ? "Equipped · awaiting attunement" : "Equipped";
  const weaponChoices = inventoryWeaponChoices(ref, ed);
  const armorChoices = inventoryArmorChoices(ref, ed);
  const choices = weaponChoices.length ? weaponChoices : armorChoices;
  const base = weaponChoices.length ? weapon : armor;
  const field = weaponChoices.length ? "baseWeapon" : "baseArmor";
  const variants = itemVariantChoices(ref), litRule = itemRuleOf(i, ref)?.toggle === "lit";
  const dialog = characterReference(i.n || "Item details", `
    <p class="hint">${esc(status)}${needsAttunement ? " · Requires attunement" : ""}</p>
    ${variants.length ? `<label class="field">Kind<select data-item-variant><option value="">Choose its kind</option>${variants.map(v => `<option value="${esc(v)}" ${itemVariant(i) === v.toLowerCase() ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>` : ""}
    ${litRule ? `<label class="chk"><input type="checkbox" data-item-lit ${i.lit ? "checked" : ""}> Ablaze: +2d6 fire on a hit (a bonus action to light or put out)</label>` : ""}
    ${choices.length > 1 ? `<label class="field">${weaponChoices.length ? "Base weapon" : "Base armor"}<select data-item-base><option value="">Choose base gear</option>${choices.map(x => `<option value="${esc(x.n)}" ${base?.n === x.n ? "selected" : ""}>${esc(x.n)}</option>`).join("")}</select></label>` : ""}
    <div class="sp-stats">${stats.filter(([, value]) => value !== "" && value != null).map(([label, value]) => `<div><span>${esc(label)}</span>${esc(value)}</div>`).join("")}</div>
    ${itemRuleNotice(ref)?'<p class="hint">'+esc(itemRuleNotice(ref))+'</p>':""}
    ${ref?.rulesSource?'<p class="hint">Rules source: '+esc(ref.rulesSource)+(ref.rulesSourcePage?' · page '+esc(String(ref.rulesSourcePage)):Array.isArray(ref.rulesSourceLines)?' · lines '+esc(ref.rulesSourceLines.join('–')):'')+'</p>':""}
    ${infused?`<h3>${esc(i.artificerInfusion.name)}</h3><p>${esc(inventoryInfusionDescription(c,i))}</p>`:""}
    ${i.artificerInfusion?.original?`<p class="hint">Replicate Magic Item · Original object ${esc(i.artificerInfusion.original.n)}</p>`:""}
    ${inventoryItemResourceHTML(i,resourceItem())}
    ${rodEnergyHTML(c,i,resourceItem())}
    ${itemDailyHTML(i,resourceItem())}
    ${ref?.d ? spFormat(String(ref.d)) : !i.note ? '<p class="hint">No rules description is available for this item.</p>' : ""}
    ${i.depletedFrom ? `<p class="hint">Former magic item: ${esc(i.depletedFrom.name||"")}</p>${i.depletedFrom.note?`<h3>Previous magic item notes</h3>${spFormat(String(i.depletedFrom.note))}`:""}`:""}
    ${i.note ? `<h3>Inventory notes</h3>${spFormat(String(i.note))}` : ""}`, trigger);
  const sheetScope=window.Portal?.characterScope?.();
  if(c.id && i.id && (!window.Portal?.signedIn?.() || Portal.canEditPortrait(c))) {
    const place=sheetScope?.split(":");
    mountEntityArt(dialog,i.n || "Gear", [place?.[0]||"local",place?.[2]||"",c.id,i.id], "gear");
  }
  const refresh=()=>{pcRecompute(c);pcPersist();renderRosterMain();const next=$$("[data-item-details]",$("#rosterMain")).find(b=>b.dataset.itemDetails===i.id);openInventoryDetails(c,i,next);};
  const roll=s=>1+Math.floor(Math.random()*s);
  // The shared confirmation overlay is outside the modal dialog; close the dialog first.
  // Reopen on cancellation or stale state so keyboard and pointer users can continue.
  const confirmItem=async(title,message,label)=>{dialog.close();const yes=await confirmBox(title,message,label);if(!yes)refresh();return yes;};
  $("[data-item-init]",dialog)?.addEventListener("click",()=>{
    const value=$("[data-item-charge-start]",dialog).value;
    if(value.trim()!==""&&itemChargeInitialize(i,resourceItem(),Number(value)))refresh();
  });
  $$("[data-item-use]",dialog).forEach(b=>b.addEventListener("click",async()=>{
    const q=itemChargeContract(resourceItem()),a=q?.actions[+b.dataset.itemUse];if(!a)return;
    if(!await confirmItem("Record item use?",a.name+" — resolve the effect manually and "+(a.kind==="daily"?"record the daily use.":"spend "+a.cost+" item charge"+(+a.cost===1?"":"s")+"."),"Record use"))return;
    const current=resourceItem();
    const r=itemChargeContract(current)?.key===q.key?itemChargeUse(i,current,+b.dataset.itemUse,roll):null;
    if(!r){refresh();return;}
    refresh();toast(r.name+": "+r.left+" charge"+(+r.left===1?"":"s")+" left"+(r.becameNonmagical?" — item is now nonmagical":"")+(r.destroyed?" — item destroyed":"")+(r.lastRoll!==null?" · final-charge d20: "+r.lastRoll+(r.vanished?" — item destroyed":r.converted?" — now a nonmagical quarterstaff":r.retainedPlusTwo?" — now a +2 quarterstaff":r.recovered?" — recovered "+r.recovered+" charges":""):"")+".");
  }));
  $("[data-item-adjust]",dialog)?.addEventListener("click",()=>{
    const value=$("[data-item-charge-adjust]",dialog)?.value;
    if(value?.trim()!==""){
      const result=itemChargeAdjust(i,resourceItem(),Number(value));
      if(result)refresh();
    }
  });
  $("[data-item-dawn]",dialog)?.addEventListener("click",async()=>{
    const ref=resourceItem(),q=itemChargeContract(ref),resetOnly=q?.recharge.at==="none";
    if(!await confirmItem(resetOnly?"Record dawn reset?":"Record dawn recharge?",resetOnly?"Confirm that a new dawn has occurred in the campaign and this item's daily charged use is available again.":"Confirm that a new dawn has occurred in the campaign and this item has not already recharged for that dawn.",resetOnly?"Reset daily use":"Recharge"))return;
    const r=itemChargeDawn(i,resourceItem(),roll);refresh();if(r)toast(r.gained+" charge"+(+r.gained===1?"":"s")+" regained."+((r.dailyReset||r.dailyChargeReset)?" Daily use restored.":""));
  });
  $("[data-item-absorb]",dialog)?.addEventListener("click",async()=>{
    const current=resourceItem(),q=itemChargeContract(current),s=itemChargeState(i,current),input=$("[data-item-absorb-level]",dialog)?.value;
    const level=Number(input);
    if(!q?.absorb||!s||!inventoryEffectActive(i,current)||!input?.trim()||!Number.isSafeInteger(level)||level<0||level>9)return;
    const before=s.left,overflow=before+level>q.max;
    if(!await confirmItem("Record spell absorption?", "Confirm a valid Reaction and a spell targeting only you. "+(overflow?"This exceeds the charge limit and destroys the staff. Resolve the explosion manually before confirming.":"Cancel the spell and add "+level+" charges."),"Record absorption"))return;
    const now=resourceItem(),live=itemChargeState(i,now);
    const result=itemChargeContract(now)?.key===q.key&&live?.left===before?itemChargeAbsorb(i,now,level):null;
    refresh();if(result)toast(result.destroyed?"Staff destroyed by overflow ("+result.previous+" + "+result.absorbed+" charges). Resolve the printed Retributive Strike rules.":"Absorbed spell: "+result.left+" charge"+(+result.left===1?"":"s")+" remaining.");
  });
  $("[data-item-strike]",dialog)?.addEventListener("click",async()=>{
    const current=resourceItem(),q=itemChargeContract(current),s=itemChargeState(i,current);
    if(!q?.strike||!s||!inventoryEffectActive(i,current))return;
    const before=s.left;
    if(!await confirmItem("Destroy staff with Retributive Strike?", "Confirm the staff is broken and resolve the edition-specific explosion using its "+before+" remaining charges. This permanently removes the staff's magical effects.","Record strike"))return;
    const now=resourceItem(),live=itemChargeState(i,now);
    const result=itemChargeContract(now)?.key===q.key&&live?.left===before?itemChargeStrike(i,now):null;
    refresh();if(result)toast("Staff destroyed. Retributive Strike recorded with "+result.charges+" charges.");
  });
  $("[data-item-daily-init]",dialog)?.addEventListener("click",()=>{
    const used=$$("[data-item-daily-start]",dialog).filter(x=>x.checked).map(x=>x.dataset.itemDailyStart);
    if(itemDailyInitialize(i,resourceItem(),used))refresh();
  });
  $$("[data-item-daily-use]",dialog).forEach(b=>b.addEventListener("click",async()=>{
    const ref=resourceItem(),q=itemDailyContract(ref),s=itemDailyState(i,ref),id=b.dataset.itemDailyUse,label=q?.abilities.find(([k])=>k===id)?.[1];
    if(!s||!label||s.used.includes(id)||!inventoryEffectActive(i,ref))return;
    if(!await confirmItem("Record daily item ability?",label+" — confirm its trigger and resolve the effect at the table. Only this property's daily use is spent.","Record use"))return;
    const live=resourceItem();
    const ok=itemDailyContract(live)?.key===q.key&&itemDailyUse(i,live,id);
    refresh();if(ok)toast(label+": daily use recorded.");
  }));
  $("[data-item-daily-dawn]",dialog)?.addEventListener("click",async()=>{
    const q=itemDailyContract(resourceItem()),s=itemDailyState(i,resourceItem());if(!s?.used.length)return;
    const before=JSON.stringify(s.used);
    if(!await confirmItem("Restore daily item abilities?","Confirm a new dawn has occurred in the campaign.","Record dawn"))return;
    const live=resourceItem(),state=itemDailyState(i,live);
    const ok=itemDailyContract(live)?.key===q.key&&JSON.stringify(state?.used)===before&&itemDailyDawn(i,live);
    refresh();if(ok)toast("Daily item abilities restored.");
  });
  $("[data-rod-init]",dialog)?.addEventListener("click",()=>{
    const a=$("[data-rod-total]",dialog).value,b=$("[data-rod-stored]",dialog).value;
    if(a.trim()&&b.trim()&&rodEnergyInitialize(i,resourceItem(),Number(a),Number(b)))refresh();
    else toast("Enter valid stored and lifetime energy totals.");
  });
  for(const [selector,input,spend] of [["[data-rod-absorb]","[data-rod-in]",false],["[data-rod-spend]","[data-rod-out]",true]]){
   $(selector,dialog)?.addEventListener("click",async()=>{
    const ref=resourceItem(),s=rodEnergyState(i,ref),value=$(input,dialog)?.value,level=Number(value);
    if(!s||!value?.trim()||!Number.isSafeInteger(level)||(spend?level<1||level>rodEnergySlotLimit(c)||level>s.stored:level<0||level>9||s.absorbed===50||s.absorbed+level>50)){toast("That spell level cannot be recorded.");return;}
    const key=s.key,absorbed=s.absorbed,stored=s.stored;
    if(!await confirmItem(spend?"Record spell cast?":"Record absorbed spell?",spend?"Confirm a known or prepared spell was cast using "+level+" stored levels instead of a spell slot.":"Confirm the spell targets only you, has no area of effect, and your Reaction is available. Record "+level+" absorbed levels.",spend?"Spend energy":"Absorb spell"))return;
    const live=resourceItem(),state=rodEnergyState(i,live);
    const result=state?.key===key&&state.absorbed===absorbed&&state.stored===stored?(spend?rodEnergySpend(c,i,live,level):rodEnergyAbsorb(i,live,level)):null;
    refresh();if(result)toast(result.converted?"The exhausted rod is now nonmagical.":result.stored+" stored spell energy levels remain.");
   });
  }
  $("[data-item-consume]",dialog)?.addEventListener("click",async()=>{
    if(!await confirmItem("Record consumption?","Confirm this item was expended under its rules. No spell slot, healing, or other effect is applied automatically.","Consume one"))return;
    itemConsume(i,inventoryCatalogItem(i,edOf(c)));refresh();
  });
  /* the kind of a many-kind item (2024 Belt of Giant Strength, Ioun Stone) and Flame Tongue's flames */
  const setItem = (key, value, focus) => {
    const live = rosterCur(), item = live?.inv?.find(x => x.id === i.id);
    if (live?.id !== c.id || !item) return;
    if (value === "" || value === false) Reflect.deleteProperty(item, key); else item[key] = value;
    if (currentPC?.id === live.id && currentPC !== live) currentPC = live;
    pcRecompute(live); pcPersist(); renderRosterMain();
    const fresh = rosterCur(), freshItem = fresh?.inv?.find(x => x.id === i.id);
    const nextTrigger = $$("[data-item-details]", $("#rosterMain")).find(b => b.dataset.itemDetails === i.id);
    if (fresh?.id === live.id && freshItem) { openInventoryDetails(fresh, freshItem, nextTrigger); $(focus)?.focus(); }
  };
  $("[data-item-variant]", dialog)?.addEventListener("change", e => { const v = e.target.value; if (v && !variants.includes(v)) return; setItem("variant", v, "[data-item-variant]"); });
  $("[data-item-lit]", dialog)?.addEventListener("change", e => setItem("lit", !!e.target.checked, "[data-item-lit]"));
  $("[data-item-base]", dialog)?.addEventListener("change", e => {
    const value=e.target.value,live=rosterCur(),item=live?.inv?.find(x=>x.id===i.id);
    if(live?.id!==c.id||!item)return;
    const current=inventoryCatalogItem(item,edOf(live)),eligible=field==="baseWeapon"?inventoryWeaponChoices(current,edOf(live)):inventoryArmorChoices(current,edOf(live));
    if(value&&!eligible.some(x=>x.n===value))return;
    item[field]=value;
    // The selected roster record may differ from currentPC after switching sheets.
    // Persisting a stale currentPC can otherwise overwrite the edited inventory.
    if(currentPC?.id===live.id&&currentPC!==live)currentPC=live;
    pcRecompute(live);pcPersist();
    renderRosterMain();
    const fresh=rosterCur(),freshItem=fresh?.inv?.find(x=>x.id===i.id);
    const nextTrigger = $$("[data-item-details]", $("#rosterMain")).find(b => b.dataset.itemDetails === i.id);
    if(fresh?.id===live.id&&freshItem)openInventoryDetails(fresh,freshItem,nextTrigger);
    $("[data-item-base]", dialog)?.focus();
  });
}

$("#rosterMain").addEventListener("click", e => {
  const button = e.target.closest("[data-item-details]");
  if (!button) return;
  const c = rosterCur(), i = c?.inv?.find(x => x.id === button.dataset.itemDetails);
  if (i) openInventoryDetails(c, i, button);
});

/* Druid features added after the 2026-12-17 Druid QA pass (owner: "Fix all").
   13b calls druidSubResources / druidSubAbilities from pcResources / pcAbilities, 07e's defList calls druidDefences,
   and 13c warns when a spell is cast in beast form. Texts are our own short summaries; the books' full text is on the Progression tab. */
function drSub(c, name) { return c.death?.dead ? 0 : characterSubclassLevel(c, "Druid", name); }
function drMoon(c) { return drSub(c, "Circle of the Moon"); }
function drWis(c) { return Math.max(1, c.mods.wis); }
function drDC(c) { return 8 + c.prof + c.mods.wis; }
function drLv(c) { return clsLv(c, "Druid"); }
/* Wild Shape: who may take an elemental (Moon 2014 level 10, Circle of the Many level 10), and what that costs */
function drElementalForms(c) { return (edOf(c) === "2014" && drMoon(c) >= 10) || drSub(c, "Circle of the Many") >= 10; }
function drIsElemental(m) { return !!m && m.type === "elemental" && /^(Air|Earth|Fire|Water) Elemental$/.test(m.n); }
/* Spells can't be cast in beast form, except a level 18 Druid's Beast Spells */
function druidBeastCastWarning(c) {
  if (!c.active?.["Wild Shape"] || drLv(c) >= 18) return "";
  return "You can't cast spells while in a Wild Shape beast form" + (edOf(c) === "2024" ? " (you can keep concentrating on one)" : "") + ". End Wild Shape first, or reach Druid level 18 for Beast Spells.";
}
function druidDefences(c) {
  const out = { res: [], imm: [], cimm: [] };
  if (c.death?.dead || !drLv(c)) return out;
  const ed = edOf(c);
  if (drSub(c, "Circle of the Land") >= 10) {
    out.cimm.push("poisoned");
    if (ed === "2014") out.imm.push("poison"), out.cimm.push("disease", "charmed by fey and elementals", "frightened by fey and elementals");
  }
  if (sporesLevel(c) >= 14) out.cimm.push("blinded", "deafened", "frightened", "poisoned");
  return out;
}
/* Each entry: sub (circle name), lv (circle level), ed (optional), name, when, text(c), res: [key, max(c), rest] (optional),
   act: an ACT spec (optional; a feature with a resource and no spec gets a plain "used" button) */
const DR_FEATS = [
  /* 2024 Elemental Fury (Druid 7 and 15) */
  { ed: "2024", base: 7, pick: ["Elemental Fury", "Primal Strike"], name: "Primal Strike", when: "Once per turn, on a weapon or Wild Shape attack hit",
    text: c => `Extra ${drLv(c) >= 15 ? "2d8" : "1d8"} damage of a type you choose: Cold, Fire, Lightning or Thunder.`,
    act: { kind: "instant", noCost: true, choices: () => [["Cold", "Cold"], ["Fire", "Fire"], ["Lightning", "Lightning"], ["Thunder", "Thunder"]],
      use: (c, ch) => roll("Primal Strike", drLv(c) >= 15 ? "2d8" : "1d8", "damage", (ch || "Cold") + " damage. Once per turn.") } },
  { ed: "2024", base: 7, pick: ["Elemental Fury", "Potent Spellcasting"], name: "Potent Spellcasting", when: "Druid cantrips",
    text: c => `Add +${drWis(c)} (Wisdom modifier) to the damage of your Druid cantrips.${drLv(c) >= 15 ? " Druid cantrips with a range of 10 feet or more reach 300 feet further." : ""}` },
  /* Land */
  { ed: "2014", sub: "Circle of the Land", lv: 6, name: "Land's Stride", when: "Passive", text: () => "Moving through nonmagical difficult terrain costs no extra movement; you pass through nonmagical plants without being slowed or hurt, and have advantage on saves against plants that impede movement." },
  { ed: "2014", sub: "Circle of the Land", lv: 10, name: "Nature's Ward", when: "Passive", text: () => "Immune to poison and disease; fey and elementals can't charm or frighten you." },
  { ed: "2024", sub: "Circle of the Land", lv: 6, name: "Natural Recovery: free spell", when: "No spell slot", text: () => "Cast one of your Circle of the Land spells without a slot, once per long rest.", res: ["drNaturalFree", () => 1, "long"] },
  /* Sea */
  { ed: "2024", sub: "Circle of the Sea", lv: 14, name: "Oceanic Gift", when: "Wrath of the Sea", text: () => "Your Wrath of the Sea emanation can surround another creature you can see within 60 feet instead of you; it lasts as long as that creature stays within 60 feet." },
  /* Moon, 2014 */
  { ed: "2014", sub: "Circle of the Moon", lv: 2, name: "Combat Wild Shape: heal", when: "Bonus action, in beast form",
    text: () => "Spend a spell slot to heal your beast form 1d8 per slot level.",
    act: { kind: "instant", noCost: true, choices: c => { const R = pcResources(c); const o = []; for (let n = 1; n <= 9; n++) { const r = R.find(x => x.key === "slot" + n); if (r && resLeft(c, r) > 0) o.push([String(n), `Level ${n} slot (${n}d8)`]); } return o; },
      block: c => (c.active?.["Wild Shape"] ? "" : "Combat Wild Shape healing works only while you are in a beast form."),
      use: (c, ch) => { const n = +ch || 1; c.used["slot" + n] = (+c.used["slot" + n] || 0) + 1; const r = rollDice(n + "d8"); const form = c.active?.["Wild Shape"] ? beastForm(c.active["Wild Shape"]) : null; if (form) c.formHp = Math.min(form.m.hp, (c.formHp ?? form.m.hp) + r.total); return `Combat Wild Shape: level ${n} slot spent, beast form regains ${r.text}.`; } } },
  { ed: "2014", sub: "Circle of the Moon", lv: 10, name: "Elemental Wild Shape", when: "Wild Shape, 2 uses", text: () => "Spend two uses of Wild Shape to become an air, earth, fire or water elemental (CR 5 form). They appear in the Wild Shape list." },
  { ed: "2014", sub: "Circle of the Moon", lv: 14, name: "Thousand Forms", when: "At will", text: () => "Cast Alter Self at will.", act: { kind: "instant", noCost: true, use: () => "Thousand Forms: Alter Self cast at will, no slot." } },
  /* Moon, 2024 */
  { ed: "2024", sub: "Circle of the Moon", lv: 6, name: "Improved Circle Forms", when: "In Wild Shape", text: c => `Your Wild Shape attacks can deal Radiant damage, and you add +${drWis(c)} (Wisdom modifier) to Constitution saving throws while in the form.` },
  { actOnly: true, ed: "2024", sub: "Circle of the Moon", lv: 14, name: "Lunar Form", when: "Once per turn, on a Wild Shape hit", text: () => "Extra 2d10 Radiant damage once per turn. After Moonlight Step you can bring one willing creature within 10 feet along.", act: { kind: "instant", noCost: true, use: () => roll("Lunar Form", "2d10", "damage", "Radiant damage, once per turn on a hit with your Wild Shape form.") } },
  /* Circle of the Many */
  { sub: "Circle of the Many", lv: 2, name: "Resilient Transformation", when: "Bonus action, in beast form", text: () => "Wild Shape is a bonus action for you. Spend a spell slot to heal your beast form 1d8 per slot level.",
    act: { kind: "instant", noCost: true, choices: c => { const R = pcResources(c); const o = []; for (let n = 1; n <= 9; n++) { const r = R.find(x => x.key === "slot" + n); if (r && resLeft(c, r) > 0) o.push([String(n), `Level ${n} slot (${n}d8)`]); } return o; },
      block: c => (c.active?.["Wild Shape"] ? "" : "Resilient Transformation healing works only while you are in a beast form."),
      use: (c, ch) => { const n = +ch || 1; c.used["slot" + n] = (+c.used["slot" + n] || 0) + 1; const r = rollDice(n + "d8"); const form = c.active?.["Wild Shape"] ? beastForm(c.active["Wild Shape"]) : null; if (form) c.formHp = Math.min(form.m.hp, (c.formHp ?? form.m.hp) + r.total); return `Resilient Transformation: level ${n} slot spent, beast form regains ${r.text}.`; } } },
  { sub: "Circle of the Many", lv: 2, name: "Strengthened Transformation", when: "Wild Shape", text: () => "Beast forms up to CR 1 at level 2, then up to one third of your Druid level (rounded down). Flying and swimming limits still apply." },
  { sub: "Circle of the Many", lv: 6, name: "Nature's Talon", when: "In beast form", text: () => "Your beast-form attacks count as magical for beating resistance and immunity." },
  { sub: "Circle of the Many", lv: 10, name: "Shape of the Elements", when: "Wild Shape, 2 uses", text: () => "Spend two uses of Wild Shape to become an air, earth, fire or water elemental (CR 5). They appear in the Wild Shape list." },
  { sub: "Circle of the Many", lv: 14, name: "Multitude of Faces", when: "At will", text: () => "Cast Alter Self at will.", act: { kind: "instant", noCost: true, use: () => "Multitude of Faces: Alter Self cast at will, no slot." } },
  /* Circle of Wind */
  { sub: "Circle of Wind", lv: 2, name: "Feathered Form", when: "Wild Shape", text: () => "Your Wild Shape beast can have a flying speed (the other limits on the Beast Shapes table still apply)." },
  { sub: "Circle of Wind", lv: 6, name: "Comforting Breezes", when: "Action", text: c => `A 30-foot cone: end one disease or the blinded, deafened, paralyzed or poisoned condition on up to ${drWis(c)} targets.`, res: ["drComfortBreeze", () => 1, "long"] },
  { sub: "Circle of Wind", lv: 6, name: "Updraft", when: "Bonus action, spends a Wild Shape use", text: () => "You and creatures you choose within 10 feet end grappled or restrained; you fly up to 30 feet, and each of them can use a reaction to fly up to 30 feet without opportunity attacks.", res: ["wild", null, null], spendWild: true },
  { sub: "Circle of Wind", lv: 10, name: "Vizier of the Winds", when: "No spell slot", text: () => "Cast Commune without preparing it or spending a slot.", res: ["drVizier", () => 1, "long"] },
  { sub: "Circle of Wind", lv: 14, name: "Hunger of Storm's Fury", when: "On a lightning save", text: () => "When you succeed on a save against lightning damage you take none and regain HP equal to the damage.", res: ["drStormFury", () => 1, "long"] },
  /* Circle of Dreams */
  { src: "xge", sub: "Circle of Dreams", lv: 2, name: "Balm of the Summer Court", when: "Bonus action", text: c => `A pool of ${drLv(c)} d6 (refills on a long rest). Heal a creature within 120 ft: spend up to ${Math.max(1, Math.floor(drLv(c) / 2))} dice, each heals 1d6 and gives 1 temporary HP.`,
    res: ["drBalm", c => drLv(c), "long"], act: { kind: "instant", cost: (c, ch) => +ch || 1, choices: c => { const m = Math.max(1, Math.floor(drLv(c) / 2)); return Array.from({ length: m }, (_, i) => [String(i + 1), `${i + 1}d6`]); }, use: (c, ch, spent) => { const n = spent || 1, r = rollDice(n + "d6"); return `Balm of the Summer Court: ${n} dice spent, heals ${r.text}, plus ${n} temporary hit points.`; } } },
  { src: "xge", sub: "Circle of Dreams", lv: 6, name: "Hearth of Moonlight and Shadow", when: "Rest", text: () => "During a short or long rest, a 30-foot sphere gives +5 to Stealth and Perception checks and hides light and sound from outside." },
  { src: "xge", sub: "Circle of Dreams", lv: 14, name: "Walker in Dreams", when: "After a short rest", text: () => "Cast Dream, Scrying or Teleportation Circle (to the last long-rest place) without a slot.", res: ["drWalker", () => 1, "long"] },
  /* Circle of the Shepherd */
  { src: "xge", sub: "Circle of the Shepherd", lv: 2, name: "Speech of the Woods", when: "Passive", text: () => "You speak Sylvan and can talk with beasts." },
  { src: "xge", sub: "Circle of the Shepherd", lv: 2, name: "Spirit Totem", when: "Bonus action", text: c => `A spirit appears within 60 ft for 1 minute with a 30-foot aura: Bear (${5 + drLv(c)} temporary HP and advantage on STR checks and saves), Hawk (reaction: advantage on an attack roll against a creature, and Wisdom checks) or Unicorn (advantage on detection; healing spells heal extra).`,
    res: ["drTotem", () => 1, "short"], act: { kind: "instant", choices: () => [["Bear", "Bear spirit"], ["Hawk", "Hawk spirit"], ["Unicorn", "Unicorn spirit"]], use: (c, ch) => `Spirit Totem: ${ch || "Bear"} spirit placed.${ch === "Bear" ? " Creatures of your choice in the aura gain " + (5 + drLv(c)) + " temporary hit points." : ""}` } },
  { src: "xge", sub: "Circle of the Shepherd", lv: 6, name: "Mighty Summoner", when: "Passive", text: () => "Beasts and fey you summon get +2 hit points per Hit Die, and their natural weapons count as magical." },
  { src: "xge", sub: "Circle of the Shepherd", lv: 10, name: "Guardian Spirit", when: "Passive", text: c => `Beasts or fey you summon regain ${Math.floor(drLv(c) / 2)} hit points at the end of your turn while in your Spirit Totem aura.` },
  /* Ash */
  { sub: "Circle of Ash", lv: 2, name: "Ash Cloud", when: "Action, spends a Wild Shape use", text: c => `A point within 30 ft erupts: creatures within 5 ft make a DEX save (DC ${drDC(c)}) or take 2d8 bludgeoning (half on success), and a 20-foot ash sphere makes CON saves fail on checks and saves.`,
    res: ["wild", null, null], spendWild: true, act: { kind: "instant", use: c => roll("Ash Cloud", "2d8", "damage", `Bludgeoning, DEX save DC ${drDC(c)} for half. The 20-foot ash cloud forces a CON save (DC ${drDC(c)}) or disadvantage on checks and saves until the start of its next turn.`) } },
  { sub: "Circle of Ash", lv: 2, name: "Firesight", when: "Passive", text: () => "You see through fire and smoke, and are not blinded by them." },
  { sub: "Circle of Ash", lv: 6, name: "Covered in Ash", when: "Reaction", text: c => `When hit, gain ${2 * c.prof} temporary hit points.`, res: ["drCoveredAsh", c => c.prof, "long"], act: { kind: "instant", use: c => `Covered in Ash: ${2 * c.prof} temporary hit points.` } },
  { sub: "Circle of Ash", lv: 10, name: "Feed the Earth", when: "Action", text: () => "Creatures near you take 2d8 bludgeoning and 2d8 fire in a burst.", res: ["drFeedEarth", () => 1, "long"], act: { kind: "instant", use: c => roll("Feed the Earth", "2d8", "damage", "Bludgeoning, plus a second 2d8 Fire (DC " + drDC(c) + ").") } },
  { sub: "Circle of Ash", lv: 14, name: "From the Ashes", when: "At 0 HP", text: () => "When you drop to 0 HP you explode for 6d6 fire, then reform with half your HP and one level of exhaustion.", res: ["drFromAshes", () => 1, "long"], act: { kind: "instant", use: () => roll("From the Ashes", "6d6", "damage", "Fire explosion. You reform with half your hit points and gain one level of exhaustion.") } },
  /* Bees */
  { sub: "Circle of Bees", lv: 2, name: "Bee Bond", when: "Passive", text: () => "You and your bees share a bond; bees do not harm you." },
  { sub: "Circle of Bees", lv: 2, name: "Bee Stinger", when: "Action, spends a Wild Shape use", text: c => `Unarmed strikes with a stinger: 1d4 + ${drWis(c)} piercing, plus ${Math.max(1, Math.floor(c.prof / 2))} poison damage.`, res: ["wild", null, null], spendWild: true, act: { kind: "instant", use: c => roll("Bee Stinger", "1d4+" + drWis(c), "damage", "Piercing, plus " + Math.max(1, Math.floor(c.prof / 2)) + " poison.") } },
  { sub: "Circle of Bees", lv: 6, name: "Bumblebee Rush", when: "Bonus action", text: () => "Dash as a bonus action.", res: ["drBumble", c => c.prof, "long"] },
  { sub: "Circle of Bees", lv: 10, name: "Hive Mind", when: "Passive", text: () => "Share senses and thoughts with your swarm." },
  { sub: "Circle of Bees", lv: 14, name: "Mantle of Bees", when: "Bonus action", text: () => "For 1 hour, +2 AC; attackers take 1d8 + 1d8 retaliation; swarm 4d6 + 4d6.", res: ["drMantleBees", () => 1, "long"] },
  /* Crystals */
  { sub: "Circle of Crystals", lv: 6, name: "Crystalline Skin", when: "Reaction", text: c => `Gain resistance to the triggering damage (${c.prof} uses per long rest).`, res: ["drCrystalSkin", c => c.prof, "long"] },
  { sub: "Circle of Crystals", lv: 10, name: "Magical Resonance", when: "Action", text: () => "Recover a spell slot of 3rd level or lower.", res: ["drMagRes", () => 1, "long"] },
  { sub: "Circle of Crystals", lv: 14, name: "Crystalline Form", when: "Action, spends a Wild Shape use", text: () => "Resist cold, radiant and nonmagical bludgeoning, piercing and slashing; advantage on saves against magic.", res: ["wild", null, null], spendWild: true, act: { kind: "toggle", fx: () => ({ res: ["cold", "radiant", "bludgeoning, piercing and slashing from nonmagical attacks"], notes: ["Crystalline Form: advantage on saving throws against magic."] }) } },
  /* Sand */
  { sub: "Circle of Sand", lv: 2, name: "Sand Form", when: "Bonus action, spends a Wild Shape use", text: () => "Become sand for 10 minutes; Abrasive Blast and more.", res: ["wild", null, null], spendWild: true },
  { sub: "Circle of Sand", lv: 2, name: "Diffuse Form", when: "Reaction", text: c => `Resistance to the triggering damage (${c.prof} uses per long rest).`, res: ["drDiffuse", c => c.prof, "long"] },
  { sub: "Circle of Sand", lv: 6, name: "Sand Dervish", when: "Action", text: () => "Spin for 1d8 slashing.", res: ["drDervish", () => 1, "short"], act: { kind: "instant", use: () => roll("Sand Dervish", "1d8", "damage", "Slashing.") } },
  { sub: "Circle of Sand", lv: 10, name: "Echo of the Dunes", when: "Action", text: () => "Sand Sphere or Whirlwind.", res: ["drDunes", () => 1, "short"] },
  { sub: "Circle of Sand", lv: 14, name: "Sandstorm", when: "Action", text: () => "A storm of sand: 2d8 slashing.", res: ["drSandstorm", () => 1, "long"], act: { kind: "instant", use: () => roll("Sandstorm", "2d8", "damage", "Slashing.") } },
  /* Green */
  { sub: "Circle of the Green", lv: 2, name: "Summon Green Spirit", when: "Action, spends a Wild Shape use", text: () => "Call a green spirit that fights beside you.", res: ["wild", null, null], spendWild: true },
  { sub: "Circle of the Green", lv: 10, name: "Verdant Interference", when: "Reaction", text: c => `${c.prof} uses per long rest.`, res: ["drVerdant", c => c.prof, "long"] },
  { sub: "Circle of the Green", lv: 14, name: "Spirit Symbiosis", when: "Attack", text: c => `A tendril strike: 2d8 + ${drWis(c)} bludgeoning.`, act: { kind: "instant", noCost: true, use: c => roll("Spirit Symbiosis", "2d8+" + drWis(c), "damage", "Bludgeoning.") } },
  /* Shapeless */
  { sub: "Circle of the Shapeless", lv: 2, name: "Ooze Form", when: "Bonus action, spends a Wild Shape use", text: c => `Become an ooze for 10 minutes; weapon hits add ${drSub(c, "Circle of the Shapeless") >= 10 ? "2d6" : "1d6"} acid damage.`, res: ["wild", null, null], spendWild: true },
  { sub: "Circle of the Shapeless", lv: 6, name: "Slimy Pseudopod", when: "Action", text: c => `${c.prof} uses per long rest.`, res: ["drPseudo", c => c.prof, "long"], act: { kind: "instant", use: c => roll("Slimy Pseudopod", drSub(c, "Circle of the Shapeless") >= 10 ? "2d6" : "1d6", "damage", "Acid.") } },
  { sub: "Circle of the Shapeless", lv: 14, name: "Engulfing Embrace", when: "Action", text: () => "Engulf a creature: 2d6 acid, 4d6 each turn.", res: ["drEngulf", () => 1, "long"], act: { kind: "instant", use: () => roll("Engulfing Embrace", "2d6", "damage", "Acid on engulf, 4d6 each turn after.") } },
];
function drFeatOn(c, f) {
  const ed = edOf(c);
  if (f.ed && f.ed !== ed) return false;
  if (f.base) { const [n, v] = f.pick; return drLv(c) >= f.base && choiceOf(c, n)[0] === v; }
  return drSub(c, f.sub) >= f.lv && (!f.src || subclassEntry(ed, "Druid", f.sub, false, characterSubclassPrinting(c, "Druid"))?.src === f.src);
}
function druidSubResources(c, add) {
  for (const f of DR_FEATS) if (f.res && f.res[1] && drFeatOn(c, f)) add(f.res[0], f.name, f.res[1](c), f.res[2]);
}
function druidSubAbilities(c, add) {
  for (const f of DR_FEATS) if (!f.actOnly && drFeatOn(c, f)) add(f.name, f.when, f.text(c), f.spendWild ? "wild" : f.res && f.res[1] ? f.res[0] : null, "Druid");
}
const DR_ACT = {};
for (const f of DR_FEATS) if (f.act || (f.res && f.res[1]) || f.spendWild) DR_ACT[f.name] = f.act || { kind: "instant", use: () => f.name + " used." };
Object.assign(ACT, DR_ACT);
/* these rows come from DR_FEATS, so the generic subclass-feature path must not list a second card */
for (const f of DR_FEATS) if (!f.actOnly) DEDICATED_SUBCLASS_ACTIONS.add(f.name);

/* 13n-fighter-features.js: Fighter rows the sheet was missing (Fighter QA, 2026-12-17).
   2024 core Fighter (Tactical Mind, Tactical Shift, Studied Attacks), Battle Master (Know Your Enemy, Student of War),
   Champion (Survivor, Remarkable Athlete), Eldritch Knight (War Bond / Weapon Bond), Cavalier (Born to the Saddle,
   Hold the Line, Vigilant Defender), Samurai (Elegant Courtier, Rapid Strike) and Banneret (Rallying Cry, Royal Envoy,
   Inspiring Surge, Bulwark). Called from pcAbilities (13b); the activations are added to ACT below. */
function fighterFeatureRows(c, add) {
  const ed = edOf(c), has = n => (c.feats || []).some(f => f.f === n);
  if (ed === "2024") {
    if (has("Tactical Mind")) add("Tactical Mind", "When you fail an ability check", "Spend a use of Second Wind (no action) and roll 1d10; add it to the check. If the check still fails, the Second Wind use is not expended.", "wind", "Fighter");
    if (has("Tactical Shift")) add("Tactical Shift", "With Second Wind", `Whenever you activate Second Wind with a Bonus Action, you can also move up to half your Speed (${Math.floor((c.speed || 30) / 2)} ft) without provoking Opportunity Attacks.`, null, "Fighter");
    if (has("Studied Attacks")) add("Studied Attacks", "After you miss", "Choose the creature you just missed with an attack. You have Advantage on your next attack roll against it before the end of your next turn.", null, "Fighter");
  }
}
/* 2014 Fighters: Tasha's optional fighting styles are offered as well (fightStyleOptions in 13a) */
const FIGHTER_TASHA_STYLES = ["Blind Fighting", "Interception", "Thrown Weapon Fighting", "Unarmed Fighting"];
Object.assign(ACT, {
  "Tactical Mind": { kind: "instant", choices: () => [["hit", "The check now succeeds (spend a Second Wind use)"], ["miss", "The check still fails (no use spent)"]],
    cost: (c, ch) => ch === "hit" ? 1 : 0,
    use: (c, ch) => rollMsg("Tactical Mind", "1d10", ch === "hit" ? "Add this to the failed ability check. A Second Wind use is spent." : "Add this to the failed ability check; it still fails, so no Second Wind use is spent.") },
  "Studied Attacks": { kind: "instant", use: () => "Studied Attacks: advantage on your next attack roll against the creature you just missed, until the end of your next turn." },
  "Know Your Enemy": { kind: "instant", use: () => "Know Your Enemy: after 1 minute, ask the DM which of two traits (STR, DEX, CON, AC, current HP, total class levels, Fighter levels) the creature is above, below or equal to you in." },
  "Survivor": { kind: "instant", use: c => {
    const lim = Math.floor((+c.hp || 0) / 2), cur = +c.hpCur || 0;
    if (cur < 1 || cur > lim) return "Survivor needs you at half your hit points or fewer, with at least 1.";
    return healMsg(c, "Survivor", { total: Math.max(1, 5 + c.mods.con), text: "5 + CON" });
  } },
  "Rallying Cry": { kind: "instant", use: c => `Rallying Cry: up to three allies within 60 ft each regain ${classFeatureLevel(c, "Fighter")} hit points.` }
});

/* Student of War: one kind of artisan's tools (2014 Battle Master level 3; 2024 also a Fighter skill) */
CHOICES["Student of War tools"] = { label: "Student of War: artisan's tools", n: c => characterSubclassLevel(c, "Fighter", "Battle Master") >= 3 ? 1 : 0, opts: () => opt3(ARTISAN) };
CHOICES["Student of War skill"] = { label: "Student of War: Fighter skill", n: c => edOf(c) === "2024" && characterSubclassLevel(c, "Fighter", "Battle Master") >= 3 ? 1 : 0,
  opts: c => opt3((CLASS_DATA.Fighter.skills[0] || []).filter(sk => !(c.skills || []).some(x => x.s === sk && x.p))) };

/* Subclass features go through the sheet's SUB_ABL list (07a): its text and "when" fill the Abilities row */
Object.assign(SUB_ABL, {
  "Know Your Enemy": { when: "1 minute outside combat", text: c => "Study a creature you can see or hear. The DM tells you if it is above, below or equal to you in two chosen traits: Strength, Dexterity, Constitution, Armor Class, current hit points, total class levels or Fighter levels." },
  "Remarkable Athlete": { when: "Passive", text: c => edOf(c) === "2014" ? `Add ${Math.ceil(c.prof / 2)} to STR, DEX or CON checks that don't already use your proficiency bonus. Running long jump: +${Math.max(0, c.mods.str)} ft.` : "Advantage on Initiative rolls and Athletics checks. After a critical hit, move up to half your Speed without provoking Opportunity Attacks." },
  "Survivor": { when: "Start of your turn", text: c => `If you have no more than half your hit points and at least 1, regain ${Math.max(1, 5 + c.mods.con)} hit points (5 + CON).` },
  "Weapon Bond": { when: "1-hour ritual", text: () => "Bond with up to two weapons through a 1-hour ritual (a Short Rest works). A bonded weapon can't be disarmed unless you're Incapacitated, and as a Bonus Action you summon it to your hand from anywhere on the same plane." },
  "War Bond": { when: "1-hour ritual", text: () => "Bond with up to two weapons through a 1-hour ritual (a Short Rest works). A bonded weapon can't be disarmed unless you're Incapacitated, and as a Bonus Action you summon it to your hand from anywhere on the same plane." },
  "Born to the Saddle": { when: "Passive", text: () => "Advantage on saves to avoid falling off your mount. If you fall from it for under 10 ft you land on your feet. Mounting or dismounting costs only 5 ft of movement." },
  "Hold the Line": { when: "Passive", text: () => "Creatures provoke an Opportunity Attack from you when they move 5 ft or more while within your reach, and a hit reduces their Speed to 0 for the rest of the turn." },
  "Vigilant Defender": { when: "Each creature's turn", text: () => "You get a special Reaction on every creature's turn, not only your own. Use it only for an Opportunity Attack." },
  "Elegant Courtier": { when: "Passive", text: c => `Add your WIS modifier (${sgn(c.mods.wis)}) to Persuasion checks. You gain WIS saving throw proficiency (INT or CHA instead if you already have it).` },
  "Rapid Strike": { when: "Attack action", text: () => "Once per turn, forgo Advantage on one weapon attack roll to make one additional weapon attack against the same target." },
  "Rallying Cry": { when: "With Second Wind", text: c => `When you use Second Wind, up to three allies within 60 ft who see or hear you regain ${classFeatureLevel(c, "Fighter")} hit points each.` },
  "Royal Envoy": { when: "Passive", text: () => "Persuasion proficiency (or another social skill if you already have it), and your proficiency bonus is doubled for Persuasion checks." },
  "Inspiring Surge": { when: "With Action Surge", text: c => `When you use Action Surge, one ally within 60 ft who sees or hears you makes one weapon attack with its Reaction${classFeatureLevel(c, "Fighter") >= 18 ? ", and a second ally does too" : ""}.` },
  "Bulwark": { when: "With Indomitable", text: () => "When you use Indomitable to reroll an Intelligence, Wisdom or Charisma save, you can extend it to one ally within 60 ft who also failed; they reroll it too." }
});
/* 2024 Banneret (Heroes of Faerun, Fighter subclass) */
Object.assign(SUB_ABL, {
  "Group Recovery": { book: true, when: "With Second Wind", res: ["Group Recovery", () => 1, "short"],
    text: c => `When you use Second Wind, choose up to ${Math.max(1, c.mods.cha)} allies in a ${classFeatureLevel(c, "Fighter") >= 18 ? 60 : 30}-foot Emanation (your CHA modifier, minimum 1). Each regains 1d4 + ${classFeatureLevel(c, "Fighter")} hit points. Once per Short or Long Rest.` },
  "Knightly Envoy": { book: true, when: "Passive", text: () => "Comprehend Languages as a Ritual (CHA). Learn one language, swappable after a Long Rest. Proficiency in Insight, Intimidation, Persuasion or Performance." },
  "Team Tactics": { book: true, when: "With Group Recovery", text: () => "Each ally chosen for Group Recovery has Advantage on D20 Tests until the start of your next turn." },
  "Rallying Surge": { book: true, when: "With Action Surge", text: c => `When you use Action Surge, choose up to ${Math.max(1, c.mods.cha)} allies in a ${classFeatureLevel(c, "Fighter") >= 18 ? 60 : 30}-foot Emanation. Each can immediately use a Reaction to make one weapon or Unarmed Strike attack, or move up to half its Speed without provoking Opportunity Attacks.` },
  "Shared Resilience": { book: true, when: "Reaction", text: c => `When an ally you can see within 60 ft fails a saving throw, expend a use of Indomitable. The ally rerolls it with a +${classFeatureLevel(c, "Fighter")} bonus and must use the new roll.` },
  "Inspiring Commander": { book: true, when: "Passive", text: () => "Group Recovery and Rallying Surge now use a 60-foot Emanation. You are immune to the Charmed and Frightened conditions." }
});
ACT["Group Recovery"] = { kind: "instant", use: c => rollMsg("Group Recovery", `1d4+${classFeatureLevel(c, "Fighter")}`, `Each chosen ally within the Emanation (up to ${Math.max(1, c.mods.cha)}) regains this many hit points.`) };

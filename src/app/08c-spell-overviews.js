/* C5 (issue #34, 2026-12-07): Overviews for spell printings that gained full rules in the Forge's own words.
   Keyed by edition, book and name, so a same-named spell from another book or edition never borrows one.
   The Overview says what the spell does or looks like, in plain words; the Rules tab keeps every number and limit. */
const C5_SPELL_SOURCE_2014 = "https://www.dndbeyond.com/sources/dnd/phb-2014";
const C5_SPELL_OVERVIEWS = {
  "2014|phb-2014|Arcane Gate": {
    intro: "Arcane Gate opens two linked doorways, one near the caster and one far away, so the party can step through one and come out of the other.",
    detailTitle: "Appearance",
    detail: "Each doorway is an upright ring of light filled with mist, hovering just above the ground. Only one face of each ring works, and the caster can turn the rings to face a new way.",
    context: "It is a quick way across a chasm, past a wall or out of a fight, and it lasts as long as the caster keeps concentrating.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 214"
  },
  "2014|phb-2014|Beast Sense": {
    intro: "Beast Sense lets the caster borrow the eyes and ears of a willing animal they touch.",
    detailTitle: "In play",
    detail: "A druid or ranger can send a bird over a wall or a cat down an alley and see what it sees, at the cost of being blind and deaf to their own surroundings while they look.",
    context: "It can be cast as a ritual, so it costs no spell slot when there is time to spare.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 217"
  },
  "2014|phb-2014|Blade Ward": {
    intro: "Blade Ward is a protective cantrip: the caster traces a warding sign and shrugs off part of the harm from swords, arrows and clubs for a moment.",
    detailTitle: "In play",
    detail: "It helps a caster who expects to be hit by weapons before their next turn, at the cost of their action.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 218"
  },
  "2014|phb-2014|Circle of Power": {
    intro: "Circle of Power surrounds a paladin with holy energy that blunts hostile magic for everyone nearby on their side.",
    detailTitle: "In play",
    detail: "Allies who stay close to the paladin resist spells and magical effects better, and can come through a fireball or a dragon's breath untouched.",
    context: "The circle moves with the paladin and lasts as long as they keep concentrating.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 221"
  },
  "2014|phb-2014|Cloud of Daggers": {
    intro: "Cloud of Daggers fills a small space with whirling, conjured blades that cut anyone who stays in it or walks into it.",
    detailTitle: "Appearance",
    detail: "A tight swarm of spinning daggers hangs in the air at a point the caster picks.",
    context: "It works best in a doorway, a corridor or on a creature that can't easily move away.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 222"
  },
  "2014|phb-2014|Elemental Weapon": {
    intro: "Elemental Weapon turns an ordinary weapon into a magic one charged with acid, cold, fire, lightning or thunder.",
    detailTitle: "In play",
    detail: "The weapon hits more often and adds elemental damage, which helps against creatures that shrug off ordinary weapons. Stronger spell slots make it stronger.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 237"
  },
  "2014|phb-2014|Feign Death": {
    intro: "Feign Death puts a willing creature into a trance so deep that it looks dead, even to magic that checks.",
    detailTitle: "In play",
    detail: "It is for escapes, ruses and getting someone past guards. The creature can't see or act while entranced, but it is hard to hurt, and poison or disease is held off until the trance ends.",
    context: "It can be cast as a ritual.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 240"
  },
  "2014|phb-2014|Phantasmal Force": {
    intro: "Phantasmal Force plants an illusion inside one creature's mind: a wall, a monster, a fire, or anything else no bigger than a small room, that only that creature can see, hear and feel.",
    detailTitle: "In play",
    detail: "The victim believes the illusion and explains away anything odd about it. An illusion of something dangerous can even hurt it, until it works out the trick.",
    context: "Undead and constructs are not fooled.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 264"
  },
  "2014|phb-2014|Power Word Heal": {
    intro: "Power Word Heal is the most powerful healing a bard can give: one touch and a creature is restored to full health.",
    detailTitle: "In play",
    detail: "It also frees the creature from being charmed, frightened, paralyzed or stunned, and lets it get back up. It does nothing for undead or constructs.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 266"
  },
  "2014|phb-2014|Telepathy": {
    intro: "Telepathy links the caster's mind to a willing creature they know, wherever it is on the same plane, for a whole day.",
    detailTitle: "In play",
    detail: "The two can share words, pictures, sounds and feelings at once, without needing a shared language.",
    context: "Its material component is a pair of linked silver rings.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 281"
  },
  "2014|phb-2014|Thorn Whip": {
    intro: "Thorn Whip grows a long, thorny vine from the caster's hand that lashes at a creature and can drag it closer.",
    detailTitle: "In play",
    detail: "Druids use it to pull a foe off a ledge, out of cover or into the reach of their allies. Its damage grows as the caster gains levels.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 282"
  },
  "2014|phb-2014|Tsunami": {
    intro: "Tsunami calls up an enormous wall of water that crashes down and rolls away from the caster, sweeping up everything in its path.",
    detailTitle: "Appearance",
    detail: "The wave can be hundreds of feet long and tall. It shrinks each round as it travels, and creatures caught inside struggle to swim free.",
    context: "It takes a full minute to cast, so it is for battlefields and sieges more than sudden fights.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 284"
  },
};
function c5SpellBookOverview(ed, s) {
  return s && s.recoveryId && /^c5:spell:/.test(s.recoveryId) ? C5_SPELL_OVERVIEWS[ed + "|" + s.src + "|" + s.n] || null : null;
}

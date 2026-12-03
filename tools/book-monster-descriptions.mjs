// Original encounter-facing summaries, checked against the revised Monster Manual.
// Scope is the exact book printing. Existing rules and playability status are untouched.
const byNameAndPage = {
  "Barlgura": [31, "A heavy, agile demon that guards its territory like a hunting ground. It can use magic to mask an approach, then close suddenly. Give the party visible signs of a claimed area before the demon reaches them."],
  "Carrion Crawler": [66, "A long scavenger that follows the smell of decay. Its tentacles can stop a victim from moving before the creature has to come close enough to bite. The floor is not the only direction from which to expect it."],
  "Death Tyrant": [95, "An undead beholder reduced to a floating skull ringed by moving points of light. Getting out of the direction of its central gaze matters for anyone relying on healing; the other eyes remain threats in their own right."],
  "Displacer Beast": [98, "A six-legged hunting cat with two lashing tentacles. Its visible outline does not always show where the creature actually is. Pressuring it and making space to help the target it has singled out are more useful than staring at the false image."],
  "Kuo-toa": [189, "An amphibious cave dweller shaped by the demands of its community and its leaders. Some can be reasoned with; a stranger should learn whose orders a group follows before assuming it speaks with one voice."],
  "Nothic": [228, "A one-eyed creature drawn to secrets it can learn from others. A locked archive or a hidden laboratory can bring it into contact with characters who have something worth knowing. Knowledge can buy a conversation, though not necessarily trust."],
  "Umber Hulk": [312, "A heavy, armored burrower that senses movement through the surrounding ground. Its gaze can make even a prepared group lose their bearings. Freshly cut stone is a better warning than a clear view down the corridor."],
  Arcanaloth: [19,"A fiendish spellcaster that treats secrets like currency. It would rather appear as someone the party trusts, set the terms of a bargain, or send a servant into danger than announce its presence. In play, let the party notice what the stranger knows before they discover what it is."],
  "Arch-hag": [21,"An ancient bargain-maker who deals in information that wiser creatures refuse to share. She is more interesting as a foe when the bargain solves a real problem but takes away something the characters value. A hag who knows what brought the party to her lair has little reason to fight on their terms."],
  Banshee: [29,"A restless spirit tied to an old grievance or loss. Fright is the warning; its wail is the reason not to crowd around it. Give the place it haunts signs of what went wrong so the party has something to investigate besides the source of the cries."],
  Beholder: [36,"A floating tyrant whose eyes do two different jobs: the central eye suppresses magic in the direction it faces, while the smaller eyes threaten creatures with distinct rays. Cover and positioning matter as much as damage. A vertical lair lets it approach from places its intruders cannot easily reach."],
  "Blob of Annihilation": [47,"A vast ooze that consumes terrain as readily as creatures. It can scatter pieces of itself across the battlefield, so a fight against it can become a rescue or evacuation rather than a simple exchange of attacks. Paths around the creature can vanish while the heroes are still deciding where to go."]
};
export function describeBookMonsters(catalog) {
  return { ...catalog, "2024": catalog["2024"].map(row => {
    if (row.src !== "mm-2025" || row.desc?.trim() || !Object.hasOwn(byNameAndPage,row.n)) return row;
    const [page, desc] = byNameAndPage[row.n];
    return row.page === page ? { ...row, desc } : row;
  }) };
}

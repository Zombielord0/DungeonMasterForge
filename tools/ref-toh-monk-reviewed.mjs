// Original Tome of Heroes (5e), pp. 91–98. Original OGC summaries.
// Preserve the printed ki terminology; compatible editions do not change it.
export const TOH_MONK_REVIEW = {
  "concordant-motion": ["91–92","Share ki with allies and intercept hits against them.",[
    [3,"Cooperative Ki","For Flurry of Blows you may empower up to two visible allies within 30 feet instead of making its two strikes. Their next hit before your next turn adds your Martial Arts die + Wisdom modifier in its damage type. Spend one extra ki with Patient Defense to let one visible ally within 30 feet React to Dodge, or with Step of the Wind to let one React to move half its speed without Opportunity Attacks."],
    [6,"Deflect Strike","When a visible ally within 30 feet is hit in melee, spend 2 ki and React to move up to half your speed toward it. If you reach within 5 feet, reduce damage by 1d10 + Dexterity modifier + Monk level; if it falls to zero, you may immediately make an Unarmed Strike against the attacker."],
    [11,"Coordinated Maneuvers","Support up to your proficiency bonus allies with Patient Defense or Step of the Wind, paying one extra ki each. When sharing Flurry of Blows, you can make its two attacks as part of the same Bonus Action."],
    [17,"Concordant Mind","As an action spend 5 ki to give each chosen ally within 30 feet all three Cooperative Ki benefits. Each affected ally can both move and Dodge in the same Reaction. Recover on a Long Rest."],
  ]],
  "the-dragon": ["92–93","Choose a draconic affinity to shape your attacks, flight, and defenses.",[
    [3,"Draconic Affiliation","Choose a dragon and gain its skill proficiency and damage Resistance: black/copper Stealth and Acid; blue/bronze Insight and Lightning; brass/gold/red Intimidation and Fire; green Deception and Poison; silver/white History and Cold. Double your proficiency bonus for the chosen skill if already proficient."],
    [3,"Draconic Onslaught","After Step of the Wind, an attack that hits adds 2d6 damage of your affinity’s type."],
    [6,"Take Flight","When you Dash, spend 1 ki to fly at your walking speed until your turn ends. A creature hitting you with an Opportunity Attack while you fly takes 2d6 affinity damage."],
    [11,"Conquering Wyrm","After Step of the Wind on a turn, spend 2 extra ki during the Attack action to replace your first attack with an Unarmed Strike against each creature within 5 feet of your final position. Hits add 4d6 affinity damage. Cannot share a round with Draconic Onslaught."],
    [17,"Scales of the Wyrm","On your turn spend 4 ki for +2 AC, temporary HP equal to Monk level, and Frightened immunity for 10 minutes. Then you may React to negate damage from a source dealing your affinity’s damage type."],
  ]],
  "the-humble-elephant": ["93–94","Absorb hits with a defensive stance, break restraints, and retaliate.",[
    [3,"Slow to Anger","While using Patient Defense, React to halve damage from a hit, or when a melee attack within reach misses, React to force a Strength save or knock that attacker Prone. With either Reaction spend 1 ki to add your Martial Arts die + Wisdom modifier to your first melee weapon hit before your next turn ends."],
    [6,"Unyielding Step","Spend 1 ki on your turn to ignore difficult terrain for 1 minute or until Incapacitated, with a minimum speed of 15 feet. If Grappled, your grappler must React to move along or the grapple breaks. If Restrained, you break free unless the restraint can move with you."],
    [11,"Decisive in Wrath","If you pay the 1 ki for Slow to Anger, add its damage to every melee weapon hit before your next turn ends instead of only the first."],
    [17,"Thick Hide","Spend 5 ki as a Bonus Action to resist Bludgeoning, Piercing and Slashing for 10 minutes."],
  ]],
  "the-still-waters": ["94–95","Convert avoided danger into stored damage dice.",[
    [3,"Perfect Calm","After spending ki on Flurry of Blows, Patient Defense, or Step of the Wind, choose one save before your next turn ends to make with Advantage."],
    [3,"Turbulent Waters","React when a hostile attack misses you or you pass a save to gain a Turbulence die of your Martial Arts die size. Keep up to proficiency bonus. On a hit, roll any number for extra damage; expend only dice showing 1 or 2. Lose all dice after 1 minute without attacking or being targeted by a hostile attack."],
    [6,"Spreading Ripples","React when a friend within 10 feet is hit or fails a save to gain one die. Using at least two dice on a hit also lets a visible creature within 10 feet of its target take one of the rolled dice’s damage; spend 1 ki to affect any number of creatures within that distance instead."],
    [11,"Duality of Water","With no stored dice, gain Advantage on Frightened saves and Fire Resistance. With at least one stored die, instead gain Advantage on Charmed saves and Cold Resistance."],
    [17,"Tempestuous Waters","When you spend ki, you may gain as many Turbulence dice as ki spent, subject to your proficiency bonus limit."],
  ]],
  "the-tipsy-monkey": ["95","Use improvised objects as weapons and turn awkward positions into openings.",[
    [3,"Adaptive Fighting","Gain improvised-weapon proficiency and treat those weapons as Monk weapons. If a magic item is suitable as an improvised weapon, add +1 to attack and damage if uncommon, +2 if rare, or +3 if very rare. Suitability is up to the GM."],
    [3,"Sway and Strike","Once per round when an enemy provokes, spend 1 ki for an Opportunity Attack without spending a Reaction. If it hits, you may force a Strength save or knock the target Prone."],
    [6,"Jester Style","React to halve a visible attacker’s weapon hit damage. While Prone, you do not attack with Disadvantage, and enemies do not get Advantage against you because of it. If you spend ki on your turn you may stand without spending movement. Gain Advantage on grapple escape checks or saves and spend 1 ki to turn a failed escape into success."],
    [11,"Fortune Favors the Fool","After missing on your turn your next hit before it ends adds 1d6 damage of the weapon’s type, or 1d10 with an improvised weapon."],
    [17,"Stumbling Stance","If your speed is not 0, your reach increases by 5 feet and you make Opportunity Attacks with Advantage."],
  ]],
  "the-unerring-arrow": ["95–96","Use bows as Monk weapons, deflect projectiles, and overcome cover.",[
    [3,"Archery Training","Shortbows and longbows are Monk weapons and do not take Disadvantage from nearby hostiles within 5 feet. You may make Martial Arts or Flurry of Blows Bonus Action Unarmed Strikes deal Piercing."],
    [3,"Flurry of Deflection","Gain extra Reactions equal to proficiency bonus only for Deflect Missiles. If deflection stops all damage and the caught missile fits one of your bows, spend 1 ki to fire it from that bow. At Monk 9 the reduction becomes 2d10 + Dexterity modifier + Monk level."],
    [6,"Needle Eye of Insight","Bow attacks count as magical against Resistance and Immunity to nonmagical attacks and damage. Spend 1 ki when you make a bow attack so your ranged attacks ignore half and three-quarters cover until your next turn starts."],
    [11,"Steel Rain Blossom","As an action choose a visible point in an eligible bow’s normal range. Creatures within 15 feet save Dexterity or take Piercing equal to two Martial Arts dice; total cover automatically passes. Spend up to 3 ki for one extra die per point. You may make a bow attack instead of a Martial Arts or Flurry of Blows Bonus Action Unarmed Strike."],
    [17,"Improbable Shot","Spend 3 ki when using Needle Eye of Insight to bypass all cover, even a solid barrier, for an in-range target you saw during the last minute. Alternatively spend 5 ki to strike a target you saw within the last minute on a different plane or in an extradimensional space; this second option recovers on a Long Rest."],
  ]],
  "the-wildcat": ["97–98","Move to improve your acrobatics, pounce, and counter hostile attacks.",[
    [3,"Enhanced Agility","Gain Acrobatics proficiency if you lack it. Moving at least 10 feet on your turn gives Advantage on your next Dexterity (Acrobatics) check before your next turn starts."],
    [3,"Feline Reflexes","Once per turn when a visible creature misses you with an attack, the next attack against you before your next turn starts has Disadvantage. Instead you can spend 2 ki to React and Dodge."],
    [6,"Springing Pounce","Once per turn after moving at least 10 feet straight toward a creature and hitting it, spend 1 ki. Either add your Martial Arts die + Wisdom modifier in weapon-type damage, or force a Strength save to prevent a push of up to 10 feet. If you Dashed using Step of the Wind before attacking, it saves with Disadvantage."],
    [11,"Improved Feline Reflexes","If you pass a Dexterity save and Evasion leaves you unharmed, React to move up to half your speed toward its source. If you get within 5 feet you may spend 3 ki for one Unarmed Strike against it."],
    [17,"Hundred Step Strike","Repeat Springing Pounce while movement and attacks allow, paying its ki each time; no benefit at speed 0. Movement after a hit does not provoke Opportunity Attacks, but after a miss it provokes normally. If Flurry of Blows with Springing Pounce hits a different creature with each attack, make one additional Springing Pounce attack for free if enough movement remains."],
  ]],
};

/* Original descriptions, matched to the Black Flag reference document from
   Kobold Press (CC BY 4.0). References point to the public rendering; the
   source code, printed name, CR/AC/HP and a signature feature must agree.
   No published prose copied; no alternate printings receive these entries. */
const bfrd = {
  "Ambush Hag": [9,16,156,"Mimicry","ambush-hag",
    "A cliff-climbing hag that can mask her appearance and imitate a call for help. What sounds like someone a few paces into the ravine may be coming from a place the party never thought to look."],
  Bloatblossom: [2,15,60,"Toxic Nodule","bloatblossom",
    "A biting plant that can pursue disturbances instead of waiting where it first rooted. Its hearing makes a still plant beside the road a different problem once the party starts talking or fighting."],
  "Crimson Jelly": [0.5,12,20,"Blood Sense","crimson-jelly",
    "A nearly transparent jelly that can move through air or water to reach injured prey. Once attached it can travel wherever its victim goes; crossing the next stream is not necessarily a way to leave it behind."],
  Hivebound: [5,15,108,"Collective Mind","hivebound",
    "A winged monstrosity that fights as a host to a swarm. A few insects drifting ahead of it can be the only warning before the creature arrives or sends the swarm farther into the room."],
  "Lantern Hagfish": [0.125,11,9,"Bioluminescent Slime","lantern-hagfish",
    "A slimy creature that can slip between land and water and make its passage visible. Follow the glow along a wet ledge and it may reveal where the hagfish went even when the creature itself is hidden."],
  "Scorch Drake": [6,15,145,"Heat Shimmer","scorch-drake",
    "A winged drake surrounded by a shimmer of heat. It can breathe fire and remains dangerous to creatures fighting at claw's reach, where even a wound can give off heat."],
  "Wood Herald": [0.5,13,27,"Plant Camouflage","wood-herald",
    "A small plant guardian that can disappear against the woods it protects. It can send a thorn through the brush before a visitor knows which growth is standing watch."]
};

export function describeSupplementalMonsters(rows) {
  return rows.map(row=>{
    if (row.src!=="bfrd" || row.ed || row.page!=null || row.desc?.trim() ||
        row.recoveryId || row.ref || row.referenceOnly || row.referenceSummary || row.rulesSummary ||
        row.hb || row.pend || row.shadow || row.monsterContentStatus==="reference_only" ||
        !Object.hasOwn(bfrd,row.n)) return row;
    const [cr,ac,hp,feature,,desc]=bfrd[row.n];
    if(row.cr!==cr || row.ac!==ac || row.hp!==hp ||
        ![...(row.traits||[]),...(row.actions||[])].some(([name])=>name===feature)) return row;
    return {...row,desc};
  });
}

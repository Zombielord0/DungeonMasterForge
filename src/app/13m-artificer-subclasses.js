/* Artificer subclass features added after the 2026-12-17 QA pass (Alchemist, Armorer, Artillerist, Cartographer, Reanimator).
   13b calls artificerSubResources / artificerSubAbilities from pcResources / pcAbilities; the dialogs are in ACT below. */
function reanimatorLevel(c){
 if(edOf(c)!=="2024"||c.death?.dead||CharacterProgression.isGestalt(c))return 0;
 const ref=subclassEntry("2024","Artificer","Reanimator",false,characterSubclassPrinting(c,"Artificer"));
 return ref?.src==="rthw"?expansionSubclassLevel(c,"Artificer","Reanimator"):0;
}
function armorerPerfectedLevel(c){
 if(c.death?.dead||CharacterProgression.isGestalt(c))return 0;
 const l=expansionSubclassLevel(c,"Artificer","Armorer");
 return l>=15?l:0;
}
function artificerSubResources(c,add,m,ed,prof){
 const al=alchemistElixirOwner(c);
 if(al&&al.level>=9)add("alchemistLesser","Restorative Reagents: Lesser Restoration",Math.max(1,m.int),"long");
 if(al&&al.level>=15&&!al.revised){add("alchemistGreater","Chemical Mastery: Greater Restoration",1,"long");add("alchemistHeal","Chemical Mastery: Heal",1,"long");}
 if(al&&al.level>=15&&al.revised)add("alchemistCauldron","Conjured Cauldron",1,"long");
 if(armorerPerfectedLevel(c)&&choiceOf(c,"Armor Model")[0]==="Guardian")add("armorerPull","Guardian Perfected pull",ed==="2024"?Math.max(1,m.int):prof,"long");
 if(cartographerLevel(c)>=15)add("cartographerPath","Unerring Path",1,"long");
 if(reanimatorLevel(c)>=3)add("reanimatedFree","Reanimated Companion (free creation)",1,"long");
 if(reanimatorLevel(c)>=3)add("reanimatorJolt","Jolt to Life",Math.max(1,m.int),"long");
 if(reanimatorLevel(c)>=15)add("reanimatorRevival","Facilitated Revival",1,"long");
}
function artificerSubAbilities(c,add,ed){
 const al=alchemistElixirOwner(c);
 if(al&&al.level>=5)add("Alchemical Savant","With Alchemist’s Supplies as focus","Add your Intelligence modifier (minimum +1) to one healing roll, or one acid, fire, "+(al.revised?"or poison":"necrotic, or poison")+" damage roll, of an Artificer spell you cast.",null,"Alchemist");
 if(al&&al.level>=9)add("Restorative Reagents: Lesser Restoration","No spell slot","Cast Lesser Restoration without a slot, using Alchemist’s Supplies as the focus.","alchemistLesser","Alchemist");
 if(al&&al.level>=15&&!al.revised){
  add("Chemical Mastery: Greater Restoration","No spell slot","Cast Greater Restoration without a slot or components, using Alchemist’s Supplies.","alchemistGreater","Alchemist");
  add("Chemical Mastery: Heal","No spell slot","Cast Heal without a slot or components, using Alchemist’s Supplies.","alchemistHeal","Alchemist");
 }
 if(al&&al.level>=15&&al.revised){
  add("Alchemical Eruption","Once per turn","Add 2d8 Force damage to an Artificer spell that deals acid, fire, or poison damage, cast with Alchemist’s Supplies as the focus.",null,"Alchemist");
  add("Conjured Cauldron","No spell slot","Cast Tasha’s Bubbling Cauldron without a slot.","alchemistCauldron","Alchemist");
 }
 const ar=artilleristCannonOwner(c);
 if(ar&&ar.level>=5)add("Arcane Firearm","Casting through the firearm","Cast an Artificer spell through a rod, staff, wand"+(ar.revised?", or martial ranged weapon":"")+" you made a firearm: add a d8 to one damage roll of the spell.",null,"Artillerist");
 if(ar&&ar.level>=15)add("Fortified Position","Passive","You and your allies have half cover while within 10 feet of your cannon. You can have two cannons at once: create both with one action (each needs its own slot) and command both with one Bonus Action.",null,"Artillerist");
 const pl=armorerPerfectedLevel(c),model=choiceOf(c,"Armor Model")[0];
 if(pl&&model==="Guardian")add("Guardian Perfected: pull","Reaction","A creature you can see within 25 feet makes a Strength saving throw against your spell save DC or is pulled up to 25 feet toward you. If it ends within 5 feet, make a melee attack against it.","armorerPull","Armorer");
 if(pl&&model==="Infiltrator"&&ed==="2014")add("Infiltrator Perfected: Lightning Launcher","Once per turn","A creature your Lightning Launcher hits glimmers until your next turn ends. It has disadvantage on attacks against you; the next attack against it by anyone has advantage and deals an extra 1d6 lightning damage.",null,"Armorer");
 if(cartographerLevel(c)>=5)add("Guided Precision","Once per turn","Add your Intelligence modifier to one damage roll of a Cartographer spell, or of an attack against a creature affected by your Faerie Fire.",null,"Cartographer");
 if(cartographerLevel(c)>=15)add("Unerring Path","No spell slot","Cast Find the Path without a slot, without preparing it, and without components.","cartographerPath","Cartographer");
 const re=reanimatorLevel(c);
 if(re>=3)add("Jolt to Life","Casting Spare the Dying","Modify Spare the Dying: the target regains HP equal to your Artificer level, and creatures of your choice in a 10-foot emanation from it make a Dexterity save or take lightning damage ("+(re>=17?"4d4":re>=11?"3d4":"2d4")+", half on a success).","reanimatorJolt","Reanimator");
 if(re>=15){
  add("Facilitated Revival","No spell slot","Cast Raise Dead without a slot or Material components, using Tinker’s Tools (or other proficient Artisan’s Tools) as the focus.","reanimatorRevival","Reanimator");
  add("Life Transfer","Reaction","When you or your Reanimated Companion takes damage, gain HP equal to the companion’s current HP. The companion then drops to 0 HP and dies, triggering its Death Burst.",null,"Reanimator");
 }
}
Object.assign(ACT,{
 "Alchemical Savant":{kind:"instant",noCost:true,choices:c=>[["heal","One healing roll"],["damage",edOf(c)==="2024"?"One acid, fire or poison damage roll":"One acid, fire, necrotic or poison damage roll"]],use:c=>"Alchemical Savant: add +"+Math.max(1,c.mods.int)+" to the roll."},
 "Restorative Reagents: Lesser Restoration":{kind:"instant",use:()=>"Lesser Restoration cast with no slot. Choose its target and effect at the table."},
 "Chemical Mastery: Greater Restoration":{kind:"instant",use:()=>"Greater Restoration cast with no slot. Choose its target and effect at the table."},
 "Chemical Mastery: Heal":{kind:"instant",use:()=>"Heal cast with no slot. Apply the healing at the table."},
 "Alchemical Eruption":{kind:"instant",noCost:true,use:()=>roll("Alchemical Eruption","2d8","damage","Force damage added to the qualifying spell. Once per turn.")},
 "Conjured Cauldron":{kind:"instant",use:()=>"Tasha’s Bubbling Cauldron conjured with no slot. Place it and choose its potions at the table."},
 "Arcane Firearm":{kind:"instant",noCost:true,use:()=>roll("Arcane Firearm","1d8","damage","Add to one damage roll of the Artificer spell cast through your firearm.")},
 "Guardian Perfected: pull":{kind:"instant",use:c=>"Guardian Perfected: the creature makes a Strength save against DC "+(8+c.prof+c.mods.int)+" or is pulled. If it ends within 5 feet, make a melee attack against it."},
 "Infiltrator Perfected: Lightning Launcher":{kind:"instant",noCost:true,use:()=>roll("Infiltrator Perfected","1d6","damage","Lightning damage added to the next attack against the glimmering creature.")},
 "Guided Precision":{kind:"instant",noCost:true,use:c=>"Guided Precision: add +"+Math.max(0,c.mods.int)+" to one qualifying damage roll this turn."},
 "Unerring Path":{kind:"instant",use:()=>"Find the Path cast with no slot, no preparation and no components. Name the location at the table."},
 "Jolt to Life":{kind:"instant",use:c=>{
   const lv=reanimatorLevel(c),dice=(lv>=17?4:lv>=11?3:2)+"d4";
   return area("Jolt to Life",dice,"dex",8+c.prof+c.mods.int,"lightning","Spare the Dying modified. The target regains "+clsLv(c,"Artificer")+" HP. Each creature of your choice in a 10-foot emanation from it saves; half damage on a success.",{chooseTargets:true,includeSelf:false});
 }},
 "Facilitated Revival":{kind:"instant",use:()=>"Raise Dead cast with no slot or Material components. Resolve the target at the table."},
 "Life Transfer":{kind:"instant",noCost:true,use:c=>reanimatedRoll(c,"transfer")}
});
/* The Eldritch Cannon as an ally in an active encounter. The encounter holds the copy's HP (as for other summoned allies). */
function cannonFightDialog(c,id){
 const cannon=artilleristTrackedCannons(c).find(x=>x.id===id),choices=summonTrackChoices(c);
 if(!cannon||!choices.length){toast("A tracked cannon and a linked active encounter are required.");return;}
 ACTX.c=c;ACTX.cannonFight=id;
 actDialog(`<h3 id="actTitle">Add ${esc(cannon.type)} cannon to a fight</h3><p class="hint">Adds a copy with AC 18 and its current HP. The fight keeps its HP from then on. It acts on your turn (Bonus action to command it), and the one-hour limit is 600 rounds.</p><label>Encounter<select id="cannonFightEncounter">${choices.map(({c,e})=>`<option value="${esc(JSON.stringify([c.id,e.id]))}">${esc(c.name+" — "+e.name)}</option>`).join("")}</select></label><button class="btn primary" type="button" data-cannon-fight-go>Add cannon</button><button class="btn" type="button" data-actclose>Cancel</button>`);
}
function cannonFightApply(){
 const pc=ACTX.c,id=ACTX.cannonFight,cannon=pc&&artilleristTrackedCannons(pc).find(x=>x.id===id);
 let ids;try{ids=JSON.parse($("#cannonFightEncounter").value);}catch{return;}
 const choice=summonTrackChoices(pc).find(({c,e})=>c.id===ids[0]&&e.id===ids[1]);
 if(!cannon||!choice)return toast("Cannon or linked encounter unavailable.");
 if(Store.list().some(k=>(k.encounters||[]).some(en=>en.enemies.some(m=>m.summoned?.cannonId===id&&!m.summoned.ended))))return toast("This cannon is already in a fight.");
 const hp=artilleristCannonHP(pc,cannon),max=5*(artilleristCannonOwner(pc)?.level||1);
 choice.e.enemies.push({id:uid("summoned"),name:"Eldritch Cannon ("+cannon.type+")",stat:"",statEdition:edOf(pc),cr:0,xp:0,ac:18,hp,max,init:"",cond:"",boss:false,
  summoned:{castId:uid("cannon"),cannonId:id,ownerId:choice.owner.id,pcId:pc.id,spell:"Eldritch Cannon",edition:edOf(pc),slot:0,concentration:null,endRound:(+choice.e.round||1)+600,ended:false}});
 Store.save(choice.c);actClose();rerenderEnc(choice.c,choice.e);toast("Eldritch Cannon added to "+choice.e.name+".");
}

/* Reanimator's Reanimated Companion (Rise of the Hollow Wizard, p. 15). Hooks in 13b: SUB_COMPANIONS.reanimated, companionRulesStats, companionSummon,
   companionRoll, the companion card, long rest and owner death. The chosen Strange Modifications are c.choices["Strange Modifications"]. */
const REANIMATOR_MODS={
 "Arcane Conduit":{lv:5,text:"Arcane Conduit: you can cast spells as though in the companion’s space (using your own senses). Once per turn, when you cast an Artificer Evocation or Necromancy spell that deals damage while the companion is within 120 feet, add your Intelligence modifier to one damage roll."},
 Ferocity:{lv:5,text:"Ferocity: Dreadful Swipe uses a d6."},
 Bloated:{lv:9,text:"Bloated: Large. A Large or smaller creature hit by Dreadful Swipe is pushed up to 10 feet away. Add your Intelligence modifier to Death Burst damage."},
 Gaunt:{lv:9,text:"Gaunt: Speed 45 ft. and a Climb Speed equal to it, even along ceilings without a check. A creature of your choice that starts its turn within a 10-foot emanation of the companion makes a Wisdom save against your spell save DC or is Frightened until the start of its next turn."},
 Moist:{lv:9,text:"Moist: Swim Speed equal to its Speed; moves through a space as narrow as 1 inch at no extra cost. When an attack roll from a creature within 10 feet hits it, the attacker takes Acid damage equal to your Intelligence modifier."}
};
function reanimatorModCount(c){const l=reanimatorLevel(c);return l>=15?3:l>=9?2:l>=5?1:0;}
function reanimatorModOptions(c){const l=reanimatorLevel(c);return Object.entries(REANIMATOR_MODS).filter(([,m])=>l>=m.lv).map(([n])=>n);}
function reanimatorMods(c){const ok=reanimatorModOptions(c);return [...new Set(choiceOf(c,"Strange Modifications"))].filter(n=>ok.includes(n)).slice(0,reanimatorModCount(c));}
function reanimatorBurstDice(c){return reanimatorLevel(c)>=9?"4d4":"2d4";}
function reanimatedStats(c){
 const l=reanimatorLevel(c),i=c.mods.int,p=c.prof,mods=reanimatorMods(c),has=n=>mods.includes(n);
 const base=has("Gaunt")?45:30,speed=base+" ft"+(has("Gaunt")?"; climb 45 ft":"")+(has("Moist")?"; swim "+base+" ft":"");
 const notes=["Medium Undead (Large if Bloated), Neutral. Resistant to Necrotic and Poison; immune to Lightning, Charmed, Exhaustion and Poisoned. Blindsight 60 ft., passive Perception 10. Understands the languages you know. Saves: STR +0, DEX +0, CON +3, INT −3, WIS +0, CHA −2.",
  "Acts on your turn; it takes only the Dodge action unless you command it with a Bonus Action.",
  "Death Burst: when it dies, creatures in a 10-foot emanation make a Dexterity save against your spell save DC (DC "+(8+p+i)+"), taking "+reanimatorBurstDice(c)+(has("Bloated")?sgn(i):"")+" Necrotic damage on a failure, half on a success."+(l>=9?" Its Necrotic damage ignores resistance.":""),
  "Lightning Absorption: when it takes Lightning damage, it regains HP equal to the damage dealt.",
  "Dreadful Swipe: a hit also stops the target from taking Opportunity Attacks until the start of its next turn."].concat(mods.map(n=>REANIMATOR_MODS[n].text));
 return {name:"Reanimated Companion",hp:5+5*l,ac:10+i,hd:l+"d8",speed,size:has("Bloated")?"Large":"Medium",scores:[11,10,16,4,10,6],hit:p+i,damage:(has("Ferocity")?"1d6":"1d4")+sgn(i),type:"necrotic",attacks:1,notes};
}
function reanimatedPayOptions(c,slotOptions){
 const r=pcResources(c).find(x=>x.key==="reanimatedFree");
 return (r&&resLeft(c,r)>0?'<option value="free">Free (once per Long Rest)</option>':"")+slotOptions;
}
function reanimatedPay(c,pay){
 c.used=c.used||{};
 if(pay==="free"){
  const r=pcResources(c).find(x=>x.key==="reanimatedFree");
  if(!r||resLeft(c,r)<1)return "The free creation is spent; choose a spell slot.";
  c.used.reanimatedFree=(+c.used.reanimatedFree||0)+1;return "";
 }
 const slot=companionSlots(c).find(r=>r.key===pay);if(!slot)return "Choose the free creation or an available spell slot.";
 c.used[slot.key]=(+c.used[slot.key]||0)+1;return "";
}
function reanimatedActionsHTML(c,btn){return (reanimatorLevel(c)>=15?btn("transfer","Life Transfer"):"")+btn("burst","Death Burst");}
function reanimatedRoll(c,kind){
 const s=companionState(c,"reanimated");if(!s)return "No Reanimated Companion.";
 const i=c.mods.int,bloated=reanimatorMods(c).includes("Bloated"),dc=8+c.prof+i;
 if(kind==="transfer"){
  if(reanimatorLevel(c)<15||s.current<1)return "Life Transfer needs a living companion.";
  const gain=healSelf(c,s.current);companionSetHP(c,"reanimated",0);
  return "Life Transfer: you regain "+gain+" HP. The companion drops to 0 HP and dies; roll its Death Burst.";
 }
 return area("Death Burst",reanimatorBurstDice(c)+(bloated?sgn(i):""),"dex",dc,"necrotic","The companion has died. Creatures of any side in the 10-foot emanation save; half damage on a success."+(reanimatorLevel(c)>=9?" This damage ignores resistance.":""),{chooseTargets:true,includeSelf:true});
}

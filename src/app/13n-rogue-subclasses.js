/* Rogue subclass features added after the 2026-12-17 Rogue QA pass (Alex: "Fix all").
   Scout, Swashbuckler, Inquisitive, Mastermind, Phantom, Thief, Assassin, Arcane Trickster and the extra-book subclasses.
   13b calls rogueSubResources / rogueSubAbilities from pcResources / pcAbilities. The card text is the feature's own book text
   (featDesc), so the sheet and the Features & Traits list always agree. Numeric parts: rogueSpeedBonus, rogueInitBonus,
   rogueInitAdvantage, rogueInsightFloor, rogueSkillGrants, rogueToolGrants (called from 13a, 13c and 12). */
function rogueSubLv(c,sub){
 if(c.death?.dead)return 0;
 return characterSubclassLevel(c,"Rogue",sub)||0;
}
function rogueSneakDice(c){return Math.max(clsLv(c,"Rogue")?1:0,Math.ceil(clsLv(c,"Rogue")/2));}
function rogueFeatText(c,name){
 const f=(c.feats||[]).find(x=>x.f===name);
 try{return f?featDesc(f.f,c,f):"";}catch(e){return "";}
}
/* cards: [subclass, level, feature name, when, ed (omit = both)] */
const ROGUE_CARDS=[
 ["Swashbuckler",13,"Dashing Strikes","With Cunning Strike","2024"],
 ["Inquisitive",17,"Eye for Weakness","While Insightful Fighting applies"],
 ["Phantom",3,"Whispers of the Dead","After a short or long rest"],
 ["Phantom",9,"Tokens of the Departed","Soul trinkets"],
 ["Thief",9,"Supreme Sneak","With Cunning Strike","2024"],
 ["Thief",17,"Thief's Reflexes","First round of combat"],
 ["Cat Burglar",13,"Breaking and Entering","Attack on an obstructing object"],
 ["Dawn Blade",3,"Dawn Strike","On a Sneak Attack"],
 ["Dawn Blade",9,"Bolstering Light","When Radiant damage drops a creature"],
 ["Sapper",3,"Sculpt Terrain","When you throw a bomb"],
 ["Sapper",9,"Breach Defenses","Against structures and objects"],
 ["Smuggler",3,"Smuggler-s Legerdemain","Wizard cantrips"],
 ["Soulspy",13,"Touching the Soul","With the Divine Symbol"],
 ["Underfoot",13,"Death From Below","After moving underground"],
 ["Underfoot",17,"Vicious","On a Death From Below hit"],
 ["Eldritch Trickster",3,"Sleight of Mage Hand","With Mage Hand"],
 ["Eldritch Trickster",9,"Arcane Ambuscade","Set an ambush"],
 ["Eldritch Trickster",13,"Magical Misdirection","With Mage Hand"],
 ["Scion of the Three",9,"Strike Fear","With Cunning Strike"],
 ["Scion of the Three",13,"Aura of Malevolence","When Bloodthirst teleports you"]
];
/* cards with a counter: [subclass, level, name, when, key, max(c,m,prof,ed), recharge, ed] */
const ROGUE_RES=[
 ["Inquisitive",13,"Unerring Eye","Action",    "rogueUnerring",(c,m)=>Math.max(1,m.wis),"long"],
 ["Phantom",3,"Wails from the Grave","After a Sneak Attack",     "roguePhantomWails",(c,m,p,ed)=>ed==="2024"?Math.max(1,m.dex):p,"long"],
 ["Phantom",13,"Ghost Walk","Bonus action",      "rogueGhostWalk",()=>1,"long"],
 ["Phantom",9,"Voice of Death (uses)","",        "rogueVoiceOfDeath",()=>1,"short","2024"],
 ["Cat Burglar",17,"Master Burglar","Bonus action",   "rogueMasterBurglar",()=>1,"long"],
 ["Sapper",17,"All Clear","Action",              "rogueAllClear",()=>1,"short"],
 ["Soulspy",9,"Sacred Stealth","With the Divine Symbol","rogueSacredStealth",(c,m)=>Math.max(1,m.wis),"short"],
 ["Scion of the Three",3,"Bloodthirst","Reaction","rogueBloodthirst",(c,m)=>Math.max(1,m.int),"long"],
 ["Eldritch Trickster",17,"Eldritch Grift","Reaction to a spell","rogueGrift",()=>1,"long"]
];
function rogueSubResources(c,add,m,ed,prof){
 for(const [sub,lv,name,,key,max,rc,only] of ROGUE_RES){
  if(only&&only!==ed)continue;
  if(key==="rogueUndermine"||key==="rogueVoiceOfDeath")continue;
  if(rogueSubLv(c,sub)>=lv){
   const n=max(c,m,prof,ed);
   add(key,name,n,rc);
  }
 }
 if(rogueSubLv(c,"Phantom")>=9&&ed==="2024")add("rogueVoiceOfDeath","Voice of Death",1,"short");
}
function rogueSubAbilities(c,add,ed){
 const sd=rogueSneakDice(c),prof=c.prof,m=c.mods;
 for(const [sub,lv,name,when,only] of ROGUE_CARDS){
  if(only&&only!==ed)continue;
  if(rogueSubLv(c,sub)<lv)continue;
  const text=rogueFeatText(c,name);
  if(text)add(name,when,text,null,sub);
 }
 for(const [sub,lv,name,when,key,,,only] of ROGUE_RES){
  if(only&&only!==ed)continue;
  if(key==="rogueUndermine"||key==="rogueVoiceOfDeath")continue;
  if(rogueSubLv(c,sub)<lv)continue;
  const text=rogueFeatText(c,name);
  if(text)add(name,when,text,key,sub);
 }
 const un=rogueSubLv(c,"Underfoot");
 if(un>=9)add("Undermine","Action","Large or smaller creature within 5 feet: Dexterity save, DC "+(8+prof+m.dex)+", or it falls Prone. On a failure you can make a weapon attack against it as a Bonus Action.",null,"Underfoot");
 if(rogueSubLv(c,"Phantom")>=9&&ed==="2024"){/* Voice of Death card: its counter name matches */
  const t=rogueFeatText(c,"Voice of Death");if(t)add("Voice of Death","No slot",t,"rogueVoiceOfDeath","Phantom");
 }
 if(rogueSubLv(c,"Sapper")>=3)add("Alchemical Bomb","Action or Bonus action","Throw a bomb at a point within 30 feet: Dexterity save, DC "+(8+prof+m.int)+", for "+sapperBombDice(c)+" fire damage, half on a success.",null,"Sapper");
 if(rogueSubLv(c,"Soulspy")>=3)add("Divine Symbol","Action","Ranged spell attack (+"+(prof+m.wis)+") at a creature within 30 feet for "+soulspyDice(c)+" Radiant or Necrotic damage.",null,"Soulspy");
 if(rogueSubLv(c,"Phantom")>=3)add("Wails from the Grave (damage)","After a Sneak Attack","Necrotic damage to a second creature within 30 feet of the first: half your Sneak Attack dice, rounded up ("+Math.ceil(sd/2)+"d6).",null,"Phantom");
 if(rogueSubLv(c,"Inquisitive")>=17)add("Eye for Weakness (damage)","Against your Insightful Fighting target","Extra 3d6 Sneak Attack damage.",null,"Inquisitive");
}
function sapperBombDice(c){const l=clsLv(c,"Rogue");return (l>=17?4:l>=11?3:l>=5?2:1)+"d6";}
function soulspyDice(c){const l=clsLv(c,"Rogue");return (l>=17?4:l>=11?3:l>=5?2:1)+"d8";}
/* Cards that carry a counter or a computed DC are made here; keep the automatic subclass-feature card from doubling them. */
["Wails from the Grave","Ghost Walk","Unerring Eye","Voice of Death","Master Burglar","All Clear","Sacred Stealth","Bloodthirst","Eldritch Grift","Undermine","Divine Symbol"].forEach(n=>DEDICATED_SUBCLASS_ACTIONS.add(n));
/* ---- numbers ---- */
function rogueInitBonus(c){
 return rogueSubLv(c,"Swashbuckler")>=3?c.mods?.cha||0:0;
}
function rogueInitAdvantage(c,S){
 if(rogueSubLv(c,"Scout")>=13)S.adv.push("Ambush Master");
 if(rogueSubLv(c,"Smuggler")>=17)S.adv.push("Slippery as an Eel");
}
function rogueInsightFloor(c,kind,skill,raw){
 if(kind==="check"&&skill==="Insight"&&rogueSubLv(c,"Inquisitive")>=3)return Math.max(8,raw);
 return raw;
}
function rogueSkillGrants(c){
 if(rogueSubLv(c,"Scout")<3)return;
 for(const n of ["Nature","Survival"]){
  const s=(c.skills||[]).find(x=>x.s===n);
  if(!s)continue;
  if(!s.p){s.p=true;s.scoutGranted=true;}
  if(!s.x){s.x=true;s.scoutExpert=true;}
 }
}
function rogueSkillReset(c){
 for(const s of c.skills||[]){
  if(s.scoutGranted){s.p=false;s.x=false;delete s.scoutGranted;delete s.scoutExpert;}
  else if(s.scoutExpert){s.x=false;delete s.scoutExpert;}
 }
}
function rogueToolGrants(c,tools){
 const add=t=>{if(!tools.some(x=>x.toLowerCase().startsWith(t.toLowerCase())))tools.push(t);};
 if(CHOICES["Thieves' Tools Expertise"].n(c)&&choiceOf(c,"Thieves' Tools Expertise")[0]==="Thieves' tools")add("Thieves' tools — Expertise (double proficiency)");
 if(rogueSubLv(c,"Assassin")>=3){add("Disguise kit (Assassin)");add("Poisoner's kit (Assassin)");}
 if(rogueSubLv(c,"Mastermind")>=3){add("Disguise kit (Mastermind)");add("Forgery kit (Mastermind)");}
 if(rogueSubLv(c,"Sapper")>=3)["Alchemist's supplies","Carpenter's tools","Mason's tools","Tinker's tools"].forEach(t=>add(t+" (Sapper)"));
}
function rogueLangGrants(c,langs){
 if(clsLv(c,"Rogue")>=1&&!langs.includes("Thieves' Cant"))langs.push("Thieves' Cant");
}
Object.assign(ACT,{
 "Sneak Attack":{kind:"instant",noCost:true,use:c=>roll("Sneak Attack",rogueSneakDice(c)+"d6","damage","Add to one hit this turn (the weapon's damage type).")},
 "Wails from the Grave":{kind:"instant",use:c=>roll("Wails from the Grave",Math.ceil(rogueSneakDice(c)/2)+"d6","damage","Necrotic damage to a second creature within 30 feet of the one you Sneak Attacked."+(rogueSubLv(c,"Phantom")>=17?" With Death's Friend it can hit both creatures.":""))},
 "Eye for Weakness (damage)":{kind:"instant",noCost:true,use:()=>roll("Eye for Weakness","3d6","damage","Extra Sneak Attack damage against your Insightful Fighting target.")},
 "Wails from the Grave (damage)":{kind:"instant",noCost:true,use:c=>roll("Wails from the Grave",Math.ceil(rogueSneakDice(c)/2)+"d6","damage","Necrotic damage to the second creature. Does not spend a use.")},
 "Ghost Walk":{kind:"instant",use:()=>"Ghost Walk: you are spectral for up to 10 minutes. Fly 10 feet with hover, attacks against you have disadvantage, and you can move through creatures and objects."},
 "Unerring Eye":{kind:"instant",use:()=>"Unerring Eye: you sense illusions, transformed shapechangers and other sense-deceiving magic within 30 feet. You don't learn its true nature."},
 "Voice of Death":{kind:"instant",use:()=>"Voice of Death: Speak with Dead cast with no components or slot, using Dexterity."},
 "Master Burglar":{kind:"instant",use:c=>"Master Burglar: up to "+c.prof+" visible creatures within 30 feet share the benefit for 1 hour."},
 "All Clear":{kind:"instant",use:()=>"All Clear: a 50-foot-square area is safe for travel for 1 minute. Traps in it don't trigger and difficult terrain doesn't slow you or your chosen creatures."},
 "Sacred Stealth":{kind:"instant",use:()=>"Sacred Stealth: apply Sneak Attack to your Divine Symbol attack. Roll the Sneak Attack from the Abilities list."},
 "Bloodthirst":{kind:"instant",use:()=>"Bloodthirst: teleport to a free space within 5 feet of the Bloodied enemy, then make one melee attack."},
 "Eldritch Grift":{kind:"instant",use:()=>"Eldritch Grift: you steal the spell and can cast it with the level it was cast at. Handle the details at the table."},
 "Radiant Beam":{kind:"instant",noCost:true,use:c=>roll("Radiant Beam",(clsLv(c,"Rogue")>=10?"2d6":"1d6"),"damage","Radiant damage on a hit with the ranged attack.")},
 "Dawn Flare":{kind:"instant",noCost:true,use:c=>"Dawn Flare: Constitution save DC "+(8+c.prof+c.mods.wis)+". On a failure: "+rollDice("10d6").text+" Radiant damage, and no healing until your next turn starts."},
 "Sudden Illumination":{kind:"instant",noCost:true,use:c=>"Sudden Illumination: Constitution save DC "+(8+c.prof+c.mods.wis)+" or Blinded until the end of its next turn."},
 "Alchemical Bomb":{kind:"instant",noCost:true,use:c=>roll("Alchemical Bomb",sapperBombDice(c),"damage","Dexterity save DC "+(8+c.prof+c.mods.int)+", half on a success.")},
 "Divine Symbol":{kind:"instant",noCost:true,use:c=>roll("Divine Symbol",soulspyDice(c),"damage","Radiant or Necrotic damage on a hit. Spell attack +"+(c.prof+c.mods.wis)+".")},
 "Undermine":{kind:"instant",noCost:true,use:c=>"Undermine: Dexterity save DC "+(8+c.prof+c.mods.dex)+" or Prone. On a failure, make a weapon attack as a Bonus Action."},
 "Panache":{kind:"instant",noCost:true,use:c=>edOf(c)==="2014"?"Panache: contest your Persuasion check against the creature's Insight. If you win, it is charmed, or if it is in combat it has disadvantage on attacks against others.":"Panache: pick Goad (1d6) or Awe (3d6) as a Cunning Strike option."},
 "Skirmisher":{kind:"instant",noCost:true,use:c=>"Skirmisher: move up to "+Math.floor((c.speed||30)/2)+" feet without provoking opportunity attacks."},
 "Eye for Detail":{kind:"instant",noCost:true,use:()=>"Eye for Detail: make a Wisdom (Perception) check to spot a hidden creature or object, or an Intelligence (Investigation) check to uncover clues."},
 "Insightful Fighting":{kind:"instant",noCost:true,use:()=>"Insightful Fighting: contest your Insight against the creature's Deception. If you win, you can Sneak Attack it without advantage for 1 minute."},
 "Master of Tactics":{kind:"instant",noCost:true,use:()=>"Master of Tactics: Help action as a bonus action, from up to 30 feet away."},
 "Misdirection":{kind:"instant",noCost:true,use:()=>"Misdirection: the attack hits the creature within 5 feet of you instead."},
 "Sudden Strike":{kind:"instant",noCost:true,use:()=>"Sudden Strike: one extra attack as a bonus action. It can use Sneak Attack, but not on the same target twice in a turn."},
 "Elegant Maneuver":{kind:"instant",noCost:true,use:()=>"Elegant Maneuver: advantage on your next Dexterity (Acrobatics) or Strength (Athletics) check this turn."},
 "Mage Hand Legerdemain":{kind:"instant",noCost:true,use:()=>"Mage Hand Legerdemain: make the hand invisible. It can stow or retrieve an object, pick a pocket, or use thieves' tools."}
});
/* Arcane Trickster: all but a few known spells must be Enchantment or Illusion (one free pick at 3, then one more at 8, 14 and 20).
   Returns a warning for the spell picker, never blocks (the picker's "added anyway" convention). */
function rogueATOffSchoolWarning(c,s,ed){
 if(!s||s.l<1||rogueSubLv(c,"Arcane Trickster")<3)return "";
 if(["Enchantment","Illusion"].includes(s.s))return "";
 if(pcCastClasses(c).some(k=>!k.third))return ""; /* another caster class could own the spell; its count would be mixed with ours */
 const lv=clsLv(c,"Rogue"),allowed=1+[8,14,20].filter(x=>lv>=x).length;
 const list=(typeof dmData==="function"?dmData("spellData")?.[ed]:null)||[];
 const school=n=>list.find(x=>x.n===n)?.s;
 const used=(c.prepared||[]).filter(p=>p.l>=1&&!p.src&&p.n!==s.n&&!["Enchantment","Illusion"].includes(school(p.n))).length;
 return used+1>allowed?s.n+" is "+(s.s||"another school")+": an Arcane Trickster may learn only "+allowed+" leveled spell"+(allowed>1?"s":"")+" outside Enchantment and Illusion at level "+lv+".":"";
}
/* 2014 Rogue Expertise: one of the two picks can be Thieves' Tools instead of a skill (the 2024 Expertise has no tool option). */
CHOICES["Thieves' Tools Expertise"]={label:"Expertise in Thieves' tools (instead of one skill)",n:c=>edOf(c)==="2014"&&clsLv(c,"Rogue")>=1?1:0,opts:()=>opt3(["Thieves' tools"])};

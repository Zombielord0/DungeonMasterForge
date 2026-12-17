/* Monk features added after the 2026-12-17 Monk QA: core Monk buttons (2014 and 2024) and subclass features.
   13b calls monkCoreAbilities from pcAbilities; subclass features join the Abilities list through SUB_ABL (07a) and ACT.
   Costs follow the ACT rules: an ability whose `res` is "ki" spends S.cost (default 1) when used. */
const MONK_ALL_DMG=["acid","bludgeoning","cold","fire","lightning","necrotic","piercing","poison","psychic","radiant","slashing","thunder"];
const monkSubLv=(c,name)=>characterSubclassLevel(c,"Monk",name);
function monkCoreAbilities(c,add,ed){
 const L=clsLv(c,"Monk"); if(L<1)return;
 if(ed==="2014"){
  if(L>=7)add("Stillness of Mind","Action","End one effect on yourself that is causing you to be charmed or frightened.",null,"Monk");
  if(L>=14)add("Diamond Soul: reroll","On a failed save","Spend 1 ki to reroll a saving throw you failed and use the new roll.","ki","Monk");
  if(L>=18){
   add("Empty Body","Action","Spend 4 ki: for 1 minute you are invisible and have resistance to all damage except force.","ki","Monk");
   add("Empty Body: Astral Projection","Action","Spend 8 ki to cast Astral Projection without material components. It targets only you.","ki","Monk");
  }
  if(L>=20)add("Perfect Self","On initiative","If you roll initiative with no ki points left, you regain 4 ki points.",null,"Monk");
 }else{
  if(L>=10)add("Self-Restoration","End of each of your turns","Remove one of these conditions from yourself: Charmed, Frightened or Poisoned. Going without food or drink no longer gives you exhaustion.",null,"Monk");
  if(characterSubclassLevel(c,"Monk","Warrior of Mystic Brews")>=6){
   add("Mystic Brew: Cinnamon Dragon","Magic action","After drinking the Cinnamon Dragon brew: exhale flames in a 30 ft cone.",null,"Monk");
   add("Mystic Brew: Refreshing Dip","When you regain hit points","After drinking the Refreshing Dip brew: spend a die from your pool for extra healing.",null,"Monk");
  }
  if(L>=14)add("Disciplined Survivor: reroll","On a failed save","Spend 1 Focus Point to reroll a saving throw you failed and use the new roll.","ki","Monk");
 }
}
function monkKiLeft(c){const r=pcResources(c).find(x=>x.key==="ki");return r?resLeft(c,r):0;}
Object.assign(ACT,{
 "Deflect Missiles":{kind:"instant",choices:[["reduce","Reduce the damage"],["throw","Catch it and throw it back · 1 ki"]],cost:(c,ch)=>ch==="throw"?1:0,
  use:(c,ch)=>{const r=rollDice("1d10"+sgn(c.mods.dex+clsLv(c,"Monk")));
   if(ch!=="throw")return "Deflect Missiles: "+r.text+". Reduce the ranged weapon attack's damage by "+r.total+" (to a minimum of 0); confirm your reaction.";
   const a=rollDice("1d20"+sgn(Math.max(c.mods.dex,c.mods.str)+c.prof)),d=rollDice("1d"+maDie(c)+sgn(c.mods.dex));
   return "Deflect Missiles: "+r.text+". If that reduced the damage to 0 you caught it. Throw it back (range 20/60 ft, you are proficient): attack "+a.text+"; "+d.text+" damage on a hit.";}},
 "Deflect Attacks":{kind:"instant",choices:[["reduce","Reduce the damage"],["redirect","Redirect it · 1 Focus Point"]],cost:(c,ch)=>ch==="redirect"?1:0,
  use:(c,ch)=>{const r=rollDice("1d10"+sgn(c.mods.dex+clsLv(c,"Monk")));
   if(ch!=="redirect")return "Deflect Attacks: "+r.text+". Reduce the attack's damage by "+r.total+" (to a minimum of 0); confirm your reaction"+(clsLv(c,"Monk")>=13?" (Deflect Energy: any damage type).":" (Bludgeoning, Piercing or Slashing only).");
   const d=rollDice("2d"+maDie(c)+sgn(c.mods.dex));
   return "Deflect Attacks: "+r.text+". If that reduced the damage to 0, redirect it at a creature you can see: within 5 feet for a melee attack, or within 60 feet and not behind Total Cover for a ranged one. Dexterity save DC "+(8+c.prof+c.mods.wis)+" or it takes "+d.text+" damage of the attack's type.";}},
 "Stillness of Mind":{kind:"instant",use:()=>"Stillness of Mind: one effect on you that is charming or frightening you ends."},
 "Diamond Soul: reroll":{kind:"instant",use:()=>"Diamond Soul: reroll the failed saving throw and use the new roll."},
 "Empty Body":{kind:"toggle",cost:4,fx:()=>({res:MONK_ALL_DMG.filter(t=>t!=="force"),notes:["Empty Body: invisible, 1 minute; resistance to all damage except force."]})},
 "Empty Body: Astral Projection":{kind:"instant",cost:8,use:()=>"Astral Projection cast on yourself alone, with no material components."},
 "Perfect Self":{kind:"instant",use:c=>monkKiLeft(c)>0?"Perfect Self: you still have ki points, so nothing is regained.":"Perfect Self: regained "+restoreResource(c,"ki",4)+" ki points."},
 "Self-Restoration":{kind:"instant",choices:[["charmed","Remove Charmed"],["frightened","Remove Frightened"],["poisoned","Remove Poisoned"]],use:(c,ch)=>{const had=condOn(c,ch);if(had)pcCondToggle(c,ch,false);return "Self-Restoration: "+cap1(ch)+(had?" removed from you.":" was not on you.");}},
 "Disciplined Survivor: reroll":{kind:"instant",use:()=>"Disciplined Survivor: reroll the failed saving throw and use the new roll."},
 "Fleet Step":{kind:"instant",use:()=>"Fleet Step: after you take a Bonus Action other than Step of the Wind, you can also use Step of the Wind as part of it."},
 "Tranquility":{kind:"toggle",fx:c=>({notes:["Tranquility: the Sanctuary spell is on you until your next long rest (save DC "+(8+c.prof+c.mods.wis)+"); it ends early as the spell normally does."]})}
});
Object.assign(SUB_ABL,{
 "Fleet Step":{when:"After a Bonus Action"},
 "Tranquility":{when:"After a long rest"}
});

/* ---------- Subclass features (2014 and 2024) ---------- */
const monkDC=c=>8+c.prof+c.mods.wis;
const monkDie=c=>"1d"+maDie(c);
const FOUR_EL_MAX=lv=>lv>=17?6:lv>=13?5:lv>=9?4:lv>=5?3:0;
function monkFourElChoices(c){
 const lv=monkSubLv(c,"Way of the Four Elements"),most=FOUR_EL_MAX(lv),out=[];
 for(const d of fourElementsKnown(c)){
  const base=d[2];
  out.push([d[0]+"|0",d[0]+" ("+base+" ki)"]);
  const scales=!!d[3]||d[0]==="Water Whip"||d[0]==="Fist of Unbroken Air"||d[0]==="Fangs of the Fire Snake";
  if(scales)for(let n=1;base+n<=most&&(d[0]!=="Fangs of the Fire Snake"||n<=1);n++)out.push([d[0]+"|"+n,d[0]+" +"+n+" ki ("+(base+n)+" ki)"]);
 }
 return out;
}
function monkFourElUse(c,ch){
 const [name,ns]=String(ch).split("|"),n=+ns||0,d=fourElementsKnown(c).find(x=>x[0]===name);
 if(!d)return "Choose a discipline you know.";
 const dc=monkDC(c);
 if(name==="Water Whip"||name==="Fist of Unbroken Air")
  return roll(name,(3+n)+"d10","damage","Bludgeoning; "+(name==="Water Whip"?"DEX":"STR")+" save DC "+dc+" for half. "+d[4]);
 if(name==="Fangs of the Fire Snake")return n?roll(name,"1d10","damage","Extra fire damage on a hit (1 extra ki spent). Unarmed reach +10 ft this turn, fire damage."):name+": "+d[4];
 if(d[3]){const base=d[3],lvl=n?" at +"+n+" spell level"+(n>1?"s":""):"";return name+": cast "+base+lvl+" without material components; spell save DC "+dc+".";}
 return name+": "+d[4];
}
Object.assign(ACT,{
 "Disciple of the Elements":{kind:"instant",choices:monkFourElChoices,
  cost:(c,ch)=>{const [name,ns]=String(ch).split("|"),d=fourElementsKnown(c).find(x=>x[0]===name);return d?d[2]+(+ns||0):0;},
  use:(c,ch)=>monkFourElUse(c,ch)},
 /* Drunken Master */
 "Drunken Technique":{kind:"toggle",noCost:true,fx:c=>({speed:[10,"Drunken Technique"],notes:["Drunken Technique: this turn's Flurry of Blows also gives you Disengage."]})},
 "Redirect Attack":{kind:"instant",cost:1,use:()=>"Redirect Attack: the missed melee attack hits another creature you can see within 5 feet of you instead."},
 "Drunkard's Luck":{kind:"instant",cost:2,use:()=>"Drunkard's Luck: cancel the disadvantage on this ability check, attack roll or saving throw."},
 "Intoxicated Frenzy":{kind:"instant",use:()=>"Intoxicated Frenzy: your Flurry of Blows can make up to five attacks, each at a different creature."},
 /* Kensei */
 "Agile Parry":{kind:"toggle",fx:()=>({ac:[2,"Agile Parry"],notes:["Agile Parry: +2 AC until your next turn starts while you hold a kensei weapon."]})},
 "Kensei's Shot":{kind:"toggle",fx:()=>({atk:[{f:"ranged",extra:"1d4",label:"Kensei's Shot +1d4"}]})},
 "One with the Blade":{kind:"instant",cost:1,use:c=>roll("One with the Blade",monkDie(c),"damage","Extra damage of the weapon's type, once per turn on a kensei weapon hit")},
 "Sharpen the Blade":{kind:"toggle",choices:[["1","1 ki (+1)"],["2","2 ki (+2)"],["3","3 ki (+3)"]],cost:(c,ch)=>+ch||1,
  fx:(c,ch)=>({atk:[{f:"weapon",hit:+ch||1,dmg:+ch||1,label:"Sharpen the Blade +"+(+ch||1)}]})},
 "Unerring Accuracy":{kind:"instant",use:()=>"Unerring Accuracy: reroll the missed attack roll with a monk weapon (once per turn)."},
 /* Astral Self */
 "Arms of the Astral Self":{kind:"instant",cost:1,use:c=>"Arms of the Astral Self: "+rollMsg("Force damage",'2d'+maDie(c),"to each chosen creature within 10 feet that fails a DC "+monkDC(c)+" Dexterity save")},
 "Visage of the Astral Self":{kind:"instant",cost:1,use:()=>"Visage of the Astral Self: darkvision 120 ft, advantage on Insight and Intimidation, and you can speak at 600 ft."},
 "Body of the Astral Self":{kind:"instant",use:c=>{const r=rollDice("1d10"+sgn(c.mods.wis));return "Body of the Astral Self (reaction): reduce the Acid, Cold, Fire, Force, Lightning or Thunder damage by "+Math.max(1,r.total)+" ("+r.text+").";}},
 "Awakened Astral Self":{kind:"toggle",cost:5,fx:()=>({ac:[2,"Awakened Astral Self"],notes:["Awakened Astral Self: arms, visage and body for 10 minutes; Extra Attack gives three attacks if each uses the arms."]})},
 /* Shadow */
 "Shadow Arts":{kind:"instant",choices:c=>edOf(c)==="2024"?[["darkness","Darkness (1 Focus Point)"]]:[["darkness","Darkness (2 ki)"],["darkvision","Darkvision (2 ki)"],["pass","Pass without Trace (2 ki)"],["silence","Silence (2 ki)"]],
  cost:c=>edOf(c)==="2024"?1:2,
  use:(c,ch)=>edOf(c)==="2024"?"Shadow Arts: Darkness cast without components; you see inside it, and you can move it 60 ft at the start of each of your turns.":"Shadow Arts: "+cap1(ch==="pass"?"pass without trace":ch)+" cast without material components."},
 "Shadow Step":{kind:"instant",use:c=>"Shadow Step: teleport up to 60 ft to a visible empty space in dim light or darkness. Your next melee attack this turn has advantage."},
 "Opportunist":{kind:"instant",use:()=>"Opportunist (reaction): make a melee attack against the creature that was just hit by someone else within 5 feet of you."},
 "Cloak of Shadows":{kind:"toggle",block:c=>edOf(c)==="2024"&&!monkCanPay(c,"ki",3)?"Cloak of Shadows needs 3 Focus Points.":"",start:c=>{if(edOf(c)==="2024")monkPay(c,"ki",3);return "Cloak of Shadows active"+(edOf(c)==="2024"?" (3 Focus Points spent).":".");},fx:c=>({notes:["Cloak of Shadows: invisible while in dim light or darkness"+(edOf(c)==="2024"?" (up to 1 minute; your Flurry of Blows costs no Focus Points)":"")+"."]})},
 /* Long Death */
 "Touch of Death":{kind:"instant",use:c=>{const n=Math.max(1,clsLv(c,"Monk")+c.mods.wis);return giveTemp(c,n)?"Touch of Death: you gain "+n+" temporary hit points.":"Touch of Death: you keep your existing temporary hit points ("+c.hpTemp+")."}},
 "Hour of Reaping":{kind:"instant",use:c=>"Hour of Reaping: creatures within 30 feet that can see you make a Wisdom save, DC "+monkDC(c)+", or are frightened until the end of your next turn."},
 "Touch of the Long Death":{kind:"instant",choices:[...Array(10)].map((_,i)=>[String(i+1),(i+1)+" ki ("+(i+1)*2+"d10)"]),cost:(c,ch)=>+ch||1,
  use:(c,ch)=>roll("Touch of the Long Death",(2*(+ch||1))+"d10","damage","Necrotic; Constitution save DC "+monkDC(c)+" for half")},
 /* Mercy */
 "Hand of Ultimate Mercy":{kind:"instant",
  block:c=>monkCanPay(c,"ki",5)?"":"Hand of Ultimate Mercy needs 5 "+(edOf(c)==="2024"?"Focus":"ki")+" points.",
  use:c=>{monkPay(c,"ki",5);return roll("Hand of Ultimate Mercy","4d10"+sgn(c.mods.wis),"heal","The creature returns to life with that many hit points (5 points spent). It returns without Blinded, Deafened, Paralyzed, Poisoned or Stunned.");}},
 "Hand of Harm":{kind:"instant",use:c=>roll("Hand of Harm",monkDie(c)+sgn(c.mods.wis),"damage","Necrotic damage"+(monkSubLv(c,edOf(c)==="2024"?"Warrior of Mercy":"Way of Mercy")>=6?"; Physician's Touch: the target is also Poisoned until the end of your next turn":""))},
 "Hand of Healing":{kind:"instant",use:c=>roll("Hand of Healing",monkDie(c)+sgn(c.mods.wis),"heal","Hit points restored"+(monkSubLv(c,edOf(c)==="2024"?"Warrior of Mercy":"Way of Mercy")>=6?"; Physician's Touch: also ends one disease"+" or Blinded, Deafened, Paralyzed, Poisoned or Stunned":""))}
});
Object.assign(SUB_ABL,{
 "Drunken Technique":{when:"With Flurry of Blows"},"Redirect Attack":{when:"Reaction",uses:"ki"},"Drunkard's Luck":{when:"On disadvantage",uses:"ki"},"Intoxicated Frenzy":{when:"With Flurry of Blows"},
 "Agile Parry":{when:"After an unarmed strike"},"Kensei's Shot":{when:"Bonus action"},"One with the Blade":{when:"On hit",uses:"ki"},"Sharpen the Blade":{when:"Bonus action",uses:"ki"},"Unerring Accuracy":{when:"On a miss"},
 "Arms of the Astral Self":{when:"Bonus action",uses:"ki"},"Visage of the Astral Self":{when:"Bonus action",uses:"ki"},"Body of the Astral Self":{when:"Reaction"},"Awakened Astral Self":{when:"Bonus action",uses:"ki"},
 "Touch of Death":{when:"When you drop a creature to 0 HP"},"Hour of Reaping":{when:"Action"},"Touch of the Long Death":{when:"Action",uses:"ki"}
});

/* ---------- Warrior of the Mystic Arts (2024 Unearthed Arcana) ---------- */
const MYSTIC_RECOVER=[[1,2,6],[2,3,7],[3,5,13],[4,6,19]]; /* slot level, Focus Point cost, min Monk level */
function mysticSlot(c,n){return pcResources(c).find(r=>r.key==="slot"+n);}
Object.assign(ACT,{
 "Mystic Focus":{kind:"instant",
  choices:c=>{const L=clsLv(c,"Monk"),out=[];
   for(let n=1;n<=4;n++){const r=mysticSlot(c,n);if(r&&resLeft(c,r)>0)out.push(["to"+n,"Expend a level "+n+" slot: regain "+n+" Focus Points (no action)"]);}
   for(const [n,fp,min] of MYSTIC_RECOVER){const r=mysticSlot(c,n);if(r&&L>=min&&(+c.used["slot"+n]||0)>0&&monkCanPay(c,"ki",fp))out.push(["from"+n,"Recover a level "+n+" slot for "+fp+" Focus Points (Short Rest or Uncanny Metabolism)"]);}
   return out;},
  noCost:true,
  use:(c,ch)=>{const n=+ch.slice(-1);c.used=c.used||{};
   if(ch.startsWith("to")){c.used["slot"+n]=(+c.used["slot"+n]||0)+1;const left=monkKiLeft(c);return "Mystic Focus: a level "+n+" slot spent, "+restoreResource(c,"ki",left+n)+" Focus Points regained.";}
   const row=MYSTIC_RECOVER.find(x=>x[0]===n);monkPay(c,"ki",row[1]);c.used["slot"+n]=Math.max(0,(+c.used["slot"+n]||0)-1);
   return "Mystic Focus: "+row[1]+" Focus Points spent, one level "+n+" spell slot recovered.";}},
 "Mystic Fighting Style":{kind:"instant",use:()=>"Mystic Fighting Style: when you take the Attack action, replace one Unarmed Strike with a casting of one of your Sorcerer cantrips that has a casting time of an action."},
 "Focused Strike":{kind:"instant",use:()=>"Focused Strike: when you use Stunning Strike, hit or miss, the target has Disadvantage on saving throws against your spells until the start of your next turn."},
 "Improved Mystic Fighting Style":{kind:"instant",use:()=>"Improved Mystic Fighting Style: when you use Flurry of Blows, replace two Unarmed Strikes with a casting of a level 1 or 2 Sorcerer spell with a casting time of an action, cast as part of the same Bonus Action."}
});
Object.assign(SUB_ABL,{
 "Mystic Focus":{when:"No action / Short Rest"},"Mystic Fighting Style":{when:"With the Attack action"},"Focused Strike":{when:"With Stunning Strike"},"Improved Mystic Fighting Style":{when:"With Flurry of Blows"}
});

/* ---------- Tal'Dorei and Tome of Heroes ways (2014) ---------- */
const kiNote=(name,text)=>({kind:"instant",use:()=>name+": "+text});
const kiCost=(n,name,text)=>({kind:"instant",cost:n,use:()=>name+": "+text});
Object.assign(ACT,{
 /* Concordant Motion */
 "Cooperative Ki":{kind:"instant",choices:[["flurry","Flurry of Blows: empower up to two allies (spend the Flurry ki on Ki / Monk's Focus)"],["dodge","Extra ki: with Patient Defense an ally Dodges (1 ki)"],["move","Extra ki: with Step of the Wind an ally moves (1 ki)"]],cost:(c,ch)=>ch==="flurry"?0:1,
  use:(c,ch)=>ch==="flurry"?"Cooperative Ki: up to two visible allies within 30 ft instead of your two strikes: their next hit before your next turn adds "+rollMsg("damage","1d"+maDie(c)+sgn(c.mods.wis),"in its damage type")
   :ch==="dodge"?"Cooperative Ki: Patient Defense; one visible ally within 30 ft can use its Reaction to Dodge.":"Cooperative Ki: Step of the Wind; one visible ally within 30 ft can use its Reaction to move half its speed without Opportunity Attacks."},
 "Deflect Strike":{kind:"instant",cost:2,use:c=>{const r=rollDice("1d10"+sgn(c.mods.dex+clsLv(c,"Monk")));return "Deflect Strike (reaction): move up to half your speed toward the ally. If you end within 5 ft, reduce the damage by "+r.total+" ("+r.text+"); at 0 you may make an Unarmed Strike against the attacker.";}},
 "Coordinated Maneuvers":kiNote("Coordinated Maneuvers","support up to "+"your proficiency bonus allies with Patient Defense or Step of the Wind (1 extra ki each); shared Flurry of Blows attacks are part of the same Bonus Action."),
 "Concordant Mind":{kind:"instant",cost:5,use:()=>"Concordant Mind: each chosen ally within 30 ft gets all three Cooperative Ki benefits and can both move and Dodge with one Reaction. Once per long rest."},
 /* Dragon (Tome of Heroes) */
 "Draconic Onslaught":{kind:"instant",use:()=>roll("Draconic Onslaught","2d6","damage","Damage of your dragon affinity's type, on a hit after Step of the Wind")},
 "Take Flight":{kind:"instant",cost:1,use:()=>"Take Flight: while you Dash, you fly at your walking speed until your turn ends. A creature hitting you with an Opportunity Attack while you fly takes 2d6 damage of your affinity's type."},
 "Conquering Wyrm":{kind:"instant",cost:2,use:()=>roll("Conquering Wyrm","4d6","damage","Damage of your affinity's type, on each hit of your Unarmed Strike against creatures within 5 ft of your final position. Cannot share a round with Draconic Onslaught.")},
 "Scales of the Wyrm":{kind:"toggle",cost:4,start:c=>{giveTemp(c,clsLv(c,"Monk"));return "Scales of the Wyrm active (4 ki): +2 AC, "+clsLv(c,"Monk")+" temporary HP, immune to Frightened for 10 minutes. You can then use a Reaction to negate damage of your affinity's type.";},fx:()=>({ac:[2,"Scales of the Wyrm"]})},
 /* Humble Elephant */
 "Slow to Anger":{kind:"instant",choices:[["half","Halve the damage from a hit"],["prone","Knock a missing attacker prone (STR save)"],["half+","Halve the damage, plus Martial Arts die (1 ki)"],["prone+","Knock prone, plus Martial Arts die (1 ki)"]],cost:(c,ch)=>ch.endsWith("+")?1:0,
  use:(c,ch)=>"Slow to Anger (reaction, while using Patient Defense): "+(ch.startsWith("half")?"halve the damage from that hit.":"the attacker makes a Strength save, DC "+monkDC(c)+", or is knocked prone.")+(ch.endsWith("+")?" "+rollMsg("Extra damage","1d"+maDie(c)+sgn(c.mods.wis),"on your first melee weapon hit before your next turn ends"+(monkSubLv(c,"Way of the Humble Elephant")>=11?" (and every later melee weapon hit: Decisive in Wrath)":"")):"")},
 "Unyielding Step":kiCost(1,"Unyielding Step","ignore difficult terrain for 1 minute or until Incapacitated (speed at least 15 ft). A grappler must move along or the grapple breaks; a Restrained condition breaks unless the restraint can move with you."),
 "Decisive in Wrath":kiNote("Decisive in Wrath","paying the 1 ki for Slow to Anger adds its extra damage to every melee weapon hit before your next turn ends."),
 "Thick Hide":{kind:"toggle",cost:5,fx:()=>({res:["bludgeoning","piercing","slashing"],notes:["Thick Hide: resistance to bludgeoning, piercing and slashing for 10 minutes."]})},
 /* Still Waters */
 "Turbulent Waters":{kind:"instant",choices:c=>[["gain","Gain a Turbulence die (reaction)"],...[...Array(Math.max(0,c.prof)).keys()].map(i=>[String(i+1),"Roll "+(i+1)+" stored dice on a hit"])],
  use:(c,ch)=>{const have=+c.used.turbulence||0;
   if(ch==="gain"){if(have>=c.prof)return "Turbulent Waters: you already hold "+have+" dice (limit "+c.prof+").";c.used.turbulence=have+1;return "Turbulent Waters: Turbulence die gained ("+(have+1)+"/"+c.prof+"). Lose all dice after 1 minute without attacking or being targeted.";}
   const n=Math.min(+ch,have);if(!n)return "Turbulent Waters: no stored dice.";const faces=[...Array(n)].map(()=>1+Math.floor(Math.random()*maDie(c))),spent=faces.filter(x=>x<=2).length;
   c.used.turbulence=have-spent;
   return "Turbulent Waters: "+n+"d"+maDie(c)+" extra damage: ["+faces.join(", ")+"] = "+faces.reduce((a,b)=>a+b,0)+". Dice showing 1 or 2 are expended ("+spent+"); you now hold "+(have-spent)+".";}},
 "Spreading Ripples":kiNote("Spreading Ripples","reaction when a friend within 10 ft is hit or fails a save: gain one Turbulence die (add it with Turbulent Waters). Using two or more dice on a hit lets a visible creature within 10 ft of the target take one die's damage; 1 ki affects any number of creatures."),
 /* Tipsy Monkey */
 "Sway and Strike":{kind:"instant",cost:1,use:c=>"Sway and Strike: make the Opportunity Attack without spending a Reaction. On a hit, the target makes a Strength save, DC "+monkDC(c)+", or is knocked prone."},
 "Jester Style":kiNote("Jester Style","reaction to halve a visible attacker's weapon hit damage. Spend 1 ki (Monk ability) to turn a failed grapple escape into success."),
 "Fortune Favors the Fool":{kind:"instant",choices:[["w","Weapon die 1d6"],["i","Improvised weapon 1d10"]],use:(c,ch)=>roll("Fortune Favors the Fool",ch==="i"?"1d10":"1d6","damage","Extra damage of the weapon's type on your next hit this turn, after a miss")},
 "Stumbling Stance":kiNote("Stumbling Stance","while your speed is not 0, your reach is 5 ft more and you make Opportunity Attacks with advantage."),
 /* Unerring Arrow */
 "Flurry of Deflection":kiCost(1,"Flurry of Deflection","fire the caught missile from one of your bows; you also get "+"a number of extra Reactions equal to your proficiency bonus, only for Deflect Missiles."),
 "Needle Eye of Insight":kiCost(1,"Needle Eye of Insight","with this bow attack your ranged attacks ignore half and three-quarters cover until your next turn starts."),
 "Steel Rain Blossom":{kind:"instant",choices:[["0","Base (2 dice)"],["1","+1 ki (3 dice)"],["2","+2 ki (4 dice)"],["3","+3 ki (5 dice)"]],cost:(c,ch)=>+ch||0,use:(c,ch)=>roll("Steel Rain Blossom",(2+(+ch||0))+"d"+maDie(c),"damage","Piercing; creatures within 15 ft of the chosen point make a Dexterity save, DC "+monkDC(c)+", for half. Total cover passes automatically.")},
 "Improbable Shot":{kind:"instant",choices:[["3","Bypass all cover (3 ki)"],["5","Strike a target on another plane (5 ki; once per long rest)"]],cost:(c,ch)=>+ch,use:(c,ch)=>ch==="3"?"Improbable Shot: bypass all cover for an in-range target you saw within the last minute.":"Improbable Shot: strike a target you saw within the last minute on a different plane or in an extradimensional space."},
 /* Wildcat */
 "Feline Reflexes":{kind:"instant",choices:[["free","Disadvantage on the next attack against you (free)"],["dodge","React and Dodge (2 ki)"]],cost:(c,ch)=>ch==="dodge"?2:0,use:(c,ch)=>ch==="dodge"?"Feline Reflexes: Dodge as a Reaction.":"Feline Reflexes: the next attack against you before your next turn starts has disadvantage."},
 "Springing Pounce":{kind:"instant",choices:[["dmg","Extra damage"],["push","Strength save to resist a 10 ft push"]],cost:1,use:(c,ch)=>ch==="dmg"?roll("Springing Pounce","1d"+maDie(c)+sgn(c.mods.wis),"damage","Extra damage of the weapon's type after moving 10 ft toward the creature and hitting"):"Springing Pounce: the creature makes a Strength save, DC "+monkDC(c)+", or is pushed up to 10 ft (disadvantage if you Dashed with Step of the Wind)."},
 "Improved Feline Reflexes":kiCost(3,"Improved Feline Reflexes","after passing a Dexterity save with no damage, move up to half your speed toward its source (free) and, if within 5 ft, make one Unarmed Strike against it."),
 "Hundred Step Strike":kiNote("Hundred Step Strike","repeat Springing Pounce while your movement and attacks allow, paying 1 ki each time; Flurry of Blows hitting a different creature each time adds one free Springing Pounce attack."),
 /* Cerulean Spirit */
 "Extract Aspects":{kind:"instant",cost:1,use:c=>{const n=clsLv(c,"Monk")>=17?4:clsLv(c,"Monk")>=11?3:clsLv(c,"Monk")>=6?2:1;return "Extract Aspects: after two hits on one creature this round, it makes a Constitution save, DC "+monkDC(c)+". On a failure you learn "+n+" detail"+(n>1?"s":"")+" from: creature type, AC, senses, best or worst save modifier, vulnerabilities, resistances, immunities, condition immunities.";}},
 "Mystical Erudition":kiCost(1,"Mystical Erudition","advantage on this Intelligence check using Arcana, History or Religion."),
 "Extort Truth":{kind:"instant",cost:2,use:c=>"Extort Truth: forgo the damage of those hits. The creature makes a Charisma save, DC "+monkDC(c)+", or cannot deliberately lie for 1 minute (it can be evasive)."},
 "Mind of Mercury":kiCost(1,"Mind of Mercury","gain an additional Reaction this round (up to your Intelligence modifier, at least 1), or advantage on an Intelligence (Investigation) check."),
 "Preternatural Counter":kiNote("Preternatural Counter","when a creature misses you with an attack, make a melee attack against it as a Reaction."),
 "Debilitating Barrage":{kind:"instant",cost:3,use:c=>"Debilitating Barrage: after three hits on one creature this round, it has disadvantage on attack rolls until your next turn ends and makes a Constitution save, DC "+monkDC(c)+". On a failure it becomes vulnerable to one damage type you choose for 1 minute or until it takes that damage once."}
});
const thirdWay=(n,when,uses)=>{SUB_ABL[n]=uses?{when,uses:"ki"}:{when};};
[["Cooperative Ki","With Flurry of Blows / Patient Defense / Step of the Wind",1],["Deflect Strike","Reaction",1],["Coordinated Maneuvers","With Patient Defense or Step of the Wind"],["Concordant Mind","Action",1],
 ["Draconic Onslaught","After Step of the Wind"],["Take Flight","With Dash",1],["Conquering Wyrm","With the Attack action",1],["Scales of the Wyrm","On your turn",1],
 ["Slow to Anger","Reaction",1],["Unyielding Step","On your turn",1],["Decisive in Wrath","Passive"],["Thick Hide","Bonus action",1],
 ["Turbulent Waters","Reaction / on hit"],["Spreading Ripples","Reaction"],
 ["Sway and Strike","When an enemy provokes",1],["Jester Style","Reaction"],["Fortune Favors the Fool","After a miss"],["Stumbling Stance","Passive"],
 ["Flurry of Deflection","With Deflect Missiles",1],["Needle Eye of Insight","With a bow attack",1],["Steel Rain Blossom","Action",1],["Improbable Shot","With Needle Eye of Insight",1],
 ["Feline Reflexes","Reaction",1],["Springing Pounce","On hit",1],["Improved Feline Reflexes","After a Dexterity save",1],["Hundred Step Strike","With Springing Pounce"],
 ["Extract Aspects","After two hits",1],["Mystical Erudition","On an Intelligence check",1],["Extort Truth","After two hits",1],["Mind of Mercury","Reaction",1],["Preternatural Counter","Reaction"],["Debilitating Barrage","After three hits",1]
].forEach(([n,w,u])=>thirdWay(n,w,u));

/* ---------- Warrior of the Elements (2024) ---------- */
Object.assign(ACT,{
 "Elemental Epitome":{kind:"toggle",noCost:true,needs:"Elemental Attunement",
  choices:[["acid","Acid"],["cold","Cold"],["fire","Fire"],["lightning","Lightning"],["thunder","Thunder"]],
  fx:(c,ch)=>({res:[ch||"fire"],notes:["Elemental Epitome: resistance to "+(ch||"fire")+" (change it at the start of each of your turns). Step of the Wind adds 20 ft to your Speed until the turn ends, and entering a space within 5 ft of a creature deals it one Martial Arts die ("+(ch||"fire")+" or your choice of Acid, Cold, Fire, Lightning, Thunder), once per creature per turn."]})},
 "Manipulate Elements":{kind:"instant",use:()=>"Manipulate Elements: you know the Elementalism cantrip, using Wisdom as your spellcasting ability."}
});
Object.assign(SUB_ABL,{"Elemental Epitome":{when:"While Elemental Attunement is active"},"Manipulate Elements":{when:"Cantrip"}});

/* ---------- Warrior of Mystic Brews (2024, Warcraft book) ---------- */
const BREW_PAIRS=[["cold","necrotic"],["cold","psychic"],["cold","radiant"],["necrotic","psychic"],["necrotic","radiant"],["psychic","radiant"]];
const brewDips=c=>Math.max(1,c.mods.wis+Math.floor(clsLv(c,"Monk")/2));
Object.assign(ACT,{
 "Mystic Brew":{kind:"toggle",noCost:true,
  choices:c=>[["cinnamon","Cinnamon Dragon"],["dip","Refreshing Dip"],...BREW_PAIRS.map(p=>["heavenly:"+p.join("+"),"Heavenly Spirit: "+p.join(" and ")+" resistance"]),
   ...(clsLv(c,"Monk")>=11?[["blue","Blue Lightning"],["luck","Drunkard's Luck"],["stumble","Stumbling Monk"]]:[])],
  start:(c,ch)=>{if(ch==="dip")c.used.dip=0;return "You drank a Mystic Brew ("+ch.replace("heavenly:","Heavenly Spirit, ")+"); its benefit lasts 1 hour (8 hours with Enhancing a Magical Beverage) or until you drink another."+(clsLv(c,"Monk")>=17?" Master Brewer: a beverage can hold two different effects (note the second one yourself).":"");},
  fx:(c,ch)=>String(ch).startsWith("heavenly:")?{res:ch.slice(9).split("+"),notes:["Mystic Brew (Heavenly Spirit): resistance to "+ch.slice(9).replace("+"," and ")+" damage."]}:{notes:["Mystic Brew: "+({cinnamon:"Cinnamon Dragon (use its button for the breath)",dip:"Refreshing Dip (pool of Martial Arts dice for extra healing)",blue:"Blue Lightning: an extra Unarmed Strike with any Reaction except an Opportunity Attack or casting a spell",luck:"Drunkard's Luck: Heroic Inspiration",stumble:"Stumbling Monk: follow a Bonus Action with Patient Defense"}[ch]||ch)+"."]}},
 "Mystic Brew: Cinnamon Dragon":{kind:"instant",use:c=>c.active["Mystic Brew"]!=="cinnamon"?"Drink the Cinnamon Dragon brew first (Mystic Brew button).":roll("Cinnamon Dragon","4d"+maDie(c),"damage","Fire, 30 ft cone (Magic action). Dexterity save DC "+monkDC(c)+": failure takes this and is Poisoned until the end of its next turn; success takes half.")},
 "Mystic Brew: Refreshing Dip":{kind:"instant",use:c=>{
   if(c.active["Mystic Brew"]!=="dip")return "Drink the Refreshing Dip brew first (Mystic Brew button).";
   const left=brewDips(c)-(+c.used.dip||0);if(left<1)return "Refreshing Dip: the pool of "+brewDips(c)+" dice is spent.";
   c.used.dip=(+c.used.dip||0)+1;const r=rollDice("1d"+maDie(c));return "Refreshing Dip: spend a die when you regain hit points: "+r.text+" extra hit points ("+(left-1)+" of "+brewDips(c)+" dice left).";}},
 "Enhancing a Magical Beverage":{kind:"instant",cost:1,use:()=>"Enhancing a Magical Beverage: the beverage's benefits last 8 hours instead of 1 hour."},
 "Wizened Brewer":kiNote("Wizened Brewer","Blue Lightning, Drunkard's Luck and Stumbling Monk are now choices on the Mystic Brew button."),
 "Master Brewer":kiNote("Master Brewer","a beverage you create can carry two different Mystic Brew effects; drinking it gives both for the duration."),
 "Drunken Technique":{kind:"toggle",noCost:true,fx:c=>edOf(c)==="2024"?({speed:[10,"Drunken Technique"],notes:["Drunken Technique: you can make one Unarmed Strike immediately after the Bonus Action."]}):({speed:[10,"Drunken Technique"],notes:["Drunken Technique: this turn's Flurry of Blows also gives you Disengage."]})},
 "Intoxicated Frenzy":{kind:"instant",use:c=>edOf(c)==="2024"?"Intoxicated Frenzy: right after Patient Defense, move up to your Speed. Each time you enter a space within 5 ft of a creature you can make one Unarmed Strike against it (once per creature per turn); a creature hit makes a Dexterity save, DC "+monkDC(c)+", or falls Prone.":"Intoxicated Frenzy: your Flurry of Blows can make up to five attacks, each at a different creature."}
});
Object.assign(SUB_ABL,{
 "Mystic Brew":{when:"After a rest / 1 minute to drink"},"Enhancing a Magical Beverage":{when:"When making a beverage",uses:"ki"},"Wizened Brewer":{when:"Passive"},"Master Brewer":{when:"Passive"},
 "Mystic Brew: Cinnamon Dragon":{when:"Magic action"},"Mystic Brew: Refreshing Dip":{when:"When you regain hit points"}
});

/* 13b-abilities-rests.js: My Characters: limited-use resources, the Abilities list, activations (ACT), their dialogs, rests, Wild Shape and area effects. */

/* ---- limited-use resources (ki, rages, slots, hit dice…), the Abilities list, and rests ---- */
// recharge: "long" = back on a long rest; "short" = all back on a short rest; "short1" = one back on a short rest (2024 rules)
function channelDivinityPools(ed,cleric,paladin){
  const C=cleric>=2?(ed==="2024"?(cleric>=18?4:cleric>=6?3:2):(cleric>=18?3:cleric>=6?2:1)):0;
  const P=paladin>=3?(ed==="2024"?(paladin>=11?3:2):1):0;
  if(!C&&!P)return [];
  if(ed==="2014"||!C||!P)return [{key:"channel",name:"Channel Divinity",max:Math.max(C,P),recharge:ed==="2024"?"short1":"short"}];
  return [{key:"channelCleric",name:"Cleric Channel Divinity",max:C,recharge:"short1"},{key:"channelPaladin",name:"Paladin Channel Divinity",max:P,recharge:"short1"}];
}
function channelKey(c,cls){
  return edOf(c)==="2024"&&classFeatureLevel(c,"Cleric")>=2&&classFeatureLevel(c,"Paladin")>=3?(baseClassOf(cls)==="Paladin"?"channelPaladin":"channelCleric"):"channel";
}
function revisedChannelPools(c){
  if(edOf(c)!=="2024")return [];
  const cleric=classFeatureLevel(c,"Cleric"),paladin=classFeatureLevel(c,"Paladin");
  return channelDivinityPools("2024",cleric,paladin).map(r=>[
    r.key==="channel"?(cleric>=2?"channelCleric":"channelPaladin"):r.key,r.max]);
}
function channelSpentNumber(value,max){
  const n=Number(value);
  return Number.isFinite(n)?Math.min(max,Math.max(0,Math.trunc(n))):0;
}
function inactiveChannelUses(c){
  const saved=c.inactiveChannelUses;
  return Object.fromEntries([["channelCleric",4],["channelPaladin",3]]
    .map(([key,max])=>[key,channelSpentNumber(saved?.[key],max)]).filter(([,spent])=>spent));
}
function saveInactiveChannelUses(c,used){
  if(Object.keys(used).length)c.inactiveChannelUses=used;
  else delete c.inactiveChannelUses;
}
function channelOnLevelChange(c,next,before){
  if(edOf(next)!=="2024")return;
  const after=revisedChannelPools(next);
  if(before.length===after.length&&before.every(([key],i)=>after[i][0]===key))return;
  if(!c.used&&!c.inactiveChannelUses)return;
  const used=c.used ||= {}, dormant=inactiveChannelUses(c), spent={...dormant};
  // The live sheet tells us which class owns a sole generic counter. An old
  // dual-class save that still has only the generic counter remains ambiguous.
  for(const [key,max] of before)spent[key]=channelSpentNumber(
    before.length===1?used.channel??used[key]:used[key]??used.channel,max);
  // A level correction can hide a pool, but it cannot spend or restore it
  // through the surviving class. Keep only its scoped count, not a usable pool.
  delete used.channel; delete used.channelCleric; delete used.channelPaladin;
  for(const [key,max] of after){
    const n=channelSpentNumber(spent[key],max);
    if(n)used[after.length===1?"channel":key]=n;
    delete spent[key];
  }
  saveInactiveChannelUses(c,Object.fromEntries(Object.entries(spent).filter(([,n])=>n)));
}
function rechargeInactiveChannelUses(c,kind){
  if(edOf(c)!=="2024"||!c.inactiveChannelUses)return;
  if(kind==="long"){delete c.inactiveChannelUses;return;}
  if(kind==="short")saveInactiveChannelUses(c,Object.fromEntries(
    Object.entries(inactiveChannelUses(c)).map(([key,n])=>[key,n-1]).filter(([,n])=>n)));
}
function channelPoolsForCharacter(c){
  const R=channelDivinityPools(edOf(c),classFeatureLevel(c,"Cleric"),classFeatureLevel(c,"Paladin"));
  // Migrate the ambiguous historical counter conservatively. Never grant free
  // uses by guessing which class spent them; a DM can correct the counters.
  if(R.length===2&&c.used&&Object.hasOwn(c.used,"channel")){
    const spent=Math.max(0,+c.used.channel||0);
    for(const r of R)if(!Object.hasOwn(c.used,r.key))c.used[r.key]=Math.min(spent,r.max);
    delete c.used.channel;
  }else if(R.length===1&&c.used&&R[0].key==="channel"&&(Object.hasOwn(c.used,"channelCleric")||Object.hasOwn(c.used,"channelPaladin"))){
    const spent=edOf(c)==="2024"?classFeatureLevel(c,"Cleric")>=2?c.used.channelCleric:c.used.channelPaladin:Math.max(+c.used.channelCleric||0,+c.used.channelPaladin||0);
    if(!Object.hasOwn(c.used,"channel"))c.used.channel=Math.max(0,Math.min(R[0].max,+spent||0));
    delete c.used.channelCleric;delete c.used.channelPaladin;
  }
  return R;
}
// Subclass companions are owned by a specific class and rules edition.
// Numerical mechanics: PHB 2024 Beast Master; FTD Drakewarden; TCE Battle Smith/Wildfire.
const SUB_COMPANIONS={
  primal:{cls:"Ranger",sub:"Beast Master",ed:"2024",lv:3,forms:["land","sea","sky"]},
  primal14:{cls:"Ranger",sub:"Beast Master",ed:"2014",lv:3,forms:["land","sea","sky"]},
  drake:{cls:"Ranger",sub:"Drakewarden",ed:"2014",src:"ftd",lv:3,forms:["acid","cold","fire","lightning","poison"]},
  steel:{cls:"Artificer",sub:"Battle Smith",ed:"2014",src:"tce",lv:3,forms:["steel"]},
  steel24:{cls:"Artificer",sub:"Battle Smith",ed:"2024",src:"efota",lv:3,forms:["steel"]},
  homunculus:{cls:"Artificer",sub:"Homunculus Servant",ed:"2014",lv:2,forms:["heart"]},
  beast14:{cls:"Ranger",sub:"Beast Master",ed:"2014",lv:3,forms:[]},
  wildfire:{cls:"Druid",sub:"Circle of Wildfire",ed:"2014",src:"tce",lv:2,forms:["fire"]},
  reanimated:{cls:"Artificer",sub:"Reanimator",ed:"2024",src:"rthw",lv:3,forms:["reanimated"]}
};
const REST_COMPANIONS=["primal","primal14","steel","steel24"];
const FADING_COMPANIONS=["drake","wildfire","homunculus"];
function companionLevel(c,key){
  if(key==="homunculus")return artificerInfusions(c).some(i=>i.artificerInfusion.name==="Homunculus Servant")?artificerInfusionLevel(c):0;
  const d=SUB_COMPANIONS[key],ed=edOf(c);
  if(!d)return 0;
  const level=characterSubclassLevel(c,d.cls,d.sub);
  if(!level)return 0;
  const entry=subclassEntry(ed,d.cls,d.sub,false,characterSubclassPrinting(c,d.cls));
  if(entry&&!entry.book||d.src&&entry?.src!==d.src)return 0;
  if(ed!==d.ed&&!(d.src&&entry?.compatibility&&entry.ed===d.ed))return 0;
  if(key==="primal14"||key==="beast14"){
    const optional=c.beastCompanionVariant==="primal";
    if(optional!==(key==="primal14"))return 0;
  }
  return level;
}
function legacyBeastOptions(){
  bsLoad();return (BS.data["2014"]||[]).filter(m=>m.type==="beast"&&Number.isFinite(m.cr)&&m.cr<=0.25&&/^(tiny|small|medium)$/i.test(m.size||"")&&!monsterReferenceOnly(m)&&m.ac>0&&m.hp>0&&beastFormRecord(bsPrintingRef(m,"2014"),BS.data)===m).sort((a,b)=>a.n.localeCompare(b.n));
}
function companionForms(key){return key==="beast14"?legacyBeastOptions().map(m=>[bsPrintingRef(m,"2014"),beastFormLabel(m)]):SUB_COMPANIONS[key].forms.map(x=>[x,x==="steel"?"Steel Defender":x==="heart"?"Homunculus Servant":x==="reanimated"?"Reanimated Companion":x]);}
// The rules stat block; companionStats adds a table's customization (13l) on top.
function companionStats(c,key,form){const s=companionRulesStats(c,key,form);return s&&CC_KEYS.includes(key)?ccApply(c,key,s):s;}
function companionRulesStats(c,key,form){
  if(key==="beast14")form=beastFormRef(form);
  const d=SUB_COMPANIONS[key],l=companionLevel(c,key);if(!d||l<d.lv||!companionForms(key).some(x=>x[0]===form))return null;
  const p=c.prof,w=c.mods.wis,i=c.mods.int,dc=8+p+w;
  if(key==="reanimated")return reanimatedStats(c);
  if(key==="homunculus")return {name:"Homunculus Servant",hp:Math.max(1,1+i+l),ac:13,hd:l+"d4",speed:"20 ft; fly 30 ft",size:"Tiny",scores:[4,15,12,10,10,7],hit:p+i,damage:"1d4"+sgn(p),type:"force",attacks:1,notes:[
    "Force Strike has range 30 feet and targets one visible creature. DEX saves "+sgn(2+p)+", Perception "+sgn(2*p)+", Stealth "+sgn(2+p)+". Darkvision 60 feet, passive Perception "+(10+2*p)+". Understands your languages.",
    "Immune to Poison damage and Exhaustion and Poisoned. Evasion gives no damage on successful Dexterity saves for half damage and half on failures, while not Incapacitated.",
    "Acts immediately after your turn. It can move and use its Reaction, and Dodges unless you command a different action as a Bonus Action. It acts independently if you are Incapacitated.",
    "Mending restores 2d6 HP. If either the Artificer or servant dies, the servant vanishes, leaving the heart behind."]};
  if(key==="primal"||key==="primal14"){
    const sky=form==="sky",sea=form==="sea",hp=(sky?4:5)*(1+l);
    if(key==="primal14")return {name:"Primal Beast of the "+cap1(form),hp,ac:13+p,hd:l+"d"+(sky?6:8),speed:sky?"10 ft; fly 60 ft":sea?"5 ft; swim 60 ft":"40 ft; climb 40 ft",size:sky?"Small":"Medium",scores:sky?[6,16,13,8,14,11]:[14,14,15,8,14,11],hit:p+w,damage:"1d"+(sky?4:sea?6:8)+sgn((sky?3:2)+p),type:sea?"piercing or bludgeoning":"slashing",attacks:l>=11?2:1,dc,notes:[
      "Tasha’s optional companion. It acts during your turn. Command it with a Bonus Action or replace an attack to command the Attack action. Otherwise it Dodges, unless you are Incapacitated.",
      "Darkvision 60 feet, passive Perception 12. It understands your languages and adds your proficiency bonus to ability checks and saves.",
      sky?"Flyby prevents opportunity attacks when it flies out of reach.":sea?"Amphibious. A hit grapples the target (escape DC "+dc+"); it cannot use Binding Strike against another target while the grapple lasts.":"Charge: move 20 feet straight toward the target before hitting with Maul on the same turn for another 1d6 slashing. A creature hit must pass a Strength save (DC "+dc+") or fall Prone.",
      l>=7?"Exceptional Training makes its attacks magical for overcoming resistance and immunity.":"",l>=11?"It can make two attacks when commanded to take the Attack action.":"",l>=15?"Self-targeted spells can also affect the beast while it is within 30 feet.":""]};
    return {name:"Beast of the "+form.charAt(0).toUpperCase()+form.slice(1),hp,ac:13+w,hd:l+"d"+(sky?6:8),speed:sky?"10 ft; fly 60 ft":sea?"5 ft; swim 60 ft":"40 ft; climb 40 ft",size:sky?"Small":"Medium",scores:sky?[6,16,13,8,14,11]:[14,14,15,8,14,11],hit:p+w,damage:"1d"+(sky?4:sea?6:8)+sgn((sky?3:2)+w),type:sky?"slashing":sea?"bludgeoning or piercing":"bludgeoning, piercing or slashing",attacks:l>=11?2:1,dc,notes:["Acts during your turn; Dodge unless commanded (Bonus Action or replace one attack for Beast's Strike).","Proficiency bonus applies to all ability checks and saves.",sky?"Flyby.":sea?"Amphibious; hit grapples (escape DC "+dc+").":"Charge: after moving 20 ft straight toward a target before the hit, extra 1d6 damage; Large or smaller target falls Prone.",l>=7?"May choose Force damage; Bonus Action commands can also grant beast Dash, Disengage, Dodge or Help.":"",l>=11?"First hit each turn against your Hunter's Mark target adds the mark damage as Force.":"",l>=15?"Self-targeted spells may also affect beast within 30 ft.":""]};
  }
  if(key==="drake")return {name:"Drake Companion",hp:5+5*l,ac:14+p,hd:l+"d10",speed:l>=7?"40 ft; fly 40 ft":"40 ft",size:l>=15?"Large":l>=7?"Medium":"Small",scores:[16,12,15,8,14,8],hit:3+p,damage:"1d6"+sgn(p),type:"piercing",attacks:1,dc,notes:["Immune to "+form+"; reaction adds 1d6 "+form+" to a qualifying ally weapon hit.","Acts immediately after your turn; Bonus Action command, otherwise Dodge.",l>=7?"Bite adds "+(l>=15?"2d6":"1d6")+" "+form+"; owner has resistance to that type.":"",l>=15?"Can fly while ridden; reaction resistance to one instance of damage, proficiency uses per Long Rest.":l>=7?"May serve as mount; cannot fly while ridden.":""]};
  if(key==="beast14"){
    const B=beastForm(form);if(!B)return null;
    const m=B.m,attacks=B.attacks.map(a=>({...a,hit:a.hit+p,damage:a.die?a.die+sgn(a.mod+p):String(a.mod+p)})),first=attacks[0];
    return {name:m.n,hp:Math.max(m.hp,4*l),ac:m.ac+p,hd:m.hd||"See original stat block",speed:String(m.speed),size:m.size,scores:m.scores||[],hit:first?.hit??0,damage:first?.damage||"—",type:first?.type||"",attacks:l>=11?2:1,attackOptions:attacks,notes:["Acts on your initiative; verbally direct movement freely. Action commands Attack, Dash, Disengage, Dodge or Help.",l>=5?"When commanding Attack you can make one weapon attack yourself.":"",l>=7?"Exceptional Training: Bonus Action Dash, Disengage, Dodge or Help on a turn when beast does not attack; attacks count as magical for overcoming resistance/immunity.":"",l>=11?"Bestial Fury: two attacks or Multiattack when commanded to Attack.":"",l>=15?"Share Spells: self-target spell may also affect beast within 30 ft.":"","Add your PB to proficient saves and skills; use the original stat block for traits, senses and additional effects.",...((m.traits||[]).map(t=>t.join(": "))),...((m.actions||[]).map(t=>t.join(": ")))]};
  }
  if(key==="steel24")return {name:"Steel Defender (2024)",hp:5+5*l,ac:12+i,hd:l+"d8",speed:"40 ft",size:"Medium",scores:[14,12,14,4,10,6],hit:p+i,damage:"1d8"+sgn(2+i),type:"force",attacks:1,notes:["Poison damage immunity; Charmed, Exhaustion and Poisoned immunity. Darkvision 60 ft; passive Perception 10.","Steel Bond: add your PB to every ability check and save. Understands your languages.","Acts during your turn; moves and reacts independently, otherwise Dodge unless commanded with Bonus Action. If you are Incapacitated it acts independently.",l>=5?"May replace one of your Attack-action attacks with a command to Rend.":"","Deflect Attack: visible creature within 5 ft of defender attacks another creature; impose Disadvantage.",l>=15?"Improved Deflection: attacker also takes 1d4 + INT Force.":"","Repair 3/day: 2d8 + INT healing to self or visible Construct/object within 5 ft."]};
  if(key==="steel")return {name:"Steel Defender",hp:Math.max(1,2+i+5*l),ac:l>=15?17:15,hd:l+"d8",speed:"40 ft",size:"Medium",scores:[14,12,14,4,10,6],hit:p+i,damage:"1d8"+sgn(p),type:"force",attacks:1,notes:["Immune to poison damage and Charmed, Exhaustion and Poisoned. Cannot be surprised; Darkvision 60 ft, passive Perception "+(10+2*p)+".","Saves: DEX "+sgn(1+p)+", CON "+sgn(2+p)+"; Athletics "+sgn(2+p)+", Perception "+sgn(2*p)+". Understands your languages.","Acts immediately after your turn; Bonus Action command, otherwise Dodge; independent if you are Incapacitated.","Deflect Attack: impose Disadvantage on attack against another creature by visible attacker within 5 ft of defender.",l>=15?"Deflect Attack also inflicts 1d4 + INT Force damage.":"","Repair 3/day: 2d8 + PB healing to self or adjacent construct/object. Mending restores 2d6 HP."]};
  return {name:"Wildfire Spirit",hp:5+5*l,ac:13,hd:"—",speed:"30 ft; fly 30 ft (hover)",size:"Small",scores:[10,14,14,13,15,11],hit:p+w,damage:"1d6"+sgn(p),type:"fire",attacks:1,dc,notes:["Fire immunity; Charmed, Frightened, Grappled, Prone and Restrained immunity.","Flame Seed range 60 ft; Fiery Teleportation moves willing nearby creatures up to 15 ft, DEX save DC "+dc+" for 1d6 + PB Fire at departure.","Acts immediately after your turn; Bonus Action command, otherwise Dodge.","Duration 1 hour; summoning burst 2d6 Fire, DEX save DC "+dc+" to avoid.",l>=6?"Enhanced Bond: add 1d8 to one fire damage or healing roll; non-self spell may originate at spirit.":""]};
}
function companionState(c,key){
  const x=c.subCompanions?.[key],s=x&&companionStats(c,key,x.form);
  if(!s)return null;
  if(c.death?.dead&&key!=="beast14"&&key!=="steel")return null;
  const hp=c.death?.dead&&key==="steel"?0:Math.max(0,Math.min(s.hp,Number.isFinite(+x.hp)?Math.trunc(+x.hp):s.hp));
  if(!hp&&FADING_COMPANIONS.includes(key))return null;
  return {...s,form:key==="beast14"?beastFormRef(x.form):x.form,current:hp,pending:!!x.pending,revivalClosed:!!x.revivalClosed};
}
function companionSlots(c,minimum=1){return pcResources(c).filter(r=>{
  const level=r.key==="pact"?Number(r.name.match(/level (\d+)/i)?.[1]):/^slot[1-9]$/.test(r.key)?Number(r.key.slice(4)):0;
  return level>=minimum&&resLeft(c,r)>0;
});}
function companionSummon(c,key,form,pay){
  if(key==="beast14")form=beastFormRef(form);
  if(c.death?.dead)return "The companion’s owner must be alive.";
  if(key==="homunculus")return "Infuse an eligible heart to create the servant.";
  const s=companionStats(c,key,form);if(!s)return "Companion unavailable.";
  c.used=c.used||{};c.subCompanions=c.subCompanions||{};c.companionRest=c.companionRest||{};
  const existing=companionState(c,key);
  if(key==="beast14"){
    if(existing&&existing.current>0||!existing&&c.subCompanions.beast14&&+c.subCompanions.beast14.hp>0)return "An existing living companion is already bonded.";
    if(pay!=="bond")return "Confirm initial choice or eight hours bonding with a nonhostile replacement beast.";
  }else if(REST_COMPANIONS.includes(key)){
    if(existing&& !c.companionRest[key])return "Replacement requires a completed Long Rest (or the applicable revival procedure).";
    if(pay!=="free")return "Choose the free creation option.";
    c.companionRest[key]=false;
  }else if(key==="reanimated"){
    if(existing&&existing.current>0)return "A Reanimated Companion already exists; it lasts until your next Long Rest.";
    const bad=reanimatedPay(c,pay);if(bad)return bad;
  }else if(key==="wildfire"){
    const r=pcResources(c).find(x=>x.key==="wild");if(pay!=="wild"||!r||resLeft(c,r)<1)return "Wild Shape use required.";
    if(r.max!==Infinity)c.used.wild=(+c.used.wild||0)+1;
  }else if(pay==="free"){
    if(c.used.drakeSummon)return "Free summon already used.";
    c.used.drakeSummon=1;
  }else{
    const slot=companionSlots(c).find(r=>r.key===pay);if(!slot)return "Choose an available spell slot.";
    c.used[slot.key]=(+c.used[slot.key]||0)+1;
  }
  c.subCompanions[key]={form,hp:s.hp};return s.name+" created at full HP."+ (key==="wildfire"?" Resolve summoning burst and 1-hour expiry manually.":" Confirm required action and placement.");
}
function companionConfirmLegacyForm(c,form){
  const old=c.subCompanions?.beast14;
  if(!old||!isLegacyBeastForm(old.form))return "No legacy companion printing to confirm.";
  const ref=beastFormRef(form),s=companionStats(c,"beast14",ref);
  if(!s)return "Choose an eligible exact printing.";
  old.form=ref;
  return "Saved companion printing confirmed. Existing HP retained.";
}
function companionSetHP(c,key,hp){
  const s=companionState(c,key);if(!s||s.pending||!Number.isFinite(+hp))return false;
  // Never revive a zero-HP summoned creature by editing its counter.
  if(s.current===0&&+hp>0)return false;
  const current=Math.max(0,Math.min(s.hp,Math.trunc(+hp)));
  if(FADING_COMPANIONS.includes(key)&&current===0)delete c.subCompanions[key];
  else c.subCompanions[key].hp=current;
  return true;
}
function companionRevive(c,key,pay,confirmed){
  const s=companionState(c,key);
  if(c.death?.dead||!s||s.current!==0||s.pending||s.revivalClosed||!REST_COMPANIONS.includes(key))return "No eligible dead companion.";
  if(!confirmed)return "Confirm the companion died within the last hour and you can meet the revival requirements.";
  const r=companionSlots(c).find(x=>x.key===pay);if(!r)return "An available spell slot is required.";
  c.used=c.used||{};c.used[r.key]=(+c.used[r.key]||0)+1;c.subCompanions[key].pending=true;return "Revival started. Confirm death within the last hour, touch/tools and required action; finish after 1 minute.";
}
function companionFinishRevive(c,key){
  const s=companionState(c,key);if(!s||!s.pending)return "No pending revival.";
  c.subCompanions[key].hp=s.hp;delete c.subCompanions[key].pending;delete c.subCompanions[key].revivalClosed;return s.name+" restored to full HP.";
}
function companionOnOwnerDeath(c){
  if(c.subCompanions?.reanimated&&typeof toast==="function")toast("Your Reanimated Companion dies with you: resolve its Death Burst at the table.");
  delete c.cartographerAtlas;
  if(!c.subCompanions)return;
  for(const key of [...FADING_COMPANIONS,"primal","primal14","steel24","reanimated"])delete c.subCompanions[key];
  if(c.subCompanions.steel)Object.assign(c.subCompanions.steel,{hp:0,pending:false});
}
function companionCleanup(c){
  if(c.death?.dead)companionOnOwnerDeath(c);
  for(const key of Object.keys(c.subCompanions||{})){
    if(Object.hasOwn(SUB_COMPANIONS,key)&&!companionLevel(c,key))delete c.subCompanions[key];
  }
}
function companionRoll(c,key,kind){
  if(key==="reanimated"&&["burst","transfer"].includes(kind))return reanimatedRoll(c,kind);
  const s=companionState(c,key);if(!s||s.current<1||s.pending)return "Companion not active.";
  if(key==="beast14"){
    const match=String(kind).match(/^(attack|damage):(\d+)$/),a=match&&s.attackOptions[+match[2]];
    if(!a)return "Choose a supported beast attack.";
    return match[1]==="attack"?rollMsg(s.name+" · "+a.name,"1d20"+sgn(a.hit),"Confirm command and target."):roll(s.name+" · "+a.name,a.damage,"damage",a.type+"; resolve original attack riders separately.");
  }
  if(kind==="attack"){
    const steel=key==="steel"||key==="steel24";
    if(steel){
      const onTurn=key==="steel24"?"The defender acts during your turn.":"The defender acts just after your turn.";
      const command=key==="steel24"&&companionLevel(c,key)>=5
        ?"Confirm your Bonus Action command or replace one of your Attack-action attacks to command Rend."
        :"Confirm your Bonus Action command.";
      return rollMsg(s.name+" · Force-Empowered Rend","1d20"+sgn(s.hit),onTurn+" "+command+" If Incapacitated, you need not command it. Confirm the target is within 5 feet.");
    }
    return rollMsg(s.name+" attack","1d20"+sgn(s.hit),"Confirm command, target and hit.");
  }
  if(kind==="damage")return roll(s.name+" damage",s.damage,"damage",s.type+"; resolve extra riders and damage type choice separately.");
  if(key==="drake"&&kind==="infused")return roll("Infused Strikes","1d6","damage",`${s.form} damage. Confirm the drake’s Reaction, a visible creature within 30 feet, and its weapon hit.`);
  if(key==="drake"&&kind==="elemental"&&companionLevel(c,key)>=7)return roll("Drake Bite · elemental damage",companionLevel(c,key)>=15?"2d6":"1d6","damage",`${s.form} damage on a confirmed Bite hit.`);
  if(key==="wildfire"&&kind==="teleport")return area("Fiery Teleportation","1d6"+sgn(c.prof),"dex",s.dc,"fire","Move the spirit and chosen willing creatures within 5 feet to visible unoccupied spaces up to 15 feet away. Resolve the save against the damage for creatures within 5 feet of the departure space.",{noneOnSave:true,chooseTargets:true,includeSelf:true});
  if(["steel","steel24"].includes(key)&&kind==="deflect"){
    const l=companionLevel(c,key);if(l>=15)return roll("Improved Deflection","1d4"+sgn(c.mods.int),"damage","Force; impose Disadvantage on the eligible attack against another creature. Confirm defender's Reaction and attacker within 5 ft.");
    return "Deflect Attack: impose Disadvantage on an attack roll against another creature by an attacker the defender sees within 5 feet. Confirm its Reaction.";
  }
  if(["steel","steel24"].includes(key)&&["repair","repairOther"].includes(kind)){
    c.used=c.used||{};if((+c.used.steelRepair||0)>=3)return "No repair uses left.";
    c.used.steelRepair=(+c.used.steelRepair||0)+1;
    const expr="2d8"+sgn(key==="steel24"?c.mods.int:c.prof);
    if(kind==="repairOther")return roll("Steel Defender Repair",expr,"heal","Confirm the selected Construct or object is visible to the defender and within 5 feet.");
    const r=rollDice(expr);companionSetHP(c,key,s.current+Math.max(0,r.total));return "Repair: "+r.text+". Defender now "+companionState(c,key).current+"/"+s.hp+" HP.";
  }
  if(["steel","homunculus"].includes(key)&&kind==="mending"){const r=rollDice("2d6");companionSetHP(c,key,s.current+r.total);return "Mending: "+r.text+". Confirm a completed casting.";}
  if(key==="homunculus"&&kind==="channel")return "Confirm its Reaction and that it is within 120 feet of you. Resolve a Touch-range spell you cast from the servant’s location.";
  return "Unavailable.";
}
function drakeBreathChoices(c){
  if(c.death?.dead||companionLevel(c,"drake")<11)return [];
  const free=resLeft(c,pcResources(c).find(r=>r.key==="drakeBreath"))>0;
  const sources=companionState(c,"drake")?["Ranger","Drake"]:["Ranger"];
  const payments=free?[["free","free use"]]:companionSlots(c,3).map(r=>[r.key,r.name]);
  return sources.flatMap(source=>dragonElements.flatMap(type=>payments.map(([pay,label])=>[`${source}:${type}:${pay}`,`${source} · ${type} · ${label}`])));
}
function drakeBreathUse(c,choice){
  const [source,type,pay]=choice.split(":"),level=companionLevel(c,"drake"),slot=pay==="free"?"drakeBreath":pay;
  c.used[slot]=(+c.used[slot]||0)+1;
  return area("Drake’s Breath",level>=15?"10d6":"8d6","dex",8+c.prof+c.mods.wis,type,`Confirm the ${source.toLowerCase()}’s 30-foot cone and each target. Successful saves take half damage.`,{chooseTargets:true,includeSelf:source==="Drake"});
}
function wildfireRevivalReady(c){
  return companionLevel(c,"wildfire")>=14&&c.hpCur!==""&&c.hpCur!=null&&+c.hpCur===0&&c.conds?.unconscious&&!c.death?.dead&&(+c.death?.f||0)<3&&!!companionState(c,"wildfire");
}
function companionRestUpdate(c,kind){
  if(c.subCompanions)delete c.subCompanions.wildfire;
  if(kind==="long"&&c.subCompanions)delete c.subCompanions.reanimated;
  c.companionRest=c.companionRest||{};
  for(const key of REST_COMPANIONS){
    if(companionLevel(c,key)<SUB_COMPANIONS[key].lv)continue;
    const state=c.subCompanions?.[key];
    if(state?.pending)companionFinishRevive(c,key);
    else if(state?.hp===0)state.revivalClosed=true;
    if(kind==="long")c.companionRest[key]=true;
  }
}
function rcCompanionsHTML(c){
  const slots=companionSlots(c),slotOptions=slots.map(r=>`<option value="${esc(r.key)}">${esc(r.name)}</option>`).join("");
  const variant=companionLevel(c,"beast14")||companionLevel(c,"primal14")?`<label class="field">Beast Master companion rules<select data-companion-variant>
    <option value="natural">2014 Player’s Handbook companion</option><option value="primal" ${c.beastCompanionVariant==="primal"?"selected":""}>Tasha’s optional Primal Companion</option>
  </select></label>`:"";
  const cards=Object.entries(SUB_COMPANIONS).map(([key,d])=>{
    if(companionLevel(c,key)<d.lv)return "";
    const s=companionState(c,key),steel=key==="steel"||key==="steel24";
    const btn=(op,label)=>`<button type="button" class="btn sm" data-companion-op="${op}" data-companion-key="${key}">${label}</button>`;
    const forms=companionForms(key).map(([f,label])=>`<option value="${esc(f)}" ${s?.form===f?"selected":""}>${esc(label)}</option>`).join("");
    const pay=key==="reanimated"?reanimatedPayOptions(c,slotOptions):key==="beast14"?'<option value="bond">Confirm initial bond or 8 hours for replacement</option>':key==="wildfire"?'<option value="wild">Wild Shape</option>':key==="drake"?
      ((c.used?.drakeSummon?"":'<option value="free">Free summon</option>')+slotOptions):'<option value="free">Create / replace</option>';
    let card=c.subCompanions?.[key]?"<p>Saved companion stat block unavailable. HP and saved data retained.</p>":"<p>No companion recorded.</p>";
    if(s){
      const attacks=key==="beast14"?s.attackOptions.map((a,i)=>btn("attack:"+i,esc(a.name)+" attack")+btn("damage:"+i,esc(a.name)+" damage")).join(""):btn("attack",steel?"Roll Rend":"Roll attack")+btn("damage",steel?"Roll Rend damage":"Roll damage");
      const actions=key==="reanimated"?reanimatedActionsHTML(c,btn):steel?btn("repair","Repair self ("+Math.max(0,3-(+c.used?.steelRepair||0))+")")+btn("repairOther","Repair adjacent Construct or object")+btn("deflect","Deflect Attack")+(key==="steel"?btn("mending","Mending"):""):
        key==="homunculus"?btn("mending","Mending")+btn("channel","Channel Magic"):key==="wildfire"?btn("teleport","Fiery Teleportation"):
        key==="drake"?btn("infused","Infused Strikes")+(companionLevel(c,key)>=7?btn("elemental","Roll Bite elemental damage"):""):"";
      const revival=s.pending?btn("finish","Confirm 1 minute elapsed"):REST_COMPANIONS.includes(key)&&!s.revivalClosed&&slots.length?
        `<label class="check"><input type="checkbox" data-companion-recent="${key}"> Confirm death within the last hour and required touch and action</label><select aria-label="Revival spell slot" data-companion-revive="${key}">${slotOptions}</select>${btn("revive","Begin revival")}`:
        s.revivalClosed?"<p>The revival window has closed.</p>":"";
      card=`<p><b>${esc(s.name)}</b> · ${esc(s.size)} · AC ${s.ac} · ${esc(s.speed)} · HD ${esc(s.hd)}</p>
        <label>HP <input type="number" min="0" max="${s.hp}" value="${s.current}" data-companion-hp="${key}" ${s.pending||!s.current?"disabled":""}> / ${s.hp}</label>
        <p>${esc(s.scores.join(" / "))} (STR / DEX / CON / INT / WIS / CHA)</p><p>Attack ${sgn(s.hit)} · ${esc(s.damage+" "+s.type)} · ${s.attacks} attack(s)</p>
        <p>${s.notes.filter(Boolean).map(esc).join("<br>")}</p>${ccExtrasHTML(key,s)}${s.current>0?attacks+actions+(!s.pending&&summonTrackChoices(c).length?btn("track","Link to encounter"):""):"<p>At 0 HP</p>"+(key==="reanimated"?btn("burst","Death Burst"):revival)}
        ${key==="wildfire"||key==="drake"||key==="reanimated"?btn("dismiss","End summon"):""}`;
    }
    const creation=key==="homunculus"?(s?"":"<p>The servant has vanished. Its heart remains in the inventory.</p>"):
      `<div class="row" style="flex-wrap:wrap"><select aria-label="Companion form" data-companion-form="${key}">${forms}</select><select aria-label="Creation resource" data-companion-pay="${key}">${pay}</select>${btn("summon","Create / summon")}</div>`;
    const migration=key==="beast14"&&isLegacyBeastForm(c.subCompanions?.beast14?.form)?`<p class="hint">Legacy ID: check the original printing, choose it above and confirm without replacing the companion.</p>${btn("confirmPrinting","Confirm saved printing")}`:"";
    return `<div class="abl"><div class="abl-h"><b>${esc(d.sub)} companion</b>${CC_KEYS.includes(key)?`<span class="sp"></span>${ccOpenButton(key)}`:""}</div><div class="ft-desc">${card}${creation}${migration}<p class="hint">Confirm commands, distances, and combat timing at the table.</p></div></div>`;
  }).join("");
  return variant+cards+ccHomunculusCardHTML(c);
}

// Arcana Unleashed uses the same saved selection keys as the older Archer.
const REVISED_ARCANE_SHOTS={
  "Banishing Arrow":[1,"psychic","CHA save or banished, Incapacitated and Speed 0 through the end of the target’s next turn. It returns to its previous space or the nearest open space."],
  "Beguiling Arrow":[2,"psychic","WIS save or Charmed by you or one of your allies within 30 feet of the target until your next turn starts. The charm ends if the charmer attacks, damages, or forces a save on it."],
  "Bursting Arrow":[2,"force","The creature hit and every creature within a 10-foot Emanation from it takes the damage."],
  "Enfeebling Arrow":[2,"necrotic","CON save or Poisoned through the end of its next turn. Subtract one Arcane Shot die from its total damage on each attack hit while Poisoned this way."],
  "Grasping Arrow":[1,"slashing","STR save or Restrained for 1 minute or until you use this shot again. The target or a creature in reach can use an Action to remove the brambles with an Athletics check against your DC."],
  "Piercing Arrow":[2,"piercing","No attack roll. A 30-foot by 1-foot Line ignores cover. Each creature makes a DEX save against the weapon damage plus the extra Piercing damage, for half on success."],
  "Seeking Arrow":[2,"force","No attack roll. Choose a creature seen in the last minute. The shot turns corners, ignores Half and Three-Quarters Cover, and disappears if the target is outside long range. In range the target makes a DEX save for half of weapon plus extra damage. On failure you learn its location."],
  "Shadow Arrow":[1,"psychic","WIS save or Blinded through the end of its next turn."]
};
const LEGACY_ARCANE_SHOTS={
  "Banishing Arrow":[0,2,"force","CHA save or banished to the Feywild. The target is Incapacitated with Speed 0 until the end of its next turn, then returns to its space or the nearest unoccupied space."],
  "Beguiling Arrow":[2,4,"psychic","Choose an ally within 30 feet of the target. On a failed WIS save, the target is Charmed by that ally until your next turn starts. This ends early if the ally attacks, damages, or forces a save on the target."],
  "Bursting Arrow":[2,4,"force","After the hit, the target and all other creatures within 10 feet of it take the force damage. There is no save."],
  "Enfeebling Arrow":[2,4,"necrotic","On a failed CON save, halve the damage the target deals with weapon attacks until your next turn starts."],
  "Grasping Arrow":[2,4,"poison","Reduce the target’s Speed by 10 feet. The first time on each turn it moves at least 1 foot without teleporting, it takes {dice} slashing damage. This lasts 1 minute, until you use this shot again, or until the target or a creature in reach uses an action and succeeds on a Strength (Athletics) check against your shot DC."],
  "Piercing Arrow":[1,2,"piercing","The arrow travels in a line 30 feet long and 1 foot wide, passes harmlessly through objects, and ignores cover. Every creature in the line makes the DEX save."],
  "Seeking Arrow":[1,2,"force","Choose a creature you saw in the last minute. The arrow can turn corners and ignore half and three-quarters cover. The target must be in weapon range and the arrow must have a path to it, or the arrow disappears. On a failed DEX save, you also learn its location."],
  "Shadow Arrow":[2,4,"psychic","On a failed WIS save, the target can’t see beyond 5 feet until your next turn starts."]
};
const REVISED_MAGICAL_AMMO={
  Darkening:"Shadows fill a 15-foot Emanation for 1 minute. Extinguish nonmagical flames and apply −5 to Perception checks and passive Perception within it.",
  Unlocking:"A knock audible to 300 feet opens stuck or barred objects and one nonmagical lock per locked object within a 15-foot Emanation.",
  Vine:"A climbable 120-foot vine grows for 10 minutes, then withers."
};
const DEDICATED_SUBCLASS_ACTIONS=new Set([
  "Arcane Shot","Curving Shot","Magical Ammunition","Masterful Shots","Ever-Ready Shot","Indomitable Teleport",
  "Enhanced Bond","Cauterizing Flames","Blazing Revival","Reflexive Resistance","Drake's Breath","Drake’s Breath",
  "Symbiotic Entity","Halo of Spores","Spreading Spores","Fungal Infestation",
  "Fighting Spirit","Tireless Spirit","Warding Maneuver","Unwavering Mark","Ferocious Charger","Strength before Death",
  "Star Map","Starry Form","Cosmic Omen","Soul Cleave","Regain Soul Fragment","Spiritual Protectors",
  "Giant's Might","Runic Shield","Great Stature",
  "Alchemical Savant","Alchemical Eruption","Conjured Cauldron","Arcane Firearm","Guided Precision","Unerring Path","Jolt to Life","Facilitated Revival","Life Transfer"
]);
const KNIGHT_RUNES={
  Cloud:{skills:["Sleight of Hand","Deception"],passive:"Advantage on Sleight of Hand and Deception.",when:"Reaction",trigger:"Confirm a hit on you or a visible creature within 30 feet.",effect:"Redirect the original attack roll to a different creature within 30 feet of you, excluding the attacker. The original attack range does not restrict this transfer."},
  Fire:{passive:"Double your proficiency bonus on checks using a tool you are proficient with.",when:"On a weapon hit",trigger:"Confirm a hit with a weapon attack.",effect:"The target takes extra fire damage. On a failed STR save, it is Restrained for up to 1 minute. It takes 2d6 fire at the start of each turn while shackled and repeats the save at the end of each turn, ending the shackles on success."},
  Frost:{skills:["Animal Handling","Intimidation"],passive:"Advantage on Animal Handling and Intimidation.",when:"Bonus action",effect:"Add +2 to Strength and Constitution ability checks and saves for 10 minutes.",minutes:10},
  Stone:{skills:["Insight"],passive:"Advantage on Insight and darkvision out to 120 feet.",when:"Reaction",trigger:"Confirm a visible creature ended its turn within 30 feet.",effect:"On a failed WIS save, the creature is Charmed by you for up to 1 minute, with Speed 0 and the Incapacitated condition. It repeats the save at the end of each turn, ending the effect on success."},
  Hill:{level:7,passive:"Poison resistance and advantage on saves against being poisoned.",when:"Bonus action",effect:"Gain resistance to bludgeoning, piercing, and slashing for 1 minute.",minutes:1},
  Storm:{level:7,skills:["Arcana"],passive:"Advantage on Arcana. You cannot be surprised unless incapacitated.",when:"Bonus action",effect:"Enter a prophetic state for up to 1 minute. It ends if you become incapacitated.",minutes:1}
};
function runeKnightLevel(c){
  const level=characterSubclassLevel(c,"Fighter","Rune Knight");
  const entry=level&&subclassEntry(edOf(c),"Fighter","Rune Knight",false,characterSubclassPrinting(c,"Fighter"));
  return entry?.book&&entry.src==="tce"?level:0;
}
function runeKnightKnown(c){
  const rule=CHOICES["Rune Carver"],allowed=new Set(rule.opts(c).map(([name])=>name));
  return [...new Set(choiceOf(c,"Rune Carver"))].filter(name=>allowed.has(name)).slice(0,rule.n(c));
}
function runeKnightWorn(c,name){
  return runeKnightKnown(c).includes(name)&&(c.inv||[]).some(item=>item.id===c.runeKnightInscriptions?.[name]&&item.eq&&+item.qty>0);
}
function runeKnightInscriptions(c){
  const assigned=Object.values(c.runeKnightInscriptions||{});
  return runeKnightKnown(c).filter(name=>!Object.hasOwn(c.runeKnightInscriptions||{},name)).flatMap(name=>
    (c.inv||[]).filter(item=>item.id&&item.n&&+item.qty>0&&!assigned.includes(item.id)).map(item=>
      [JSON.stringify([name,item.id]),`${name} Rune on ${item.n}`]));
}
function runeKnightEffect(c,name){
  const effect=c.runeKnightEffects?.[name];
  if(!runeKnightLevel(c)||!effect||Date.now()>=effect.until||c.death?.dead)return null;
  if(name!=="might"&&(!runeKnightKnown(c).includes(name)||name==="Storm"&&COND_INCAP.some(key=>condOn(c,key))))return null;
  return effect;
}
function syncRuneKnight(c){
  if(!runeKnightLevel(c)){delete c.runeKnightInscriptions;delete c.runeKnightEffects;return;}
  for(const name of Object.keys(c.runeKnightEffects||{}))if(!runeKnightEffect(c,name))delete c.runeKnightEffects[name];
}
function runeKnightStart(c,name,minutes,details={}){
  c.runeKnightEffects={...c.runeKnightEffects,[name]:{...details,until:Date.now()+minutes*60000}};
}
function runeKnightDie(c){
  const level=runeKnightLevel(c);
  return level>=18?10:level>=10?8:6;
}
function runeKnightDamage(c,critical){
  const might=runeKnightEffect(c,"might");
  if(!might||might.used)return "Giant’s Might damage is unavailable this turn.";
  might.used=true;
  return roll("Giant’s Might",`${critical?2:1}d${runeKnightDie(c)}`,"damage","Use the triggering attack’s damage type.");
}
function runeKnightInvoke(c,name,choice){
  const rune=KNIGHT_RUNES[name],dc=8+c.prof+c.mods.con;
  if(rune.minutes)runeKnightStart(c,name,rune.minutes);
  if(name==="Fire")return roll("Fire Rune",choice==="critical"?"4d6":"2d6","damage",`Fire damage. STR save DC ${dc}. ${rune.effect}`);
  return `${name} Rune. ${name==="Stone"?`WIS save DC ${dc}. `:""}${rune.effect}`;
}
function runeKnightActions(c,add){
  const level=runeKnightLevel(c),owner="Rune Knight";
  if(level<3)return;
  add("Rune Knight training","Passive","Proficiency with Smith’s Tools and the Giant language.",null,owner);
  add("Rune Carver inscriptions","After a long rest","Choose one object you can hold or wear for each known rune. One rune per object. Equip the inscribed object to carry or wear its rune in play.",null,owner);
  const able=!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key));
  const might=runeKnightEffect(c,"might"),die=runeKnightDie(c);
  if(able)add("Giant's Might","Bonus action",`For 1 minute, grow if space permits and gain advantage on STR checks and saves. Add 1d${die} to one weapon or unarmed hit on each of your turns.`,"runeKnightMight",owner);
  if(might){
    if(able&&!might.used)add("Giant’s Might damage","On a hit on your turn",`Add 1d${die} damage to a confirmed weapon or unarmed hit.`,null,owner);
    if(might.used)add("Begin Giant’s Might turn","Start of your turn","Allow the bonus damage on your new turn.",null,owner);
    add("End Giant’s Might","After 1 minute","Clear the transformation and extra reach.",null,owner);
  }
  for(const name of runeKnightKnown(c)){
    const rune=KNIGHT_RUNES[name],worn=runeKnightWorn(c,name),res="runeKnight"+name;
    const item=(c.inv||[]).find(item=>item.id===c.runeKnightInscriptions?.[name]);
    add(`${name} Rune`,"While wearing or carrying its inscription",`${rune.passive} ${item?`${item.n}${worn?" is equipped.":" is unequipped."}`:"Inscribe an eligible object, then equip it."}`,null,owner);
    if(able&&worn)add(`Invoke ${name} Rune`,rune.when,`${rune.trigger?rune.trigger+" ":""}${rune.effect}`,res,owner);
  }
  if(able&&runeKnightEffect(c,"Storm"))add("Storm Rune foresight","Reaction","Confirm an attack, save, or check by you or another visible creature within 60 feet. Apply your chosen advantage or disadvantage to that roll.",null,owner);
  if(able&&level>=7)add("Runic Shield","Reaction","Confirm another visible creature within 60 feet was hit. The attacker rerolls the d20 and uses the new roll.","runeKnightShield",owner);
  if(level>=10)add("Great Stature","When gained","Roll 3d4 once and grow that many inches permanently.",null,owner);
}
function starDruidLevel(c){
  const ed=edOf(c),name=ed==="2014"?"Circle of Stars":"Circle of the Stars";
  const level=characterSubclassLevel(c,"Druid",name);
  if(!level)return 0;
  const entry=subclassEntry(ed,"Druid",name,true,characterSubclassPrinting(c,"Druid"));
  return (ed==="2014"?entry?.book&&entry.src==="tce":!entry)?level:0;
}
const STAR_FORMS=[["archer","Archer"],["chalice","Chalice"],["dragon","Dragon"]];
function starryForm(c){
  const form=c.active?.["Starry Form"];
  if(!form||!starDruidLevel(c)||c.death?.dead||(+c.starryFormUntil>0&&Date.now()>=c.starryFormUntil)||COND_INCAP.some(key=>condOn(c,key)))return "";
  return STAR_FORMS.some(([id])=>id===form)?form:"";
}
function endStarryForm(c){
  if(c.active)delete c.active["Starry Form"];
  delete c.starryFormUntil;
}
function syncStarDruid(c){
  const level=starDruidLevel(c);
  if(c.active?.["Starry Form"]&&!starryForm(c))endStarryForm(c);
  if(level<6)delete c.starsOmen;
  if(level&&c.used&&Object.hasOwn(c.used,"sub:star-map")){
    c.used.starMapGuidingBolt=Math.max(0,+c.used.starMapGuidingBolt||0)+Math.max(0,+c.used["sub:star-map"]||0);
    delete c.used["sub:star-map"];
  }
}
function xgeFighterLevel(c,name){
  const level=characterSubclassLevel(c,"Fighter",name);
  const source=level&&subclassEntry(edOf(c),"Fighter",name,false,characterSubclassPrinting(c,"Fighter"));
  return source?.book&&source.src==="xge"?level:0;
}
function samuraiInitiative(c){
  if(xgeFighterLevel(c,"Samurai")<10||!(+c.used?.fightingSpirit>=3))return false;
  c.used.fightingSpirit=2;
  return true;
}
function warcraftSubclassOwner(c,name,classes){
  if(edOf(c)!=="2024")return null;
  for(const cls of classes){
    const level=characterSubclassLevel(c,cls,name);
    if(!level)continue;
    const entry=subclassEntry("2024",cls,name,true,characterSubclassPrinting(c,cls));
    if(entry?.book&&entry.src==="wow")return {cls,level};
  }
  return null;
}
const demonHunterOwner=c=>warcraftSubclassOwner(c,"Demon Hunter",["Demon Hunter","Ranger"]);
const spiritualGuardianOwner=c=>warcraftSubclassOwner(c,"Path of the Spiritual Guardian",["Shaman","Barbarian"]);
const ebonBladeOwner=c=>warcraftSubclassOwner(c,"Oath of the Ebon Blade",["Death Knight","Paladin"]);
const draconicSorceryOwner=c=>{
  if(edOf(c)!=="2024")return null;
  const evoker=warcraftSubclassOwner(c,"Draconic Sorcery",["Evoker"]);
  if(evoker)return evoker;
  const level=characterSubclassLevel(c,"Sorcerer","Draconic Sorcery");
  return level&&!subclassEntry("2024","Sorcerer","Draconic Sorcery",true,characterSubclassPrinting(c,"Sorcerer"))?{cls:"Sorcerer",level}:null;
};
function demonFragments(c){
  const level=demonHunterOwner(c)?.level||0;
  return level>=3?Math.max(1,c.mods.wis)+(level>=13?1:0)+(level>=17?1:0):0;
}
function demonHunterInitiative(c){
  if((demonHunterOwner(c)?.level||0)<15||!(+c.used?.soulFragments>=demonFragments(c)))return false;
  c.used.soulFragments=demonFragments(c)-1;
  return true;
}
function samuraiDeathReady(c){
  return xgeFighterLevel(c,"Samurai")>=18&&!c.death?.dead&&!(+c.used?.strengthBeforeDeath>0)&&
    !COND_INCAP.some(key=>condOn(c,key));
}
function endSamuraiDeathTurn(c){
  if(!c.samuraiDeathTurn)return [];
  delete c.samuraiDeathTurn;
  return !c.death?.dead&&+c.hpCur===0?pcFellUnconscious(c):[];
}
function cavalierWeapons(c){
  return (c.attacks||[]).filter(a=>a.iid&&a.melee&&!a.save);
}
function cavalierWardingReady(c){
  return !c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))&&(cavalierWeapons(c).length>0||
    (c.inv||[]).some(item=>item.eq&&+item.qty>0&&eqArmorOf(item,edOf(c))?.cat==="Shield"));
}
function sporesLevel(c){
  const level=characterSubclassLevel(c,"Druid","Circle of Spores");
  const entry=level&&subclassEntry(edOf(c),"Druid","Circle of Spores",false,characterSubclassPrinting(c,"Druid"));
  return entry?.book&&["ggr","tce"].includes(entry.src)?level:0;
}
function sporesActive(c){return sporesLevel(c)>=2&&+c.hpTemp>0&&!!c.active?.["Symbiotic Entity"];}
function endSymbioticEntity(c){
  if(!c.active)return;
  delete c.active["Symbiotic Entity"];
  delete c.active["Spreading Spores"];
}
function sporesDamage(c,name,text){
  const level=sporesLevel(c),die=level>=14?10:level>=10?8:level>=6?6:4;
  return area(name,`${sporesActive(c)?2:1}d${die}`,"con",8+c.prof+c.mods.wis,"necrotic",text,{noneOnSave:true,singleTarget:true,chooseTargets:true});
}
function fungalZombieStat(){
  return dmData("monsterData")["2014"]?.find(mon=>mon.n==="Zombie"&&mon.type==="undead");
}
function fungalZombiePresent(z,encounter){
  if(!z.fungal)return true;
  return encounter
    ? !["Done","Completed"].includes(encounter.status)&&(+encounter.round||1)<z.fungal.endRound
    : Date.now()<z.fungal.expiresAt;
}
function fungalCorpseChoices(c){
  if(sporesLevel(c)<6||c.death?.dead||COND_INCAP.some(key=>condOn(c,key))||!fungalZombieStat())return [];
  const options=[["sheet","Confirm an eligible recent death and track on character sheet"]];
  if(Store.readOnly||window.Portal?.cloud&&!Portal.isDM())return options;
  for(const campaign of Store.list()){
    const owner=(campaign.party||[]).find(p=>p.pcId===c.id);
    if(!owner)continue;
    for(const encounter of campaign.encounters||[]){
      if(encounter.status!=="Active")continue;
      const claimed=new Set(encounter.enemies.filter(row=>row.fungal?.endRound>0).map(row=>row.fungal.corpseId));
      for(const corpse of encounter.enemies){
        if(corpse.hp>0||corpse.fungal||claimed.has(corpse.id))continue;
        const ed=corpse.statEdition||edOf(c),mon=dmData("monsterData")[ed]?.find(mon=>mon.n===corpse.stat)
          || campaign.bestiary?.find(mon=>mon.name===corpse.stat)?.statBlock;
        if(!mon||!["beast","humanoid"].includes(mon.type?.toLowerCase())||!["small","medium"].includes(mon.size?.toLowerCase()))continue;
        const key=JSON.stringify([campaign.id,encounter.id,owner.id,corpse.id]);
        options.push([key,`${corpse.name} · ${encounter.name} · confirm recent death within 10 feet`]);
      }
    }
  }
  return options;
}
function animateFungalZombie(c,selection){
  const stat=fungalZombieStat();
  const zombie={id:uid("fungal"),name:"Fungal Zombie",stat:stat.n,statEdition:"2014",hp:1,max:stat.hp,ac:stat.ac,cr:stat.cr,init:"",cond:"",fungal:{}};
  if(selection==="sheet"){
    zombie.fungal.expiresAt=Date.now()+3600000;
    c.fungalZombies=(c.fungalZombies||[]).filter(row=>fungalZombiePresent(row));
    zombie.name+=c.fungalZombies.length?` ${c.fungalZombies.length+1}`:"";
    c.fungalZombies.push(zombie);
    return "The zombie is on your character sheet. Its turn follows yours.";
  }
  const [campaignId,encounterId,ownerId,corpseId]=JSON.parse(selection);
  const campaign=Store.get(campaignId),encounter=findEnc(campaign,encounterId);
  zombie.name=`Fungal Zombie (${encounter.enemies.find(row=>row.id===corpseId).name})`;
  zombie.fungal={ownerId,corpseId,endRound:(+encounter.round||1)+600};
  encounter.enemies.push(zombie);
  Store.save(campaign);rerenderEnc(campaign,encounter);
  return `${zombie.name} joined ${encounter.name} immediately after your initiative.`;
}
function fungalZombieSlam(zombie,kind){
  if(zombie.hp<=0)return "The zombie can’t attack at 0 HP.";
  return kind==="hit"
    ? rollMsg(zombie.name+" · Slam","1d20+3","Confirm one melee target within 5 feet on the zombie’s turn.")
    : roll(zombie.name+" · Slam","1d6+1","damage","Bludgeoning damage on a confirmed hit.");
}
function fungalSheetHTML(c){
  return (c.fungalZombies||[]).filter(row=>fungalZombiePresent(row)).map(row=>{
    const button=(action,label)=>`<button type="button" class="btn sm" data-fungal-id="${esc(row.id)}" data-fungal-action="${action}">${label}</button>`;
    return `<div class="abl"><div class="abl-h"><b>${esc(row.name)}</b><span class="tag">AC 8 · 20 ft.</span></div>
      <label>Current HP <input type="number" aria-label="${esc(row.name)} current HP" value="${esc(row.hp)}" min="0" max="${esc(row.max)}" data-fungal-hp="${esc(row.id)}"> / ${esc(row.max)}</label>
      <p>Acts after your turn and obeys mental commands. Its only action is one melee attack. If it takes lethal nonradiant, noncritical damage, resolve Undead Fortitude (CON +3, DC 5 + damage taken).</p>
      <div class="row">${row.hp?button("hit","Roll Slam")+button("damage","Roll damage"):button("fortitude","Resolve Undead Fortitude")}${button("expire","End animation")}</div></div>`;
  }).join("");
}
function fungalSheetAction(c,id,op){
  const z=(c.fungalZombies||[]).find(row=>row.id===id);
  if(!z||!fungalZombiePresent(z))return "This zombie’s animation ended.";
  if(op==="expire"){c.fungalZombies=c.fungalZombies.filter(row=>row!==z);return "The zombie collapses.";}
  if(op==="fortitude"&&!z.hp){z.hp=1;return "Zombie restored to 1 HP after the successful table save.";}
  if(op==="hit"||op==="damage")return fungalZombieSlam(z,op);
  return "";
}
function arcaneArcherPrint(c){
  const entry=subclassEntry(edOf(c),"Fighter","Arcane Archer",false,characterSubclassPrinting(c,"Fighter"));
  return entry?.book&&["au","xge"].includes(entry.src)?entry.src:"";
}
function arcaneArcherLevel(c){
  const level=characterSubclassLevel(c,"Fighter","Arcane Archer");
  return level&&arcaneArcherPrint(c)?level:0;
}
function revisedArcaneArcher(c){return arcaneArcherLevel(c)>0&&arcaneArcherPrint(c)==="au";}
function arcaneArcherWeapons(c,requireAmmunition=true,legacyBows=false){
  const ed=edOf(c);
  return (c.inv||[]).filter(i=>i.id&&i.eq&&+i.qty>0).flatMap(item=>{
    const weapon=eqWeaponOf(item,ed);
    if(legacyBows&&!["Shortbow","Longbow"].includes(weapon?.n))return [];
    const ammunition=weapon?.st?.some(([key,value])=>key==="Properties"&&/\bAmmunition\b/i.test(value));
    const attack=weapon&&(!requireAmmunition||ammunition)&&eqAttack(c,item,weapon);
    return attack&&(!attack.melee||(!requireAmmunition&&attack.thrown))?[{item,attack}]:[];
  });
}
function arcaneShotChoices(c){
  if(arcaneArcherLevel(c)<3||c.arcaneShotUsedThisTurn||c.death?.dead)return [];
  const revised=revisedArcaneArcher(c);
  const selections=[...new Set(choiceOf(c,"Arcane Shot Options").map(name=>String(name).replace(/ Shot$/," Arrow")))];
  const rules=revised?REVISED_ARCANE_SHOTS:LEGACY_ARCANE_SHOTS;
  const shots=selections.filter(name=>Object.hasOwn(rules,name)).slice(0,CHOICES["Arcane Shot Options"].n(c));
  return arcaneArcherWeapons(c,true,!revised).flatMap(({item})=>shots.map(name=>[
    JSON.stringify([name,item.id]),`${revised?name.replace(/ Arrow$/," Shot"):name} · ${item.n}`
  ]));
}
function arcaneShotUse(c,selection){
  const [id,weaponId]=JSON.parse(selection),level=arcaneArcherLevel(c),revised=revisedArcaneArcher(c);
  let [dice,type,effect]=REVISED_ARCANE_SHOTS[id];
  const name=revised?id.replace(/ Arrow$/," Shot"):id;
  const die=revised?(level>=18?12:level>=15?10:level>=10?8:6):6;
  if(!revised){
    const [base,improved,damageType,rider]=LEGACY_ARCANE_SHOTS[id];
    dice=level>=18?improved:base;
    type=damageType;
    effect=rider.replace("{dice}",`${dice}d6`);
  }
  const expr=`${dice}d${die}`,dc=8+c.prof+c.mods.int;
  c.arcaneShotUsedThisTurn=true;
  if(id==="Piercing Arrow"||id==="Seeking Arrow"){
    const equipped=arcaneArcherWeapons(c).find(({item})=>item.id===weaponId);
    const attack=(c.attacks||[]).find(a=>a.iid===weaponId)||equipped.attack;
    const weapon=rollDice(attack.dmg||attack.die+sgn(attack.mod)),extra=rollDice(expr);
    return `${name} · Dexterity save DC ${dc}, no attack roll. ${weapon.total} ${attack.type} weapon damage and ${extra.total} ${type} damage, ${Math.floor((weapon.total+extra.total)/2)} total on a successful save. ${effect} Resolve damage types and defenses separately.`;
  }
  const text=`${effect}${id==="Bursting Arrow"?"":` ${!revised&&id==="Grasping Arrow"?"Athletics":"Save"} DC ${dc}.`}`;
  if(!dice)return `${name} · ${text}`;
  const damage=`${type} damage on a confirmed hit. ${text}${revised&&id==="Enfeebling Arrow"?` Roll d${die} for the reduction.`:""}`;
  return id==="Bursting Arrow"?area(name,expr,null,0,type,damage,{chooseTargets:true}):roll(name,expr,"damage",damage);
}
function arcaneArcherInitiative(c){
  const level=arcaneArcherLevel(c),revised=revisedArcaneArcher(c),used=+c.used?.arcaneShot||0;
  const max=revised?Math.max(1,c.mods.int):2;
  if(revised?(level<10||used===0):(level<15||used<max))return false;
  c.used.arcaneShot=Math.max(0,Math.min(max,+c.used.arcaneShot)-1);
  return true;
}
function archerAttackChoices(c){return arcaneArcherWeapons(c,true,!revisedArcaneArcher(c)).map(({item})=>[item.id,item.n]);}
function archerReroll(c,id,label,requireAmmunition=true){
  const {item,attack:base}=arcaneArcherWeapons(c,requireAmmunition).find(({item})=>item.id===id);
  const attack=(c.attacks||[]).find(a=>a.iid===item.id)||base;
  const outcome=rollD20(c,`${label} · ${item.n}`,attack.hit,"attack",attack.ab,{tags:attack.tags,crit:attack.crit});
  ROLL.lastCrit=outcome.crit?attack.name:"";
  return null;
}

// Legacy dragon and sun monk abilities use the owning Monk level, not total level.
const legacyMonkSub=(c,name)=>edOf(c)==="2014"?characterSubclassLevel(c,"Monk",name):0;
const dragonMonk=c=>legacyMonkSub(c,"Way of the Ascendant Dragon");
const sunMonk=c=>legacyMonkSub(c,"Way of the Sun Soul");
const dragonElements=["acid","cold","fire","lightning","poison"];
function legacyMonkPools(c){
 const l=dragonMonk(c),R=[];
 if(l>=3)R.push({key:"dragonPresence",name:"Draconic Presence",max:1,recharge:"long"},{key:"dragonBreath",name:"Breath of the Dragon",max:c.prof,recharge:"long"});
 if(l>=6)R.push({key:"dragonWings",name:"Wings Unfurled",max:c.prof,recharge:"long"});
 if(l>=11)R.push({key:"dragonAura",name:"Aspect of the Wyrm",max:1,recharge:"long"});
 return R;
}
function legacyMonkActions(c){
 const d=dragonMonk(c),s=sunMonk(c),A=[],add=(name,when,text,res,owner)=>A.push({name,when,text,res,owner});
 const dragon="Way of the Ascendant Dragon",sun="Way of the Sun Soul";
 if(d>=3){
  add("Draconic Presence","On failed CHA check","Reroll failed Intimidation or Persuasion using Reaction; spend use only on success.","dragonPresence",dragon);
  add("Breath of the Dragon","Replace attack","Dexterity save against ki DC; "+(d>=11?3:2)+" Martial Arts dice of chosen damage, half on success. Free uses, then 2 ki; at Monk 17 add 1 ki for augmented breath.","dragonBreath",dragon);
 }
 if(d>=6)add("Wings Unfurled","On Step of the Wind","Fly at walking speed until your turn ends; confirm Step of the Wind already used.","dragonWings",dragon);
 if(d>=11){add("Aspect of the Wyrm","Bonus action","10-foot aura for 1 minute: resistance or fear; free once per Long Rest, otherwise 3 ki.","dragonAura",dragon);add("Frightful Presence (Wyrm)","Bonus action","While fear aura active, choose a creature in aura; Wisdom save or Frightened for 1 minute, repeating save at end of its turns.",null,dragon);}
 if(d>=17)add("Explosive Fury (Wyrm)","On aura activation","Chosen visible creatures inside aura save vs ki DC or take 3d10 selected elemental damage.",null,dragon);
 if(s>=3)add("Radiant Sun Bolt","Attack / Bonus action","30-foot ranged spell attack, Dexterity for hit/damage; after using it in Attack action, spend 1 ki for two further bolts as Bonus Action.",null,sun);
 if(s>=6)add("Searing Arc Strike","Bonus action after Attack","Spend 2 ki for Burning Hands at level 1; each extra ki raises spell level by 1, cost at most half Monk level.","ki",sun);
 if(s>=11)add("Searing Sunburst","Action","150-foot range, 20-foot sphere, Constitution save for no damage; 2d6 radiant +2d6 per ki (max 3).",null,sun);
 if(s>=17)add("Sun Shield","Bonus action","Toggle bright 30-foot/dim 30-foot aura; while illuminated, melee hits against you allow Reaction radiant retaliation of 5 + WIS.",null,sun);
 if(s>=17)add("Sun Shield retaliation","Reaction","When hit by a melee attack while light is active, attacker takes 5 + WIS radiant.",null,sun);
 return A;
}
function monkResource(c,key){return pcResources(c).find(r=>r.key===key);}
function monkCanPay(c,key,n){const r=monkResource(c,key);return !!r&&resLeft(c,r)>=n;}
function monkPay(c,key,n){if(!monkCanPay(c,key,n))return false;c.used=c.used||{};c.used[key]=(+c.used[key]||0)+n;return true;}
function dragonBreathChoices(c){
 const l=dragonMonk(c),free=monkCanPay(c,"dragonBreath",1),base=free?0:2,out=[];
 if(l<3)return out;
 for(const type of dragonElements){
  if(base===0||monkCanPay(c,"ki",base))for(const shape of ["cone","line"])out.push([type+":"+shape+":normal",type+" "+shape+" · "+(base?base+" ki":"free use")]);
  if(l>=17&&monkCanPay(c,"ki",base+1))for(const shape of ["cone","line"])out.push([type+":"+shape+":augmented",type+" augmented "+shape+" · "+(base+1)+" ki"+(free?" + free use":"")]);
 }return out;
}
function dragonBreathUse(c,ch){
 const [type,shape,mode]=String(ch).split(":"),free=monkCanPay(c,"dragonBreath",1),aug=mode==="augmented",cost=(free?0:2)+(aug?1:0);
 if(!dragonBreathChoices(c).some(x=>x[0]===ch))return "Unavailable breath option.";
 if(cost&&!monkPay(c,"ki",cost))return "Insufficient ki.";
 if(free)monkPay(c,"dragonBreath",1);
 const range=aug?(shape==="cone"?"60-ft cone":"90-ft by 5-ft line"):(shape==="cone"?"20-ft cone":"30-ft by 5-ft line");
 return roll("Breath of the Dragon",(aug?4:dragonMonk(c)>=11?3:2)+"d"+maDie(c),"damage",type+" damage; "+range+"; DEX save DC "+(8+c.prof+c.mods.wis)+" for half. Replace one Attack-action attack.",true);
}
function dragonAuraChoices(c){
 if(dragonMonk(c)<11||!monkCanPay(c,"dragonAura",1)&&!monkCanPay(c,"ki",3))return [];
 return [["fear","Frightful Presence"],...dragonElements.map(x=>[x,x+" resistance"])];
}
function dragonAuraStart(c,ch){
 const key=monkCanPay(c,"dragonAura",1)?"dragonAura":"ki",cost=key==="ki"?3:1;
 if(!monkPay(c,key,cost)){delete c.active["Aspect of the Wyrm"];return "Insufficient uses.";}
 c.dragonFuryPending=dragonMonk(c)>=17; return "Aspect of the Wyrm active for 1 minute; confirm aura targets and expiry at the table."+(c.dragonFuryPending?" Resolve Explosive Fury now.":"");
}
function dragonPresenceChoices(c){return c.dragonPresencePending?[["success","Reroll succeeded"],["failure","Reroll failed"]]:monkCanPay(c,"dragonPresence",1)?[["intimidation","Reroll Intimidation"],["persuasion","Reroll Persuasion"]]:[];}
function dragonPresenceUse(c,ch){
 if(ch==="success"||ch==="failure"){if(!c.dragonPresencePending)return "No pending reroll.";delete c.dragonPresencePending;if(ch==="success"){if(!monkPay(c,"dragonPresence",1))return "Use unavailable.";return "Success confirmed; use expended.";}return "Failure confirmed; use retained.";}
 if(!monkCanPay(c,"dragonPresence",1)||c.dragonPresencePending)return "Unavailable.";
 const skill=c.skills.find(x=>x.s.toLowerCase()===ch),value=skill?skill.v:c.mods.cha,r=rollDice("1d20"+sgn(value));
 c.dragonPresencePending=true;return "Draconic Presence: "+r.text+". Confirm success or failure.";
}

// Portent stores actual foretelling rolls, not just a generic use counter.
function portentCount(c){
 const l=characterSubclassLevel(c,"Wizard",edOf(c)==="2024"?"Diviner":"School of Divination");
 return l>=14?3:l>0?2:0;
}
function portentDice(c){
 const n=portentCount(c),p=c.portent;
 return n&&p?.edition===edOf(c)&&Array.isArray(p.dice)?p.dice.slice(0,n):[];
}
function rollPortents(c,rest=false){
 const n=portentCount(c);if(!n)return "Portent is unavailable.";
 if(!rest&&c.portent?.edition===edOf(c)&&Array.isArray(c.portent.dice))return "Foretelling dice have already been recorded; finish a Long Rest.";
 const spent=rest?0:Math.min(n,Math.max(0,Math.trunc(+(c.used||{})[subAblKey("Portent")]||0)));
 c.portent={edition:edOf(c),dice:Array.from({length:n},(_,i)=>({value:rollDice("1d20").total,spent:i<spent})),turnUsed:false};
 return "Portent: "+c.portent.dice.map(d=>d.value+(d.spent?" (spent)":"")).join(", ")+".";
}
function portentChoices(c){
 if(!portentCount(c))return [];
 if(!portentDice(c).length)return [["init","Record foretelling dice (confirm no previous rolls)"]];
 if(c.portent.turnUsed)return [["next","Confirm a new creature turn"]];
 return portentDice(c).flatMap((d,i)=>!d.spent&&Number.isInteger(d.value)&&d.value>=1&&d.value<=20?[[String(i),"Die "+(i+1)+": "+d.value]]:[]);
}
function usePortent(c,ch){
 if(!portentChoices(c).some(([id])=>id===ch))return "Portent option unavailable.";
 if(ch==="init")return rollPortents(c);
 if(ch==="next"){c.portent.turnUsed=false;return "Portent turn limit reset; confirm a different creature turn.";}
 const d=c.portent.dice[+ch];d.spent=true;c.portent.turnUsed=true;
 return "Portent: replace the chosen visible creature's attack, ability check or saving throw d20 with "+d.value+". Choose before the roll; apply modifiers and target manually.";
}
// Ward HP is separate from character HP and temporary HP.
function arcaneWardLevel(c){return characterSubclassLevel(c,"Wizard",edOf(c)==="2024"?"Abjurer":"School of Abjuration");}
function arcaneWardMax(c){const l=arcaneWardLevel(c);return l?Math.max(0,2*l+(+c.mods?.int||0)):0;}
function arcaneWardHP(c){return arcaneWardLevel(c)&&c.arcaneWard?.edition===edOf(c)?Math.max(0,Math.min(arcaneWardMax(c),Math.trunc(+c.arcaneWard.hp||0))):0;}
function arcaneWardExists(c){return !!(arcaneWardLevel(c)&&c.arcaneWard?.edition===edOf(c));}
function arcaneWardCastEligible(c,sp,how,slot,ed=edOf(c)){
 return ed===edOf(c)&&arcaneWardLevel(c)>0&&+sp?.l>0&&String(sp.s).toLowerCase()==="abjuration"&&+slot>=1&&(ed==="2014"||/^slot[1-9]$|^pact$/.test(how));
}
function arcaneWardOnCast(c,sp,how,slot,create=true,ed=edOf(c)){
 if(!arcaneWardCastEligible(c,sp,how,slot,ed))return "";
 const before=arcaneWardHP(c);
 if(!arcaneWardExists(c)){if(!create)return "";c.arcaneWard={edition:ed,hp:arcaneWardMax(c)};return "Arcane Ward created: "+arcaneWardHP(c)+" HP.";}
 c.arcaneWard.hp=Math.min(arcaneWardMax(c),before+2*slot);
 return "Arcane Ward: "+arcaneWardHP(c)+"/"+arcaneWardMax(c)+" HP ("+(arcaneWardHP(c)-before)+" restored).";
}
function arcaneWardAbsorb(c,damage){
 const n=Math.max(0,Math.trunc(+damage||0)),absorbed=Math.min(n,arcaneWardHP(c));
 if(absorbed)c.arcaneWard.hp=arcaneWardHP(c)-absorbed;
 return {absorbed,left:n-absorbed};
}
function arcaneWardRechargeOptions(c){
 if(edOf(c)!=="2024"||!arcaneWardExists(c)||arcaneWardHP(c)>=arcaneWardMax(c))return [];
 return pcResources(c).filter(r=>(/^slot[1-9]$/.test(r.key)||r.key==="pact")&&resLeft(c,r)>0).map(r=>[r.key,r.name]);
}
function arcaneWardRecharge(c,key){
 if(!arcaneWardRechargeOptions(c).some(([id])=>id===key))return "No eligible ward recovery.";
 const r=pcResources(c).find(r=>r.key===key),l=key==="pact"?+(r.name.match(/level (\d)/)||[])[1]:+key.slice(4);
 if(!l)return "Invalid spell slot.";
 c.used=c.used||{};c.used[key]=(+c.used[key]||0)+1;
 c.arcaneWard.hp=Math.min(arcaneWardMax(c),arcaneWardHP(c)+2*l);
 return "Arcane Ward: "+arcaneWardHP(c)+"/"+arcaneWardMax(c)+" HP.";
}
function projectedWardOptions(c){
 return arcaneWardLevel(c)>=6?Array.from({length:arcaneWardHP(c)},(_,i)=>[String(i+1),"Absorb "+(i+1)+" damage"]):[];
}
function projectedWardUse(c,ch){
 if(!projectedWardOptions(c).some(([id])=>id===ch))return "Projected Ward unavailable.";
 const a=arcaneWardAbsorb(c,+ch);
 return "Projected Ward absorbs "+a.absorbed+" damage. Confirm Reaction, visible creature within 30 ft and its remaining damage; apply that remainder manually.";
}
function expertDivinationOptions(c,sp,how,slot,ed=edOf(c)){
 if(ed!==edOf(c)||portentCount(c)===0||clsLv(c,"Wizard")<6||String(sp?.s).toLowerCase()!=="divination"||!/^slot[2-9]$|^pact$/.test(how)||slot<2)return [];
 return pcResources(c).flatMap(r=>{
  const l=/^slot[1-9]$/.test(r.key)?+r.key.slice(4):r.key==="pact"?+(r.name.match(/level (\d)/)||[])[1]:0;
  return l>=1&&l<=5&&l<slot&&r.key!==how&&resLeft(c,r)<r.max?[[r.key,r.name]]:[];
 });
}
function expertDivinationRecover(c,sp,how,slot,key,ed=edOf(c)){
 if(!expertDivinationOptions(c,sp,how,slot,ed).some(([id])=>id===key))return "";
 c.used[key]=Math.max(0,(+c.used[key]||0)-1);
 return "Expert Divination restored one "+key.replace("slot","level ")+" slot.";
}
function spellBreakerEligible(c,sp,how,ed=edOf(c)){
 return ed==="2024"&&ed===edOf(c)&&arcaneWardLevel(c)>=10&&["Counterspell","Dispel Magic"].includes(sp?.n)&&/^slot[1-9]$|^pact$/.test(how);
}
function spellBreakerRecord(c,sp,how,ed=edOf(c)){
 delete c.spellBreakerPending;
 if(!spellBreakerEligible(c,sp,how,ed))return false;
 const n=+(c.used||{})[how]||0;if(n<=0)return false;
 c.spellBreakerPending={edition:ed,name:sp.n,key:how,used:n};return true;
}
function spellBreakerResolve(c,ch){
 const p=c.spellBreakerPending;
 if(!p||!spellBreakerEligible(c,{n:p.name},p.key,p.edition)||!["failed","stopped"].includes(ch))return "No eligible Spell Breaker casting.";
 delete c.spellBreakerPending;
 if(ch==="stopped")return "Spell stopped; slot remains spent.";
 if((+c.used?.[p.key]||0)!==p.used)return "Slot counter changed; reconcile this casting manually.";
 c.used[p.key]=Math.max(0,p.used-1);
 return "Spell Breaker: restored the slot spent on "+p.name+".";
}
function wizardSubclassCleanup(c){
 if(!portentCount(c)){delete c.portent; if(c.used)delete c.used[subAblKey("Portent")];}
 if(!arcaneWardLevel(c)){delete c.arcaneWard;}
 if(edOf(c)!=="2024"||arcaneWardLevel(c)<10)delete c.spellBreakerPending;
 else if(arcaneWardExists(c))c.arcaneWard.hp=arcaneWardHP(c);
 if(c.conc?.spell==="Mantle of Majesty"&&!majestyLevel(c)) {delete c.conc;delete c.concCheck;}
}
// Revised Goliath traits are mutually exclusive by chosen ancestry.
const GIANT_BOONS={
 "Cloud Giant":{name:"Cloud's Jaunt",when:"Bonus action",text:"Teleport up to 30 ft to a visible unoccupied space."},
 "Fire Giant":{name:"Fire's Burn",when:"After a damaging attack hit",text:"Deal 1d10 additional fire damage to the target."},
 "Frost Giant":{name:"Frost's Chill",when:"After a damaging attack hit",text:"Deal 1d6 additional cold damage and reduce the target’s Speed by 10 ft until your next turn begins."},
 "Hill Giant":{name:"Hill's Tumble",when:"After a damaging attack hit",text:"Give a Large or smaller target the Prone condition."},
 "Stone Giant":{name:"Stone's Endurance",when:"Reaction when damaged",text:"Reduce incoming damage by 1d12 plus your Constitution modifier."},
 "Storm Giant":{name:"Storm's Thunder",when:"Reaction when damaged",text:"Deal 1d8 thunder damage to the creature that damaged you, if it is within 60 ft."}
};
const LEGACY_AASIMAR_FORMS={
  "Radiant Soul (Aasimar)":{lineage:"Protector Aasimar",mode:"wings"},
  "Radiant Consumption":{lineage:"Scourge Aasimar",mode:"radiance"},
  "Necrotic Shroud (Aasimar)":{lineage:"Fallen Aasimar",mode:"shroud"}
};
function eladrinFeyStepChoices(c){
  const choices=[["self","Confirm a visible, open destination within 30 ft"]];
  if(totalLv(c)>=3&&eladrinSeason(c)==="Spring")choices.push(["ally","Confirm a willing creature you touch within 5 ft and an open destination you can see within 30 ft"]);
  return choices;
}
function eladrinFeyStep(c,target){
  delete c.eladrinSeasonSwap;
  if(target==="ally")return "Spring Fey Step sends the confirmed creature to the chosen destination while you stay in place. Move the target at the table.";
  const text="Fey Step teleports you to the confirmed space. Move your character at the table.";
  if(totalLv(c)<3)return text;
  const dc=8+c.prof+c.mods.cha;
  switch(eladrinSeason(c)){
    case "Autumn": return text+` Up to two chosen creatures you can see within 10 ft of arrival make DC ${dc} Wisdom saves. On failure, you charm the creature for 1 minute or until you or an ally damages it.`;
    case "Winter": return text+` One chosen creature you could see within 5 ft of departure makes a DC ${dc} Wisdom save or is frightened of you until the end of your next turn.`;
    case "Summer": return text+` Each chosen creature you can see within 5 ft of arrival takes ${Math.max(1,c.mods.cha)} fire damage. Apply it to confirmed targets.`;
    default: return text;
  }
}
function ravenQueenBlessingActive(c){
  const blessing=c.ravenQueenBlessing;
  if(!blessing||!isTomeElf(c,"Shadar-kai")||totalLv(c)<3||c.death?.dead)return false;
  if(!blessing.encounterId)return true;
  const camp=Store.get(blessing.campaignId), encounter=camp&&findEnc(camp,blessing.encounterId);
  return encounter?.status==="Active"&&encounter.shadarBlessingEnds?.[c.id]!==blessing.id;
}
function startRavenQueenBlessing(c){
  const text="Blessing of the Raven Queen teleports you to the confirmed space. Move your character at the table.";
  if(totalLv(c)<3)return text;
  const camp=curCamp(), encounter=liveFight(camp);
  const member=camp?.party?.find(p=>p.pcId===c.id);
  const tracked=encounter&&member&&encOrder(camp,encounter).some(turn=>!turn.foe&&turn.key===member.id);
  c.ravenQueenBlessing={id:uid("raven"),...(tracked?{campaignId:camp.id,encounterId:encounter.id}:{})};
  return text+" You look ghostly and resist all damage until your next turn starts.";
}
function endEncounterRavenQueenBlessing(c,e,pc){
  const effect=pc?.ravenQueenBlessing;
  if(!effect||effect.campaignId!==c.id||effect.encounterId!==e.id||e.shadarBlessingEnds?.[pc.id]===effect.id)return false;
  e.shadarBlessingEnds={...e.shadarBlessingEnds,[pc.id]:effect.id};
  return true;
}
const REVISED_SHIFT="Shifting (revised Eberron)";
const SPECIES_FORMS={
  [REVISED_SHIFT]:{ed:"2024",resource:"efotaShift",level:1,minutes:1,uses:c=>c.prof,eligible:c=>revisedEberronSpecies(c,"shifter")&&["Beasthide","Longtooth","Swiftstride","Wildhunt"].includes(c.sub)},
  "Draconic Flight":{race:"Dragonborn",resource:"dflight",level:5,minutes:10},
  "Draconic Flight (Dracthyr)":{resource:"wowDracthyrFlight",level:5,minutes:10,eligible:c=>azerothSpecies(c,"dracthyr")},
  "Darkflight":{resource:"wowDarkflight",level:1,minutes:1,uses:c=>c.prof,eligible:c=>azerothSpecies(c,"worgen")},
  "Large Form":{race:"Goliath",resource:"large",level:5,minutes:10},
  "Celestial Revelation":{race:"Aasimar",resource:"crev",level:3,minutes:1},
  Stonecunning:{race:"Dwarf",resource:"stonecunning",level:1,minutes:10,uses:c=>c.prof},
  [EBERRON_SHIFTING]:{ed:"2014",race:"Shifter",resource:"eberronShift",level:1,minutes:1,recharge:"short",
    eligible:c=>Object.hasOwn(EBERRON_SHIFTER_SKILLS,c.sub)},
  ...Object.fromEntries(Object.entries(LEGACY_AASIMAR_FORMS).map(([name,form])=>[name,
    {...form,ed:"2014",race:"Aasimar",resource:"legacyRevelation",level:3,minutes:1}]))
};
function speciesFormAvailable(c,name){
  const form=SPECIES_FORMS[name];
  return edOf(c)===(form.ed||"2024")&&(!form.race||c.race===form.race)&&(!form.lineage||c.sub===form.lineage)&&(!form.eligible||form.eligible(c))&&totalLv(c)>=form.level;
}
function speciesFormActive(c,name){
  if(!c.active?.[name]||!speciesFormAvailable(c,name)||!(+c.speciesFormUntil>Date.now())||c.death?.dead)return false;
  if(name==="Draconic Flight (Dracthyr)")return dracthyrNatural(c);
  return name!=="Draconic Flight"||!COND_INCAP.some(key=>condOn(c,key));
}
function darakhulHungerBlocked(c){
  return tomeSpeciesTrait(c,"darakhul","Hunger for Flesh")&&!!c.tomeHunger?.blocked;
}
function darakhulHungerRecord(c,choice){
  if(!tomeSpeciesTrait(c,"darakhul","Hunger for Flesh")||c.death?.dead)return "";
  const state=c.tomeHunger={...(c.tomeHunger||{})};
  if(choice==="missed"){
    state.fed=false;state.blocked=true;c.exh=Math.min(6,exhOf(c)+1);
    pcRecompute(c);return "24 game hours without the required meal: gain one level of Exhaustion. Healing and exhaustion recovery are blocked until the recovery meal.";
  }
  if(choice==="fed"){state.fed=true;return "Recorded a daily meal of at least 1 pound of raw meat.";}
  if(choice==="feast"){state.fed=true;state.blocked=false;return "Recorded 10 pounds of raw meat consumed over at least one hour. Healing and exhaustion recovery are available again; existing exhaustion is not removed by the meal.";}
  return "";
}
function gearIntegratedEligible(c,i){
  if(!tomeLineage(c,"gearforged","Dwarf Chassis")||!i||Number(i.qty)!==1)return false;
  const w=eqWeaponOf(i,edOf(c));
  return !!w&&eqProficient(c,w)&&!(w.st||[]).some(([k,v])=>k==="Properties"&&/two[- ]handed/i.test(v));
}
function gearIntegratedArms(c){
  if(!tomeLineage(c,"gearforged","Dwarf Chassis"))return {};
  const out={};
  for(const arm of ["left","right"]){const id=c.tomeIntegratedArms?.[arm];if(id&&!Object.values(out).includes(id)&&gearIntegratedEligible(c,(c.inv||[]).find(i=>i.id===id)))out[arm]=id;}
  return out;
}
function gearIntegratedItem(c,id){return Object.values(gearIntegratedArms(c)).includes(id);}
function gearIntegrationChoices(c){
  const arms=gearIntegratedArms(c);
  return ["left","right"].flatMap(arm=>(c.inv||[]).filter(i=>gearIntegratedEligible(c,i)&&!Object.values(arms).includes(i.id)).map(i=>[JSON.stringify([arm,i.id]),"Confirm rest: "+i.n+" → "+arm+" arm"]));
}
function gearIntegrate(c,choice){
  if(!gearIntegrationChoices(c).some(([id])=>id===choice))return "Integration unavailable.";
  const [arm,id]=JSON.parse(choice);c.tomeIntegratedArms={...gearIntegratedArms(c),[arm]:id};
  pcRecompute(c);return "Integrated into "+arm+" arm. Confirm the short or long rest at the table.";
}
function gearRemoveIntegration(c,arm){
  const arms=gearIntegratedArms(c);if(!arms[arm])return "No integrated item in that arm.";
  delete arms[arm];c.tomeIntegratedArms=arms;pcRecompute(c);return "Integrated weapon removed using an action; it remains in your inventory.";
}
function syncSpeciesForm(c){
  if(!azerothSpecies(c,"vulpera"))delete c.wowNoseReady;
  if(!azerothSpecies(c,"worgen"))delete c.wowShiftInitiative;
  if(wowLineage(c,"troll")!=="Zandalari Troll")delete c.wowZandalariPending;
  if(!azerothSpecies(c,"goblin"))delete c.wowFuryTurn;
  if(!azerothSpecies(c,"forsaken")||c.death?.dead)delete c.wowGravePending;
  if(!azerothSpecies(c,"dracthyr")||c.wowVisage!==true)delete c.wowVisage;
  if(!lorwynSpecies(c,"lorwyn-changeling")||!["humanoid","beast"].includes(c.lflShape))delete c.lflShape;
  if(!revisedRavenloftSpecies(c,"dhampir")||c.death?.dead)delete c.rthwBiteBonus;
  if(!revisedRavenloftSpecies(c,"hexblood")||c.rthwEerieToken?.viewing&&(c.death?.dead||COND_INCAP.some(key=>condOn(c,key))))delete c.rthwEerieToken;
  if(!revisedRavenloftSpecies(c,"lupin"))delete c.rthwPounceTurn;
  if(!tomeLineage(c,"mushroomfolk","Morel"))delete c.tomeCamouflage;
  if(!tomeLineage(c,"mushroomfolk","Favored"))delete c.tomeRestfulSporesUsed;
  if(c.tomeIntegratedArms)c.tomeIntegratedArms=gearIntegratedArms(c);
  if(!tomeSpeciesTrait(c,"darakhul","Hunger for Flesh"))delete c.tomeHunger;
  for(const name of Object.keys(SPECIES_FORMS))if(c.active?.[name]&&!speciesFormActive(c,name))delete c.active[name];
  if(!aasimarTransformation(c))delete c.revelationTurn;
  if(!Object.keys(SPECIES_FORMS).some(name=>c.active?.[name]))delete c.speciesFormUntil;
  if(c.ravenQueenBlessing&&(!isTomeElf(c,"Shadar-kai")||totalLv(c)<3||c.death?.dead))delete c.ravenQueenBlessing;
  if(c.eladrinSeasonSwap&&!isTomeElf(c,"Eladrin"))delete c.eladrinSeasonSwap;
  if(c.speciesSunlight&&(!sunlightSensitive(c)||!Object.hasOwn(SUNLIGHT_EXPOSURE,c.speciesSunlight)))delete c.speciesSunlight;
  if(!revisedEberronSpecies(c,"changeling"))delete c.efotaShape;
  if(!revisedEberronSpecies(c,"kalashtar")){delete c.efotaDreamSkill;delete c.efotaDreamReady;}
  if(!revisedEberronSpecies(c,"khoravar")){delete c.efotaLethargyRests;delete c.efotaVersatility;delete c.efotaVersatilitySwap;delete c.efotaFeyGiftSwap;}
}
function startSpeciesForm(c,name){
  const minutes=SPECIES_FORMS[name].minutes;
  c.speciesFormUntil=Date.now()+minutes*60000;
  return `${name} active for ${minutes} minute${minutes===1?"":"s"}.`;

}
function aasimarTransformation(c){
  if(speciesFormActive(c,"Celestial Revelation"))return {mode:c.active["Celestial Revelation"],damage:c.prof,aura:c.prof};
  const form=Object.keys(LEGACY_AASIMAR_FORMS).find(name=>speciesFormActive(c,name));
  if(form)return {mode:LEGACY_AASIMAR_FORMS[form].mode,damage:totalLv(c),aura:Math.ceil(totalLv(c)/2),legacy:true};
  return null;
}
function legacyAasimarForm(c,name,mode){
  const msg=startSpeciesForm(c,name);
  if(mode!=="shroud")return msg;
  const dc=8+c.prof+c.mods.cha;
  return msg+` Each other creature within 10 feet that can see you makes a DC ${dc} Charisma save. A creature that fails is frightened of you until the end of your next turn.`;
}
function revisedShift(c){
  const extra=c.sub==="Beasthide"?rollDice("1d6").total:0;
  const amount=2*c.prof+extra;giveTemp(c,amount);
  return startSpeciesForm(c,REVISED_SHIFT)+` Temporary HP offered: ${amount}${extra?` (includes ${extra} from Beasthide)`:""}. Keep any higher amount already held.`+
    (c.sub==="Longtooth"?" You may make your Longtooth unarmed strike as part of shifting.":"");
}
function revisedShiftEffects(c){
  if(c.sub==="Beasthide")return {ac:[1,"Beasthide"],notes:["Beasthide: +1 AC while shifted."]};
  if(c.sub==="Longtooth")return {attacks:[{name:"Longtooth fangs (shift or bonus action)",die:"1d6",hit:c.mods.str+c.prof,mod:c.mods.str,
    ab:"str",type:"piercing",melee:true,unarmed:true,altNote:"Use on shifting or as a bonus action on another turn; damage option for an unarmed strike."}],
    notes:["Longtooth: bite on activation or as a bonus action on subsequent turns."]};
  if(c.sub==="Swiftstride")return {speed:[10,"Swiftstride"],notes:["Swiftstride: when a creature ends its turn within 5 feet, you may use your reaction to move up to 10 feet without provoking opportunity attacks."]};
  if(c.sub==="Wildhunt")return {notes:["Wildhunt: advantage on Wisdom checks; attackers within 30 feet cannot gain advantage against you unless you are incapacitated. Confirm distance at the table."]};
  return {};
}
function eberronShift(c){
  const base=Math.max(1,totalLv(c)+c.mods.con);
  const extra=c.sub==="Beasthide Shifter"?rollDice("1d6").total:0;
  giveTemp(c,base+extra);
  return startSpeciesForm(c,EBERRON_SHIFTING)+` Temporary HP offered: ${base+extra}${extra?` (includes ${extra} from Beasthide)`:""}. Keep any higher amount already held.`;
}
function eberronShiftEffects(c){
  if(c.sub==="Beasthide Shifter")return {ac:[1,"Beasthide"]};
  if(c.sub==="Swiftstride Shifter")return {speed:[10,"Swiftstride"],notes:["When any creature finishes its turn within 5 feet of you, you can use a reaction to move up to 10 feet without provoking opportunity attacks."]};
  if(c.sub==="Wildhunt Shifter")return {notes:["Wisdom checks have advantage. Unless you are incapacitated, attackers within 30 feet cannot gain advantage against you. Confirm distance at the table."]};
  return {attacks:[{name:"Longtooth fangs (bonus action)",die:"1d6",hit:c.mods.str+c.prof,mod:c.mods.str,
    ab:"str",type:"piercing",melee:true,unarmed:true,altNote:"A bonus-action unarmed strike using Strength."}]};
}
function speciesConditionalSave(c,selection){
  const [ab,context]=selection.split(":");
  const bonus=c.mods[ab]+(c.saves.includes(ab)?c.prof:0)+itemSaveBonus(c);
  rollD20(c,`${AB_FULL[ab]} save ${SPECIES_SAVE_CONTEXTS[context]}`,bonus,"save",ab,{speciesSaveContext:context});
  return "";
}
function speciesConditionalCheck(c, selection){
  const skill=selection==="planarArcana"?"Arcana":["rockyStealth","naturalCoverHide","creatureCoverHide"].includes(selection)?"Stealth":"Perception";
  const entry=c.skills.find(s=>s.s===skill);
  const label=speciesCheckOptions(c).find(([key])=>key===selection)?.[1];
  if(!entry||!label)return "That species check is unavailable.";
  rollD20(c,label,entry.v,"check",entry.ab,{skill,speciesCheck:selection});
  if(["naturalCoverHide","creatureCoverHide"].includes(selection))
    return edOf(c)==="2024"?"Compare the Stealth check with DC 15; confirm other Hide requirements with the DM before recording the Invisible condition.":"Resolve the Hide attempt against the relevant Perception checks at the table.";
  return "";
}
function grappleEscapeRoll(c,skill){
  const entry=c.skills.find(s=>s.s===skill);
  rollD20(c,`${skill} to escape a grapple`,entry.v,"check",entry.ab,{skill,escapeGrapple:true});
  return "";
}
const CLOCKWORK_EFFECTS = {
  sensory:["Harmless sensory effect","Produce the harmless sensory effect selected at creation, such as a brief sound or odor."],
  ignite:["Light a fire","Light a candle, torch, or small campfire."],
  extinguish:["Extinguish a fire","Put out a candle, torch, or small campfire."],
  clean:["Clean an object","Instantly clean an object of up to one cubic foot."],
  soil:["Soil an object","Instantly dirty an object of up to one cubic foot."],
  chill:["Chill material","Chill up to one cubic foot of nonliving material for one hour."],
  warm:["Warm material","Warm up to one cubic foot of nonliving material for one hour."],
  flavor:["Flavor material","Apply the chosen flavor to up to one cubic foot of nonliving material for one hour."],
  mark:["Make a mark","Display the chosen color, mark, or symbol on an object or surface for one hour."],
  trinket:["Create a trinket","Produce the chosen hand-sized nonmagical trinket until the end of your next turn."],
  image:["Create an image","Produce the chosen hand-sized illusory image until the end of your next turn."]
};
// Legacy devices have an in-world 24-hour lifespan, not a real-world timer.
const LEGACY_TINKER_TYPES={
  toy:["Clockwork Toy","On the ground, moves 5 ft in a random direction each of your turns and makes appropriate noises."],
  fire:["Fire Starter","Use your action to light a candle, torch or campfire."],
  music:["Music Box","Open to play a single tune at moderate volume; it stops when the tune ends or the box closes."]
};
function legacyTinkerDevices(c){
  if(!legacyRockGnome(c)||!Array.isArray(c.legacyTinkerDevices))return [];
  const seen=new Set();
  return c.legacyTinkerDevices.filter(d=>d&&typeof d.id==="string"&&Object.hasOwn(LEGACY_TINKER_TYPES,d.type)&&!seen.has(d.id)&&seen.add(d.id)).slice(0,3);
}
const legacyTinkerAge=d=>Math.max(0,Math.min(24,Math.floor(Number(d.hours)||0)));
const legacyTinkerChoices=c=>legacyTinkerDevices(c).map((d,i)=>[d.id,"Device "+(i+1)+" · "+LEGACY_TINKER_TYPES[d.type][0]+" · "+(24-legacyTinkerAge(d))+" game hours left"]);
const legacyTinkerHourChoices=Array.from({length:24},(_,i)=>[String(i+1),(i+1)+" game hour"+(i?"s":"")]);
function legacyTinkerCreate(c,type){
  const devices=legacyTinkerDevices(c);
  if(!legacyRockGnome(c)||!Object.hasOwn(LEGACY_TINKER_TYPES,type)||devices.length>=3)return "Device unavailable.";
  c.legacyTinkerDevices=[...devices,{id:uid("legacyTinker"),type,hours:0}];
  return "Recorded "+LEGACY_TINKER_TYPES[type][0]+". AC 5, 1 HP; confirm one hour of work with tools and 10 gp of materials. Track the next 24 game hours.";
}
function legacyTinkerUse(c,id){
  const device=legacyTinkerDevices(c).find(d=>d.id===id);
  return device?LEGACY_TINKER_TYPES[device.type][1]:"Device unavailable.";
}
function legacyTinkerMaintain(c,id){
  const devices=legacyTinkerDevices(c);
  if(!devices.some(d=>d.id===id))return "Device unavailable.";
  c.legacyTinkerDevices=devices.map(d=>d.id===id?{...d,hours:0}:d);
  return "Record one hour of maintenance before expiry; this renews the 24-game-hour tracker. Include the maintenance hour when advancing time for other devices.";
}
function legacyTinkerAdvance(c,choice){
  const hours=Number(choice);
  if(!Number.isInteger(hours)||hours<1||hours>24)return "Choose elapsed game hours.";
  const devices=legacyTinkerDevices(c).map(d=>({...d,hours:legacyTinkerAge(d)+hours}));
  const expired=devices.filter(d=>d.hours>=24);
  c.legacyTinkerDevices=devices.filter(d=>d.hours<24);
  return expired.length?expired.length+" device(s) expired. Confirm recovery of materials at the table.":"Advanced "+hours+" game hour(s).";
}
function legacyTinkerRemove(c,id){
  const devices=legacyTinkerDevices(c);
  if(!devices.some(d=>d.id===id))return "Device unavailable.";
  c.legacyTinkerDevices=devices.filter(d=>d.id!==id);
  return "Device removed. Recover its materials when dismantled or expired; confirm material recovery at the table.";
}
const revisedRockGnome=c=>edOf(c)==="2024"&&c.race==="Gnome"&&c.sub==="Rock Gnome";
function clockworkDevices(c){
  return revisedRockGnome(c)&&Array.isArray(c.rockGnomeDevices)
    ?c.rockGnomeDevices.filter(d=>d&&typeof d.id==="string"&&d.until>Date.now()&&Object.hasOwn(CLOCKWORK_EFFECTS,d.effect)).slice(0,3):[];
}
function syncClockworkDevices(c,completedLongRest=false){
  if(!c.rockGnomeDevices)return;
  const devices=completedLongRest?[]:clockworkDevices(c);
  if(devices.length)c.rockGnomeDevices=devices;
  else delete c.rockGnomeDevices;
}
const clockworkDeviceChoices=c=>clockworkDevices(c).map((device,index)=>[device.id,`Device ${index+1} · ${CLOCKWORK_EFFECTS[device.effect][0]}`]);
function createClockworkDevice(c,effect){
  if(c.armorUntrained)return "Casting Prestidigitation requires armor and shield training.";
  const devices=clockworkDevices(c);
  if(devices.length>=3)return "Dismantle a device before making another.";
  c.rockGnomeDevices=[...devices,{id:uid("clockwork"),effect,until:Date.now()+8*60*60*1000}];
  return `Created a Tiny clockwork device: ${CLOCKWORK_EFFECTS[effect][0]}. AC 5, 1 HP, lasts eight hours. Confirm any design details now.`;
}
function useClockworkDevice(c,id){
  const device=clockworkDevices(c).find(d=>d.id===id);
  return device?`Activate the device with a touch. ${CLOCKWORK_EFFECTS[device.effect][1]}`:"That device has expired.";
}
function removeClockworkDevice(c,id){
  const devices=clockworkDevices(c);
  c.rockGnomeDevices=devices.filter(d=>d.id!==id);
  syncClockworkDevices(c);
  return "The clockwork device has been removed.";
}
function dragonbornBreathAction(c,choice){
  const breath=characterDragonBreath(c),shape=edOf(c)==="2024"?REVISED_BREATH_SHAPES[choice]:breath.shape;
  return area("Breath Weapon",breath.dice,breath.save.toLowerCase(),breath.dc,cap1(breath.type),
    `Each creature in the ${shape} makes a ${breath.save} save against DC ${breath.dc}, taking ${breath.type} damage or half on a success.`);
}
function giantBoon(c){return edOf(c)==="2024"&&c.race==="Goliath"&&Object.hasOwn(GIANT_BOONS,c.sub)?GIANT_BOONS[c.sub]:null;}
function giantBoonUse(c){
 const b=giantBoon(c);if(!b)return "Choose a valid Giant ancestry.";
 if(c.sub==="Fire Giant")return roll(b.name,"1d10","damage","Confirm damaging attack hit; apply to that target.");
 if(c.sub==="Frost Giant")return roll(b.name,"1d6","damage","Confirm damaging attack hit; apply the speed reduction manually until your next turn starts.");
 if(c.sub==="Storm Giant")return roll(b.name,"1d8","damage","Confirm Reaction and creature within 60 ft that damaged you.");
 if(c.sub==="Stone Giant"){const die=rollDice("1d12"),n=Math.max(0,die.total+c.mods.con);return b.name+": reduce damage by "+n+" ("+die.total+" + CON "+c.mods.con+"). Confirm Reaction; apply the remaining damage manually.";}
 return b.name+": "+b.text+" Confirm the trigger and target manually.";
}
// World of Warcraft, Death Knight base class: Death Coil and Improved Death Coil.
function deathCoilChoices(c){
 const pool=pcResources(c).find(r=>r.key==="deathCoil");
 if(!pool)return [];
 const limit=Math.min(resLeft(c,pool),Math.max(1,c.mods.cha));
 return Array.from({length:limit},(_,i)=>i+1).flatMap(n=>[["damage:"+n,n+"d8 Necrotic"],["heal:"+n,n+"d8 healing for an Undead"]]);
}
function deathCoilUse(c,choice,cost){
 const kind=choice.startsWith("heal:")?"heal":"damage",dice=rollDice(cost+"d8"),level=clsLv(c,"Death Knight");
 const extra=level>=14?(kind==="heal"?level:Math.max(1,c.mods.cha)):0,amount=dice.total+extra;
 const target=kind==="heal"?"Confirm a visible Undead target within 60 feet.":"Confirm a visible target within 60 feet. Constitution save DC "+(8+c.prof+c.mods.cha)+".";
 return {title:"Death Coil",kind,amount,half:kind==="damage",halfAmount:Math.floor(dice.total/2)+extra,
  msg:"Death Coil: "+dice.text+(extra?" + "+extra+" from Improved Death Coil ("+amount+" total). ":". ")+target};
}
function pcResources(c) {
  const ed = edOf(c), lv = c.level, m = c.mods, prof = c.prof, has = n => (c.feats || []).some(f => f.f === n), tr = n => (c.traits || []).includes(n); const CLV = k => classFeatureLevel(c, k), TLV = totalLv(c);
  const R = [], add = (key, name, max, recharge) => R.push({ key, name, max, recharge });
  if(tomeSpeciesTrait(c,"minotaur","Charge"))add("tomeCharge","Charge",Math.max(1,m.con),"long");
  if(azerothSpecies(c,"goblin"))add("wowFurySmall","Fury of the Small",prof,"long");
  if(azerothSpecies(c,"mechagnome")){add("wowBuiltSuccess","Built for Success",prof,"long");add("wowFailSafe","Emergency Fail-Safe",1,"short");}
  if(azerothSpecies(c,"draenei"))add("wowHeroicPresence","Heroic Presence",1,"short");
  if(azerothSpecies(c,"earthen"))add("wowAzerite","Azerite Surge",prof,"long");
  if(azerothSpecies(c,"forsaken"))add("wowGrave","Touch of the Grave",1,"long");
  if(revisedRavenloftSpecies(c,"reborn"))add("rthwPastLife","Knowledge from a Past Life",prof,"long");
  if(revisedRavenloftSpecies(c,"hexblood"))add("rthwEerieToken","Eerie Token",1,"long");
  if(revisedRavenloftSpecies(c,"dhampir"))add("rthwBiteEmpower","Vampiric Bite empowerment",prof,"long");
  if(revisedRavenloftSpecies(c,"lupin"))add("rthwHowl","Howl",prof,"long");
  if(tomeSpeciesTrait(c,"satarre","Carrier of Rot"))add("tomeRot","Carrier of Rot",1,"short");
  if(tomeLineage(c,"mushroomfolk","Acid Cap"))add("tomeAcidSpores","Acid Spores",Math.max(1,m.con),"long");
  if(tomeLineage(c,"darakhul","Drow Heritage"))add("tomePoisonBite","Poison Bite",1,"short");
  if(tomeLineage(c,"darakhul","Gnome Heritage"))add("tomeMagicalHunger","Magical Hunger",1,"short");
  if(tomeLineage(c,"darakhul","Tiefling Heritage"))add("tomeNecroticRebuke","Necrotic Rebuke",1,"long");
  if(tomeLineage(c,"darakhul","Dragonborn Heritage"))add("tomeCorruptedBite","Corrupted Bite",1,"long");
  if(tomeLineage(c,"darakhul","Trollkin Heritage"))add("tomeRegenerativeBite","Regenerative Bite",1,"long");
  if(tomeLineage(c,"gearforged","Gnome Chassis"))add("tomeQuickFix","Quick Fix",1,"short");
  if(tomeLineage(c,"gearforged","Human Chassis"))add("tomeInspiredIngenuity","Inspired Ingenuity",1,"short");
  if(tomeLineage(c,"darakhul","Derro Heritage")&&!R.some(r=>r.key==="tomeCalculatingInsanity"))add("tomeCalculatingInsanity","Calculating Insanity",Math.max(1,m.cha),"long");
  add("hd", `Hit dice (${[...new Set(c.hdList || [c.hd])].map(d => "d" + d).join(" + ")})`, TLV, "hd");
  if (ed==="2024"&&clsLv(c,"Death Knight")) add("deathCoil", "Death Coil dice", Math.max(1,1+m.cha), "long");
  if (has("Runic Smite")) add("freeRuneStrike", "Free Rune Strike", 1, "long");
  if (ed === "2024" && clsLv(c, "Paladin") >= 2) add("freeDivineSmite", "Paladin's Smite", 1, "long");
  if (ed === "2024" && clsLv(c, "Paladin") >= 5) add("freePaladinSteed", "Faithful Steed", 1, "long");
  for (const spell of c.prepared || []) {
    if (!spell.bookGrant) continue;
    for (const source of spell.sources || []) {
      if (source.free && source.uses) {
        const uses = source.uses === "proficiency" ? prof : source.uses === "atWill" ? Infinity : source.uses === "wisdom" ? Math.max(1,m.wis) : source.uses === "charisma" ? Math.max(1,m.cha) : source.uses;
        if(!R.some(r=>r.key===source.free))add(source.free, source.sharedResource||`${source.feature || source.name} · ${spell.n}`, uses, source.recharge || "long");
      }
    }
  }
  if (clsLv(c, "Death Knight") >= 5) add("freeFindSteed", "Free Find Steed", 1, "long");
  const fragments=demonFragments(c);
  if(fragments)add("soulFragments","Soul fragments",fragments,"long");
  if(ed==="2024"&&clsLv(c,"Shaman")>=3)add("totemPrimal","Primal Knowledge Totem",1,"long");
  if (has("Rage")) add("rage", "Rages", ed === "2014" && CLV("Barbarian") >= 20 ? Infinity : CLV("Barbarian") >= 17 ? 6 : CLV("Barbarian") >= 12 ? 5 : CLV("Barbarian") >= 6 ? 4 : CLV("Barbarian") >= 3 ? 3 : 2, ed === "2024" ? "short1" : "long");
  if (has("Bardic Inspiration")) add("bardic", "Bardic Inspiration", (typeof bardTacticsPool==="function"&&bardTacticsPool(c)) ? Math.max(1, m.cha) + c.prof : Math.max(1, m.cha), CLV("Bard") >= 5 ? "short" : "long");
  for(const r of channelPoolsForCharacter(c))R.push(r);
  if (has("Wild Shape")) add("wild", "Wild Shape", ed === "2014" && CLV("Druid") >= 20 ? Infinity : ed === "2024" ? (CLV("Druid") >= 17 ? 4 : CLV("Druid") >= 6 ? 3 : 2) : 2, ed === "2024" ? "short1" : "short");
  if (has("Second Wind")) add("wind", "Second Wind", ed === "2024" ? (CLV("Fighter") >= 10 ? 4 : CLV("Fighter") >= 4 ? 3 : 2) : 1, ed === "2024" ? "short1" : "short");
  if (has("Action Surge")) add("surge", "Action Surge", CLV("Fighter") >= 17 ? 2 : 1, "short");
  if (has("Indomitable")) add("indom", "Indomitable", CLV("Fighter") >= 17 ? 3 : CLV("Fighter") >= 13 ? 2 : 1, "long");
  if (has("Ki")||has("Monk's Focus")) add("ki", ed === "2024" ? "Focus points" : "Ki points", CLV("Monk"), "short");
  if(ed==="2024"&&clsLv(c,"Monk")>=2)add("uncannyMetabolism","Uncanny Metabolism",1,"long");
  if(ed==="2024"&&classFeatureLevel(c,"Barbarian")>=15)add("persistentRage","Persistent Rage recovery",1,"long");
  if(ed==="2024"&&clsLv(c,"Druid")>=5)add("wildResurgence","Wild Resurgence (create slot)",1,"long");
  if (has("Lay on Hands")) add("loh", "Lay on Hands pool", 5 * CLV("Paladin"), "long");
  if (has("Divine Sense") && ed === "2014") add("dsense", "Divine Sense", 1 + Math.max(0, m.cha), "long");
  if (has("Cleansing Touch")) add("cleanse", "Cleansing Touch", Math.max(1, m.cha), "long");
  if(ed==="2024"&&classFeatureLevel(c,"Ranger")>=10)add("rangerTireless","Tireless",Math.max(1,m.wis),"long");
  if(ed==="2024"&&classFeatureLevel(c,"Ranger")>=14)add("rangerVeil","Nature’s Veil",Math.max(1,m.wis),"long");
  if(ed==="2024"&&classFeatureLevel(c,"Sorcerer")>=1)add("innateSorcery","Innate Sorcery",2,"long");
  if(ed==="2024"&&classFeatureLevel(c,"Sorcerer")>=5)add("sorcerousRestore","Sorcerous Restoration",1,"long");
  if(ed==="2024"&&clsLv(c,"Warlock")>=2)add("magicalCunning","Magical Cunning",1,"long");
  if(ed==="2014"&&clsLv(c,"Warlock")>=20)add("eldritchMaster","Eldritch Master",1,"long");
  if(ed==="2014"&&clsLv(c,"Warlock")>=3){
    const inv=id=>hasChoice(c,"Eldritch Invocations",id);
    if(warlockPact(c,"talisman"))add("talisman","Pact of the Talisman",c.prof,"long");
    if(inv("flies"))add("inv:flies","Cloak of Flies",1,"short");
    if(inv("ghostly"))add("inv:ghostly","Ghostly Gaze",1,"short");
    if(inv("tomb"))add("inv:tomb","Tomb of Levistus",1,"short");
    if(inv("trickster"))add("inv:trickster","Trickster's Escape",1,"long");
    if(inv("undying"))add("inv:undying","Undying Servitude",1,"long");
    if(inv("bondtal"))add("inv:bondtal","Bond of the Talisman",c.prof,"long");
    if(inv("protecttal"))add("inv:protecttal","Protection of the Talisman",c.prof,"long");
  }
  if(ed==="2024"&&clsLv(c,"Warlock")>=9)add("freeContactPatron","Contact Patron",1,"long");
  if (has("Font of Magic")) add("sorc", "Sorcery points", CLV("Sorcerer"), "long");
  if (ed === "2014" && CLV("Ranger") >= 1 && c.optRanger) add("favoredFoe", "Favored Foe (Tasha's)", Math.max(1, c.prof), "long");
  if (has("Favored Enemy") && ed === "2024") add("hmark", "Free Hunter's Mark", CLV("Ranger") >= 17 ? 6 : CLV("Ranger") >= 13 ? 5 : CLV("Ranger") >= 9 ? 4 : CLV("Ranger") >= 5 ? 3 : 2, "long");
  if(clsLv(c,"Artificer")>=7)add("flashGenius","Flash of Genius",Math.max(1,m.int),ed==="2024"?(clsLv(c,"Artificer")>=20&&artificerAttunedCount(c)>0?"short":clsLv(c,"Artificer")>=14?"short1":"long"):"long");
  if(ed==="2024"&&clsLv(c,"Artificer")>=1)add("tinkersMagic","Tinker's Magic",Math.max(1,m.int),"long");
  if(ed==="2024"&&clsLv(c,"Artificer")>=2)add("replicateCreation","Replicate Magic Item (rest creation)",artificerPlanLimitsFor(c,"2024",clsLv(c,"Artificer")).active,"long");
  if(artificerInfusionLevel(c)>=2)add("infusionCreation","Infuse Item (rest creation)",artificerPlanLimitsFor(c,"2014",artificerInfusionLevel(c)).active,"long");
  if(alchemistElixirOwner(c))add("alchemistElixirs","Experimental Elixir batch",1,"long");
  artificerSubResources(c,add,m,ed,prof);
  clericDomainResources(c,add,m,ed);
  rogueSubResources(c,add,m,ed,prof);
  druidSubResources(c,add);
  if(artilleristCannonOwner(c))add("artilleristFreeCannon","Free Eldritch Cannon",1,"long");
  if(cartographerLevel(c)>=3)add("cartographerAtlas","Adventurer’s Atlas set",1,"long");
  if(ed==="2014"&&expansionSubclassLevel(c,"Artificer","Armorer")>=3)add("armorerField","Defensive Field",prof,"long");
  if(armorerGiantStatureLevel(c)>=3)add("armorerGiantStature","Giant Stature",Math.max(1,m.int),"long");
  if(ed==="2024"&&clsLv(c,"Artificer")>=6){add("replicateDrain","Drain Magic Item",1,"long");add("replicateTransmute","Transmute Magic Item",1,"long");}
  if(clsLv(c,"Artificer")>=11)add("artificerStoreSetup","Spell-Storing Item setup",1,"long");
  const stored=artificerStoredSpell(c);if(stored&&!c.campaignStoredSpellLoan)add("artificerStored","Stored "+stored.spell.n+" · "+stored.item.n,stored.max,"never");
  if (has("Arcane Recovery")) add("arcrec", "Arcane Recovery", 1, "long");
  if (has("Stroke of Luck")) add("luck", "Stroke of Luck", 1, "short");
  if (ed === "2024" && featTaken(c, "Ritual Caster")) add("featQuickRitual", "Quick Ritual", 1, "long");
  if(ed==="2024"&&featTaken(c,"Boon of Fate"))add("boonFate","Improve Fate",1,"short");
  if(ed==="2024"&&featTaken(c,"Boon of Recovery")){add("boonLastStand","Last Stand",1,"long");add("boonVitality","Recover Vitality dice",10,"long");}
  if (ed === "2024" && featTaken(c, "Mage Slayer")) add("featGuardedMind", "Guarded Mind", 1, "short");
  if (featTaken(c, "Lucky")||legacyFateTouched(c)) add("luckfeat", "Luck points", ed === "2024" ? prof : (featTaken(c,"Lucky")?3:0)+(legacyFateTouched(c)?1:0), "long");
  const breath=characterDragonBreath(c);
  if(breath)add("breath","Breath Weapon",breath.max,breath.recharge);
  if (tr("Healing Hands")||tr("Healing Hands (2014)")) add("hhands", "Healing Hands", 1, "long");
  if (tr("Relentless Endurance")) add("relent", "Relentless Endurance", 1, "long");
  if(revisedAberrantMark(c))add("aberrantFortitude","Aberrant Fortitude",1,greaterAberrantMark(c)?"short":"long");
  if(greaterAberrantMark(c))add("aberrantInspiration","Mark of Inspiration",prof,"long");
  if(legacyMarkChecks(c)&&c.sub==="Mark of Sentinel")add("vigilantGuardian","Vigilant Guardian",1,"long");
  if(revisedDragonmarkDefinition(c,"Mark of Sentinel"))add("vigilantGuardian","Vigilant Guardian",prof,"long");
  if(revisedGreaterMark(c,"Mark of Handling"))add("greaterHandlingSubdue","Subdue Animal",prof,"long");
  if(revisedGreaterMark(c,"Mark of Hospitality"))add("greaterHospitality","Improved Hospitality",1,"long");
  if(revisedGreaterMark(c,"Mark of Scribing"))add("greaterScribing","Inspired Scribing",1,"long");
  if(revisedGreaterMark(c,"Mark of Warding"))add("greaterWarding","Improved Warding",prof,"long");
  if(potentDragonmark(c))add("potentDragonmark","Dragonmark slot (level "+potentSlotLevel(c)+")",1,"short");
  if(isTomeElf(c,"Eladrin"))add("eladrinFeyStep","Fey Step",1,"short");
  if(isTomeElf(c,"Shadar-kai"))add("ravenQueenBlessing",RAVEN_QUEEN_BLESSING,1,"long");
  for(const [name,spec] of Object.entries(SPECIES_FORMS))if(speciesFormAvailable(c,name))add(spec.resource,name,spec.uses?.(c)??1,spec.recharge||"long");
  if (tr("Adrenaline Rush")) add("adren", "Adrenaline Rush", prof, ed==="2024"&&(c.race==="Orc"||azerothSpecies(c,"orc"))?"short":"long");
  if (giantBoon(c)) add("giant", "Giant Ancestry", prof, "long");
  if(ed==="2024"&&characterSubclassLevel(c,"Barbarian","Path of the Berserker")>=14)add("berserkerPresence","Intimidating Presence",1,"long");
  if((draconicSorceryOwner(c)?.level||0)>=14)add("draconicWings","Dragon Wings",1,"long");
  for(const r of psionicPools(c))if(!R.some(x=>x.key===r.key))add(r.key,r.name,r.max,r.recharge);
  for(const r of legacyMonkPools(c))add(r.key,r.name,r.max,r.recharge);
  if(companionLevel(c,"drake")>=3)add("drakeSummon","Drake summon",1,"long");
  if(companionLevel(c,"drake")>=11)add("drakeBreath","Drake’s Breath",1,"long");
  if(companionLevel(c,"drake")>=15)add("drakeResistance","Reflexive Resistance",prof,"long");
  if(companionLevel(c,"wildfire")>=10)add("cauterizingFlames","Cauterizing Flames",prof,"long");
  if(companionLevel(c,"wildfire")>=14)add("blazingRevival","Blazing Revival",1,"long");
  if(arcaneArcherLevel(c)>=3){
    add("arcaneShot","Arcane Shot",revisedArcaneArcher(c)?Math.max(1,m.int):2,"short");
    if(revisedArcaneArcher(c)&&arcaneArcherLevel(c)>=7)add("magicalAmmunition","Magical Ammunition",1,"short");
  }
  const cavalier=xgeFighterLevel(c,"Cavalier"),samurai=xgeFighterLevel(c,"Samurai");
  const knight=runeKnightLevel(c);
  if(knight>=3){
    add("runeKnightMight","Giant’s Might",prof,"long");
    for(const name of runeKnightKnown(c))add("runeKnight"+name,name+" Rune",knight>=15?2:1,"short");
  }
  if(knight>=7)add("runeKnightShield","Runic Shield",prof,"long");
  if(cavalier>=3)add("unwaveringMark","Unwavering Mark attacks",Math.max(1,m.str),"long");
  if(cavalier>=7)add("wardingManeuver","Warding Maneuver",Math.max(1,m.con),"long");
  if(samurai>=3)add("fightingSpirit","Fighting Spirit",3,"long");
  if(samurai>=18)add("strengthBeforeDeath","Strength before Death",1,"long");
  if(starDruidLevel(c)>=6)add(subAblKey("Cosmic Omen"),"Cosmic Omen",ed==="2014"?prof:Math.max(1,m.wis),"long");
  if(sporesLevel(c)>=6)add("fungalInfestation","Fungal Infestation",Math.max(1,m.wis),"long");
  if(companionLevel(c,"steel")>=3||companionLevel(c,"steel24")>=3)add("steelRepair","Steel Defender repair",3,"long");
  if(battleSmithLevel(c)>=9)add("arcaneJolt","Arcane Jolt",Math.max(1,c.mods.int),"long");
  const subSeen=new Set();
  for(const f of (c.feats||[]).filter(f=>(f.sub||f.mcsub||f.bookSub)&&SUB_ABL[f.f]?.res)){
    const o=subclassFeatureOwner(c,f),S=SUB_ABL[f.f];
    if(!o.level||+f.l>o.level||f.bookSub&&!S.text&&!S.book&&!ACT[f.f])continue;
    if(isPsionicOwner(o)&&PSIONIC_FEATURES.has(f.f))continue;
    const key=subAblKey(f.f);if(subSeen.has(key)||R.some(r=>r.key===key))continue;subSeen.add(key);
    /* the subclass's own rules set: a 2024 character can keep a 2014 subclass (subEdition) */
    const subRules=edOf(c)==="2024"&&f.subEdition!=="2014"?"2024":"2014";if(S.resRules&&S.resRules!==subRules){subSeen.delete(key);continue;}
    const [n,mx,rc]=S.res,ctx={...c,level:o.level,cls:o.cls,subclass:o.name,subRules};
    add(key,n,mx(ctx),typeof rc==="function"?rc(ctx):rc);
  }
  if (c.spell) {
    if (c.spell.note) { const mm = c.spell.note.match(/^(\d+) pact slots? of level (\d+)/); if (mm) add("pact", `Pact slots (level ${mm[2]})`, +mm[1], "short"); }
    else for(let L=1;L<=9;L++){const n=+(c.spell.slots?.[L-1]||0)+temporarySlotCount(c,L);if(n>0)add("slot"+L,`Level ${L} slots`,n,"long");}
    if (c.spell.pact) add("pact", `Pact slots (level ${c.spell.pact.lvl})`, c.spell.pact.n, "short");
  }
  return R;
}
const resLeft = (c, r) => r.max === Infinity ? Infinity : Math.max(0, r.max - Math.max(0,Math.min(r.max, +((c.used || {})[r.key]) || 0)));
function resCtr(c, r) {
  if (!r) return "";
  if (r.max === Infinity) return `<span class="ctr"><span class="tag">Unlimited</span></span>`;
  const left = resLeft(c, r);
  return `<span class="ctr" title="${esc(r.name)}: ${left} of ${esc(r.max)} left"><button type="button" class="ctr-b" data-use="${r.key}" data-d="1" aria-label="Use one ${esc(r.name)}" ${left ? "" : "disabled"}>−</button><input type="number" min="0" max="${esc(r.max)}" data-left="${r.key}" value="${left}" aria-label="${esc(r.name)} left"><span class="ctr-max">/ ${esc(r.max)}</span><button type="button" class="ctr-b" data-use="${r.key}" data-d="-1" aria-label="Regain one ${esc(r.name)}" ${left < r.max ? "" : "disabled"}>+</button></span>`;
}
// features you use in play: actions, bonus actions, reactions, on-hit riders and auras, with this character's numbers
function pcAbilities(c) {
  const ed = edOf(c), lv = c.level, m = c.mods, prof = c.prof, has = n => (c.feats || []).some(f => f.f === n), tr = n => (c.traits || []).includes(n); const CLV = k => classFeatureLevel(c, k), TLV = totalLv(c);
  const A = [], add = (name, when, text, res, src) => A.push({ name, when, text, res, src });
  runeKnightActions(c,add);
  const able=!c.death?.dead&&!COND_INCAP.some(k=>condOn(c,k));
  for(const name of Object.keys(REVISED_DRAGONMARKS)){
    const mark=revisedDragonmarkDefinition(c,name);if(!mark)continue;
    add(mark.feature,"On qualifying check","Add 1d"+revisedMarkIntuitionDie(c,mark)+" to "+mark.skills.join(" or ")+(mark.artisanTools?" or artisan's tools checks":mark.tools.length?" or "+mark.tools.join(", ")+" checks":" checks")+". Matching skill rolls apply the bonus automatically; tool checks require the corresponding tool context.",null,"Feat · "+name);
    if(revisedGreaterMark(c,name)){
      if(name==="Mark of Detection")add("Shared Detection","Mark's free See Invisibility","Choose one visible creature within 30 ft to optionally share the spell's effect for its duration. Track target and expiry manually.",null,"Feat · Greater Mark of Detection");
      if(name==="Mark of Finding")add("Improved Finding","Mark's free Hunter's Mark","Double range; optionally deny the target benefits of Invisible during the spell. Confirm target and effect manually.",null,"Feat · Greater Mark of Finding");
      if(name==="Mark of Healing")add("Improved Healing","Cure Wounds","Free mark casts equal proficiency bonus per long rest. Treat healing dice of 1 or 2 as 3 when casting Cure Wounds.",null,"Feat · Greater Mark of Healing");
      if(name==="Mark of Handling"&&able){
        add("Improved Handling","Immediately after a qualifying mounted melee hit","Confirm you are mounted and the hit target is within 5 ft of your mount. The mount, not the rider, spends its Reaction to move up to its Speed or make one attack using the Attack action. Resolve the mount's action manually.",null,"Feat · Greater Mark of Handling");
        add("Subdue Animal","Magic action","Visible Beast or Monstrosity within 30 ft: WIS save DC "+(8+m.wis+prof)+". On failure, Frightened until your next turn starts. Confirm the target, outcome and expiry manually.","greaterHandlingSubdue","Feat · Greater Mark of Handling");
      }
      if(name==="Mark of Hospitality"){const ab=greaterHospitalityAbility(c);
        add("Improved Hospitality","When casting Purify Food and Drink","Instead of the spell's normal effect, each creature of your choice within 30 ft has its Exhaustion level reduced by 1 and gains "+(prof+(ab?m[ab]:0))+" temporary HP. Once per Long Rest. Apply the effects manually.","greaterHospitality","Feat · Greater Mark of Hospitality");}
      if(name==="Mark of Scribing")add("Inspired Scribing","When casting Comprehend Languages","Up to three willing visible creatures within 30 ft also gain the spell's benefits, and you and they can speak telepathically within 1 mile for its duration. Once per Long Rest.","greaterScribing","Feat · Greater Mark of Scribing");
      if(name==="Mark of Making")add("Improved Making","Mark's free Magic Weapon","Cast as the level 3 version.",null,"Feat · Greater Mark of Making");
      if(name==="Mark of Shadow")add("Improved Shadow","Mark's free Invisibility","Cast as the level 3 version.",null,"Feat · Greater Mark of Shadow");
      if(name==="Mark of Storm")add("Improved Storm","Mark's free Gust of Wind","You have a Fly Speed of 60 feet for the spell's duration.",null,"Feat · Greater Mark of Storm");
      if(name==="Mark of Warding"&&able)add("Improved Warding","Reaction","When a creature makes an attack roll against you or a creature you can see within 30 ft, impose Disadvantage on that roll.","greaterWarding","Feat · Greater Mark of Warding");
      if(name==="Mark of Passage")add("Inspired Passage","Mark's free Misty Step","Before teleporting, choose up to two willing visible creatures within 30 ft. Each may spend its own Reaction to teleport up to 30 ft to a visible vacant space. Resolve destinations and reactions manually.",null,"Feat · Greater Mark of Passage");
    }
    if(mark.resistance)add("Storm's Boon","Passive","Resistance to lightning damage.",null,"Feat · "+name);
    if(mark.speed)add("Courier's Speed","Passive","Speed increases by 5 feet.",null,"Feat · "+name);
    if(mark.guardian&&able)add("Vigilant Guardian","Reaction","Confirm a visible creature within 5 feet was hit by an attack roll and your reaction is available. Exchange positions and take the hit yourself; resolve damage manually."+(revisedGreaterMark(c,name)?" Improved Sentinel: you can also make one attack with a weapon or an Unarmed Strike as part of that same Reaction.":""), "vigilantGuardian","Feat · "+name);
    if(name==="Mark of Handling"&&TLV>=3)add("Monstrous Connections","When casting Animal Friendship or Speak with Animals","Monstrosities with Intelligence 3 or lower are also eligible targets. Confirm eligibility with the DM.",null,"Feat · "+name);
    if(!revisedDragonmarkAbility(c,name))add(name+" spellcasting","Character creation","Select Intelligence, Wisdom or Charisma in Features to enable the mark's spell grants.",null,"Feat · "+name);
  }
  if(revisedAberrantMark(c)){
    if(able)add("Aberrant Fortitude","Reaction after failed Constitution save","Confirm a failed Constitution saving throw and an available Reaction; add "+(greaterAberrantMark(c)?"1d6 or 1d4":"1d4")+" to the result. Reassess the outcome manually.","aberrantFortitude","Feat · Aberrant Dragonmark");
    if(able&&c.aberrantSurgeReady&&aberrantSpellChoice(c,1)===c.aberrantSurgeReady){
      if(aberrantHitDie(c))add("Aberrant Surge","Immediately after casting chosen leveled spell","Spend one Hit Die. Even: temporary HP; odd: Force damage to another creature within 30 feet, or yourself if none is in range.",null,"Feat · Aberrant Dragonmark");
      else if(new Set(c.hdList||[c.hd]).size>1)add("Aberrant Surge (manual)","Immediately after casting chosen leveled spell","Mixed Hit Dice: confirm one available die and its expenditure at the table, then resolve the even/odd effect. No automatic resource expenditure.",null,"Feat · Aberrant Dragonmark");
    }
    if(able&&greaterAberrantMark(c)&&c.aberrantInspirationReady){
      if(aberrantHitDie(c))add("Mark of Inspiration","Immediately after casting a cantrip","Spend one or two available Hit Dice. Gain temporary HP equal to total plus Constitution modifier; a confirmed other creature within 30 feet takes Force damage equal to the dice total.","aberrantInspiration","Feat · Greater Aberrant Mark");
      else if(new Set(c.hdList||[c.hd]).size>1)add("Mark of Inspiration (manual)","Immediately after casting a cantrip","Mixed Hit Dice: confirm one or two unspent dice and a qualifying target at the table. Track the dice and one use of Mark of Inspiration manually.",null,"Feat · Greater Aberrant Mark");
    }
  }
  const background=legacySupplementFeature(ed,c.bg);
  if(background){
    let detail=background[1];
    if(legacyBackgroundIs(c,"toh_court-servant"))detail+=" Perception DC "+(8+m.cha+prof)+". This is not the Invisible condition.";
    if(legacyBackgroundIs(c,"tdcs_elemental-warden")){const tribe=elementalHarmonyChoice(c);detail+=" "+(tribe?ELEMENTAL_HARMONY_EFFECTS[tribe]:"Choose your elemental tribe under Background choices.");}
    if(legacyBackgroundIs(c,"tdcs_recovered-cultist")){if(able)add(background[0],"Contextual ability check",detail,null,"Background · "+c.bg);}
    else add(background[0],"Background feature",detail,null,"Background · "+c.bg);
  }
  if(legacyFateTouched(c)&&!featTaken(c,"Lucky"))add("Fortune's Grace","On a roll","One legacy Luck point per long rest. Roll an additional d20 for a qualifying attack, check or save, or an incoming attack; choose the applicable die under 2014 Lucky rules. Timing and die choice are manual.","luckfeat","DM award · Fate-Touched");
  else if(legacyFateTouched(c))add("Fortune's Grace","Passive","Adds one point to your existing 2014 Lucky resource; use Lucky (feat) to spend it. No separate pool.",null,"DM award · Fate-Touched");
  if(azerothSpecies(c,"pandaren")){
    add("Bouncy","Falling damage","Halve bludgeoning damage from falling. Calculate the damage after resistance, then apply the resulting amount once.",null,"Pandaren");
    add("Inner Peace","Short rest","Each Hit Die spent during a short rest restores one additional HP.",null,"Pandaren");
    if(able)add("Quaking Palm","After a melee hit","Confirm your melee hit on your turn. That creature cannot make opportunity attacks against your movement for the remainder of this turn.",null,"Pandaren");
  }
  if(azerothSpecies(c,"tauren")){
    add("Horns","Passive","Alternative unarmed-strike damage: 1d6 plus Strength modifier piercing.",null,"Tauren");
    if(able){
      add("Goring Rush","Bonus action","Confirm you took Dash and moved at least 20 feet on this turn. Make one Unarmed Strike.",null,"Tauren");
      add("Hammering Horns","Bonus action","Confirm a melee Attack-action hit on a target within 5 feet. Resolve an Unarmed Strike Shove; push up to 10 feet.",null,"Tauren");
      if(wowLineage(c,"tauren")==="Mulgore Tauren"&&!condOn(c,"prone"))add("War Stomp","Replace one attack","Confirm grounded, not swimming or climbing. Chosen creatures within 5 feet make a Constitution save, DC "+wowTaurenDC(c)+", or are Stunned until your turn ends.",null,"Mulgore Tauren");
      if(wowLineage(c,"tauren")==="Highmountain Tauren")add("Highmountain Charge","Action","Move up to your Speed through creatures without provoking opportunity attacks. Medium or smaller creatures entered make a Strength save DC "+wowTaurenDC(c)+" or take "+Math.max(0,prof+m.str)+" bludgeoning damage and fall Prone; one damage instance per target per turn.",null,"Highmountain Tauren");
    }
    if(wowLineage(c,"tauren")==="Taunka")add("Taunka","Passive","+1 AC and cold resistance.",null,"Taunka");
  }
  if(azerothSpecies(c,"troll")){
    add("Bloodied Frenzy","Passive",wowBloodied(c)?"Bloodied: attack rolls have advantage.":"Advantage on attacks while Bloodied.",null,"Troll");
    add("Troll Healing","Short rest","Recover the maximum Hit Die result plus Constitution modifier per die spent.",null,"Troll");
    if(wowLineage(c,"troll")==="Amani Troll")add("Amani Troll","Passive","When you spend Heroic Inspiration, recover one expended Hit Die.",null,"Troll Lineage");
    if(wowLineage(c,"troll")==="Darkspear Troll"&&able)add("Darkspear Dash","On Dash","Confirm Dash; ice, rubble, snow and undergrowth do not cost additional movement until the turn ends.",null,"Troll Lineage");
    if(wowLineage(c,"troll")==="Zandalari Troll"){
      add("Zandalari Troll","Passive","If you roll a natural 1 on a D20 Test, gain Heroic Inspiration at the end of that turn.",null,"Troll Lineage");
      if(c.wowZandalariPending)add("Resolve Zandalari Inspiration","End of turn","Confirm the end of the turn after a qualifying natural 1.",null,"Troll Lineage");
    }
  }
  if(azerothSpecies(c,"vulpera")){
    add("Vulpera Nimbleness","Passive","You may pass through spaces of creatures one size larger, but cannot finish movement there.",null,"Vulpera");
    add("Nose for Trouble","Passive",c.wowNoseReady?"Ready: reduce the first incoming damage after initiative by "+TLV+".":"Roll initiative to ready first-damage reduction.",null,"Vulpera");
    if(able)add("Record Vulpera initiative","On initiative","Confirm an initiative roll recorded outside the character sheet to ready Nose for Trouble.",null,"Vulpera");
    if(c.wowNoseReady)add("Record external first damage","First damage after initiative","For damage handled outside the app, calculate the adjusted amount and consume Nose for Trouble. Do not use for damage applied through the tracker.",null,"Vulpera");
  }
  if(azerothSpecies(c,"worgen")){
    add("Instinctual Shift","On initiative","You may activate Darkflight without an action when you roll initiative, spending a normal use.",null,"Worgen");
    if(able&&c.wowShiftInitiative&&!speciesFormActive(c,"Darkflight"))add("Use Instinctual Shift","On initiative","Confirm transformation immediately after initiative.",null,"Worgen");
    if(able&&speciesFormActive(c,"Darkflight"))add("Darkflight movement","Reaction","When a creature ends its turn within 5 feet, move up to 10 feet without provoking opportunity attacks.",null,"Worgen");
  }
  if(azerothSpecies(c,"goblin")){
    add("Fey Ancestry","Passive","Advantage on saves against Charmed.",null,"Azeroth Goblin");
    if(!c.death?.dead&&!COND_INCAP.some(k=>condOn(c,k))){
      add("Nimble Escape","Bonus action","Choose Hide or Disengage; adjudicate detection and movement at the table.",null,"Azeroth Goblin");
      if(!c.wowFuryTurn)add("Fury of the Small","On damage, once per turn","Confirm an attack or spell damaged a creature larger than you. Add "+prof+" damage of the same type.","wowFurySmall","Azeroth Goblin");
      else add("Reset Fury turn","Next turn","Confirm that a new turn has begun.",null,"Azeroth Goblin");
    }
  }
  if(azerothSpecies(c,"haranir"))add("Gift of the World Trees","Passive","Proficiency in Nature and Survival.",null,"Haranir");
  if(azerothSpecies(c,"mechagnome")){
    add("Mechanical Nature","Passive","Poison resistance; advantage against Paralyzed and Poisoned; no exhaustion from dehydration, malnutrition or suffocation.",null,"Mechagnome");
    add("Sentry's Rest (Mechagnome)","Passive","Six-hour long rest while inactive, motionless and conscious. No sleep required.",null,"Mechagnome");
    if(!c.death?.dead&&!COND_INCAP.some(k=>condOn(c,k))){
      add("Built for Success","After a D20 Test, before outcome","Confirm the test and roll a d4 to add to its total.","wowBuiltSuccess","Mechagnome");
      if(+c.hpCur>0&&+c.hpCur<=c.hp/2&&resLeft(c,pcResources(c).find(r=>r.key==="hd"))>0)add("Emergency Fail-Safe","Reaction on becoming Bloodied","Confirm you just became Bloodied; expend one Hit Point Die to regain its roll plus Constitution modifier (at least 1 HP).","wowFailSafe","Mechagnome");
    }
  }
  if(azerothSpecies(c,"draenei"))add("Heroic Presence","When casting an Eredar spell","Gain Heroic Inspiration if you do not have it when casting a spell from your lineage. Once per short or long rest; an existing Inspiration does not consume the use.","wowHeroicPresence","Draenei");
  if(azerothSpecies(c,"earthen")){
    add("Earthen Resilience","Passive","Poison resistance and advantage on saves to avoid or end Poisoned.",null,"Earthen");
    add("Ingest Minerals","Passive","Malnutrition cannot cause exhaustion; dehydration and suffocation remain applicable.",null,"Earthen");
    add("Quiet Contemplation","Short rest","Regain one additional HP per Hit Die spent.",null,"Earthen");
    if(!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key)))add("Azerite Surge","Replace one attack","15-foot cone. Choose creatures to heal; all others make Dexterity saves, DC "+(8+m.con+prof)+". Heal or deal "+azeriteDice(c)+" radiant damage (half damage on success). Confirm cone and distribute effects at the table.","wowAzerite","Earthen");
  }
  if(azerothSpecies(c,"forsaken")){
    add("Deathly Endurance","Passive","Resistance to necrotic damage.",null,"Forsaken");
    add("Will of the Forsaken","Passive","Advantage on saves against Charmed or Frightened.",null,"Forsaken");
    add("Everlasting (Forsaken)","Passive","Four-hour conscious, motionless long rest. No magical sleep or exhaustion from dehydration, malnutrition or suffocation.",null,"Forsaken");
    if(!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))&&!c.wowGravePending)add("Touch of the Grave","On damage","Confirm damage dealt to a creature; roll "+prof+"d4 extra necrotic damage, then record actual extra damage to regain that many HP.","wowGrave","Forsaken");
    if(c.wowGravePending)add("Resolve Touch of the Grave","After defenses","Confirm actual extra necrotic damage dealt (up to "+c.wowGravePending+").",null,"Forsaken");
  }
  if(azerothSpecies(c,"dracthyr")){
    add("Visage (status)","Passive",dracthyrNatural(c)?"Natural draconic appearance.":"Humanoid visage. Your creature type and statistics are unchanged; equipment remains the same.",null,"Dracthyr");
    if(!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))){
      add("Visage","Magic action","Change between your chosen humanoid appearance and natural form. This does not alter statistics or equipment.",null,"Dracthyr");
      if(dracthyrNatural(c)){
        add("Gliding Wings","When falling","Calculate the reduced fall distance and maximum horizontal movement. Apply actual damage and movement at the table.",null,"Dracthyr");
        add("Natural Weaponry","Bonus action","Use wings or tail to make an Unarmed Strike for the Shove option, not damage. Confirm reach and resolve the target's save.",null,"Dracthyr");
      }
    }
  }
  if(lorwynSpecies(c,"lorwyn-changeling")){
    add("Shape Self (status)","Passive","Current form: "+(lorwynShape(c)==="beast"?"four-legged beast shape. Confirm equipment fit; humanoid clothing and armor are not assumed to fit.":"two-legged humanoid shape.")+" Your identity remains recognizable, and size, creature type and other statistics do not change.",null,"Lorwyn Changeling");
    if(!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key)))add("Shape Self","Action","Switch between bipedal humanoid and quadrupedal beast appearances. Confirm appropriate equipment at the table.",null,"Lorwyn Changeling");
    add("Unpredictable Movement","On initiative","When rolling initiative without disadvantage, immediately move up to half your current speed. The sheet initiative roll calculates the distance; apply movement on the encounter map manually.",null,"Lorwyn Changeling");
  }
  if(revisedRavenloftSpecies(c,"hexblood")){
    const token=c.rthwEerieToken,canAct=!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key));
    add("Eerie Token (status)","Passive",token?(token.viewing?"Remote viewing active; confirm the one-minute game duration. Ending it destroys the token.":"Token exists until the next long rest or destruction."):"No active token. Creation recharges on a long rest.",null,"Hexblood");
    if(canAct&&!token)add("Create Eerie Token","Bonus action","Create one token. It permits distant messages and remote viewing until it is destroyed or you finish a long rest.","rthwEerieToken","Hexblood");
    if(canAct&&token){
      add("Distant Message","Magic action","Send up to 25 words telepathically to the token's holder or carrier within 10 miles; confirm range and relay the message at the table.",null,"Hexblood");
      if(!token.viewing)add("Remote Viewing","Magic action","Within 10 miles, see and hear from the token for up to one minute while retaining your own senses. It ends on incapacitation, voluntary termination or elapsed duration; the token is then destroyed.",null,"Hexblood");
      else add("End Remote Viewing","No action","Confirm that a minute has passed or end early. The token is destroyed.",null,"Hexblood");
      add("Record token destroyed","Game-time record","Confirm destruction of the token; creation remains unavailable until a long rest.",null,"Hexblood");
    }
  }
  if(revisedRavenloftSpecies(c,"dhampir")){
    add("Spider Climb","Passive","Climbing speed equals your speed. "+(TLV>=3?"You can move along walls and ceilings without using your hands.":"Hands-free wall and ceiling movement unlocks at level 3."),null,"Dhampir");
    if(!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))){
      add("Empower Vampiric Bite","On bite damage","After dealing piercing damage with your bite to an eligible creature (not a Construct or Undead), record actual damage after defenses; choose healing or a bonus to your next attack or ability check within one minute.","rthwBiteEmpower","Dhampir");
      if(c.rthwBiteBonus)add("Expire Vampiric Bite bonus","Game-time record","Pending bonus +"+c.rthwBiteBonus+" to the next attack or ability check. Clear after one minute of game time if unused.",null,"Dhampir");
    }
  }
  if(revisedRavenloftSpecies(c,"lupin")){
    add("Feral Pounce (passive)","Passive","Unarmed strikes deal slashing rather than bludgeoning damage.",null,"Lupin");
    if(!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))){
      if(!c.rthwPounceTurn)add("Feral Pounce","Once per turn","Confirm a hit with an unarmed strike in the Attack action on your turn. Apply damage and resolve a Shove against the target.",null,"Lupin");
      else add("Begin next Feral Pounce turn","Start of your turn","Confirm your next turn before using Feral Pounce again.",null,"Lupin");
      add("Howl","Bonus action","Chosen creatures within 15 ft must make a Wisdom save (DC "+(8+m.con+prof)+"). A failed save imposes disadvantage on attacks and saves until the start of your next turn. Confirm targets, saves and duration in the encounter.","rthwHowl","Lupin");
    }
  }
  if(revisedRavenloftSpecies(c,"reborn")){
    add("Escaped Death","Passive","Advantage on death saving throws only.",null,"Reborn");
    if(!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key)))add("Recall a Past Life","After a failed ability check","Confirm a failed ability check; roll 1d6 and add it to the original d20 result. The DM determines whether the new total succeeds.", "rthwPastLife","Reborn");
  }
  if(tomeSpeciesTrait(c,"darakhul","Hunger for Flesh")){
    add("Hunger for Flesh","Game-time record","Record each 24-hour period or the recovery meal. "+(darakhulHungerBlocked(c)?"Healing and exhaustion recovery are blocked.":"Healing is available.")+" Confirm food and elapsed time at the table.",null,"Darakhul");
    if(!c.death?.dead)add("Record Hunger for Flesh","Game-time record","Eat at least 1 pound of raw meat per day; missing a full 24-hour period adds exhaustion. A recovery meal requires 10 pounds over at least one hour.",null,"Darakhul");
  }
  if(tomeSpeciesTrait(c,"darakhul","Imperfect Undeath"))add("Imperfect Undeath","Passive","Humanoid; also affected by effects that specifically target undead. Normal healing and resurrection can affect you, subject to Hunger for Flesh. True Resurrection or Wish may restore your original living species; resolve targeting and transformation with the DM.",null,"Darakhul");
  if(tomeSpeciesTrait(c,"gearforged","Living Construct"))add("Living Construct","Passive","Living creature also affected by effects specifically targeting constructs. Normal healing works. Resurrection requires an intact soul gem; an intact gem and memory gears can be installed in a replacement body with a one-day, 10,000 gp ritual. If the soul gem is destroyed, only Wish restores the original living species. Confirm components and targeting with the DM.",null,"Gearforged");
  if(revisedEberronSpecies(c,"kalashtar")){
    add("Severed from Dreams","Passive","Dream cannot target you. After a long rest, select one skill until your next long rest.",null,"Kalashtar");
    if(c.efotaDreamReady&&!c.efotaDreamSkill&&!c.death?.dead)add("Select dream skill","After long rest","Choose an untrained skill; the proficiency lasts until the next long rest.",null,"Kalashtar");
  }
  if(revisedEberronSpecies(c,"khoravar")){
    add("Skill Versatility","Passive",c.efotaVersatility?"Selected proficiency: "+c.efotaVersatility.replace(/^tool:/,"")+". You may replace it after a long rest.":"Select one skill or tool proficiency.",null,"Khoravar");
    if((!c.efotaVersatility||c.efotaVersatilitySwap)&&!c.death?.dead)add("Choose Skill Versatility","Character creation or long rest","Choose one untrained skill or tool; replaces the previous Skill Versatility proficiency only.",null,"Khoravar");
  }
  if(revisedEberronSpecies(c,"warforged")){
    add("Sentry’s Rest","Passive","Six hours motionless and conscious; you do not sleep and magical sleep does not affect you.",null,"Warforged");
    add("Tireless (Warforged)","Passive","Dehydration, malnutrition and suffocation do not cause you exhaustion.",null,"Warforged");
    add("Integrated Protection (Warforged)","Passive","Gain +1 Armor Class. "+(speciesArmorRemovalProtection(c,true)?"Worn armor cannot be forcibly removed while you live. You can remove it voluntarily.":"The protection against forced armor removal ends on death."),null,"Warforged");
  }
  if(!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))){
    if(revisedEberronSpecies(c,"changeling"))add("Shape-Shifter","Action","Change appearance and voice; select Small or Medium size, or return to your original form. Equipment and other statistics are unchanged. Charisma checks have advantage while transformed.",null,"Changeling");
    if(revisedEberronSpecies(c,"khoravar")&&!(+c.efotaLethargyRests>0))add("Lethargy Resilience","On failed save","Confirm a failed saving throw against unconsciousness and turn it into a success. Roll 1d4 long rests until the trait recovers.",null,"Khoravar");
    if(revisedEberronSpecies(c,"khoravar")&&+c.efotaLethargyRests>0)add("Lethargy Resilience recovery","Passive",c.efotaLethargyRests+" long rest(s) remaining.",null,"Khoravar");
  }
  if(!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))){
    if(tomeSpeciesTrait(c,"minotaur","Charge")){
      if(!c.tomeChargeTurn)add("Charge (Tome of Heroes)","After a horn hit","Confirm at least 10 ft of movement toward the target and a horn hit in the same turn. Roll extra 1d6 piercing (double dice on critical hit); optionally use a bonus action to push "+(TLV>=11?10:5)+" ft.","tomeCharge","Minotaur");
      else add("Begin next Charge turn","Start of your turn","Confirm a new turn before making another Charge.",null,"Minotaur");
    }
    if(tomeLineage(c,"gearforged","Gnome Chassis")&&c.hpCur!==""&&c.hpCur!=null&&+c.hpCur<c.hp/2)add("Quick Fix","Bonus action","While below half maximum HP, gain "+prof+" temporary HP; existing temporary HP does not stack.","tomeQuickFix","Gnome Chassis");
    if(tomeLineage(c,"gearforged","Dwarf Chassis")){
      const arms=gearIntegratedArms(c);
      add("Always Armed","Passive",Object.entries(arms).map(([arm,id])=>arm+" arm: "+((c.inv||[]).find(i=>i.id===id)?.n||"weapon")).join("; ")||"No integrated weapons. Integrate up to one proficient, non-two-handed weapon in each arm during a rest.",null,"Dwarf Chassis");
      if(gearIntegrationChoices(c).length)add("Integrate weapon","Short or long rest","Confirm a rest to integrate or replace an eligible individual inventory weapon. Equip or unequip to draw or sheathe; a drawn weapon occupies that hand.",null,"Dwarf Chassis");
      if(Object.keys(arms).length){
        add("Remove integrated weapon","Action","Remove the weapon from an arm without deleting it from inventory. Integrated weapons cannot be forcibly disarmed; resolve external effects at the table.",null,"Dwarf Chassis");
        add("Conceal integrated weapon","Ability check","Confirm a Sleight of Hand check specifically to conceal an integrated weapon.",null,"Dwarf Chassis");
      }
    }
    if(tomeLineage(c,"gearforged","Human Chassis")){
      add("Inspired Ingenuity","Reaction","After rolling 9 or lower on an ability check, change that d20 result to 10. Confirm the original roll and resolve the corrected check.", "tomeInspiredIngenuity","Human Chassis");
      if(gearAcumenExpertise(c).startsWith("tool:"))add("Adaptable Acumen tool check","Ability check","Choose the ability for "+gearAcumenExpertise(c).slice(5)+"; add twice your proficiency bonus.",null,"Human Chassis");
    }
    if(tomeLineage(c,"gearforged","Kobold Chassis"))add("Clutch Aide","Bonus action","Take the Help action; resolve the eligible recipient and task at the table.",null,"Kobold Chassis");
    if(tomeLineage(c,"darakhul","Derro Heritage")&&!c.armorUntrained&&!isActive(c,"Rage")&&(ed==="2024"||c.prepared?.some(p=>p.n==="True Strike"&&p.reference&&p.sources?.some(s=>s.free==="tomeCalculatingInsanity"))))add("Record Calculating Insanity","Bonus action","Use Charisma and the original 2014 True Strike rules. Record a bonus-action cast resolved at the table; the 2024 spell has a different effect.", "tomeCalculatingInsanity","Derro Heritage");
    if(tomeLineage(c,"darakhul","Halfling Heritage"))add("Ill Fortune","When attacked","When an attacker rolls a natural 20 against you, it must reroll and use the new roll. If that attack misses, it takes "+Math.max(2,2*m.con)+" necrotic damage.",null,"Halfling Heritage");
    if(tomeLineage(c,"darakhul","Dragonborn Heritage"))add("Corrupted Bite","Bonus action","Make one bite attack. On hit, add "+TLV+" necrotic damage. The use is spent even if the attack misses.","tomeCorruptedBite","Dragonborn Heritage");
    if(tomeLineage(c,"darakhul","Trollkin Heritage"))add("Regenerative Bite","Action","Make a bite attack against a non-undead, non-construct creature. On hit, heal half the damage actually dealt, rounded down (minimum 1).","tomeRegenerativeBite","Trollkin Heritage");
    if(tomeLineage(c,"darakhul","Ravenfolk"))add("Sudden Bite and Flight","Bonus action","If you surprise a creature in the first combat round, make a bite attack. On hit, you may immediately Dodge as a reaction.",null,"Ravenfolk Heritage");
    if(tomeLineage(c,"darakhul","Drow Heritage"))add("Poison Bite (Darakhul)","On a bite hit","Confirm a bite hit; add "+(TLV>=11?"3d6":"1d6")+" poison damage. Double dice on a critical hit.","tomePoisonBite","Drow Heritage");
    if(tomeLineage(c,"darakhul","Kobold Heritage"))add("Devious Bite","On a bite hit","Confirm the bite hit and advantage on its attack roll; add 1d4 piercing damage (double dice on a critical hit).",null,"Kobold Heritage");
    if(tomeLineage(c,"darakhul","Gnome Heritage"))add("Magical Hunger","Reaction","Confirm a visible creature within 30 ft casts a spell; gain "+Math.max(1,m.con)+" temporary HP without altering the spell.","tomeMagicalHunger","Gnome Heritage");
    if(tomeLineage(c,"darakhul","Tiefling Heritage"))add("Necrotic Rebuke","Reaction","Confirm a weapon hit against you; the attacker takes "+Math.max(1,m.cha)+" necrotic damage and has disadvantage on attacks through the end of its next turn.","tomeNecroticRebuke","Tiefling Heritage");
    if(tomeLineage(c,"mushroomfolk","Morel")){
      add("Adaptable Camouflage","1 minute","Spend one minute adapting to an environment with plentiful natural plants or fungi. "+(c.tomeCamouflage?"Active: confirm matching environment when rolling Stealth. End after 24 game hours.":"Inactive."),null,"Morel");
      if(c.tomeCamouflage)add("End Adaptable Camouflage","Game-time record","End the camouflage after 24 game hours, or voluntarily clear the recorded adaptation.",null,"Morel");
    }
    if(tomeLineage(c,"mushroomfolk","Favored"))add("Restful Spores","Short rest","You and friendly creatures within 30 ft who regain HP by spending Hit Dice gain "+prof+" additional HP, once per recipient per long rest. Your own eligible short-rest healing is tracked; confirm and record allies' benefits at the table.",null,"Favored");
    if(tomeLineage(c,"mushroomfolk","Acid Cap"))add("Acid Spores (Mushroomfolk)","Reaction","Confirm a melee weapon hit against you from within 5 ft; the attacker takes "+Math.ceil(TLV/2)+" acid damage.","tomeAcidSpores","Acid Cap");
    if(tomeSpeciesTrait(c,"erina","Spines"))add("Spines (Erina)","Start of your turn","Confirm a creature is grappling you or is grappled by you; roll 1d4 piercing per such creature.",null,"Erina");
    if(tomeSpeciesTrait(c,"satarre","Carrier of Rot")){
      const dc=8+prof+m.con,dice=(1+(TLV>=6)+(TLV>=11)+(TLV>=16))+"d4";
      add("Carrier of Rot","Action","One visible creature within 10 ft; CON save DC "+dc+" for half of "+dice+" necrotic. On failure, rot lasts up to 1 minute. End-of-turn damage and removal are separately resolved.","tomeRot","Satarre");
    }
  }
  if(tomeSpeciesTrait(c,"satarre","Carrier of Rot")){
    const dc=8+prof+m.con,dice=(1+(TLV>=6)+(TLV>=11)+(TLV>=16))+"d4";
    add("Carrier of Rot ongoing damage","End of affected creature's turn",dice+" necrotic if the creature still rots. End on magical healing, successful Medicine check (action, DC "+dc+", self or within 5 ft), or after 1 minute.",null,"Satarre");
  }
  if(companionLevel(c,"drake")>=11)add("Drake’s Breath","Action","Choose a 30-foot cone from you or your summoned drake. Free once per Long Rest, then spend a level 3 or higher spell slot.","drakeBreath","Drakewarden");
  if(companionLevel(c,"drake")>=15&&companionState(c,"drake"))add("Reflexive Resistance","Reaction","When you or your drake takes damage while within 30 feet of each other, give the creature taking damage resistance to that instance.","drakeResistance","Drakewarden");
  if(companionLevel(c,"wildfire")>=6&&companionState(c,"wildfire"))add("Enhanced Bond","When casting","Roll 1d8 for one fire damage or healing roll of your spell. A non-Self spell can also originate from the spirit.",null,"Circle of Wildfire");
  if(companionLevel(c,"wildfire")>=10)add("Cauterizing Flames","Reaction","A Small or larger creature dying within 30 feet of you or your spirit leaves a flame for 1 minute. When a visible creature enters its space, extinguish the flame to heal or deal fire damage to that creature.","cauterizingFlames","Circle of Wildfire");
  if(wildfireRevivalReady(c))add("Blazing Revival","When reduced to 0 HP","Your spirit within 120 feet drops to 0 HP. You regain half your maximum hit points and stand up.","blazingRevival","Circle of Wildfire");
  if(sporesLevel(c)>=2){
    const owner="Circle of Spores";
    add("Symbiotic Entity","Action","Spend Wild Shape and take temporary HP equal to four times your Druid level. The spores last at most 10 minutes and end when those temporary HP are lost or you use Wild Shape again.","wild",owner);
    if(!c.active?.["Spreading Spores"]){const hl=sporesLevel(c),hd=hl>=14?10:hl>=10?8:hl>=6?6:4;/* the damage is said here too (QA, 2026-11-28) */
      add("Halo of Spores","Reaction",`Deal ${sporesActive(c)?2:1}d${hd} necrotic to a visible creature that entered within 10 feet or started its turn there (DC ${8+c.prof+c.mods.wis} Constitution save, no damage on a success).`,null,owner);}
    if(sporesLevel(c)>=6)add("Fungal Infestation","Reaction","Confirm a Small or Medium Beast or Humanoid just died within 10 feet of you. Track it as a 1 HP Zombie on your sheet or add it after you in an active encounter.","fungalInfestation",owner);
    if(sporesLevel(c)>=10&&sporesActive(c)){
      add("Spreading Spores","Bonus action","Place a 10-foot cube within 30 feet for 1 minute. It replaces your previous cube and prevents Halo reactions until dismissed or expired.",null,owner);
      if(c.active?.["Spreading Spores"])add("Spreading Spores damage","Creature enters or starts its turn in the cube","Resolve the damage once per creature per turn.",null,owner);
    }
  }
  if(arcaneArcherLevel(c)>=3){
    const level=arcaneArcherLevel(c),owner="Arcane Archer";
    const revised=revisedArcaneArcher(c);
    add("Arcane Shot","On a qualifying ranged attack",revised?
      "Use a learned shot once per turn with a ranged Ammunition weapon. Confirm the hit unless the shot replaces the attack roll.":
      "Use a learned shot once per turn when you fire a shortbow or longbow as part of the Attack action. Confirm the hit unless the shot replaces the attack roll.","arcaneShot",owner);
    if(c.arcaneShotUsedThisTurn)add("Begin Arcane Archer turn","New turn","Reset the once-per-turn shot limit after the current creature’s turn ends.",null,owner);
    if(level>=7&&!revised){
      add("Magic Arrow","When firing a shortbow or longbow","An ordinary arrow can overcome resistance and immunity to nonmagical attacks and damage. The magic fades immediately after the hit or miss.",null,owner);
      add("Curving Shot","Bonus action after a miss","Confirm you missed with a magical arrow. Reroll the attack against a different target within 60 feet of the original target.",null,owner);
    }
    if(level>=15&&!revised)add("Ever-Ready Shot","On initiative","If all Arcane Shot uses are spent, rolling initiative restores one use.",null,owner);
    if(level>=7&&revised){
      add("Curving Shot","Bonus action after a miss","Immediately roll with the same Ammunition weapon against a visible new target within its range and within 60 feet of the original target.",null,owner);
      add("Magical Ammunition","Magic action","Use nonmagical ammunition and fire at a visible solid surface within range. The effect starts on impact. Removing it takes a Magic action and ends the effect. The ammunition is destroyed when the effect ends.","magicalAmmunition",owner);
      if(+c.used?.magicalAmmunition>0)add("Restore Magical Ammunition","No action","Spend one use of Second Wind to recover the feature.","wind",owner);
    }
    if(revised&&level>=10)add("Ever-Ready Shot","On initiative","Rolling initiative on the character sheet restores one spent Arcane Shot use.",null,owner);
    if(revised&&level>=15)add("Indomitable Teleport","After a successful Indomitable save","Teleport up to 60 feet to a visible, unoccupied space.",null,owner);
    if(revised&&level>=18)add("Masterful Shots","Reaction when an attacker misses","Move up to half your Speed away from the visible attacker without provoking Opportunity Attacks. Then you may make a ranged attack against that attacker within weapon range.",null,owner);
  }
  const cavalier=xgeFighterLevel(c,"Cavalier"),samurai=xgeFighterLevel(c,"Samurai");
  if(cavalier>=3)add("Unwavering Mark","Bonus action on your next turn","After a creature you marked damages someone else, confirm the trigger and roll a melee weapon attack against it with advantage.","unwaveringMark","Cavalier");
  if(cavalier>=7)add("Warding Maneuver","Reaction after a hit","While wielding a melee weapon or shield, roll to protect yourself or a visible creature within 5 feet.","wardingManeuver","Cavalier");
  if(cavalier>=15)add("Ferocious Charger","Once on your turn after a hit",`Confirm you moved 10 feet in a straight line immediately before the attack. Target makes a Strength save (DC ${8+prof+m.str}) or falls prone.`,null,"Cavalier");
  if(samurai>=3)add("Fighting Spirit","Bonus action","Gain temporary HP and advantage on weapon attacks until this turn ends. End the advantage when your turn ends.","fightingSpirit","Samurai");
  if(samurai>=10)add("Tireless Spirit","On initiative","When all three Fighting Spirit uses are spent, rolling initiative restores one use.",null,"Samurai");
  if(samurai>=18){
    add("Strength before Death","Reaction when damage reduces you to 0 HP","Confirm that you can take a reaction and were not killed outright. Take the extra turn immediately, interrupting the current turn.","strengthBeforeDeath","Samurai");
    if(c.samuraiDeathTurn==="pending")add("Decline Strength before Death","When reduced to 0 HP","Fall unconscious without spending the feature.",null,"Samurai");
    if(c.samuraiDeathTurn==="active")add("End Strength before Death turn","End of the extra turn","If still at 0 HP, fall unconscious. Then continue the interrupted creature’s turn.",null,"Samurai");
  }
  const demon=demonHunterOwner(c);
  if(demon?.level>=3){
    add("Soul Cleave","Replaces an attack","Spend one soul fragment once on your turn. Creatures in a 10-foot emanation make a Dexterity save. Heal your Wisdom modifier per creature that fails.","soulFragments","Demon Hunter");
    if(c.soulCleaveThisTurn)add("Begin Demon Hunter turn","Start of your turn","Clear the once-per-turn Soul Cleave limit.",null,"Demon Hunter");
    if(+c.used?.soulFragments>0)add("Regain Soul Fragment","Reaction","Confirm a visible enemy died within 30 feet. Restore one spent fragment.",null,"Demon Hunter");
  }
  const spiritual=spiritualGuardianOwner(c);
  if(spiritual?.level>=3&&isActive(c,"Rage")){
    add("Spiritual Protectors","Weapon or unarmed hit during Rage","Choose Distract, Slow, or an extra elemental damage roll.",null,"Path of the Spiritual Guardian");
    if(spiritual.level>=6)add("Spirit Shield (Spiritual Guardian)","Reaction during Rage","Reduce damage to another visible creature within 30 feet using your Rage Damage bonus.",null,"Path of the Spiritual Guardian");
  }
  const stars=starDruidLevel(c);
  if(stars){
    const owner=ed==="2014"?"Circle of Stars":"Circle of the Stars",form=starryForm(c);
    add("Star Map","Spellcasting focus","While holding your star map, use its granted spells. If you lose it, a 1-hour ceremony can replace it during a short or long rest.",null,owner);
    add("Starry Form","Bonus action","Spend Wild Shape to choose a constellation for 10 minutes, shedding bright light out to 10 feet and dim light for another 10 feet.","wild",owner);
    if(form==="chalice")add("Chalice healing","After a slot-paid spell restores HP","After restoring hit points with a spell slot, choose yourself or one creature within 30 feet.",null,owner);
    if(form&&stars>=10)add("Change constellation","Start of your turn","Change your active constellation without spending Wild Shape or restarting its duration.",null,owner);
    if(stars>=6){
      if(!c.starsOmen)add("Consult Star Map","After a long rest","Roll an omen for the time until your next long rest.",null,owner);
      add("Cosmic Omen","Reaction before a visible creature’s roll within 30 feet",
        c.starsOmen==="weal"?"Weal: add 1d6 to its roll.":c.starsOmen==="woe"?"Woe: subtract 1d6 from its roll.":"Consult the star map to determine Weal or Woe.",subAblKey("Cosmic Omen"),owner);
    }
  }
  const wisDC = 8 + prof + m.wis, chaB = Math.max(1, m.cha);
  if(arcaneWardLevel(c)){
    add("Arcane Ward status","Passive",arcaneWardExists(c)?"Ward HP "+arcaneWardHP(c)+"/"+arcaneWardMax(c)+". Apply Damage depletes the ward before temporary HP. "+(ed==="2024"?"Enter damage after resistance or vulnerability.":"Enter damage before resistance; manually reconcile resistance on overflow.")+" Direct HP edits are final values.":"Cast a qualifying Abjuration spell to create the ward.",null,"Wizard");
    if(ed==="2024"&&arcaneWardExists(c))add("Recharge Arcane Ward","Bonus action","Expend a spell slot to recover twice its level in ward HP.",null,"Abjurer");
    if(ed==="2024"&&arcaneWardLevel(c)>=10&&c.spellBreakerPending)add("Resolve Spell Breaker","After casting",c.spellBreakerPending.name+": confirm whether this casting stopped a spell before casting again.",null,"Abjurer");
  }
  if(portentCount(c))add("Portent record","Long Rest",portentDice(c).length?portentDice(c).map(d=>d.value+(d.spent?" (spent)":"")).join(" · "):"No foretelling dice recorded; use Portent to initialize at the table.",null,"Wizard");
  if (has("Rage")) add("Rage", "Bonus action", `+${CLV("Barbarian") >= 16 ? 4 : CLV("Barbarian") >= 9 ? 3 : 2} damage on Strength melee attacks, resistance to bludgeoning, piercing and slashing, advantage on Strength checks and saves. No spellcasting while raging.`, "rage");
  if (has("Relentless Rage")) add("Relentless Rage", "When you drop to 0 HP while raging", `Make a DC ${10 + 5 * (+c.relentlessUses || 0)} Constitution save. On a success you drop to ${ed === "2024" ? "twice your Barbarian level (" + 2 * CLV("Barbarian") + ")" : "1"} hit points instead. The DC rises by 5 after each use and resets on a short or long rest.`);
  if (has("Instinctive Pounce") && ed === "2024") add("Instinctive Pounce", "When you enter Rage", `Move up to half your Speed (${Math.floor((+c.speed || 30) / 2)} ft) as part of the same Bonus Action.`);
  if(ed==="2024"&&classFeatureLevel(c,"Barbarian")>=15)add("Persistent Rage recovery","On initiative","Regain all expended Rage uses, once per Long Rest.","persistentRage");
  if(ed==="2024"&&clsLv(c,"Druid")>=2)add("Wild Companion","Magic action","Expend a Wild Shape use or spell slot to cast Find Familiar without Material components. The Fey familiar disappears at your next Long Rest.");
  if(ed==="2024"&&clsLv(c,"Druid")>=5)add("Wild Resurgence","No action","Spend a spell slot to regain Wild Shape when none remain, or spend one Wild Shape use to regain an expended level 1 slot once per Long Rest.");
  if(ed==="2024"&&classFeatureLevel(c,"Sorcerer")>=7)add("Sorcery Incarnate","Bonus action","When no Innate Sorcery uses remain, spend 2 Sorcery Points to activate it.","sorc");
  if(ed==="2024"&&clsLv(c,"Shaman")>=3){
    add("Totems","Bonus action","Place one Small totem (AC 10; HP 1) within 10 ft for 1 minute, replacing a previous totem. Pulses at the end of your turns."+ (c.shamanTotem?" Active: "+c.shamanTotem.name+". "+TOTEM_EFFECTS[c.shamanTotem.name]:""));
    add("Restore Primal Knowledge Totem","No action","Spend one Rage use to restore the limited totem use.");
    if(c.shamanTotem)add("End Totem","When destroyed or expired","Remove the current totem.");
  }
  if (has("Reckless Attack")) add("Reckless Attack", "On attack", "Advantage on your Strength attacks this turn; attacks against you have advantage until your next turn.");
  const ea = has("Extra Attack (3)")||has("Three Extra Attacks") ? 4 : has("Extra Attack (2)")||has("Two Extra Attacks") ? 3 : has("Extra Attack") ? 2 : 0;
  if (ea) add("Extra Attack", "Action", `Make ${ea} attacks when you take the Attack action.`);
  if (has("Bardic Inspiration")) add("Bardic Inspiration", "Bonus action", `Give a creature within 60 ft a d${CLV("Bard") >= 15 ? 12 : CLV("Bard") >= 10 ? 10 : CLV("Bard") >= 5 ? 8 : 6} to add to one attack, check or save.`, "bardic");
  if(typeof bardClassAbilities==="function")bardClassAbilities(c,add,ed);
  const dualChannel=CLV("Cleric")>=2&&CLV("Paladin")>=3;
  if(CLV("Cleric")>=2)add(dualChannel?"Channel Divinity (Cleric)":"Channel Divinity","Magic action",`Turn Undead: undead within 30 ft make a WIS save (DC ${wisDC}).${ed==="2024"?` Divine Spark: heal or deal radiant/necrotic damage, ${CLV("Cleric")>=18?4:CLV("Cleric")>=13?3:CLV("Cleric")>=7?2:1}d8 + ${m.wis}.`:""} Your domain adds more options.`,channelKey(c,"Cleric"));
  if(CLV("Paladin")>=3)add(dualChannel?"Channel Divinity (Paladin)":"Channel Divinity","Action",`Use an oath option${ed==="2024"?", Divine Sense"+(CLV("Paladin")>=9?" or Abjure Foes":""):""}.`,channelKey(c,"Paladin"));
  if (has("Wild Shape")) add("Wild Shape", ed === "2024" || ((druidSub(c) === "Circle of the Moon" || druidSub(c) === "Circle of the Many") && CLV("Druid") >= 2) ? "Bonus action" : "Action", (L => `Turn into a beast up to CR ${crText(L.cr)}${L.noFly && L.noSwim ? " (no flying or swimming)" : L.noFly ? " (no flying)" : ""} for ${Math.max(1, Math.floor(CLV("Druid") / 2))} hour${CLV("Druid") >= 4 ? "s" : ""}. Pick the beast, then Activate.`)(wildShapeLimit(c)), "wild");
  if (has("Second Wind")) add("Second Wind", "Bonus action", `Regain 1d10 + ${CLV("Fighter")} hit points.`, "wind");
  if (has("Action Surge")) add("Action Surge", "Free", ed==="2024"?"Take one additional action on your turn, except the Magic action.":"Take one additional action on your turn.", "surge");
  if (has("Indomitable")) add("Indomitable", "On a failed save", `Reroll a saving throw you failed${ed === "2024" ? `, adding +${CLV("Fighter")}` : ""}.`, "indom");
  fighterFeatureRows(c, add);
  if (has("Martial Arts")) { const wm = Math.max(m.str, m.dex), d = ed === "2024" ? (CLV("Monk") >= 17 ? 12 : CLV("Monk") >= 11 ? 10 : CLV("Monk") >= 5 ? 8 : 6) : (CLV("Monk") >= 17 ? 10 : CLV("Monk") >= 11 ? 8 : CLV("Monk") >= 5 ? 6 : 4); add("Martial Arts", "Bonus action", monkMartialArts(c) ? `After the Attack action, make an unarmed strike: ${sgn(wm + prof)} to hit, 1d${d}${wm ? sgn(wm) : ""} bludgeoning.` : "Not active while you wear armor or hold a shield: the Martial Arts die and the bonus unarmed strike need both hands and body free of them. Take it off to use Martial Arts."); }
  if(ed==="2014"&&has("Ki"))add("Ki","Bonus action","1 point each: Flurry of Blows, Patient Defense, Step of the Wind.","ki");
  if(ed==="2024"&&clsLv(c,"Monk")>=2){
    add("Monk's Focus","Bonus action","Flurry of Blows, Patient Defense or Step of the Wind; free Dash/Disengage options available.","ki");
    add("Uncanny Metabolism","On initiative","Regain all spent Focus Points and heal Monk level + one Martial Arts die.","uncannyMetabolism");
  }
  if(ed==="2024"&&clsLv(c,"Monk")>=15)add("Perfect Focus","On initiative","If below 4 Focus Points, regain points up to four.");
  if(ed==="2024"&&clsLv(c,"Monk")>=18)add("Superior Defense","Start of turn","Spend 3 Focus Points: Resistance to all damage except Force for 1 minute or until Incapacitated.","ki");
  if(has("Stunning Strike"))add("Stunning Strike","On hit",ed==="2024"?`Once per turn: CON save DC ${wisDC}; stunned until your next turn starts on failure, halved Speed and Advantage on next incoming attack until then on success.`:`Spend 1 point: CON save DC ${wisDC} or stunned until the end of your next turn.`,"ki");
  if (has("Deflect Missiles")||has("Deflect Attacks")) add(ed === "2024" ? "Deflect Attacks" : "Deflect Missiles", "Reaction", ed === "2024"
    ? `Reaction when an attack hits you${CLV("Monk") >= 13 ? " (any damage type)" : " and deals Bludgeoning, Piercing or Slashing damage"}: reduce the damage by 1d10 + ${m.dex + CLV("Monk")}. If that reduces it to 0, spend 1 Focus Point to redirect it at a creature (within 5 feet for melee, 60 feet for ranged): Dexterity save DC ${wisDC} or 2d${maDie(c)}${sgn(m.dex)} damage.`
    : `Reaction when a ranged weapon attack hits you: reduce the damage by 1d10 + ${m.dex + CLV("Monk")}. If that reduces it to 0, you can catch it and spend 1 ki to throw it back (ranged, 20/60 ft).`, "ki");
  monkCoreAbilities(c,add,ed);
  if (has("Slow Fall")) add("Slow Fall", "Reaction", `Reduce falling damage by ${5 * CLV("Monk")}.`);
  if (has("Sneak Attack")) add("Sneak Attack", "On hit, once per turn", `+${Math.ceil(CLV("Rogue") / 2)}d6 damage with a finesse or ranged weapon, with Advantage or an eligible non-Incapacitated ally within 5 feet of the target and no Disadvantage.`);
  if(ed==="2024"&&clsLv(c,"Rogue")>=5)add("Cunning Strike","On a confirmed Sneak Attack hit","Choose effects and pay their Sneak Attack dice costs before rolling the remaining damage. Target saves, positioning, timing and damage type are adjudicated manually.");
  if(ed==="2024"&&classFeatureLevel(c,"Barbarian")>=9)add("Brutal Strike","On a confirmed eligible hit","Before the attack, forgo Advantage on a Strength-based Reckless Attack with no Disadvantage. On a hit, choose effects and roll extra damage. Use once on your turn.");
  if(ed==="2014"&&classFeatureLevel(c,"Sorcerer")>=20)add("Sorcerous Restoration","On a short rest","Regain 4 expended Sorcery Points whenever you finish a short rest (done for you when you finish a short rest here).");
  if(ed==="2024"&&classFeatureLevel(c,"Sorcerer")>=20)add("Arcane Apotheosis","On your turn","While Innate Sorcery is active, one selected Metamagic option each turn can be used without Sorcery Points. Use Begin your turn to reset this allowance.");
  if (has("Cunning Action")) add("Cunning Action", "Bonus action", "Dash, Disengage or Hide.");
  if (ed==="2024"&&has("Steady Aim")) add("Steady Aim", "Bonus action", "If you have not moved this turn, gain Advantage on your next attack roll this turn. Your Speed becomes 0 until the end of the turn.");
  if (has("Uncanny Dodge")) add("Uncanny Dodge", "Reaction", "Halve the damage of an attack that hits you from an attacker you can see.");
  if (has("Evasion")) add("Evasion", "Defense", "On a DEX save for half damage, take none on a success and half on a failure.");
  if (has("Lay on Hands")) add("Lay on Hands", ed === "2024" ? "Bonus action" : "Action", `Touch a creature and restore hit points from your pool of ${5 * CLV("Paladin")}, or spend 5 to ${ed==="2024"?"remove the Poisoned condition"+(CLV("Paladin")>=14?", or 5 for each of Blinded, Charmed, Deafened, Frightened, Paralyzed or Stunned (Restoring Touch)":""):"cure a disease or neutralize a poison"}.`, "loh");
  if(ed==="2024"&&clsLv(c,"Death Knight")){
    add("Death Coil","Bonus action","Your creature type is Undead. Spend dice to damage a visible creature within 60 feet, or heal it if it is Undead.","deathCoil","Death Knight");
    if(clsLv(c,"Death Knight")>=11)add("Runic Strikes","On hit","Deal 1d8 additional Necrotic damage when you hit with a melee weapon or Unarmed Strike.",null,"Death Knight");
  }
  if (ed==="2014"&&has("Divine Smite")) add("Divine Smite", "On hit", "Spend a spell slot: +2d8 radiant, +1d8 per slot level above 1st (max 5d8), +1d8 more against undead and fiends.");
  if (has("Divine Sense") && ed === "2014") add("Divine Sense", "Action", "Sense celestials, fiends and undead within 60 ft until the end of your next turn.", "dsense");
  if (has("Aura of Protection")) add("Aura of Protection", "Aura", `You and allies within ${CLV("Paladin") >= 18 ? 30 : 10} ft add +${chaB} to saving throws.`);
  if (has("Aura of Courage")) add("Aura of Courage", "Aura", `You and allies within ${CLV("Paladin") >= 18 ? 30 : 10} ft can't be frightened.`);
  if(ed==="2024"&&clsLv(c,"Paladin")>=11)add("Radiant Strikes","On hit","+1d8 radiant damage with a melee weapon or Unarmed Strike.");
  if(ed==="2014"&&has("Improved Divine Smite"))add("Improved Divine Smite","On hit","+1d8 radiant damage on every melee weapon hit.");
  if (ed==="2014"&&has("Cleansing Touch")) add("Cleansing Touch", "Action", "End one spell on yourself or a willing creature you touch.", "cleanse");
  if (has("Favored Enemy") && ed === "2024") add("Hunter's Mark", "Bonus action", `Cast without a spell slot: +1d${has("Foe Slayer") ? 10 : 6} damage to the marked creature, advantage to track it.`, "hmark");
  if(ed==="2024"&&classFeatureLevel(c,"Ranger")>=10)add("Tireless","Magic action","Gain temporary HP (1d8 + Wisdom modifier, minimum 1). Short rests also reduce exhaustion by one.","rangerTireless");
  if(ed==="2024"&&classFeatureLevel(c,"Ranger")>=14)add("Nature’s Veil","Bonus action","Gain the Invisible condition through the end of your next turn. Track the condition duration manually.","rangerVeil");
  /* Ranger class features that act at the table (QA, 2026-12-17) */
  if(ed==="2014"&&c.optRanger&&classFeatureLevel(c,"Ranger")>=1){
    const rl=classFeatureLevel(c,"Ranger");
    add("Favored Foe (Tasha's)","When you hit",`Optional replacement for Favored Enemy. Mark a creature you hit with an attack; it lasts 1 minute (concentration). The first hit on it each turn deals +${rl>=14?"1d8":rl>=6?"1d6":"1d4"} damage. Uses: ${Math.max(1,c.prof)} per Long Rest.`,"favoredFoe","Ranger (optional)");
    add("Deft Explorer (Tasha's)","Passive","Optional replacement for Natural Explorer. Canny: Expertise in one skill you know, plus two languages. Level 6: +5 ft Speed. Level 10: temporary hit points after a rest. Level 14: Natural Veil.",null,"Ranger (optional)");
    if(rl>=3)add("Primal Awareness (Tasha's)","Ritual","Optional replacement for Primeval Awareness. You always have Speak with Animals prepared (3), then Beast Sense (5), Speak with Plants (9), Locate Creature (13) and Commune with Nature (17). Cast each once per Long Rest without a slot.",null,"Ranger (optional)");
    if(rl>=4)add("Martial Versatility (Tasha's)","When you gain an ASI","When you gain an Ability Score Improvement, you can replace a Fighting Style you know with another one the Ranger can learn.",null,"Ranger (optional)");
  }
  if(ed==="2014"&&has("Primeval Awareness"))add("Primeval Awareness","Action","Spend a Ranger spell slot: for 1 minute per slot level, sense whether aberrations, celestials, dragons, elementals, fey, fiends or undead are within 1 mile (6 miles in your favored terrain). It shows neither where they are nor how many.");
  if(ed==="2014"&&has("Hide in Plain Sight"))add("Hide in Plain Sight","1 minute","Spend 1 minute camouflaging yourself against a solid surface at least as tall and wide as you: +10 to Stealth checks while you stay still and do not move or take actions. Moving or acting ends it.");
  if(ed==="2014"&&has("Vanish"))add("Vanish","Bonus action","Take the Hide action as a Bonus Action. You also can't be tracked by nonmagical means unless you choose to leave a trail.");
  if(ed==="2014"&&has("Foe Slayer"))add("Foe Slayer","Once per turn",`Add your Wisdom modifier (+${Math.max(0,c.mods.wis)}) to the attack roll or the damage roll of an attack against one of your favored enemies. Choose after the roll, before the result is declared.`);
  if(ed==="2024"&&classFeatureLevel(c,"Ranger")>=13)add("Relentless Hunter","Passive","Taking damage can't break your Concentration on Hunter's Mark.");
  if(ed==="2024"&&classFeatureLevel(c,"Ranger")>=17)add("Precise Hunter","Passive","You have Advantage on attack rolls against the creature currently marked by your Hunter's Mark.");
  if(ed==="2024"&&classFeatureLevel(c,"Sorcerer")>=1)add("Innate Sorcery","Bonus action","For 1 minute: +1 Sorcerer spell save DC and Advantage on Sorcerer spell attacks. End the toggle when it expires.","innateSorcery");
  if(ed==="2014"&&clsLv(c,"Warlock")>=3){
    const inv=id=>hasChoice(c,"Eldritch Invocations",id),cha=Math.max(0,c.mods.cha);
    if(warlockPact(c,"talisman"))add("Pact of the Talisman","Reaction","When the wearer of your talisman fails an ability check, they add 1d4 to the roll. Proficiency bonus uses per long rest; you can take it back as an action if the wearer is incapacitated.","talisman");
    if(inv("flies"))add("Cloak of Flies","Bonus action",`For 1 minute, flies buzz in 5 ft around you: creatures that start there or enter take ${cha} necrotic damage; advantage on Intimidation, disadvantage on Persuasion.`,"inv:flies");
    if(inv("ghostly"))add("Ghostly Gaze","Action","See through solid objects to 30 ft for 1 minute (concentration).","inv:ghostly");
    if(inv("tomb"))add("Tomb of Levistus","Reaction when damaged",`Gain ${10*clsLv(c,"Warlock")} temporary hit points (absorbing the damage), vulnerability to fire, speed 0 and incapacitated until the end of your next turn.`,"inv:tomb");
    if(inv("trickster"))add("Trickster's Escape","Action","Cast Freedom of Movement on yourself without a spell slot.","inv:trickster");
    if(inv("undying"))add("Undying Servitude","1 minute","Cast Animate Dead without a spell slot.","inv:undying");
    if(inv("bondtal"))add("Bond of the Talisman","Bonus action","Teleport to a space within 30 ft of the wearer of your talisman, or the wearer to you.","inv:bondtal");
    if(inv("protecttal"))add("Protection of the Talisman","Reaction","When the wearer fails a saving throw, they add 1d4 to the roll.","inv:protecttal");
    if(inv("maddening"))add("Maddening Hex","Bonus action",`While Hex is active: the target and each hostile within 5 ft take ${Math.max(1,c.mods.cha)} psychic damage.`);
    if(inv("relentless"))add("Relentless Hex","Bonus action","While Hex is active: teleport up to 30 ft to a free space within 5 ft of the cursed creature.");
    if(inv("rebuke"))add("Rebuke of the Talisman","Reaction",`A creature within 30 ft damaging the wearer takes ${Math.max(0,c.mods.cha)} psychic damage and may be pushed 10 ft.`);
    if(inv("smite"))add("Eldritch Smite","On pact weapon hit","Once per turn, expend a Pact Magic slot: extra force damage of 1d8 plus 1d8 per slot level; a Huge or smaller target is knocked prone.");
  }
  if(ed==="2014"&&clsLv(c,"Warlock")>=20)add("Eldritch Master","1 minute","Entreat your patron for a minute to regain all your expended Pact Magic slots. You must finish a long rest before you can do it again.","eldritchMaster");
  if(ed==="2024"&&clsLv(c,"Warlock")>=2)add("Magical Cunning","1 minute","Recover expended Pact Magic slots: "+(clsLv(c,"Warlock")>=20?"all":"up to half the maximum, rounded up")+".","magicalCunning");
  if (has("Font of Magic")) add("Font of Magic", "Bonus action", "Turn a spell slot into sorcery points, or spend 2/3/5/6/7 points for a level 1–5 slot.", "sorc");
  if (has("Metamagic")) add("Metamagic", "When casting", (ed==="2024"?"Spend Sorcery Points for selected Metamagic. Revised Twinned Spell costs 1 point for a spell whose higher-slot rules add a target; adjudicate spell eligibility and timing.":"Spend Sorcery Points for selected Metamagic, with legacy Twinned Spell costing the spell level (minimum 1).")+(choiceOf(c,"Metamagic").length?"":" You haven't picked your Metamagic options yet: choose them under Features."), "sorc");
  if(classFeatureLevel(c,"Cleric")>=10)add("Divine Intervention","Magic action",ed==="2024"?"Cast an eligible Cleric spell without a slot or Material components. Select the spell and resolve its rules manually.":"Ask your deity for aid: roll d100. If the roll is your Cleric level or lower, the deity intervenes (automatic at level 20). After a success you cannot use it for 7 days; after a failure you can try again after a Long Rest.","divineIntervention");
  if(clsLv(c,"Artificer")>=7)add("Flash of Genius","Reaction",`Add ${sgn(ed==="2024"?Math.max(1,m.int):m.int)} to your or a creature’s eligible ability check or saving throw within 30 feet. ${ed==="2024"?"Use after a failed roll.":"Use before success or failure is determined."} Apply the bonus manually.`,"flashGenius");
  if(ed==="2024"&&clsLv(c,"Artificer")>=1)add("Tinker's Magic","Magic action","Create eligible mundane gear using Tinker's Tools; the item vanishes at your next Long Rest.","tinkersMagic");
  if(ed==="2024"&&clsLv(c,"Artificer")>=2)add("Replicate Magic Item","After Long Rest","Create an item from a known eligible plan. At the active limit the oldest replica vanishes. Confirm tool and rest timing.","replicateCreation");
  if(ed==="2024"&&clsLv(c,"Artificer")>=6){
    add("Charge Magic Item","Bonus action","Spend a spell slot to restore that many charges in a nearby replicated item with a tracked charge contract.");
    add("Drain Magic Item","Bonus action","Dismiss a nearby replicated item for an extra level 1 slot (Common) or level 2 slot (Uncommon/Rare).","replicateDrain");
    add("Transmute Magic Item","Magic action","Transform a nearby replicated item into a different known plan.","replicateTransmute");
  }
  if(cartographerLevel(c)>=3){
    add("Record Adventurer’s Atlas","After Long Rest","Record the number of maps and whether you carry one. Confirm tools, other map holders, and location at the table.","cartographerAtlas");
    if(cartographerAtlasActive(c)?.carrying)add("Put away your Atlas map","Bookkeeping","Remove the initiative bonus without changing the other maps.");
    if(cartographerAtlasActive(c)?.self&&!cartographerAtlasActive(c).carrying)add("Record carrying your Atlas map","Bookkeeping","Confirm that you are now carrying one of your recorded maps. The sheet does not change anyone else’s inventory.");
    if(cartographerMovementCost(c)!==null)add("Mapping Magic teleport","On your turn","Spend "+cartographerMovementCost(c)+" feet of movement. Check destination, remaining movement, and distance at the table.");
    if(cartographerSafeHavenOptions(c).length)add("Safe Haven (your Atlas map)","At 0 HP","Destroy the map you carry to set your HP to twice your Artificer level. Confirm the drop just occurred and was not outright death. Resolve the teleport at the table.");
  }
  const elixirOwner=alchemistElixirOwner(c);
  if(elixirOwner){
    const elixirs=alchemistTrackedElixirs(c);
    add("Roll Experimental Elixirs","After Long Rest",
      elixirOwner.revised?"Confirm Alchemist’s Supplies and the completed rest. Roll and track the free vials.":"Confirm Alchemist’s Supplies, touched empty flasks and the completed rest. Roll and track the free elixirs.","alchemistElixirs");
    if(alchemistExtraElixirOptions(c).length)add("Brew another Experimental Elixir",elixirOwner.revised?"Magic action":"Action",
      "Confirm the tools and creation. Choose the elixir and one spell slot. The elixir has a separate record and expires at your next Long Rest.");
    if(alchemistChooseElixirOptions(c).length)add("Choose a rolled Elixir effect","After rolling a 6","Choose one of the first five results for that vial.");
    if(alchemistDrinkElixirOptions(c).length)add("Drink or administer Experimental Elixir",elixirOwner.revised?"Bonus action":"Action",
      (elixirOwner.revised?"Confirm the drinker and the 5-foot range if administering to another creature.":"Confirm the drinker; another recipient must be incapacitated.")+
      " Rolls any healing or temporary HP and consumes only that vial. Apply the results to the confirmed drinker yourself.");
    if(elixirs.length)add("Remove Experimental Elixir","Disposal or record correction",elixirs.length+" tracked. Remove a vial without rolling or applying effects.");
  }
  artificerSubAbilities(c,add,ed);
  clericDomainAbilities(c,add,ed);
  sorcererAbilities(c,add,ed);
  rogueSubAbilities(c,add,ed);
  druidSubAbilities(c,add);
  const cannonOwner=artilleristCannonOwner(c);
  if(cannonOwner){
    const cannons=artilleristTrackedCannons(c);
    if(artilleristCreateCannonOptions(c).length)add("Create Eldritch Cannon",cannonOwner.revised?"Magic action":"Action",
      "Confirm tools and an empty level surface within 5 feet. Track the cannon separately from your character. Apply size, movement, cover and timing at the table.");
    if(cannons.length)add("Remove tracked Eldritch Cannon","When it vanishes or is dismissed",
      cannons.map(x=>x.type).join(", ")+". Each cannon: AC 18, "+(5*cannonOwner.level)+" maximum HP; immune to Poison and Psychic damage. Confirm 0 HP, detonation, dismissal, or the one-hour limit at the table.");
    add("Roll Eldritch Cannon","Confirm activation or detonation",
      cannons.length?"Choose the tracked cannon and confirm the trigger, action and distances. Remove it separately after resolving a detonation.":"Confirm a cannon exists at the table. These manual dice controls don’t create or track it.");
  }
  if(expansionSubclassLevel(c,"Artificer","Armorer")>=3)
    add("Convert Arcane Armor",ed==="2024"?"Magic action":"Action","Convert the worn suit to Arcane Armor. Confirm Smith’s Tools. It ignores the Strength requirement; wearing a different suit or dying ends the conversion.");
  if(armorerGiantStatureOptions(c).length)add(ARMORER_GIANT_STATURE,"Bonus action",
    "Gain additional reach for 1 minute. Confirm space for any size change; end this when the minute expires.","armorerGiantStature");
  if(armorerDefensiveFieldAvailable(c))add("Armorer Defensive Field","Bonus action",`Gain ${expansionSubclassLevel(c,"Artificer","Armorer")} Temporary Hit Points. These end when you doff the suit.${ed==="2024"?" Requires Bloodied.":""}`,ed==="2014"?"armorerField":undefined);
  if(artificerInfusionLevel(c)>=1){
    add("Magical Tinkering","Action","Choose a Tiny nonmagical object and one persistent property; oldest ends at Intelligence-modifier limit (minimum one). Confirm size, touch and tool.");
    if((c.inv||[]).some(i=>i.artificerTinkering?.owner===c.id))add("End Magical Tinkering","Action","Touch object and end its property.");
  }
  if(artificerInfusionLevel(c)>=3)add("The Right Tool for the Job","1 hour","Create one set of nonmagical Artisan's Tools; the previous created set vanishes. Confirm uninterrupted hour and tools.");
  if(artificerInfusionLevel(c)>=6)add("Tool Expertise","Ability check","Choose a known tool proficiency and the ability the DM calls for. The roll uses twice your proficiency bonus.");
  if(artificerInfusionLevel(c)>=2){
    add("Apply Infusion","After Long Rest","Infuse a single mundane item. Confirm that it is nonmagical and that you finished a Long Rest. The oldest infusion ends at the active limit.","infusionCreation");
    if(artificerInfusions(c).length)add("End Infusion","When an infusion expires","Record the end of an infusion under its rules.");
  }
  if(artificerInfusionLevel(c)>=20)add("Soul of Artifice survival","Reaction","At 0 HP without outright death, end an active infusion to drop to 1 HP instead.");
  if(ed==="2024"&&clsLv(c,"Artificer")>=20)add("Cheat Death","At 0 HP","Disintegrate selected Uncommon or Rare replicas to regain 20 HP each. Confirm no outright death.");
  if(artificerDeathItems(c).some(([,origin])=>!origin.deathDays))add("Record Artificer death","At death","Start the expiry of active infusions and replicas when their creator dies.");
  if(artificerDeathItems(c).some(([,origin])=>origin.deathDays>0))add("Advance Artificer item expiry","After an in-game day","Advance the expiry of the Artificer’s affected items by one campaign day.");
  if(battleSmithLevel(c)>=9){add("Arcane Jolt","On qualifying hit","Once per turn: "+(battleSmithLevel(c)>=15?"4d6":"2d6")+" extra Force damage or healing within 30 feet of target.","arcaneJolt","Battle Smith");if(c.arcaneJoltThisTurn)add("Arcane Jolt — next turn","New creature turn","Reset the once-per-turn restriction only after the current creature turn ends.");}
  if(clsLv(c,"Artificer")>=11){
    if(!c.campaignStoredSpellLoan||c.campaignStoredSpellLoan.phase==="recalled")add("Store spell in item","After Long Rest","Choose a qualifying weapon or spellcasting focus in Features, then store an eligible Artificer spell. Confirm long-rest timing; replacing the stored spell ends the previous effect.","artificerStoreSetup");
    const stored=artificerStoredSpell(c);
    if(stored){
      const handoff=c.artificerStored.handoff;
      if(!handoff&&!c.campaignStoredSpellLoan){
        add("Spell-Storing Item",ed==="2024"?"Magic action":"Action",`${stored.item.n}: ${stored.spell.n}. The holder uses your spellcasting ability and maintains any required Concentration. Resolve targets and spell effects at the table.`,"artificerStored");
        if(ed==="2024"&&c.artificerStored.usedThisTurn)add("Reset Spell-Storing Item turn","Start of previous user’s next turn","Confirm that the creature that last used the item has started its next turn.");
      }
      if(handoff&&artificerLocalRosterSheet(c)){
        const holder=standardPCById(handoff.holder);
        add("Recall Spell-Storing Item","Local roster",`${stored.item.n} · ${stored.spell.n} is assigned to ${holder?.name||"a sheet no longer in this roster"}. Recall it without restoring charges. Inventory stays on this sheet.`);
      }else if(!handoff&&!c.campaignStoredSpellLoan&&artificerHandoffTargets(c).length){
        add("Lend Spell-Storing Item use","Local roster","Let another saved sheet in this browser log uses of this stored spell. The Artificer keeps the inventory record and the only charge pool. Confirm the physical handoff at the table.");
      }
    }
  }
  const borrowed=artificerBorrowedSpells(c);
  if(borrowed.length){
    add("Use borrowed Spell-Storing Item","Action or Magic action",borrowed.map(({owner,item,spell,max})=>`${item.n} · ${spell.n} from ${owner.name}: ${Math.max(0,max-artificerStoredSpent(owner))}/${max} uses left`).join("; ")+". Uses the Artificer’s spellcasting statistics. The holder maintains any required Concentration.");
    if(borrowed.some(({owner})=>owner.artificerStored.usedThisTurn))add("Reset borrowed Spell-Storing Item turn","Start of previous user's next turn","Confirm the previous item user’s next turn. This does not restore charges.");
  }
  if (has("Arcane Recovery")) add("Arcane Recovery", "Short rest", `Recover spell slots with a combined level up to ${Math.ceil(CLV("Wizard") / 2)} (none above 5th).`, "arcrec");
  if(able&&hasStyle(c,"Interception")&&(generalFeatShieldHeld(c)||generalFeatHeldWeapons(c).length))add("Interception","Reaction","Confirm a visible attacker hit another creature within 5 ft. Reduce that hit's damage by 1d10 + proficiency, minimum zero. Resolve on the target manually.",null,"Fighting Style");
  if(able&&hasStyle(c,"Protection")&&generalFeatShieldHeld(c))add("Protection","Reaction",ed==="2024"?"Confirm a visible attacker attacks another target within 5 ft. Impose disadvantage on that attack and subsequent attacks against the target until your next turn starts while you remain within 5 ft.":"Confirm a visible attacker attacks another target within 5 ft; impose disadvantage on that attack.",null,"Fighting Style");
  if(hasStyle(c,"Blind Fighting"))add("Blind Fighting","Passive","Blindsight 10 ft; adjudicate sight and total cover at the table.",null,"Fighting Style");
  if(able&&hasStyle(c,"Unarmed Fighting"))add("Grappled creature damage","Start of your turn","Confirm one creature grappled by you; deal 1d4 bludgeoning damage. Apply manually.",null,"Fighting Style");
  for (const feat of activeCharacterFeats(c)) {
    if(ed==="2024"&&feat==="Boon of Combat Prowess"&&able){
      if(!c.boonPeerlessUsed)add("Peerless Aim","After a missed attack","Confirm your attack missed; make it hit instead. Does not make it a critical hit. Ready at start of your next turn.",null,"Epic Boon");
      else add("Reset Peerless Aim","Start of your next turn","Confirm the start of your own next turn.",null,"Epic Boon");
    } else if(ed==="2024"&&feat==="Boon of Dimensional Travel"&&able)add("Blink Steps","After Attack or Magic action","Teleport up to 30 ft to a visible unoccupied space. Confirm the action and destination.",null,"Epic Boon");
    else if(ed==="2024"&&feat==="Boon of Speed"&&able)add("Escape Artist","Bonus action","Disengage and end Grappled on yourself.",null,"Epic Boon");
    else if(ed==="2024"&&feat==="Boon of Fate"&&able)add("Improve Fate","After a D20 Test","Confirm a completed D20 Test by you or another creature within 60 ft. Add or subtract 2d4; adjudicate the revised outcome. Regain use on initiative or either rest.","boonFate","Epic Boon");
    else if(ed==="2024"&&feat==="Boon of Recovery"){
      if(!c.death?.dead)add("Last Stand","When you would drop to 0 HP","Confirm BEFORE applying the zero-HP result. Drop to 1 HP instead and regain half maximum HP. Record final HP manually; use does not reverse effects already applied.","boonLastStand","Epic Boon");
      if(able&&+c.hpCur<+c.hp&&!darakhulHungerBlocked(c))add("Recover Vitality","Bonus action","Spend up to ten available d10s and heal by their total.","boonVitality","Epic Boon");
    }
    else if(ed==="2024"&&feat==="Boon of Fortitude"&&able){
      if(!c.boonFortitudeUsed&&m.con>0&&+c.hpCur<+c.hp)add("Fortitude healing","After regaining HP","Confirm you just regained HP; regain up to "+m.con+" additional HP. Once before your next turn.",null,"Epic Boon");
      if(c.boonFortitudeUsed)add("Reset Fortitude healing","Start of your next turn","Confirm your own next turn began.",null,"Epic Boon");
    }
    else if(ed==="2024"&&feat==="Boon of Energy Resistance"){
      const types=boonEnergyTypes(c);
      if(types.length)add("Energy Resistances","Passive","Resist "+types.join(", ")+". Apply incoming damage resistance manually.",null,"Epic Boon");
      if(able&&types.length)add("Energy Redirection","Reaction after taking selected damage","Confirm chosen damage type and visible target within 60 ft not behind total cover; DEX save DC "+(8+m.con+prof)+" or take 2d12 plus Constitution modifier damage.",null,"Epic Boon");
    }
    else if(ed==="2024"&&feat==="Boon of Irresistible Offense"&&able)add("Overwhelming Strike","On a natural 20 attack roll","Deal additional damage equal to the increased ability score, of the attack's type. Physical damage bypasses resistance; immunity still applies.",null,"Epic Boon");
    else if(ed==="2024"&&feat==="Boon of the Night Spirit"){
      add("Shadowy Form","While in dim light or darkness","Resist all damage except Psychic and Radiant while in qualifying lighting. Confirm lighting and damage manually.",null,"Epic Boon");
      if(able)add("Merge with Shadows","Bonus action","Confirm dim light or darkness; become Invisible until immediately after taking an action, Bonus Action or Reaction. Track duration manually.",null,"Epic Boon");
    }
    else if(ed==="2024"&&feat==="Boon of Truesight")add("Truesight","Passive","Truesight 60 ft; adjudicate sight, illusions and transformations at the table.",null,"Epic Boon");
    else if (feat === "Telekinetic") {
      const dc = 8 + prof + m[featCastingAbility(c, feat)];
      add("Telekinetic Shove", "Bonus action", `Choose a creature you can see within 30 ft. It makes a Strength save (DC ${dc}) or moves 5 ft toward or away from you. It can choose to fail.`, null, "Feat · Telekinetic");
    } else if(feat==="Healer"&&ed==="2024"&&!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))){
      add("Battle Medic","Utilize action","Confirm one available healer's kit use and a willing recipient within 5 ft. The recipient expends a Hit Die; healing equals its roll plus your proficiency bonus, without Constitution. Self-use records a Hit Die on single-die sheets. For another creature or mixed Hit Dice, resolve expenditure and apply healing manually. Kit charges are recorded at the table.",null,"Feat · Healer");
    } else if(feat==="Musician"&&ed==="2024"){
      if(c.musicianRestReady&&!c.death?.dead)add("Encouraging Song","End of short or long rest","Confirm a proficient instrument and the number of distinct allies who can hear the song (up to "+prof+"). Record the recipients' Heroic Inspiration on their own sheets; do not stack it. One performance per completed rest.",null,"Feat · Musician");
    } else if(feat==="Crafter"&&ed==="2024"){
      if(c.crafterRestReady&&!c.death?.dead)add("Fast Crafting","End of long rest","Confirm you possess the proficient tool set and choose one listed piece of gear. The temporary item is recorded here, not as permanent or saleable inventory, and expires at the next long rest.",null,"Feat · Crafter");
      if(c.crafterCrafted)add("Fast Crafting item","Until next long rest",String(c.crafterCrafted.item)+" — temporary gear; use its normal item rules at the table.",null,"Feat · Crafter");
    } else if(feat==="Alert"&&ed==="2024"&&c.alertSwapReady&&!c.death?.dead&&!COND_INCAP.some(k=>condOn(c,k))){
      add("Initiative Swap","Immediately after rolling initiative","Confirm a willing ally in the same combat; neither may be incapacitated. Exchange the two initiative values in the encounter tracker. Records your decision but does not modify encounter initiative automatically.",null,"Feat · Alert");
    } else if(feat==="Savage Attacker"&&c.savageAttackerUsed){
      add("Reset Savage Attacker","New turn","Confirm that a new creature's turn began before allowing another Savage Attacker damage roll.",null,"Feat · Savage Attacker");
    } else if(ed==="2024"&&feat==="Great Weapon Master"&&able){
      if(generalFeatHeldWeapons(c).some(a=>a.melee))add("Hew","Bonus action","Immediately after a melee weapon critical hit or dropping a creature to 0 HP, attack with that same weapon. Confirm the trigger and your available Bonus Action.",null,"Feat · Great Weapon Master");
    } else if(ed==="2024"&&feat==="Polearm Master"&&able){
      if(generalFeatHeldWeapons(c).some(a=>revisedPolearmEligible(c,a)))add("Reactive Strike","Reaction","When a creature enters the reach of a qualifying held polearm, make a melee attack with it. This is not automatically an Opportunity Attack.",null,"Feat · Polearm Master");
    } else if(ed==="2024"&&feat==="Sentinel"&&able){
      add("Guardian / Halt","Reaction / on hit","Confirm an eligible Guardian trigger within 5 feet, or a hit with an Opportunity Attack; a hit sets the target’s Speed to 0 for the current turn. Resolve the target and movement at the table.",null,"Feat · Sentinel");
    } else if(ed==="2024"&&feat==="Defensive Duelist"&&able){
      if(generalFeatHeldWeapons(c).some(a=>a.finesse))add("Parry","Reaction on melee hit","While holding a Finesse weapon, add "+prof+" to your current AC against melee attacks until your next turn begins. Do not use this bonus against ranged attacks.",null,"Feat · Defensive Duelist");
    } else if(ed==="2024"&&feat==="Shield Master"&&able&&generalFeatShieldHeld(c)){
      if(!c.shieldBashUsed)add("Shield Bash","On your Attack-action hit","Against a creature within 5 ft, STR save DC "+(8+m.str+prof)+" or choose Prone or push 5 ft away. Confirm hit and timing; once per your turn.",null,"Feat · Shield Master");
      else add("Reset Shield Bash","Start of your next turn","Confirm your next turn began before making another shield bash.",null,"Feat · Shield Master");
      add("Interpose Shield","Reaction on successful DEX save","If the effect would deal half damage on a successful Dexterity save, take no damage instead. Confirm shield held and reaction available.",null,"Feat · Shield Master");
    } else if(feat==="War Caster"&&able){
      add("Reactive Spell","Reaction","Confirm a creature provoked an Opportunity Attack by leaving your reach. Cast a spell with one-action casting time that targets only that creature; use the normal spell casting controls. Somatic components can be performed with occupied hands; material components and armor training still matter.",null,"Feat · War Caster");
    } else if(feat==="Heavy Armor Master"&&generalFeatHeavyArmorHeld(c)){
      add("Heavy Armor Master reduction","On qualifying damage",ed==="2024"?"Reduce physical damage from a confirmed attack hit by "+prof+". Calculate the reduction before applying resistance or vulnerability.":"Reduce nonmagical physical damage by 3 while wearing Heavy armor. Calculate before resistance or vulnerability.",null,"Feat · Heavy Armor Master");
    } else if(ed==="2024"&&able&&["Crusher","Slasher","Charger","Grappler","Piercer"].includes(feat)){
      if(feat==="Crusher"){if(!c.crusherPushUsed)add("Crusher Push","Once per turn on hit","Confirm bludgeoning damage and target no more than one size larger; move the target 5 ft into an empty space.",null,"Feat · Crusher");add("Crusher Critical","On bludgeoning critical hit","All attack rolls against the creature have advantage until your next turn starts.",null,"Feat · Crusher");}
      if(feat==="Slasher"){if(!c.slasherSlowUsed)add("Hamstring","Once per turn on hit","Confirm slashing damage; target Speed reduced by 10 ft until your next turn starts.",null,"Feat · Slasher");add("Slasher Critical","On slashing critical hit","Target has disadvantage on attack rolls until your next turn starts.",null,"Feat · Slasher");}
      if(feat==="Charger"){add("Improved Dash","Dash action","Gain 10 ft of Speed for this Dash action only; do not permanently change base Speed.",null,"Feat · Charger");if(!c.chargerUsed)add("Charge Push","Once on your turn","Confirm at least 10 ft straight movement immediately before a melee Attack-action hit and target at most one size larger. Push up to 10 ft; choose push or damage, not both.",null,"Feat · Charger");}
      if(feat==="Grappler"){if(!c.grapplerUsed)add("Punch and Grab","Once on your turn","Confirm an Attack-action Unarmed Strike hit. Resolve both damage and the grapple option (save DC "+(8+m.str+prof)+", Strength or Dexterity chosen by target).",null,"Feat · Grappler");add("Grappler Advantage / Movement","While grappling","Use advantage on attacks only against a creature you grapple; moving a grappled creature your size or smaller costs no extra movement.",null,"Feat · Grappler");}
      if((feat==="Crusher"&&c.crusherPushUsed)||(feat==="Slasher"&&c.slasherSlowUsed)||(feat==="Piercer"&&c.piercerUsed)) {
        if(!A.some(a=>a.name==="Reset hit feats"))add("Reset hit feats","New creature's turn","Confirm a new creature's turn before resetting Crusher, Slasher and Piercer allowances.",null,"Combat feats");
      }
      if((feat==="Charger"&&c.chargerUsed)||(feat==="Grappler"&&c.grapplerUsed)){
        if(!A.some(a=>a.name==="Reset own-turn feats"))add("Reset own-turn feats","Start of your next turn","Confirm your own next turn starts; reset Charger and Grappler.",null,"Combat feats");
      }
    } else if(ed==="2024"&&feat==="Durable"&&able){
      if(durableRecoveryDie(c))add("Speedy Recovery","Bonus action","Expend one Hit Point Die and regain HP equal to its roll, without Constitution.",null,"Feat · Durable");
      else if(new Set(c.hdList||[c.hd]).size>1)add("Speedy Recovery (manual)","Bonus action","Mixed Hit Dice: confirm an available die of your choice and heal equal to its roll; record expenditure and healing manually.",null,"Feat · Durable");
    } else if(ed==="2024"&&able&&["Keen Mind","Observant"].includes(feat)){
      add(feat==="Keen Mind"?"Quick Study":"Quick Search","Bonus action","Choose an appropriate skill for the "+(feat==="Keen Mind"?"Study":"Search")+" action. Roll it using your current modifier; confirm the task and DC with the DM.",null,"Feat · "+feat);
    } else if(ed==="2024"&&feat==="Chef"&&able){
      add("Replenishing Meal","During a short rest","Confirm ingredients and cook's utensils. Feed up to "+(4+prof)+" creatures; eligible diners who spent Hit Dice to heal may select the meal in their own short-rest dialog.",null,"Feat · Chef");
      add("Make Bolstering Treats","One hour of work or end of long rest","Confirm ingredients and utensils. Create "+prof+" treats, each lasting eight game hours. Record expiry manually.",null,"Feat · Chef");
      if(chefTreatBatches(c).length){add("Use Bolstering Treat","Bonus action to eat","Select one treat batch; consume one treat yourself or transfer it to a confirmed recipient. Temporary HP does not stack. Confirm it has not expired.",null,"Feat · Chef");add("Expire Bolstering Treats","Eight game hours after cooking","Remove an expired batch.",null,"Feat · Chef");}
    } else if(feat==="Inspiring Leader"&&able){
      const amount=inspiringLeaderAmount(c);
      if(amount!==null&&(ed==="2014"||c.inspiringRestReady))add("Bolstering Performance",ed==="2024"?"End of short or long rest":"Ten-minute speech","Confirm up to six eligible allies within 30 ft who witness the performance. Each receives "+amount+" temporary HP; other recipients record their own HP. "+(ed==="2014"?"Each recipient must have finished a short or long rest since last benefiting.":"One performance per completed rest."),null,"Feat · Inspiring Leader");
    } else if(ed==="2024"&&feat==="Actor"&&able){
      add("Impersonation Check","While disguised as a person","Confirm you are trying to convince someone you are the impersonated person. Roll Deception or Performance with advantage.",null,"Feat · Actor");
      add("Mimicry","Social interaction","Listeners can detect an imitation with Wisdom (Insight) DC "+(8+m.cha+prof)+". Confirm the imitation and listener at the table.",null,"Feat · Actor");
    } else if(ed==="2024"&&feat==="Skulker"&&able){
      add("Fog of War","Hide action during combat","Roll Dexterity (Stealth) with advantage only when taking the Hide action in combat.",null,"Feat · Skulker");
      add("Blindsight / Sniper","Passive","Blindsight 10 ft. A missed attack while hidden does not reveal your location; adjudicate concealment at the table.",null,"Feat · Skulker");
    } else if(ed==="2024"&&feat==="Poisoner"&&able){
      if(hasPoisonersKit(c)&&poisonerDC(c)!==null)add("Brew Poison","One hour of work","Confirm kit and ingredients; spend 50 gp from your wallet for "+prof+" fictional poison doses.",null,"Feat · Poisoner");
      if(poisonerDC(c)!==null&&poisonerDoseCount(c)>0&&generalFeatHeldWeapons(c).length)add("Apply Poison Dose","Bonus action","Select a held weapon; one dose lasts for a minute or until it deals damage, whichever happens first. Ammunition is handled at the table.",null,"Feat · Poisoner");
      if(poisonerCoatings(c).length){add("Resolve Poison Dose","On confirmed damage","Choose the coated weapon that just dealt damage. Target CON save DC "+poisonerDC(c)+" or take 2d8 poison damage and be Poisoned until your next turn ends.",null,"Feat · Poisoner");add("Expire Poison Dose","After one minute","Remove an expired coating without rolling damage.",null,"Feat · Poisoner");}
    } else if(ed==="2024"&&feat==="Mounted Combatant"&&able){
      add("Mounted Strike","While mounted","For an unmounted target within 5 ft of your mount and at least one size smaller than it, choose advantage for the qualifying attack only.",null,"Feat · Mounted Combatant");
      add("Leap Aside / Veer","While mounted","Resolve the mount's qualifying Dexterity save or redirect a confirmed attack hit to yourself. Do not automatically change either sheet.",null,"Feat · Mounted Combatant");
    } else if(ed==="2024"&&feat==="Weapon Master"){
      if(c.weaponMasterRestReady&&weaponMasterSelected(c))add("Change Weapon Master mastery","End of Long Rest","Select another proficient weapon type; replace the feat's choice, not class mastery.",null,"Feat · Weapon Master");
    } else if (feat === "Mage Slayer" && ed === "2024") {
      add("Concentration Breaker","On damage","A concentrating target you damage has disadvantage on its resulting concentration save.",null,"Feat · Mage Slayer");
      add("Guarded Mind", "On a failed save", "Confirm a failed Intelligence, Wisdom, or Charisma saving throw; convert it into a success.", "featGuardedMind", "Feat · Mage Slayer");
    }
    const text = featDesc("Feat: " + feat, c);
    if (text) add(feat === "Lucky" ? "Lucky (feat)" : feat, feat === "Lucky" ? "On a roll" : "Feat", text, feat === "Lucky" ? "luckfeat" : null);
  }
  if (has("Stroke of Luck")) add("Stroke of Luck", "Free", ed==="2024"?"When you fail a D20 Test (attack roll, ability check or saving throw), turn the roll into a 20.":"Turn a missed attack into a hit, or treat a failed ability check's d20 as a 20.", "luck");
  const breath=characterDragonBreath(c);
  if(breath&&!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key)))add("Breath Weapon",breath.when,breath.text,"breath","Dragonborn");
  if(tr("Healing Hands (2014)"))add("Healing Hands (2014)","Action",`Touch a creature to restore ${TLV} hit points.`,"hhands","Aasimar");
  if (tr("Healing Hands")) add("Healing Hands", "Magic action", `Touch a creature and heal ${prof}d4 hit points.`, "hhands");
  if (tr("Relentless Endurance")) add("Relentless Endurance", "When reduced to 0 HP", "Drop to 1 hit point instead.", "relent");
  if(legacyMarkChecks(c)&&c.sub==="Mark of Sentinel"&&!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key)))
    add("Vigilant Guardian","Reaction","When a visible creature within 5 ft is hit by an attack roll, exchange spaces and take that hit instead. Confirm movement, reaction and transferred damage at the table.","vigilantGuardian","Mark of Sentinel");
  if(!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))){
    const season=eladrinSeason(c);
    if(isTomeElf(c,"Eladrin"))add("Fey Step","Bonus action",
      `Teleport up to 30 ft to a visible, vacant space.${season&&TLV>=3?` Your ${season} effect applies.`:!season?" Choose a season under Features and Traits.":""}`,
      "eladrinFeyStep","Eladrin · Mordenkainen’s Tome of Foes");
    if(isTomeElf(c,"Shadar-kai"))add(RAVEN_QUEEN_BLESSING,"Bonus action",
      "Teleport up to 30 ft to a visible, vacant space."+(TLV>=3?" Gain resistance to all damage until your next turn starts.":""),
      "ravenQueenBlessing","Shadar-kai · Mordenkainen’s Tome of Foes");
    if(isMultiverseGenasi(c)&&c.sub==="Earth Genasi"&&!c.armorUntrained&&!isActive(c,"Rage")&&c.prepared?.some(p=>p.n==="Blade Ward"&&p.sources?.some(source=>source.free===GENASI_BLADE_WARD_BONUS)))
      add("Record a bonus-action Blade Ward","Bonus action","Record one use after casting Blade Ward at the table. Casting it from the spell window with this use records it for you.",GENASI_BLADE_WARD_BONUS,"Merge with Stone · Earth Genasi");
  }
  if(ravenQueenBlessingActive(c))add("End Raven Queen resistance","Start of your turn","Confirm that your next turn has started.",null,RAVEN_QUEEN_BLESSING);
  const monkActions=legacyMonkActions(c),monkActionNames=new Set(monkActions.map(a=>a.name));
  (c.feats || []).filter(f=>(f.sub||f.mcsub||f.bookSub)&&(f.bookSub?!!(SUB_ABL[f.f]?.text||SUB_ABL[f.f]?.book||ACT[f.f]):!!(SUB_ABL[f.f]||ACT[f.f]))).forEach(f=>{
    if(monkActionNames.has(f.f)||DEDICATED_SUBCLASS_ACTIONS.has(f.f)||f.f==="Arcane Jolt"&&battleSmithLevel(c)>=9)return;
    const o=subclassFeatureOwner(c,f);if(!o.level||+f.l>o.level)return;
    if(isPsionicOwner(o)&&PSIONIC_FEATURES.has(f.f))return;
    const S=SUB_ABL[f.f]||{when:ACT[f.f].kind==="persist"?"Your choice":ACT[f.f].kind==="toggle"?"Activated":"Use"};
    const desc=subFeatDesc(f.f,c,f);if(!desc&&!S.text)return;
    const revised=ed==="2024"&&f.subEdition!=="2014";
    // Legacy Nature’s Sanctuary is passive and never consumes Wild Shape.
    if(f.f==="Nature's Sanctuary"&&!revised)return;
    // Legacy Elemental Attunement is a free trick, not the 2024 ki-costing switch (rules comparison, 2026-12-08).
    if(f.f==="Elemental Attunement"&&!revised)return;
    const special=revised&&f.f==="Intimidating Presence"?"berserkerPresence":revised&&f.f==="Dragon Wings"?"draconicWings":null;
    const when=revised&&["Intimidating Presence","Wholeness of Body","Holy Nimbus"].includes(f.f)?"Bonus action":f.f==="Dread Ambusher"&&!revised?"First turn of combat":S.when;
    add(f.f,when,S.text?S.text({...c,level:o.level}):desc,special||(S.res&&!(S.resRules&&S.resRules!==(revised?"2024":"2014"))?subAblKey(f.f):S.uses==="channel"?channelKey(c,o.cls):S.uses),o.name);
  });
  if(speciesSaveOptions(c).length)
    add("Roll a conditional species save","Saving throw","Choose the ability and confirm the effect before rolling.",null,"Species");
  const mark=legacyMarkChecks(c);
  if(mark?.tools.length)add("Roll a dragonmark tool check","Ability check","Choose the tool, governing ability and confirmed proficiency; the dragonmark adds 1d4.",null,mark.feature);
  if(speciesCheckOptions(c).length)
    add("Roll a conditional species check","Ability check","Choose the situation that applies before rolling.",null,"Species");
  if(isTomeElf(c,"Sea Elf")&&!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key)))
    add("Friend of the Sea","Communication","Use sounds and gestures to convey simple ideas to a beast that naturally has a swimming speed. Confirm the target and its response with the DM.",null,"Sea Elf · Mordenkainen’s Tome of Foes");
  if(ed==="2014"&&c.race==="Gnome"&&c.sub==="Forest Gnome"&&tr("Speak with Small Beasts")&&!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key)))
    add("Speak with Small Beasts","Communication","Convey simple ideas using sounds and gestures to a beast of Small size or smaller. Confirm the creature and its response with the DM.",null,"Forest Gnome");
  if(ed==="2014"&&c.race==="Dwarf")
    add("Stonework History check","Ability check","When identifying the origin of stonework, make a History check with twice your proficiency bonus.",null,"Stonecunning");
  if(giantBuild(c)&&condOn(c,"grappled")&&!COND_INCAP.some(key=>condOn(c,key))&&!c.death?.dead)
    add("Escape a grapple","Action","Roll Athletics or Acrobatics with advantage. Compare with the escape DC before clearing Grappled.",null,"Powerful Build");
  if(legacyRockGnome(c)){
    const devices=legacyTinkerDevices(c), canAct=!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key));
    add("Artificer's Lore History check","Ability check","Confirm the check concerns a magical item, alchemical object or technological device. Roll with twice proficiency instead of normal training.",null,"Rock Gnome (2014)");
    if(canAct&&devices.length<3)add("Build a legacy Tinker device","1 hour","Confirm tinker's tools and 10 gp of materials. Choose a Tiny device (AC 5, 1 HP). "+devices.length+"/3 functioning.",null,"Rock Gnome (2014)");
    if(devices.length){
      if(canAct){
        add("Use a legacy Tinker device","Varies by device","Confirm the device is still functioning. The fire starter requires an action; other effects follow the device description.",null,"Rock Gnome (2014)");
        add("Maintain a legacy Tinker device","1 hour","Confirm maintenance before the 24-hour in-world expiry.",null,"Rock Gnome (2014)");
        add("Dismantle a legacy Tinker device","Action","Remove the device and recover its materials.",null,"Rock Gnome (2014)");
      }
      add("Advance legacy Tinker time","Elapsed game time","Advance all functioning devices, including time spent resting. Devices expire at 24 hours; record recovered materials.",null,"Rock Gnome (2014)");
      add("Record legacy Tinker device expiry","After 24 game hours","Manually remove a device known to be expired. A long rest does not automatically advance this tracker.",null,"Rock Gnome (2014)");
    }
  }
  if(revisedRockGnome(c)){
    const devices=clockworkDevices(c);
    if(!c.armorUntrained&&!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))&&devices.length<3)
      add("Build a clockwork device","10 minutes",`Cast Prestidigitation to build a Tiny device (AC 5, 1 HP). Choose its effect and confirm any design details when building. ${devices.length}/3 in use.`,null,"Rock Gnome");
    if(devices.length){
      add("Activate a clockwork device","Bonus action","Any creature can touch a device and activate its fixed effect.",null,"Rock Gnome");
      add("Remove a clockwork device","Utilize action","Dismantle a device by touching it. You can also record its destruction here.",null,"Rock Gnome");
    }
  }
  for(const [name,spec] of Object.entries(SPECIES_FORMS)){
    if(name==="Darkflight"){
      if(speciesFormAvailable(c,name)&&(speciesFormActive(c,name)||!c.death?.dead&&!COND_INCAP.some(k=>condOn(c,k))))add(name,"Bonus action","Bestial form for 1 minute: gain twice proficiency bonus in temporary HP, +10 ft Speed and necrotic resistance. Revert as a bonus action.",spec.resource,"Worgen");
      continue;
    }
    if(name==="Draconic Flight (Dracthyr)"){
      if(speciesFormAvailable(c,name)&&dracthyrNatural(c)&&(speciesFormActive(c,name)||!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))))add(name,"Bonus action","Natural form: gain a Fly Speed equal to your Speed for 10 minutes, once per long rest.",spec.resource,"Dracthyr");
      continue;
    }
    if(speciesFormAvailable(c,name)&&(speciesFormActive(c,name)||!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))))
      add(name,spec.lineage?(speciesFormActive(c,name)?"End as a bonus action":"Action"):"Bonus action",
        name===REVISED_SHIFT?"Shift for 1 minute as a bonus action, gaining temporary HP equal to twice your proficiency bonus. Uses equal proficiency bonus per long rest. "+c.sub+" benefits apply while shifted.":featDesc(spec.lineage||name,c),spec.resource,spec.race||"Shifter · revised Eberron");
  }
  if (tr("Adrenaline Rush")) add("Adrenaline Rush", "Bonus action", `Dash, and gain ${prof} temporary hit points.`, "adren");
  const boon=giantBoon(c);if(boon)add("Giant Ancestry",boon.when,boon.name+": "+boon.text,"giant","Goliath");
  if(c.heroicInspiration)add("Heroic Inspiration","After a die roll","Reroll one die immediately and use the new result; confirm the reroll at the table.",null,"2024 rules");
  const transformation=aasimarTransformation(c);
  if(transformation){
    if(!c.revelationTurn?.damage)add("Revelation damage","On your turn",`After your attack or spell damages one target, add ${transformation.damage} damage to that target.`,null,"Aasimar");
    if(transformation.mode==="radiance"&&!c.revelationTurn?.aura){
      const targets=transformation.legacy?"You and each creature within 10 feet":"Each creature within 10 feet";
      add(transformation.legacy?"Radiant Consumption damage":"Inner Radiance","End of your turn",
        `${targets} take ${transformation.aura} radiant damage. Resolve positions and defenses at the table.`,null,"Aasimar");
    }
    if(c.revelationTurn?.damage||c.revelationTurn?.aura)add("Begin Revelation turn","Start of your turn","Reset the effects for your new turn.",null,"Aasimar");
  }
  for(const spec of psionicActions(c))add(spec.name,spec.when,spec.text,spec.res,spec.owner);
  for(const spec of monkActions)add(spec.name,spec.when,spec.text,spec.res,spec.owner);
  for(const spec of subclassRecoverySpecs(c))add(spec.name,"No action",spec.text,null,spec.owner);
  return clericDedupeAbilities(A);
}
/* ---- activated abilities: Activate / End for lasting effects, Use for one-off ones; active effects change the sheet ---- */
function rollDice(expr) {
  const mm = String(expr).replace(/\s+/g, "").match(/^(\d*)d(\d+)([+-]\d+)?$/);
  if (!mm) return { total: +expr || 0, text: String(expr) };
  const n = +(mm[1] || 1), d = +mm[2], k = +(mm[3] || 0), rolls = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * d)), total = rolls.reduce((s, x) => s + x, 0) + k;
  return { total, text: `${n}d${d}${k ? sgn(k) : ""}: ${rolls.join(" + ")}${k ? ` ${k < 0 ? "−" : "+"} ${Math.abs(k)}` : ""} = ${total}` };
}
const healSelf = (c, n) => { if(darakhulHungerBlocked(c))return 0; const before = +c.hpCur || 0, max = +c.hp || 0; c.hpCur = Math.min(max, before + n); pcHealed(c, before === 0); return c.hpCur - before; };
const giveTemp = (c, n) => { if (n > (+c.hpTemp || 0)) { c.hpTemp = n; delete c.armorerFieldSuit; endSymbioticEntity(c); return true; } return false; };
/* Bladesong (both editions) needs no shield and no Medium or Heavy armor; Light armor is fine */
function bladesongBlock(c){
  const ed=edOf(c),worn=(c.inv||[]).filter(i=>i.eq&&(+i.qty||0)>0).map(i=>eqArmorOf(i,ed)).filter(Boolean);
  if(worn.some(a=>a.cat==="Shield"))return "You can't use Bladesong while wielding a shield.";
  const body=worn.filter(a=>a.cat!=="Shield");
  if(body.some(a=>/^(Medium|Heavy)/i.test(a.cat)))return "You can't use Bladesong while wearing Medium or Heavy armor.";
  return "";
}
/* 2014 War Magic, Tactical Wit: add Intelligence to initiative */
const tacticalWitInit = c => characterSubclassLevel(c, "Wizard", "War Magic") >= 2 ? c.mods.int : 0;
const wearingArmor = c => (c.inv || []).some(i => i.eq && (+i.qty || 0) > 0 && (a => a && a.cat !== "Shield")(eqArmorOf(i, edOf(c))));
const wearingHeavyArmor = c => (c.inv || []).some(i => i.eq && (+i.qty || 0) > 0 && (a => a && a.cat !== "Shield" && /^Heavy/i.test(a.cat))(eqArmorOf(i, edOf(c))));
const isActive = (c, n) => !!(c.active || {})[n];
const maDie = c => { const lv = clsLv(c, "Monk") || c.level; return edOf(c) === "2024" ? (lv >= 17 ? 12 : lv >= 11 ? 10 : lv >= 5 ? 8 : 6) : (lv >= 17 ? 10 : lv >= 11 ? 8 : lv >= 5 ? 6 : 4); };
const barbarianRageNotes = c => {
  const bLv = () => classFeatureLevel(c, "Barbarian"), sl = n => characterSubclassLevel(c, "Barbarian", n), out = [], bl = classFeatureLevel(c, "Barbarian");
  if (sl("Path of the Berserker") >= 6) out.push("Mindless Rage: you can't be charmed or frightened while raging, and such effects on you are suspended");
  if (sl("Path of the Zealot") >= 3) out.push(`Divine Fury: the first creature you hit each turn takes an extra 1d6 + ${Math.floor(bl / 2)} necrotic or radiant damage`);
  if (sl("Path of the Zealot") >= 14 && edOf(c) === "2014") out.push("Rage beyond Death: 0 hit points doesn't knock you out while raging; you still make death saves and die if still at 0 when the rage ends");
  if (sl("Path of Hellfire") >= 3) out.push(`Hellish Aspect: your first weapon hit each turn deals an extra ${bLv(c) >= 10 ? 2 : 1}d6 fire damage`);
  if (sl("Path of Hellfire") >= 14) out.push("Devilish Essence: advantage on saves against spells and magical effects");
  if (sl("Path of the Ancestral Guardian") >= 3) out.push("Ancestral Protectors: the first creature you hit each turn has disadvantage attacking anyone but you until your next turn");
  return out;
};
const barbarianRageAtk = c => {
  const sl = n => characterSubclassLevel(c, "Barbarian", n), bl = classFeatureLevel(c, "Barbarian"), out = [];
  if (sl("Path of the Zealot") >= 3) out.push({ f: "weapon", extra: `+1d6+${Math.floor(bl / 2)} radiant or necrotic`, label: "Divine Fury (first hit each turn)" });
  if (sl("Path of Hellfire") >= 3) out.push({ f: "weapon", extra: `+${bl >= 10 ? 2 : 1}d6 fire`, label: "Hellish Aspect (first hit each turn)" });
  return out;
};
const barbarianRageRes = c => {
  const sl = n => characterSubclassLevel(c, "Barbarian", n), out = [];
  if (sl("Path of Hellfire") >= 3) out.push("fire");
  if (sl("Path of the Elements") >= 10) out.push("cold", "fire", "lightning");
  return out;
};
const rageDmg = c => { const l = classFeatureLevel(c, "Barbarian"); return l >= 16 ? 4 : l >= 9 ? 3 : 2; };
const PSIONIC_FEATURES=new Set(["Psionic Power","Protective Field","Psionic Strike","Telekinetic Movement","Psi-Powered Leap","Telekinetic Thrust","Telekinetic Adept","Guarded Mind","Bulwark of Force","Telekinetic Master","Psi-Bolstered Knack","Psychic Whispers","Soul Blades","Homing Strikes","Psychic Teleportation","Psychic Veil","Rend Mind"]);
const isPsionicOwner=o=>o&&(o.cls==="Fighter"&&o.name==="Psi Warrior"||o.cls==="Rogue"&&o.name==="Soulknife");
const psiLevel=(c,cls)=>characterSubclassLevel(c,cls,cls==="Fighter"?"Psi Warrior":"Soulknife");
const psiDie=(c,cls)=>{const l=psiLevel(c,cls);return l>=17?12:l>=11?10:l>=5?8:6;};
const psiKey=cls=>cls==="Fighter"?"psiFighter":"psiRogue";
function psionicPools(c){
  const R=[],legacy=edOf(c)==="2014",add=(key,name,max,recharge)=>R.push({key,name,max,recharge});
  for(const cls of ["Fighter","Rogue"]){
    const l=psiLevel(c,cls);if(l<3)continue;
    const key=psiKey(cls),owner=cls==="Fighter"?"Psi Warrior":"Soulknife";
    add(key,owner+" dice (d"+psiDie(c,cls)+")",legacy?2*c.prof:l>=17?12:l>=13?10:l>=9?8:l>=5?6:4,legacy?"long":"short1");
    if(legacy)add(key+"Recover",owner+" die recovery",1,"short");
    if(cls==="Fighter"){
      add("psiMovement","Telekinetic Movement",1,"short");
      if(l>=7)add("psiLeap","Psi-Powered Leap",1,"short");
      if(l>=15)add("psiBulwark","Bulwark of Force",1,"long");
      if(l>=18)add("psiMaster","Telekinetic Master",1,"long");
    }else{
      add("psiWhispers","Psychic Whispers free use",1,"long");
      if(l>=13)add("psiVeil","Psychic Veil",1,"long");
      if(l>=17)add("psiRend","Rend Mind",1,"long");
    }
  }
  // Old shared counter cannot identify which subclass spent dice. Preserve
  // expenditure conservatively in each eligible pool; counters are DM-editable.
  const old="sub:psionic-power";
  if(R.length&&c.used&&Object.hasOwn(c.used,old)){
    for(const r of R.filter(r=>["psiFighter","psiRogue"].includes(r.key)))if(!Object.hasOwn(c.used,r.key))c.used[r.key]=Math.min(r.max,Math.max(0,+c.used[old]||0));
    delete c.used[old];
  }
  for(const [oldKey,newKey] of [["sub:psychic-veil","psiVeil"],["sub:rend-mind","psiRend"]]){
    if(c.used&&R.some(r=>r.key===newKey)&&Object.hasOwn(c.used,oldKey)){if(!Object.hasOwn(c.used,newKey))c.used[newKey]=Math.min(1,Math.max(0,+c.used[oldKey]||0));delete c.used[oldKey];}
  }
  return R;
}
function psionicActions(c){
  const a=[],f=psiLevel(c,"Fighter"),r=psiLevel(c,"Rogue"),legacy=edOf(c)==="2014";
  const add=(name,when,text,res,cls)=>a.push({name,when,text,res,owner:cls==="Fighter"?"Psi Warrior":"Soulknife"});
  const restore=(name,key,cls,cost=1)=>add("Restore "+name,"No action","Expend "+cost+" psionic die/dice to restore the expended use.",null,cls);
  if(f>=3){
    add("Protective Field","Reaction","Reduce damage to yourself or a visible creature within 30 feet by d"+psiDie(c,"Fighter")+" + INT (minimum 1).","psiFighter","Fighter");
    add("Psionic Strike","On a qualifying hit","Once on your turn after weapon damage within 30 feet, add Force damage from a psionic die + INT.","psiFighter","Fighter");
    add("Telekinetic Movement",legacy?"Action":"Magic action","Move a visible loose Large-or-smaller object or willing other creature within 30 feet up to 30 feet; Tiny objects may move to/from your hand.","psiMovement","Fighter");restore("Telekinetic Movement","psiMovement","Fighter");
    if(f>=7){add("Psi-Powered Leap","Bonus action","Fly at twice your Speed until the end of this turn.","psiLeap","Fighter");restore("Psi-Powered Leap","psiLeap","Fighter");}
    if(f>=10)add("Psi Warrior: Guarded Mind","Start of turn","Spend one die to end effects causing Charmed or Frightened on you; confirm conditions at the table.","psiFighter","Fighter");
    if(f>=15){add("Bulwark of Force","Bonus action","Choose up to "+Math.max(1,c.mods.int)+" creatures within 30 feet including yourself; Half Cover for 1 minute or until Incapacitated.","psiBulwark","Fighter");restore("Bulwark of Force","psiBulwark","Fighter");}
    if(f>=18){add("Telekinetic Master",legacy?"Action":"Magic action","Cast Telekinesis using INT without a slot or components. While concentrating on it, one weapon attack as a Bonus Action on your turns.","psiMaster","Fighter");restore("Telekinetic Master","psiMaster","Fighter");}
    if(legacy)add("Psi Warrior: Recover die","Bonus action","Regain one expended Psi Warrior die once per Short or Long Rest.","psiFighterRecover","Fighter");
  }
  if(r>=3){
    add("Psi-Bolstered Knack","On a failed proficient check","Roll a psionic die, then confirm if the modified check succeeds; spend only on success.","psiRogue","Rogue");
    add("Psychic Whispers",legacy?"Action":"Magic action","Choose up to "+c.prof+" visible creatures. Telepathy for rolled hours within 1 mile; first use per Long Rest is free.","psiRogue","Rogue");
    if(r>=9){
      add("Homing Strikes","On a missed Psychic Blade attack","Roll a psionic die; spend only if the modified attack hits.","psiRogue","Rogue");
      add("Psychic Teleportation","Bonus action","Spend a die; teleport to a visible unoccupied space up to 10 feet times the roll.","psiRogue","Rogue");
    }
    if(r>=13){add("Psychic Veil",legacy?"Action":"Magic action","Invisible for up to 1 hour; ends early on damage dealt or forcing a save.","psiVeil","Rogue");restore("Psychic Veil","psiVeil","Rogue");}
    if(r>=17){add("Rend Mind","On Psychic Blade Sneak Attack","WIS save DC "+(8+c.prof+c.mods.dex)+" or Stunned for 1 minute; repeat at the end of each target turn.","psiRend","Rogue");restore("Rend Mind","psiRend","Rogue",3);}
    if(legacy)add("Soulknife: Recover die","Bonus action","Regain one expended Soulknife die once per Short or Long Rest.","psiRogueRecover","Rogue");
  }
  return a;
}
function psiRestore(c,cls,target,cost=1){
  const R=pcResources(c),pool=R.find(r=>r.key===psiKey(cls)),use=R.find(r=>r.key===target);
  if(!pool||!use)return "Unavailable.";
  if(resLeft(c,use)>0)return "Use is already available.";
  if(resLeft(c,pool)<cost)return "Not enough psionic dice.";
  c.used[pool.key]=(+c.used[pool.key]||0)+cost;c.used[target]=0;return "Use restored.";
}
function psiLegacyRecover(c,cls){
  const R=pcResources(c),pool=R.find(r=>r.key===psiKey(cls)),use=R.find(r=>r.key===psiKey(cls)+"Recover");
  if(!pool||!use||resLeft(c,use)<1)return "Recovery unavailable.";
  if(resLeft(c,pool)>=pool.max)return "No expended dice.";
  c.used[pool.key]=Math.max(0,(+c.used[pool.key]||0)-1);c.used[use.key]=1;return "Regained one psionic die.";
}
function psiConditionalChoices(c,name){
  const pending=c.psiPending?.name===name;
  return pending?[["success","Confirmed success — spend die"],["failure","Still failed — keep die"]]:[["roll","Roll bonus"]];
}
function psiConditional(c,name,ch){
  const R=pcResources(c).find(r=>r.key==="psiRogue");
  if(ch==="failure"){delete c.psiPending;return "No die expended.";}
  if(!R||resLeft(c,R)<1)return "No Soulknife dice available.";
  if(ch==="success"){
    if(c.psiPending?.name!==name)return "No pending roll.";
    c.used[R.key]=(+c.used[R.key]||0)+1;delete c.psiPending;return "Confirmed success; one die expended.";
  }
  if(c.psiPending)return "Resolve the pending "+c.psiPending.name+" roll first.";
  const roll=rollDice("1d"+psiDie(c,"Rogue"));c.psiPending={name,roll:roll.total};
  return name+": "+roll.text+". Add to the triggering roll, then confirm success or failure.";
}
function psiWhispers(c){
  const R=pcResources(c),free=R.find(r=>r.key==="psiWhispers"),pool=R.find(r=>r.key==="psiRogue");
  if(!free||!pool)return "Unavailable.";
  if(resLeft(c,free)>0)c.used[free.key]=1;
  else if(resLeft(c,pool)>0)c.used[pool.key]=(+c.used[pool.key]||0)+1;
  else return "No Soulknife dice available.";
  return rollMsg("Psychic Whispers","1d"+psiDie(c,"Rogue"),"Hours of telepathy with up to "+c.prof+" eligible creatures; range 1 mile.");
}
const healMsg = (c, label, r) => { const h = healSelf(c, r.total); return `${label}: ${r.text}. You regain ${h} hit point${h === 1 ? "" : "s"} (${c.hpCur}/${c.hp}).`; };
const rollMsg = (label, expr, tail) => { const r = rollDice(expr); return `${label}: ${r.text}${tail ? ". " + tail : ""}`; };
const DMG_LIST = ["acid", "cold", "fire", "lightning", "necrotic", "poison", "psychic", "radiant", "thunder", "bludgeoning", "piercing", "slashing"];
/* kind: "toggle" (Activate / End, effects while on), "persist" (a standing choice that stays through rests), "instant" (Use).
   choices: [[id, label]] or (c) => [...]. cost: uses spent (default 1). fx(c, choice): effects while on.
   start(c, choice) / use(c, choice): what happens when activated or used; returns the message to show. */
// Resource recovery is bounded by actual expended uses.
function magicalCunningRecovery(c){
  /* 2024 Magical Cunning (half, or all at 20) and 2014 Eldritch Master (all, level 20): one long-rest use each */
  const ed=edOf(c),lv=clsLv(c,"Warlock"),key=ed==="2024"?"magicalCunning":"eldritchMaster";
  if(lv<(ed==="2024"?2:20))return 0;
  const pact=pcResources(c).find(x=>x.key==="pact"),use=pcResources(c).find(x=>x.key===key);
  if(!pact||!use||resLeft(c,use)<1)return 0;
  const n=Math.min(pact.max-resLeft(c,pact),ed==="2014"||lv>=20?pact.max:Math.ceil(pact.max/2));
  if(n<=0)return 0;
  c.used=c.used||{};c.used.pact=Math.max(0,Math.min(pact.max,+c.used.pact||0)-n);c.used[key]=1;return n;
}
function sorcerousRestoration(c){
  if(edOf(c)==="2014"){
    /* 2014 PHB: at Sorcerer 20, every short rest regains 4 expended Sorcery Points (no once-per-long-rest limit) */
    if(classFeatureLevel(c,"Sorcerer")<20)return 0;
    const p=pcResources(c).find(x=>x.key==="sorc"),n=p?Math.min(p.max-resLeft(c,p),4):0;
    if(n<=0)return 0;
    c.used=c.used||{};c.used.sorc=Math.max(0,(+c.used.sorc||0)-n);return n;
  }
  if(edOf(c)!=="2024"||classFeatureLevel(c,"Sorcerer")<5)return 0;
  const R=pcResources(c),p=R.find(x=>x.key==="sorc"),u=R.find(x=>x.key==="sorcerousRestore");
  if(!p||!u||resLeft(c,u)<1)return 0;
  const n=Math.min(p.max-resLeft(c,p),Math.floor(classFeatureLevel(c,"Sorcerer")/2));
  if(n<=0)return 0;
  c.used=c.used||{};c.used.sorc=Math.max(0,Math.min(p.max,+c.used.sorc||0)-n);c.used.sorcerousRestore=1;return n;
}
function restoreResource(c,key,minimum){
  const r=pcResources(c).find(x=>x.key===key);
  if(!r||!Number.isFinite(r.max))return 0;
  const n=Math.max(0,Math.min(r.max,minimum)-resLeft(c,r));
  if(n){c.used=c.used||{};c.used[key]=Math.max(0,Math.min(r.max,+c.used[key]||0)-n);}
  return n;
}
function wildResurgence(c,choice){
  if(edOf(c)!=="2024"||clsLv(c,"Druid")<5)return "Wild Resurgence unavailable.";
  const R=pcResources(c),wild=R.find(x=>x.key==="wild"),daily=R.find(x=>x.key==="wildResurgence");
  if(!wild||!daily)return "Wild Resurgence unavailable.";
  c.used=c.used||{};
  if(choice==="create"){
    const first=R.find(x=>x.key==="slot1");
    if(resLeft(c,wild)<1||resLeft(c,daily)<1||temporarySlotCount(c,1)>=999)return "Need one Wild Shape use and the daily conversion.";
    c.used.wild=(+c.used.wild||0)+1;c.used.wildResurgence=1;createTemporarySlot(c,1);return "Created one level 1 slot.";
  }
  const slot=R.find(x=>x.key===choice&&/^slot[1-9]$/.test(x.key));
  if(!slot||resLeft(c,slot)<1||resLeft(c,wild)!==0)return "Need an available spell slot and no remaining Wild Shape uses.";
  c.used[slot.key]=(+c.used[slot.key]||0)+1;restoreResource(c,"wild",1);return "Recovered one Wild Shape use.";
}
function divineInterventionChoices(c){
  if(edOf(c)!=="2024"||classFeatureLevel(c,"Cleric")<10)return [];
  spLoad();
  const eligible=s=>s&&!s.hb&&!s.pend&&!s.ref&&!s.referenceOnly&&!s.rulesSummary&&!s.shadow;
  const names=[...new Set((SP.data["2024"]||[]).filter(s=>eligible(s)&&s.c.includes("Cleric")&&s.l>=1&&s.l<=5&&!/reaction/i.test(s.t)).map(s=>s.n))].filter(n=>{const s=spellOf("2024",n);return eligible(s)&&s.c.includes("Cleric")&&s.l>=1&&s.l<=5&&!/reaction/i.test(s.t);});
  const out=names.map(n=>[n,n]);if(classFeatureLevel(c,"Cleric")>=20&&eligible(spellOf("2024","Wish")))out.push(["Wish","Wish (2d4 Long Rest cooldown)"]);return out;
}
function wildCompanionOptions(c){
  if(edOf(c)!=="2024"||clsLv(c,"Druid")<2)return [];
  return pcResources(c).filter(r=>(r.key==="wild"||r.key==="pact"||/^slot[1-9]$/.test(r.key))&&resLeft(c,r)>0).map(r=>[r.key,"Spend "+r.name]);
}
function castWildCompanion(c,key){
  if(!wildCompanionOptions(c).some(([id])=>id===key)||isActive(c,"Rage")||c.armorUntrained)return "No eligible casting resource.";
  const sp=spellOf("2024","Find Familiar");
  if(!sp||sp.ref||sp.referenceOnly||sp.pend||sp.rulesSummary)return "Complete Find Familiar rules required.";
  c.used=c.used||{};c.used[key]=(+c.used[key]||0)+1;c.wildCompanionActive=true;
  return "Wild Companion: Find Familiar cast. The familiar is Fey and disappears at your next Long Rest; resolve its statistics and presence manually.";
}
// Created spell slots supplement the normal slot table until the next Long Rest.
const SLOT_CREATION_COST=[0,2,3,5,6,7], REVISED_SLOT_MIN_LEVEL=[0,2,3,5,7,9];
function temporarySlotCount(c,L){
  if(!Number.isInteger(L)||L<1||L>5)return 0;
  const level=classFeatureLevel(c,"Sorcerer"),druid=edOf(c)==="2024"&&clsLv(c,"Druid")>=5&&L===1;
  const artificer=edOf(c)==="2024"&&clsLv(c,"Artificer")>=6&&L<=2;
  if(level<2&&!druid&&!artificer)return 0;
  return Math.max(0,Math.min(999,Math.trunc(+c.createdSlots?.[L]||0)));
}
function canCreateSorcererSlot(c,L){
  const lv=classFeatureLevel(c,"Sorcerer");
  return Number.isInteger(L)&&L>=1&&L<=5&&lv>=2&&(edOf(c)!=="2024"||lv>=REVISED_SLOT_MIN_LEVEL[L]);
}
function createTemporarySlot(c,L){
  c.createdSlots={...(c.createdSlots||{}),[L]:temporarySlotCount(c,L)+1};
}
function convertFontOfMagic(c,ch){
  const lv=classFeatureLevel(c,"Sorcerer"),R=pcResources(c),sorc=R.find(r=>r.key==="sorc");
  if(lv<2||!sorc||typeof ch!=="string")return "Font of Magic unavailable.";
  c.used=c.used||{};
  const make=ch.match(/^make([1-5])$/);
  if(make){
    const L=+make[1],cost=SLOT_CREATION_COST[L];
    if(!canCreateSorcererSlot(c,L)||resLeft(c,sorc)<cost||temporarySlotCount(c,L)>=999)return "Insufficient Sorcery Points or class level.";
    c.used.sorc=(+c.used.sorc||0)+cost;createTemporarySlot(c,L);
    return "Created one level "+L+" slot; it expires at your next Long Rest.";
  }
  const burn=ch.match(/^burn([1-9]|pact)$/);
  if(!burn)return "Invalid slot conversion.";
  const key=burn[1]==="pact"?"pact":"slot"+burn[1],slot=R.find(r=>r.key===key);
  if(!slot||resLeft(c,slot)<1)return "No slot available.";
  const L=key==="pact"?+(slot.name.match(/level (\d)/)||[])[1]:+burn[1];
  if(!L)return "Unknown slot level.";
  const gain=Math.min(L,sorc.max-resLeft(c,sorc));if(!gain)return "Sorcery Points already full.";
  c.used[key]=(+c.used[key]||0)+1;c.used.sorc=Math.max(0,(+c.used.sorc||0)-gain);
  return "Converted a level "+L+" slot to "+gain+" Sorcery Points.";
}
function artificerAttunedCount(c){
  return (c.inv||[]).filter(i=>i.attuned&&(+i.qty||0)>0&&inventoryNeedsAttunement(i,inventoryCatalogItem(i,edOf(c)))).length;
}
function artificerAttunementLimit(c){
  const lv=clsLv(c,"Artificer"),art=lv>=18?6:lv>=14?5:lv>=10?4:3;
  return Math.max(art,edOf(c)==="2024"&&characterSubclassLevel(c,"Rogue","Thief")>=13?4:3);
}
// These workflows assume the player has confirmed the qualifying attack and timing.
function cunningStrikePlan(level,ids,poisonKit,critical=false,stealthOk=false){
  if(level<5||!Array.isArray(ids)||!ids.length||ids.length>(level>=11?2:1)||new Set(ids).size!==ids.length)return null;
  const effects={
    poison:[1,"CON save; Poisoned for 1 minute; repeat at end of target’s turns."],
    trip:[1,"Large or smaller target: DEX save or Prone."],
    withdraw:[1,"Move up to half your Speed without Opportunity Attacks."],
    daze:[2,"CON save; on its next turn target may only move, take an action, or take a Bonus Action."],
    knockout:[6,"CON save; Unconscious for 1 minute or until damaged; repeat at end of target’s turns."],
    obscure:[3,"DEX save; Blinded until end of target’s next turn."],
    stealth:[1,"Thief’s Stealth Attack: if you are Invisible from the Hide action, this attack doesn’t end that condition when you end the turn behind Three-Quarters or Total Cover."]
  };
  if(ids.some(id=>!Object.hasOwn(effects,id)||(id==="poison"&&!poisonKit)||(id==="stealth"&&!stealthOk)||(["daze","knockout","obscure"].includes(id)&&level<14)))return null;
  const dice=Math.ceil(level/2)-ids.reduce((sum,id)=>sum+effects[id][0],0);
  if(dice<0)return null;
  return {dice:dice*(critical?2:1),cost:Math.ceil(level/2)-dice,effects:ids.map(id=>effects[id][1])};
}
function hasPoisonersKit(c){return (c.inv||[]).some(i=>+i.qty>0&&/^poisoner['’]s kit$/i.test(i.n||""))||edOf(c)==="2024"&&characterSubclassLevel(c,"Rogue","Assassin")>=3;/* the 2024 Assassin's Tools feature grants the kit */}
function cunningStrikeOptions(c){
  if(edOf(c)!=="2024")return [];
  const l=clsLv(c,"Rogue"),stealthOk=characterSubclassLevel(c,"Rogue","Thief")>=9,ids=["poison","trip","withdraw","daze","knockout","obscure",...(stealthOk?["stealth"]:[])],out=[];
  const sets=ids.map(x=>[x]);if(l>=11)ids.forEach((x,i)=>ids.slice(i+1).forEach(y=>sets.push([x,y])));
  for(const set of sets)for(const crit of [false,true]){
    const p=cunningStrikePlan(l,set,hasPoisonersKit(c),crit,stealthOk);
    if(p)out.push([set.join("+")+(crit?":crit":""),set.map(x=>x==="knockout"?"Knock Out":x==="stealth"?"Stealth Attack":cap1(x)).join(" + ")+" ("+p.dice+"d6 remaining"+(crit?", critical":"")+")"]);
  }
  return out;
}
function brutalStrikeOptions(c){
  if(edOf(c)!=="2024"||classFeatureLevel(c,"Barbarian")<9)return [];
  const l=classFeatureLevel(c,"Barbarian"),ids=["Forceful Blow","Hamstring Blow",...(l>=13?["Staggering Blow","Sundering Blow"]:[])],out=ids.map(x=>[x]);
  if(l>=17)ids.forEach((x,i)=>ids.slice(i+1).forEach(y=>out.push([x,y])));
  return out.flatMap(a=>[false,true].map(crit=>[a.join("+")+(crit?":crit":""),a.join(" + ")+(crit?" (critical hit)":"")]));
}
function metamagicOptions(c){
  const ed=edOf(c),mine=choiceOf(c,"Metamagic");
  const rows=[["quickened","Quickened Spell",2],["subtle","Subtle Spell",1],["careful","Careful Spell",1],["distant","Distant Spell",1],["empowered","Empowered Spell",1],["extended","Extended Spell",1],["heightened","Heightened Spell",ed==="2024"?2:3],...(ed==="2024"?[["seeking","Seeking Spell",1],["transmuted","Transmuted Spell",1],["twinned","Twinned Spell (eligible higher-slot target)",1]]:Array.from({length:9},(_,i)=>["twinned:"+(i+1),"Twinned Spell, level "+(i+1),i+1]))];
  if(ed==="2014")rows.push(["twinned:0","Twinned Spell, cantrip",1]);
  const available=rows.filter(([id])=>mine.includes(id.split(":")[0]));
  return available.flatMap(([id,label,cost])=>[[id,label+" ("+cost+" points)"],...(ed==="2024"&&classFeatureLevel(c,"Sorcerer")>=20&&isActive(c,"Innate Sorcery")&&!c.apotheosisUsedThisTurn?[["free:"+id,label+" (Arcane Apotheosis: free)"]]:[])]);
}
function metamagicCost(c,id){
  if(typeof id!=="string")return Infinity;
  if(id.startsWith("free:"))return edOf(c)==="2024"&&classFeatureLevel(c,"Sorcerer")>=20&&isActive(c,"Innate Sorcery")&&!c.apotheosisUsedThisTurn?0:Infinity;
  if(id==="quickened")return 2;
  if(id==="heightened")return edOf(c)==="2024"?2:3;
  if(id.startsWith("twinned:"))return Math.max(1,+id.split(":")[1]);
  return 1;
}
// Spell-Storing Item stores a spell, not ordinary prepared casting or spell slots.
function artificerStoreSpellEligible(ed,level,s){
  if(level<11||!s||s.hb||s.ref||s.referenceOnly||s.rulesSummary||s.shadow||s.pend||(s.ed&&s.ed!==ed))return false;
  if(!Number.isInteger(s.l)||s.l<1||s.l>(ed==="2024"?3:2)||!(s.c||[]).includes("Artificer")||!/^(?:1\s+)?action$/i.test(String(s.t||"").trim()))return false;
  if(ed==="2024"&&(s.consumed||s.materialConsumed||/\bconsum(?:e[sd]?|ing|ption)\b/i.test(String(s.m||""))))return false;
  return true;
}
function artificerStoreOptions(c){
  if(clsLv(c,"Artificer")<11)return [];
  const ed=edOf(c);spLoad();
  return [...new Set((SP.data[ed]||[]).filter(s=>artificerStoreSpellEligible(ed,clsLv(c,"Artificer"),s)).map(s=>s.n))]
    .filter(n=>artificerStoreSpellEligible(ed,clsLv(c,"Artificer"),spellOf(ed,n))).sort().map(n=>[n,n]);
}
function artificerStoreItemOptions(c){
  if(clsLv(c,"Artificer")<11)return [];
  return (c.inv||[]).filter(i=>{
    if(!i.id||!i.n||+i.qty!==1)return false;
    const w=eqWeaponOf(i,edOf(c));if(w&&/Simple|Martial/.test(w.cat||""))return true;
    if(/^(?:Tinker['’]s Tools|Thieves['’] Tools)$/i.test(i.n))return true;
    const ref=inventoryCatalogItem(i,edOf(c));
    if(i.artificerInfusion?.owner===c.id&&edOf(c)==="2014"&&artificerInfusionKnown(c,i.artificerInfusion.name))return true;
    if(i.artificerOrigin?.kind==="replica"&&i.artificerOrigin.owner===c.id&&edOf(c)==="2024"&&/wand|weapon/i.test(ref?.type||i.n))return true;
    return /artisan/i.test(ref?.cat||ref?.type||"")||/\b(?:smith|alchemist|woodcarver|brewer|carpenter|cartographer|cobbler|glassblower|jeweler|leatherworker|mason|painter|potter|weaver|calligrapher|cook)['’]s (?:tools|supplies|utensils)\b/i.test(i.n);
  }).map(i=>[i.id,i.n,"Confirm tool proficiency or valid focus eligibility with the DM."]);
}
function artificerStoredSpell(c){
  const s=c.artificerStored;
  if(!s||s.ed!==edOf(c)||clsLv(c,"Artificer")<11||!Number.isInteger(s.max)||s.max<2||s.max>100)return null;
  const item=(c.inv||[]).find(i=>i.id===s.iid&&+i.qty===1),spell=spellOf(s.ed,s.name);
  return item&&artificerStoreSpellEligible(s.ed,clsLv(c,"Artificer"),spell)?{item,spell,max:s.max}:null;
}
// Offline loans assign use, not inventory. The lender's saved sheet remains the
// only record containing the item and its charge counter; cloud rosters need a shared transaction.
function artificerLocalRosterSheet(c){
  const p=window.Portal;
  return !!c?.id&&pcUsesStandardRules(c)&&Store.mode==="local"&&!Store.readOnly&&
    !p?.cloud&&!p?.privateMode?.()&&!p?.signedIn?.()&&
    PCS.roster.includes(c)&&PCS.roster.filter(x=>x?.id===c.id).length===1;
}
function artificerHandoffTargets(c){
  if(!artificerLocalRosterSheet(c)||!artificerStoredSpell(c)||c.artificerStored.handoff)return [];
  return PCS.roster.filter(x=>x!==c&&artificerLocalRosterSheet(x)).map(x=>[x.id,x.name||"Unnamed character"]);
}
function artificerBorrowedSpells(c){
  if(!artificerLocalRosterSheet(c))return [];
  return PCS.roster.flatMap(owner=>{
    const loan=owner?.artificerStored?.handoff;
    if(owner===c||!loan?.key||loan.owner!==owner?.id||loan.holder!==c.id||!artificerLocalRosterSheet(owner))return [];
    const spell=artificerStoredSpell(owner);return spell?[{owner,key:loan.key,...spell}]:[];
  });
}
const artificerStoredSpent=c=>Math.max(0,Math.trunc(+c.used?.artificerStored||0));
const artificerStoredEffect=(c,x)=>x.item.n+" produces "+x.spell.n+" at its base level (Artificer Intelligence; DC "+(8+c.prof+c.mods.int)+", spell attack "+sgn(c.prof+c.mods.int)+"). The holder maintains Concentration if required. Resolve the effects manually.";
function artificerBorrowedChoices(c,reset=false){
  if(!reset&&(c.death?.dead||COND_INCAP.some(k=>condOn(c,k))))return [];
  return artificerBorrowedSpells(c).filter(({owner,max})=>reset?edOf(owner)==="2024"&&owner.artificerStored.usedThisTurn:
    artificerStoredSpent(owner)<max&&!(edOf(owner)==="2024"&&owner.artificerStored.usedThisTurn))
    .map(({owner,key,item,spell})=>[key,`${spell.n} · ${item.n} (${owner.name||"Artificer"})`]);
}
function artificerBorrowedUse(c,key,reset=false){
  if(!artificerBorrowedChoices(c,reset).some(([id])=>id===key))return "This stored spell option is no longer available.";
  const x=artificerBorrowedSpells(c).find(row=>row.key===key);
  if(!x)return "This stored spell option is no longer available.";
  const owner=x.owner;
  if(reset){delete owner.artificerStored.usedThisTurn;return "Recorded the previous user's next turn. No charges restored.";}
  owner.used=owner.used||{};owner.used.artificerStored=artificerStoredSpent(owner)+1;
  if(edOf(owner)==="2024")owner.artificerStored.usedThisTurn=true;
  return artificerStoredEffect(owner,x);
}
function artificerStore(c,name){
  if(+c.used?.artificerStoreSetup>=1)return "You already stored a spell since the last Long Rest.";
  if(!artificerStoreOptions(c).some(([n])=>n===name))return "Choose an eligible Artificer spell.";
  const iid=choiceOf(c,"Spell-Storing Item Object")[0];
  if(!artificerStoreItemOptions(c).some(([id])=>id===iid))return "Select a qualifying inventory object in Features first.";
  const max=Math.max(2,2*Math.trunc(+c.mods.int||0));
  c.artificerStored={ed:edOf(c),name,iid,max,generation:uid("stored")};if(c.campaignStoredSpellLoan?.phase==="recalled")delete c.campaignStoredSpellLoan;c.used=c.used||{};c.used.artificerStored=0;c.used.artificerStoreSetup=1;
  return "Stored "+name+" in the selected object with "+max+" uses. Previous storage ends. Confirm the object and Long Rest eligibility.";
}
function channelDivinityAction(owner){
  return {kind:"instant",choices:c=>owner(c)==="Paladin"?[["oath","Oath option"],...(edOf(c)==="2024"?[["sense","Divine Sense"],...(clsLv(c,"Paladin")>=9?[["abjure","Abjure Foes"]]:[])]:[])]:[["turn","Turn Undead"],...(edOf(c)==="2024"?[["spark","Divine Spark"]]:[])],
    use:(c,ch)=>{
      const lv=classFeatureLevel(c,"Cleric"),wis=8+c.prof+c.mods.wis,cha=8+c.prof+c.mods.cha;
      if(ch==="spark")return roll("Divine Spark",`${lv>=18?4:lv>=13?3:lv>=7?2:1}d8${sgn(c.mods.wis)}`,"either",`Heal a creature or deal Radiant or Necrotic damage (CON save DC ${wis} for half).`,true);
      if(ch==="turn")return edOf(c)==="2024"?`Turn Undead: visible Undead within 30 feet make a WIS save DC ${wis}. On failure Frightened and Incapacitated for 1 minute; try to move away. Effect ends on damage, your Incapacitation or death.${lv>=5?" Sear Undead: roll "+Math.max(1,c.mods.wis)+"d8 Radiant damage for each failed save; this damage does not end the turning.":""}`:`Turn Undead: undead within 30 ft that can see or hear you make a WIS save DC ${wis} or are turned for 1 minute or until damaged.${lv>=5?` Destroy Undead: a failed undead of CR ${lv>=17?4:lv>=14?3:lv>=11?2:lv>=8?1:"1/2"} or lower is destroyed instead.`:""}`;
      if(ch==="sense")return "Divine Sense: sense Celestials, Fiends and Undead within 60 ft for 10 minutes or until Incapacitated.";
      if(ch==="abjure")return `Abjure Foes: choose up to ${Math.max(1,c.mods.cha)} visible creatures within 60 ft. WIS save DC ${cha}; on failure Frightened for 1 minute or until damaged, limited to one of move, action or Bonus Action each turn.`;
      return "Channel Divinity: use your oath's option.";
    }};
}
// Source-reviewed item-plan workflow. Unverified catalog records are not acquirable.
const ARTIFICER_PLAN_TIERS={
  2:["Alchemy Jug","Bag of Holding","Cap of Water Breathing","Goggles of Night","Manifold Tool","Repeating Shot","Returning Weapon","Rope of Climbing","Sending Stones","Shield +1","+1 Shield","Wand of Magic Detection","Wand of Secrets","Wand of the War Mage +1","+1 Wand of the War Mage","Weapon +1","+1 Weapon","Wraps of Unarmed Power +1","+1 Wraps of Unarmed Power"],
  6:["Armor +1","+1 Armor","Boots of Elvenkind","Boots of the Winding Path","Cloak of Elvenkind","Cloak of the Manta Ray","Dazzling Weapon","Eyes of Charming","Eyes of Minute Seeing","Gloves of Thievery","Helm of Awareness","Lantern of Revealing","Mind Sharpener","Necklace of Adaptation","Pipes of Haunting","Repulsion Shield","Ring of Swimming","Ring of Water Walking","Sentinel Shield","Spell-Refueling Ring","Wand of Magic Missiles","Wand of Web","Weapon of Warning"],
  10:["Armor of Resistance","Dagger of Venom","Elven Chain","Ring of Feather Falling","Ring of Jumping","Ring of Mind Shielding","Shield +2","+2 Shield","Wand of the War Mage +2","+2 Wand of the War Mage","Weapon +2","+2 Weapon","Wraps of Unarmed Power +2","+2 Wraps of Unarmed Power"],
  14:["Armor +2","+2 Armor","Arrow-Catching Shield","Flame Tongue","Ring of Free Action","Ring of Protection","Ring of the Ram"]
};
const ARTIFICER_INFUSIONS={2:["Enhanced Arcane Focus","Enhanced Defense","Enhanced Weapon","Homunculus Servant","Mind Sharpener","Repeating Shot","Returning Weapon"],6:["Boots of the Winding Path","Radiant Weapon","Repulsion Shield","Resistant Armor","Spell-Refueling Ring"],10:["Helm of Awareness"],14:["Arcane Propulsion Armor"]};
ARTIFICER_INFUSIONS[2].push("Armor of Magical Strength");
const LEGACY_REPLICA_TIERS={
 2:["Alchemy Jug","Bag of Holding","Cap of Water Breathing","Goggles of Night","Rope of Climbing","Sending Stones","Wand of Magic Detection","Wand of Secrets"],
 6:["Boots of Elvenkind","Cloak of Elvenkind","Cloak of the Manta Ray","Eyes of Charming","Gloves of Thievery","Lantern of Revealing","Pipes of Haunting","Ring of Water Walking"],
 10:["Boots of Striding and Springing","Boots of the Winterlands","Bracers of Archery","Brooch of Shielding","Cloak of Protection","Eyes of the Eagle","Gauntlets of Ogre Power","Gloves of Missile Snaring","Gloves of Swimming and Climbing","Hat of Disguise","Headband of Intellect","Helm of Telepathy","Medallion of Thoughts","Necklace of Adaptation","Periapt of Wound Closure","Pipes of the Sewers","Quiver of Ehlonna","Ring of Jumping","Ring of Mind Shielding","Slippers of Spider Climbing","Winged Boots"],
 14:["Amulet of Health","Belt of Hill Giant Strength","Boots of Levitation","Boots of Speed","Bracers of Defense","Cloak of the Bat","Dimensional Shackles","Gem of Seeing","Horn of Blasting","Ring of Free Action","Ring of Protection","Ring of the Ram"]
};
const TINKER_GEAR=["Ball Bearings","Basket","Bedroll","Bell","Blanket","Block and Tackle","Glass Bottle","Bucket","Caltrops","Candle","Crowbar","Flask","Grappling Hook","Hunting Trap","Jug","Lamp","Manacles","Net","Oil","Paper","Parchment","Pole","Pouch","Rope","Sack","Shovel","Iron Spikes","String","Tinderbox","Torch","Vial"];
function artificerPlanLimits(ed,lv){
 if(lv<2)return {known:0,active:0};
 const steps=[6,10,14,18].filter(n=>lv>=n).length;
 return {known:4+(ed==="2024"?steps:2*steps),active:2+steps};
}
/* Armorer level 9: 2014 Armor Modifications (+2 active infusions, on the Arcane Armor); 2024 Improved Armorer (+1 plan known, +1 active, an Armor plan) */
function artificerPlanLimitsFor(c,ed,lv){
 const b=artificerPlanLimits(ed,lv);
 if(lv>=2&&c&&typeof expansionSubclassLevel==="function"&&expansionSubclassLevel(c,"Artificer","Armorer")>=9){
  if(ed==="2024"){b.known+=1;b.active+=1;}else b.active+=2;
 }
 return b;
}
// Source: Forge of the Artificer (2024), magic item plans and Soul of Artifice.
function artificerGenericPlanEligible(lv,x){
 if(!x||x.cursed===true||x.curse||/\bcurs(?:e|ed|es|ing)\b/i.test(x.d||""))return false;
 const type=String(x.type||x.cat||"").toLowerCase(),rarity=String(x.r||"").toLowerCase();
 if(rarity==="common"&&lv>=2&&!/potion|scroll/.test(type+" "+x.n.toLowerCase()))return true;
 return /wondrous/.test(type)&&((rarity==="uncommon"&&lv>=10)||(rarity==="rare"&&lv>=14));
}
function artificerCanAvoidZero(c){
 return c.hpCur!==""&&c.hpCur!=null&&+c.hpCur===0&&!c.death?.dead&&(+c.death?.f||0)<3;
}
function artificerCheatDeathOptions(c){
 if(edOf(c)!=="2024"||clsLv(c,"Artificer")<20||!artificerCanAvoidZero(c))return [];
 const items=artificerReplicas(c).filter(i=>["uncommon","rare"].includes(String(itFind(i.ref)?.r||"").toLowerCase())).slice(0,6),out=[];
 for(let mask=1;mask<(1<<items.length);mask++){
  const picked=items.filter((_,i)=>mask&(1<<i));
  out.push([JSON.stringify(picked.map(i=>i.id)),picked.map(i=>i.n).join(" + ")+" → "+(20*picked.length)+" HP"]);
 }return out;
}
function artificerCheatDeath(c,key){
 const option=artificerCheatDeathOptions(c).find(x=>x[0]===key);if(!option)return "No eligible replica selection; requires 0 HP without outright death.";
 const ids=JSON.parse(key),items=artificerReplicas(c).filter(i=>ids.includes(i.id));
 if(items.length!==ids.length)return "One or more replicas no longer exist.";
 items.forEach(i=>artificerRemove(c,i));c.hpCur=Math.min(c.hp,20*items.length);pcHealed(c,true);
 return "Cheat Death: disintegrated "+items.map(i=>i.n).join(", ")+"; HP now "+c.hpCur+". Confirm you were not killed outright.";
}
// Tasha's Cauldron of Everything, pp. 20–23. Item charges recover at dawn.
const INFUSION_RESISTANCES=["acid","cold","fire","force","lightning","necrotic","poison","psychic","radiant","thunder"];
const LEGACY_INFUSION_CONTRACTS={
 "Enhanced Defense":{kind:"armor",armor:lv=>lv>=10?2:1},
 "Enhanced Weapon":{kind:"weapon",weapon:lv=>lv>=10?2:1},
 "Enhanced Arcane Focus":{kind:"focus",att:true,focus:lv=>lv>=10?2:1,text:"Ignore half cover on spell attacks while holding the focus."},
 "Returning Weapon":{kind:"thrown",weapon:()=>1,text:"After a ranged attack with this weapon, it returns to the wielder’s hand."},
 "Repeating Shot":{kind:"ammunition",att:true,weapon:()=>1,text:"The bonus applies to ranged attacks. Ignore Loading, and when unloaded the weapon produces a shot that disappears after the attack."},
 "Homunculus Servant":{kind:"heart",text:"The gem or crystal forms the servant’s heart. Confirm its value of at least 100 gp. Use the Homunculus Servant card for its rules and hit points."},
 "Armor of Magical Strength":{kind:"suit",att:true,charges:6,dice:6,actions:["Add Intelligence to a Strength roll","Avoid being knocked prone"],text:"Spend one charge to add the wearer’s Intelligence modifier to their Strength check or saving throw, or spend one charge as a Reaction to avoid being knocked prone. Regain 1d6 charges at dawn."},
 "Mind Sharpener":{kind:"armor-or-robes",charges:4,dice:4,actions:["Succeed on failed Concentration save"],text:"After failing a Constitution save to maintain Concentration, the wearer can spend one charge as a Reaction to succeed instead. Regain 1d4 charges at dawn."},
 "Boots of the Winding Path":{kind:"boots",att:true,text:"As a Bonus Action, teleport up to 15 feet to a visible, unoccupied space you occupied earlier this turn."},
 "Radiant Weapon":{kind:"weapon",att:true,weapon:()=>1,charges:4,dice:4,actions:["Blind the attacker"],text:"While holding the weapon, use a Bonus Action to toggle bright light for 30 feet and dim light for 30 feet beyond. Immediately after being hit, use a Reaction and one charge. The attacker must pass a Constitution save against the creator’s spell save DC or be Blinded through the end of its next turn. Regain 1d4 charges at dawn."},
 "Repulsion Shield":{kind:"shield",att:true,armor:()=>1,charges:4,dice:4,actions:["Push the attacker"],text:"Immediately after a melee attack hits you, use a Reaction and one charge while holding the shield to push the attacker up to 15 feet away. Regain 1d4 charges at dawn."},
 "Resistant Armor":{kind:"suit",att:true,text:"While worn, the suit grants resistance to the damage type chosen when infused."},
 "Spell-Refueling Ring":{kind:"ring",att:true,charges:1,dice:0,actions:["Recover an expended spell slot"],text:"While wearing the ring, take an Action to recover one expended spell slot of level 3 or lower. It can be used again after dawn."},
 "Helm of Awareness":{kind:"helmet",att:true,text:"While worn, gain Advantage on Initiative and immunity to surprise while you aren’t Incapacitated."},
 "Arcane Propulsion Armor":{kind:"suit",att:true,text:"While worn, walking speed increases by 5 feet. Each empty-handed gauntlet is a proficient melee weapon dealing 1d8 Force with thrown range 20/60 feet. It returns and reattaches after throwing. The suit cannot be removed against the wearer’s will and its replacements for missing limbs work like the original limbs."}
};
function cartographerLevel(c){
 if(edOf(c)!=="2024"||c.death?.dead||CharacterProgression.isGestalt(c))return 0;
 const ref=subclassEntry("2024","Artificer","Cartographer",false,characterSubclassPrinting(c,"Artificer"));
 return ref?.src==="efota"?expansionSubclassLevel(c,"Artificer","Cartographer"):0;
}
function cartographerAtlasActive(c){
 const a=c.cartographerAtlas;
 return cartographerLevel(c)>=3&&a?.owner===c.id&&Number.isInteger(a.count)&&a.count>=1&&a.count<=31&&typeof a.self==="boolean"&&typeof a.carrying==="boolean"&&(!a.carrying||a.self)?a:null;
}
function cartographerAtlasOptions(c){
 if(cartographerLevel(c)<3)return [];
 return Array.from({length:Math.max(2,1+c.mods.int)-1},(_,i)=>i+2)
  .flatMap(count=>[[count+":self",count+" maps · carry one yourself"],[count+":other",count+" maps · other creatures only"]]);
}
function cartographerRecordAtlas(c,choice){
 if(!cartographerAtlasOptions(c).some(([id])=>id===choice))return "Choose an eligible atlas set.";
 const [n,holder]=choice.split(":");c.cartographerAtlas={owner:c.id,count:+n,self:holder==="self",carrying:holder==="self"};
 return "Recorded "+n+" new maps. Discard the previous set; each map can only be read by its recipient.";
}
function cartographerSafeHavenOptions(c){
 return cartographerLevel(c)>=15&&cartographerAtlasActive(c)?.carrying&&artificerCanAvoidZero(c)
  ? [["confirm","Confirm the drop just occurred and was not outright death"]] : [];
}
function cartographerSafeHaven(c,key){
 if(!cartographerSafeHavenOptions(c).some(([id])=>id===key))return "Safe Haven requires your carried map and a qualifying drop to 0 HP.";
 const atlas=cartographerAtlasActive(c);
 atlas.count--;atlas.self=false;atlas.carrying=false;
 if(!atlas.count)delete c.cartographerAtlas;
 c.hpCur=Math.min(+c.hp,2*cartographerLevel(c));pcHealed(c,true);
 return "Safe Haven: your map vanishes; HP now "+c.hpCur+". Teleport to an unoccupied space within 5 feet of the Cartographer or another current map holder.";
}
function cartographerMovementCost(c){
 if(cartographerLevel(c)<3||["grappled","restrained","paralyzed","petrified","stunned","unconscious"].some(k=>condOn(c,k)))return null;
 const speed=Number(c.speed);return speed>0?Math.floor(speed/2):null;
}
function cartographerMovementOptions(c){
 if(cartographerMovementCost(c)===null)return [];
 const options=[["near","Within 10 feet of you"]];
 if(cartographerAtlasActive(c))options.push(["holder","Within 5 feet of one of your map holders"]);
 return options;
}
function cartographerMovement(c,key){
 if(!cartographerMovementOptions(c).some(([id])=>id===key))return "No eligible Mapping Magic destination.";
 const destination=key==="near"?"within 10 feet of you":"within 5 feet of a holder of your current atlas who is within 30 feet of you";
 return "Spend "+cartographerMovementCost(c)+" feet of movement to teleport to an unoccupied space you can see "+destination+". Confirm enough movement remains this turn.";
}
function alchemistElixirOwner(c,includeDead=false){
 if((!includeDead&&c.death?.dead)||CharacterProgression.isGestalt(c))return null;
 const ed=edOf(c),level=expansionSubclassLevel(c,"Artificer","Alchemist");
 if(level<3)return null;
 const printing=subclassEntry(ed,"Artificer","Alchemist",false,characterSubclassPrinting(c,"Artificer"));
 if(!printing||!["tce","efota"].includes(printing.src))return null;
 return {level,src:printing.src,revised:printing.src==="efota"};
}
function alchemistElixirHealingDice(c,owner){
 const dice=owner.revised?owner.level>=15?"4d8":owner.level>=9?"3d8":"2d8":"2d4";
 return dice+sgn(c.mods.int);
}
function alchemistElixirTable(c,owner){
 const {level,revised}=owner, tier=level>=15?2:level>=9?1:0;
 const healing=alchemistElixirHealingDice(c,owner);
 return [
   "Healing: restore "+healing+" HP",
   "Swiftness: "+(revised?"Speed":"walking speed")+" +"+(revised?[10,15,20][tier]:10)+" feet for 1 hour",
   "Resilience: +1 AC for "+(revised?["10 minutes","1 hour","8 hours"][tier]:"10 minutes"),
   "Boldness: roll a d4 for each attack roll and save for "+(revised?["1 minute","10 minutes","1 hour"][tier]:"1 minute"),
   "Flight: Fly Speed "+(revised?[10,20,30][tier]:10)+" feet for 10 minutes",
   revised?"Choose one of the first five results":"Transformation: choose an Alter Self effect for 10 minutes"
 ];
}
function alchemistTrackedElixirs(c){
 const owner=alchemistElixirOwner(c,true),state=c.alchemistVials;
 if(!owner||state?.owner!==c.id||state.src!==owner.src||!Array.isArray(state.active))return [];
 const seen=new Set();
 return state.active.filter(x=>{
   if(typeof x?.id!=="string"||!x.id||seen.has(x.id)||!Number.isInteger(x.effect)||x.effect<1||x.effect>6)return false;
   seen.add(x.id);return true;
 });
}
function alchemistElixirCleanup(c){
 if(!c.alchemistVials)return;
 const active=alchemistTrackedElixirs(c);
 if(active.length)c.alchemistVials.active=active;
 else delete c.alchemistVials;
}
function alchemistAddElixirs(c,owner,effects){
 const active=[...alchemistTrackedElixirs(c),...effects.map((effect,i)=>({id:uid("elixir")+"-"+i,effect}))];
 c.alchemistVials={owner:c.id,src:owner.src,active};
}
function alchemistRollElixirs(c){
 const owner=alchemistElixirOwner(c);if(!owner)return "No eligible Alchemist.";
 const {level,revised}=owner, count=revised?(level>=15?5:level>=9?4:level>=5?3:2):(level>=15?3:level>=6?2:1);
 const table=alchemistElixirTable(c,owner),effects=Array.from({length:count},()=>rollDice("1d6").total);
 alchemistAddElixirs(c,owner,effects);
 return "Experimental Elixirs · "+effects.map(n=>n+": "+table[n-1]).join("; ")+". Vials recorded.";
}
function alchemistExtraElixirOptions(c){
 const owner=alchemistElixirOwner(c);
 if(!owner||COND_INCAP.some(key=>condOn(c,key)))return [];
 const table=alchemistElixirTable(c,owner).slice(0,owner.revised?5:6);
 return pcResources(c).filter(r=>(/^slot[1-9]$/.test(r.key)||r.key==="pact")&&resLeft(c,r)>0).flatMap(r=>
   table.map((label,i)=>[JSON.stringify([r.key,i+1]),label+" · spend "+r.name]));
}
function alchemistBrewElixir(c,key){
 if(!alchemistExtraElixirOptions(c).some(([id])=>id===key))return "That elixir creation is unavailable.";
 const [slot,effect]=JSON.parse(key),owner=alchemistElixirOwner(c);
 alchemistAddElixirs(c,owner,[effect]);c.used[slot]=(+c.used[slot]||0)+1;
 return "Elixir recorded. "+alchemistElixirTable(c,owner)[effect-1]+".";
}
function alchemistChooseElixirOptions(c){
 const owner=alchemistElixirOwner(c);
 if(!owner?.revised)return [];
 const table=alchemistElixirTable(c,owner).slice(0,5);
 return alchemistTrackedElixirs(c).flatMap((x,i)=>x.effect===6?
   table.map((label,j)=>[JSON.stringify([x.id,j+1]),"Vial "+(i+1)+" · "+label]):[]);
}
function alchemistChooseElixir(c,key){
 if(!alchemistChooseElixirOptions(c).some(([id])=>id===key))return "That vial choice is unavailable.";
 const [id,effect]=JSON.parse(key);
 const vial=alchemistTrackedElixirs(c).find(x=>x.id===id);
 vial.effect=effect;
 return "Elixir choice recorded. "+alchemistElixirTable(c,alchemistElixirOwner(c))[effect-1]+".";
}
function alchemistRemoveElixirOptions(c){
 const owner=alchemistElixirOwner(c);if(!owner)return [];
 const table=alchemistElixirTable(c,owner);
 return alchemistTrackedElixirs(c).map((x,i)=>[x.id,"Vial "+(i+1)+" · "+(owner.revised&&x.effect===6?"discard unresolved vial":table[x.effect-1])]);
}
function alchemistRemoveElixir(c,id){
 if(!alchemistRemoveElixirOptions(c).some(([key])=>key===id))return "That vial is not available to remove.";
 c.alchemistVials.active=alchemistTrackedElixirs(c).filter(x=>x.id!==id);
 alchemistElixirCleanup(c);
 return "Selected elixir removed. No effects were applied automatically.";
}
function alchemistDrinkElixirOptions(c){
 const owner=alchemistElixirOwner(c);if(!owner)return [];
 const table=alchemistElixirTable(c,owner);
 return alchemistTrackedElixirs(c).flatMap((x,i)=>owner.revised&&x.effect===6?[]:[[x.id,"Confirm drinker · Vial "+(i+1)+" · "+table[x.effect-1]]]);
}
function alchemistDrinkElixir(c,id){
 if(!alchemistDrinkElixirOptions(c).some(([key])=>key===id))return "Resolve the vial’s choice and confirm the drinker first.";
 const owner=alchemistElixirOwner(c),vial=alchemistTrackedElixirs(c).find(x=>x.id===id);
 const table=alchemistElixirTable(c,owner);
 const healing=vial.effect===1?rollDice(alchemistElixirHealingDice(c,owner)):null;
 const reagents=!owner.revised&&owner.level>=9?rollDice("2d6"+sgn(c.mods.int)):null;
 alchemistRemoveElixir(c,id);
 const effect=healing?"Healing: "+healing.text+"; restore "+Math.max(0,healing.total)+" HP to the drinker.":table[vial.effect-1]+".";
 const extra=reagents?" Restorative Reagents: "+reagents.text+"; grant the drinker "+Math.max(1,reagents.total)+" temporary HP.":"";
 return "Vial consumed. "+effect+extra+" No character sheet effects were applied.";
}
function artilleristCannonOwner(c,includeDead=false){
 if((!includeDead&&c.death?.dead)||CharacterProgression.isGestalt(c))return null;
 const ed=edOf(c),level=expansionSubclassLevel(c,"Artificer","Artillerist");
 if(level<3)return null;
 const printing=subclassEntry(ed,"Artificer","Artillerist",false,characterSubclassPrinting(c,"Artificer"));
 if(!printing||!(["tce","efota"].includes(printing.src)))return null;
 return {level,revised:printing.src==="efota"};
}
const ARTILLERIST_CANNON_EFFECTS=Object.freeze({
 Flamethrower:[["flame","Flamethrower · Dexterity save"]],
 "Force Ballista":[["ballistaAttack","Force Ballista · Spell attack"],["ballistaDamage","Force Ballista · Damage on a hit"]],
 Protector:[["protect","Protector · Temporary hit points"]]
});
function artilleristTrackedCannons(c){
 const owner=artilleristCannonOwner(c,true),state=c.artilleristCannons;
 if(!owner||state?.owner!==c.id||state.src!==owner.src||!Array.isArray(state.active))return [];
 const seen=new Set();
 return state.active.filter(x=>{
   if(typeof x?.id!=="string"||!x.id||seen.has(x.id)||!Object.hasOwn(ARTILLERIST_CANNON_EFFECTS,x.type))return false;
   seen.add(x.id);return true;
 }).slice(0,owner.level>=15?2:1);
}
function artilleristCannonCleanup(c){
 if(!c.artilleristCannons)return;
 const active=artilleristTrackedCannons(c);
 if(active.length)c.artilleristCannons.active=active;
 else delete c.artilleristCannons;
}
function artilleristCreateCannonOptions(c){
 const owner=artilleristCannonOwner(c),cannons=artilleristTrackedCannons(c);
 if(!owner||COND_INCAP.some(key=>condOn(c,key))||cannons.length>=(owner.level>=15?2:1))return [];
 const free=pcResources(c).find(r=>r.key==="artilleristFreeCannon");
 const costs=free&&resLeft(c,free)>0?[["artilleristFreeCannon","free"]]:pcResources(c)
   .filter(r=>(/^slot[1-9]$/.test(r.key)||r.key==="pact")&&resLeft(c,r)>0).map(r=>[r.key,"spend "+r.name]);
 return Object.keys(ARTILLERIST_CANNON_EFFECTS).flatMap(type=>costs.map(([key,label])=>[JSON.stringify([type,key]),type+" · "+label+" · confirm creation"]));
}
function artilleristCreateCannon(c,choice){
 if(!artilleristCreateCannonOptions(c).some(([id])=>id===choice))return "That cannon creation is unavailable.";
 const [type,key]=JSON.parse(choice),owner=artilleristCannonOwner(c);
 const active=artilleristTrackedCannons(c);
 active.push({id:uid("cannon"),type,hp:5*owner.level});
 c.artilleristCannons={owner:c.id,src:owner.src,active};
 c.used[key]=(+c.used[key]||0)+1;
 return type+" created: AC 18, "+(5*owner.level)+" maximum HP. Confirm the one-hour duration at the table.";
}
function artilleristRemoveCannonOptions(c){
 return artilleristTrackedCannons(c).map((x,i)=>[x.id,"Cannon "+(i+1)+" · "+x.type+" · confirm removal"]);
}
function artilleristRemoveCannon(c,id){
 const cannons=artilleristTrackedCannons(c),found=cannons.find(x=>x.id===id);
 if(!found)return "That cannon is no longer tracked.";
 c.artilleristCannons.active=cannons.filter(x=>x.id!==id);
 artilleristCannonCleanup(c);
 return found.type+" removed.";
}
function artilleristCannonHP(c,cannon){
 const max=5*(artilleristCannonOwner(c,true)?.level||0);
 return Number.isSafeInteger(cannon.hp)&&cannon.hp>0?Math.min(max,cannon.hp):max;
}
function artilleristSetCannonHP(c,id,hp){
 const cannon=artilleristTrackedCannons(c).find(x=>x.id===id), owner=artilleristCannonOwner(c);
 if(!cannon||!owner||!Number.isSafeInteger(hp)||hp<0||hp>5*owner.level)return "";
 if(hp===0)return artilleristRemoveCannon(c,id)+" It vanished at 0 HP.";
 cannon.hp=hp;
 return cannon.type+" at "+hp+" / "+(5*owner.level)+" HP.";
}
function artilleristCannonSheetHTML(c){
 const owner=artilleristCannonOwner(c,true);
 if(!owner)return "";
 const max=5*owner.level;
 return artilleristTrackedCannons(c).map((cannon,i)=>`<div class="abl"><div class="abl-h"><b>Eldritch Cannon ${i+1}: ${esc(cannon.type)}</b></div><div class="ft-desc">
   <button type="button" class="btn sm" data-cannon-fight="${esc(cannon.id)}">Add to a fight</button>
   <p>AC 18 · Immune to Poison and Psychic damage</p>
   <label>Current HP <input aria-label="Cannon ${i+1} current HP" type="number" min="0" max="${max}" step="1" value="${artilleristCannonHP(c,cannon)}" data-artillerist-cannon-hp="${esc(cannon.id)}" ${c.death?.dead?"disabled":""}> / ${max}</label>
   <p class="hint">Enter HP after adjudicating damage or repairs. Recording 0 HP removes this cannon.${owner.revised&&owner.level>=9?" Resolve any qualifying detonation reaction before recording 0 HP.":""}</p></div></div>`).join("");
}
function artilleristCannonRollOptions(c){
 const owner=artilleristCannonOwner(c);if(!owner)return [];
 const detonate=["detonate",owner.revised?"Detonate · Reaction after cannon takes damage":"Detonate · Action"];
 const tracked=artilleristTrackedCannons(c);
 if(tracked.length)return tracked.flatMap((x,i)=>[...ARTILLERIST_CANNON_EFFECTS[x.type],...(owner.level>=9?[detonate]:[])].map(
   ([effect,label])=>[JSON.stringify([x.id,effect]),"Cannon "+(i+1)+" · "+label]));
 const preferred=choiceOf(c,"Eldritch Cannon")[0],all=ARTILLERIST_CANNON_EFFECTS;
 const choices=owner.level>=15?Object.values(all).flat():Object.hasOwn(all,preferred)?[...all[preferred]]:[];
 if(owner.level>=9&&(Object.hasOwn(all,preferred)||owner.level>=15))choices.push(detonate);
 return choices;
}
function artilleristCannonRoll(c,choice){
 const owner=artilleristCannonOwner(c);
 if(!owner||!artilleristCannonRollOptions(c).some(([id])=>id===choice))return "Select an eligible cannon effect.";
 if(artilleristTrackedCannons(c).length)choice=JSON.parse(choice)[1];
 const dc=8+c.prof+c.mods.int,expr=(owner.level>=9?"3":"2")+"d8";
 if(choice==="flame")return area("Flamethrower",expr,"dex",dc,"fire","Confirm the 15-foot cone and a Bonus Action within 60 feet of the cannon. Half damage on a successful save.",{chooseTargets:true,includeSelf:true});
 if(choice==="ballistaAttack")return rollMsg("Force Ballista","1d20"+sgn(c.prof+c.mods.int),"Confirm a ranged spell attack from the cannon against a target within 120 feet.");
 if(choice==="ballistaDamage")return roll("Force Ballista",expr,"damage","Force damage on a hit; push an eligible creature up to 5 feet away from the cannon.");
 if(choice==="protect")return roll("Protector",(owner.revised&&owner.level>=9?"2d8":"1d8")+sgn(Math.max(1,c.mods.int)),"temp","Confirm the cannon and chosen creatures within 10 feet. Temporary hit points do not stack.");
 return area("Explosive Cannon",owner.revised?"3d10":"3d8","dex",dc,"force",
  (owner.revised?"React when the cannon takes damage. ":"Use an action. ")+"Confirm you are within 60 feet; destroy the cannon and choose creatures within 20 feet of it. Half damage on a successful save.",
  {chooseTargets:true,includeSelf:true});
}
const ARMORER_GIANT_STATURE="Dreadnaught Giant Stature";
function armorerGiantStatureLevel(c){
 if(edOf(c)!=="2024"||CharacterProgression.isGestalt(c))return 0;
 const ref=subclassEntry("2024","Artificer","Armorer",false,characterSubclassPrinting(c,"Artificer"));
 return ref?.src==="efota"?expansionSubclassLevel(c,"Artificer","Armorer"):0;
}
function armorerGiantStatureOptions(c,wornId){
 const level=armorerGiantStatureLevel(c);
 if(level<3||!c.armorerArcaneArmor||!armorerArcaneArmorActive(c,wornId??pcWornArmor(c).body?.i?.id,"Dreadnaught"))return [];
 const choices=[["same","Keep current size / not enough room"],["Large","Large · confirm space"]];
 if(level>=15)choices.push(["Huge","Huge · confirm space"]);
 return choices;
}
function armorerGiantStature(c){
 const mode=c.active?.[ARMORER_GIANT_STATURE];
 if(!mode||!armorerGiantStatureOptions(c).some(([id])=>id===mode))return null;
 const perfected=armorerGiantStatureLevel(c)>=15;
 return {size:mode==="same"?"":mode,reach:perfected?10:5,perfected};
}
function armorerArcaneArmorActive(c,id,model){
 return !!id&&c.armorerArcaneArmor===id&&!c.death?.dead&&!CharacterProgression.isGestalt(c)&&expansionSubclassLevel(c,"Artificer","Armorer")>=3&&
   (!model||choiceOf(c,"Armor Model")[0]===model);
}
function armorerArcaneArmorCleanup(c,wornId){
 if(c.active?.[ARMORER_GIANT_STATURE]&&!armorerGiantStatureOptions(c,wornId).some(([id])=>id===c.active[ARMORER_GIANT_STATURE]))delete c.active[ARMORER_GIANT_STATURE];
 if(c.armorerFieldSuit){
   if(+c.hpTemp<=0||!c.hpTemp)delete c.armorerFieldSuit;
   else if(c.armorerFieldSuit!==wornId||!armorerArcaneArmorActive(c,wornId)){
     delete c.armorerFieldSuit;c.hpTemp="";
   }
 }
 if(!c.armorerArcaneArmor)return;
 const item=(c.inv||[]).find(i=>i.id===c.armorerArcaneArmor&&+i.qty===1);
 const armor=item&&eqArmorOf(item,edOf(c));
 if(!armor||armor.cat==="Shield"||(wornId&&wornId!==item.id)||!armorerArcaneArmorActive(c,item.id))delete c.armorerArcaneArmor;
}
function armorerArcaneArmorOptions(c){
 if(c.death?.dead||CharacterProgression.isGestalt(c)||expansionSubclassLevel(c,"Artificer","Armorer")<3)return [];
 const id=pcWornArmor(c).body?.i?.id;
 const item=(c.inv||[]).find(i=>i.id===id&&+i.qty===1);
 return item&&!armorerArcaneArmorActive(c,id)?[[id,item.n+" · confirm Smith’s Tools"]]:[];
}
function armorerSetArcaneArmor(c,id){
 if(!armorerArcaneArmorOptions(c).some(([candidate])=>candidate===id))return "Wear an eligible suit of armor first.";
 c.armorerArcaneArmor=id;
 return "Arcane Armor set. Confirm you have Smith’s Tools in hand.";
}
function armorerDefensiveFieldAvailable(c){
 if(!c.armorerArcaneArmor||choiceOf(c,"Armor Model")[0]!=="Guardian"||!armorerArcaneArmorActive(c,c.armorerArcaneArmor))return false;
 if(edOf(c)==="2024"&&(!(Number(c.hpCur)>0)||Number(c.hpCur)*2>Number(c.hp)))return false;
 return pcWornArmor(c).body?.i?.id===c.armorerArcaneArmor;
}
function armorerDefensiveField(c){
 if(!armorerDefensiveFieldAvailable(c))return "Wear your Guardian Arcane Armor and meet its activation requirements.";
 const amount=expansionSubclassLevel(c,"Artificer","Armorer");
 if(!giveTemp(c,amount))return "Defensive Field: you keep your existing temporary hit points.";
 c.armorerFieldSuit=c.armorerArcaneArmor;
 return "Defensive Field: "+amount+" temporary hit points until you doff the suit.";
}
function artificerToolExpertiseOptions(c){
 if(artificerInfusionLevel(c)<6||c.death?.dead||CharacterProgression.isGestalt(c))return [];
 const known=artificerKnownToolNames(c,profInfo(c).tools);
 return LEGACY_GITH_TOOLS.filter(t=>known.has(featTrainingName(t))).flatMap(tool=>AB.map(ab=>
   [JSON.stringify([tool,ab]),tool+" · "+AB_FULL[ab]]));
}
function artificerRollToolExpertise(c,key){
 if(!artificerToolExpertiseOptions(c).some(([id])=>id===key))return "Choose a proficient tool and ability.";
 const [tool,ab]=JSON.parse(key);
 const markTool=legacyMarkChecks(c)?.tools.find(t=>featTrainingName(t)===featTrainingName(tool));
 const r=rollD20(c,"Tool Expertise · "+tool,c.mods[ab]+2*c.prof,"check",ab,{proficient:true,...(markTool?{markTool}:{})});
 return "Tool Expertise · "+tool+": "+r.total+" (double proficiency).";
}
function artificerInfusionLevel(c){return edOf(c)==="2014"?clsLv(c,"Artificer"):0;}
// The 2014 DMG reference links Quiver of Ehlonna to its SRD equivalent.
const legacyReplicaPlanName=ref=>ref.n==="Efficient Quiver"?"Quiver of Ehlonna":ref.n;
function legacyReplicaEligible(lv,ref){
 if(lv<2||ref?.ed!=="2014"||ref.kind!=="magic"||ref.archiveManual||!ref.d?.trim()||itemRulesIncomplete(ref))return false;
 const name=legacyReplicaPlanName(ref).toLowerCase();
 return ref.r==="Common"&&!/\b(?:potion|scroll)\b/i.test(ref.type||ref.cat)
  ||Object.entries(LEGACY_REPLICA_TIERS).some(([min,names])=>lv>=+min&&names.some(entry=>entry.toLowerCase()===name));
}
function legacyReplicaRef(choice){return typeof choice==="string"&&choice.startsWith("replica:2014-")?itFind(choice.slice(8)):null;}
function artificerLegacyInfusionOptions(c){
 const lv=artificerInfusionLevel(c);
 if(lv<2)return [];
 itLoad();
 const known=Object.entries(ARTIFICER_INFUSIONS).filter(([min])=>lv>=+min).flatMap(([,names])=>names.map(name=>[name,name]));
 if(choiceOf(c,"Infuse Item").includes("Replicate Magic Item (DM-recorded variant)"))known.push(["Replicate Magic Item (DM-recorded variant)","Replicate Magic Item (DM-recorded variant)"]);
 const replicas=IT.data["2014"].filter(ref=>legacyReplicaEligible(lv,ref)).map(ref=>{
   const name=legacyReplicaPlanName(ref),label=name===ref.n?name:name+" ("+ref.n+")";
   return ["replica:"+ref.id,"Replicate Magic Item · "+label,ref.rulesSource||ref.src||"2014 catalog"];
 });
 return known.concat(replicas);
}
function artificerInfusionKnown(c,name){
 const lv=artificerInfusionLevel(c);
 if(lv<2||!choiceOf(c,"Infuse Item").slice(0,artificerPlanLimitsFor(c,"2014",lv).known).includes(name))return false;
 return Object.entries(ARTIFICER_INFUSIONS).some(([l,names])=>lv>=+l&&names.includes(name))||legacyReplicaEligible(lv,legacyReplicaRef(name));
}
function artificerInfusionObject(c,i,name){
 const ref=inventoryCatalogItem(i,"2014");
 if(!i.id||+i.qty!==1||i.artificerOrigin||i.artificerInfusion||(ref&&ref.kind!=="gear")||i.att||i.attuned)return false;
 const baseName=String(ref?.n||i.n).toLowerCase();
 const replica=legacyReplicaRef(name);
 if(replica){
   if(/^Wand\b/i.test(replica.type||replica.cat))return /\bwand\b/.test(baseName);
   if(/^Ring\b/i.test(replica.type||replica.cat))return /\bring\b/.test(baseName);
   if(/^Weapon\b/i.test(replica.type||replica.cat))return !!eqWeaponOf(i,"2014");
   if(/^Armor\b/i.test(replica.type||replica.cat))return !!eqArmorOf(i,"2014");
   return true; // The table confirms the form of a specific Wondrous Item.
 }
 const spec=LEGACY_INFUSION_CONTRACTS[name];if(!spec)return false;
 if(spec.kind==="heart"){
   const gem=/\b(?:gem(?:stone)?|crystal|agate|amethyst|diamond|emerald|garnet|jade|opal|quartz|ruby|sapphire|topaz)\b/.test(baseName);
   const value=Number(ref?.gp??String(i.value||"").match(/^\s*(\d+(?:\.\d+)?)\s*gp\s*$/i)?.[1]);
   return gem&&value>=100;
 }
 if(spec.kind==="boots")return /^(?:pair of |leather )?boots$/.test(baseName);
 if(spec.kind==="helmet")return /^(?:(?:iron|steel|leather) )?(?:helmet|helm)$/.test(baseName);
 if(spec.kind==="ring")return /^(?:(?:signet|gold|silver|platinum|copper) )?ring$/.test(baseName);
 if(spec.kind==="focus")return /\b(rod|staff|wand)\b/.test(baseName);
 const armor=eqArmorOf(i,"2014"),suit=armor&&armor.cat!=="Shield";
 if(spec.kind==="armor")return !!armor;
 if(spec.kind==="armor-or-robes")return !!suit||/^(?:plain )?robes?$/.test(baseName);
 if(spec.kind==="suit")return !!suit;
 if(spec.kind==="shield")return armor?.cat==="Shield";
 if(ref?.kind!=="gear")return false;
 const w=eqWeaponOf(i,"2014"),props=w?.st?.find(x=>x[0]==="Properties")?.[1]||"";
 if(!w||!/^(?:Simple|Martial)\b/.test(w.cat||""))return false;
 if(spec.kind==="thrown")return /Thrown/i.test(props);
 if(spec.kind==="ammunition")return /Ammunition/i.test(props);
 return true;
}
function artificerInfusions(c){return (c.inv||[]).filter(i=>i.artificerInfusion?.owner===c.id&&artificerInfusionKnown(c,i.artificerInfusion.name));}
function artificerInfusionEquipped(c,name){
 return artificerInfusions(c).find(i=>i.artificerInfusion.name===name&&i.eq&&+i.qty===1&&(!LEGACY_INFUSION_CONTRACTS[name].att||i.attuned));
}
function artificerInfusionOptions(c){
 const identity=n=>{const ref=legacyReplicaRef(n);return ref?legacyReplicaPlanName(ref).toLowerCase():n;};
 const active=new Set(artificerInfusions(c).map(i=>identity(i.artificerInfusion.name)));
 return [...new Set(choiceOf(c,"Infuse Item"))].filter(n=>artificerInfusionKnown(c,n)&&!active.has(identity(n))).flatMap(n=>(c.inv||[]).filter(i=>artificerInfusionObject(c,i,n)).flatMap(i=>{
   const label=(legacyReplicaRef(n)?.n||n)+" · "+i.n;
   return n==="Resistant Armor"?INFUSION_RESISTANCES.map(type=>[JSON.stringify([n,i.id,type]),label+" · "+type]):[[JSON.stringify([n,i.id]),label]];
 }));
}
function artificerEndInfusion(c,i){
 if(i?.artificerInfusion?.owner!==c.id)return false;
 const {name,original}=i.artificerInfusion,spec=LEGACY_INFUSION_CONTRACTS[name];
 delete i.artificerInfusion;
 if(name==="Homunculus Servant"&&c.subCompanions)delete c.subCompanions.homunculus;
 if(original){Object.assign(i,original);delete i.itemCharge;i.attuned=false;}
 if(spec?.charges)delete i.itemCharge;
 if(spec?.att&&!inventoryNeedsAttunement(i,inventoryCatalogItem(i,edOf(c))))i.attuned=false;
 return true;
}
function artificerInfusionDisplacements(c){
 const active=artificerInfusions(c).sort((a,b)=>(+a.artificerInfusion.created||0)-(+b.artificerInfusion.created||0));
 const cap=artificerPlanLimitsFor(c,"2014",artificerInfusionLevel(c)).active;
 return cap>0?active.slice(0,Math.max(0,active.length-cap+1)):[];
}
function artificerApplyInfusion(c,key){
 if(!artificerInfusionOptions(c).some(x=>x[0]===key))return "Select a known infusion and eligible nonmagical individual item.";
 const [name,id,damageType]=JSON.parse(key),i=c.inv.find(x=>x.id===id);
 for(const previous of artificerInfusionDisplacements(c))artificerEndInfusion(c,previous);
 c.artificerInfusionSeq=(+c.artificerInfusionSeq||0)+1;
 i.artificerInfusion={owner:c.id,name,created:c.artificerInfusionSeq,damageType};
 const replica=legacyReplicaRef(name);
 if(replica){
   i.artificerInfusion.original={ref:i.ref||"",n:i.n,att:!!i.att};
   Object.assign(i,{ref:replica.id,n:replica.n,att:!!replica.att});
   return "Replicated "+replica.n+". Confirm the form of the source object and completed Long Rest.";
 }
 const ref=artificerInfusionChargeItem(c,i);
 if(ref)itemChargeInitialize(i,ref,ref.maxCharges);
 if(name==="Homunculus Servant"){
   c.subCompanions=c.subCompanions||{};
   c.subCompanions.homunculus={form:"heart",hp:companionStats(c,"homunculus","heart").hp};
 }
 return "Infused "+i.n+" with "+name+". Confirm completion of Long Rest and any required attunement.";
}
function artificerInfusionBonus(c,i,kind){
 const n=i?.artificerInfusion?.name,s=LEGACY_INFUSION_CONTRACTS[n];
 if(!s||i.artificerInfusion.owner!==c.id||!artificerInfusionKnown(c,n)||s.att&&!i.attuned)return 0;
 return s[kind]?.(artificerInfusionLevel(c))||0;
}
function artificerInfusionChargeItem(c,i){
 const inf=i.artificerInfusion,spec=LEGACY_INFUSION_CONTRACTS[inf?.name];
 if(!spec?.charges||inf.owner!==c.id||!artificerInfusionKnown(c,inf.name))return null;
 return {id:i.id+":"+inf.created,ed:"2014",src:"TCE",n:inf.name,att:spec.att,
  maxCharges:spec.charges,chargeRecharge:{at:"dawn",dice:spec.dice,add:spec.dice?0:1},
  chargeActions:Object.fromEntries(spec.actions.map(action=>[action,1]))};
}
function artificerLegacyDeathOptions(c){
 return artificerInfusionLevel(c)>=20&&artificerCanAvoidZero(c)?artificerInfusions(c).map(i=>[i.id,i.artificerInfusion.original?i.n:i.n+" · "+i.artificerInfusion.name]):[];
}
function artificerLegacyDeath(c,id){
 if(!artificerLegacyDeathOptions(c).some(x=>x[0]===id))return "Requires 0 HP without outright death and an active infusion.";
 const i=c.inv.find(x=>x.id===id);artificerEndInfusion(c,i);c.hpCur=1;pcHealed(c,true);return "Soul of Artifice: ended infusion on "+i.n+"; restored to 1 HP. Confirm Reaction and no outright death.";
}
function artificerInfusionCleanup(c){
 for(const i of c.inv||[])if(i.artificerInfusion?.owner===c.id&&(!artificerInfusionKnown(c,i.artificerInfusion.name)||+i.qty!==1))artificerEndInfusion(c,i);
 const active=artificerInfusions(c).sort((a,b)=>a.artificerInfusion.created-b.artificerInfusion.created);
 const cap=artificerPlanLimitsFor(c,"2014",artificerInfusionLevel(c)).active;
 for(const i of active.slice(0,Math.max(0,active.length-cap)))artificerEndInfusion(c,i);
}
function artificerFocusAttackBonus(c){return Math.max(0,...(c.inv||[]).filter(i=>i.eq&&+i.qty===1).map(i=>artificerInfusionBonus(c,i,"focus")));}

const ARTIFICER_TINKER_PROPERTIES={
 light:"Bright light 5 ft, dim light 5 additional ft.",
 message:"When tapped, plays recorded speech (max 6 seconds) audible within 10 ft. Record message in item notes.",
 sensory:"Continuous chosen odor or nonverbal sound perceptible within 10 ft. Record choice in item notes.",
 image:"Static picture, lines/shapes and/or up to 25 words on one surface. Record design in item notes."
};
function legacyTinkeringOptions(c){
 if(artificerInfusionLevel(c)<1)return [];
 return (c.inv||[]).filter(i=>i.id&&+i.qty===1&&!i.artificerInfusion&&!i.artificerOrigin&&inventoryCatalogItem(i,"2014")?.kind==="gear")
   .flatMap(i=>Object.entries(ARTIFICER_TINKER_PROPERTIES).map(([k,d])=>[JSON.stringify([i.id,k]),i.n+" · "+k+" (confirm Tiny)",d]));
}
function legacyTinkeringEnd(c,id){const i=(c.inv||[]).find(i=>i.id===id&&i.artificerTinkering?.owner===c.id);if(!i)return "No active property.";delete i.artificerTinkering;return "Magical Tinkering ended on "+i.n+".";}
function legacyTinkeringApply(c,ch){
 if(!legacyTinkeringOptions(c).some(x=>x[0]===ch))return "Choose an eligible Tiny nonmagical object.";
 const [id,kind]=JSON.parse(ch),i=c.inv.find(x=>x.id===id),cap=Math.max(1,c.mods.int),active=c.inv.filter(x=>x!==i&&x.artificerTinkering?.owner===c.id).sort((a,b)=>a.artificerTinkering.seq-b.artificerTinkering.seq);
 while(active.length>=cap)legacyTinkeringEnd(c,active.shift().id);
 c.artificerTinkeringSeq=(+c.artificerTinkeringSeq||0)+1;i.artificerTinkering={owner:c.id,kind,seq:c.artificerTinkeringSeq};
 return "Magical Tinkering on "+i.n+": "+ARTIFICER_TINKER_PROPERTIES[kind]+" Confirm object size, tools and action.";
}
function legacyRightToolOptions(c){
 if(artificerInfusionLevel(c)<3)return [];itLoad();
 return IT.data["2014"].filter(x=>x.kind==="gear"&&/artisan/i.test(x.cat||"")).map(x=>[x.id,x.n]);
}
function legacyRightTool(c,id){
 if(!legacyRightToolOptions(c).some(x=>x[0]===id))return "Choose an eligible Artisan's Tools set.";
 const x=itFind(id);for(const i of [...(c.inv||[])])if(i.artificerOrigin?.owner===c.id&&i.artificerOrigin.kind==="rightTool")artificerRemove(c,i);
 c.inv=c.inv||[];const i=artificerInventoryItem(c,x,"rightTool");i.note="Nonmagical Right Tool for the Job; vanishes when replaced.";c.inv.push(i);
 return "Created "+x.n+"; previous set vanished. Confirm an uninterrupted hour and required tools.";
}

function artificerPlanEligible(lv,x){
 if(lv<2||!x||x.kind!=="magic"||x.archiveManual||x.ed!=="2024"||!x.id?.startsWith("2024-")||!x.d?.trim()||x.referenceOnly||x.rulesSummary||x.pend||itemRulesIncomplete(x))return false;
 // Generic plans are filtered by catalog rarity/category and obvious curse metadata/text.
 // A DM must confirm remaining eligibility; absence of a curse field is not proof.
 return Object.entries(ARTIFICER_PLAN_TIERS).some(([min,names])=>lv>=+min&&names.includes(x.n))||artificerGenericPlanEligible(lv,x);
}
function artificerPlanOptions(c){
 if(edOf(c)!=="2024"||clsLv(c,"Artificer")<2)return [];
 itLoad();return IT.data["2024"].filter(x=>artificerPlanEligible(clsLv(c,"Artificer"),x)).map(x=>[x.id,x.n+" ("+x.r+")","Catalog source: "+(x.src||"SRD")+(artificerGenericPlanEligible(clsLv(c,"Artificer"),x)?" · Confirm generic plan rarity/type and absence of curse with DM.":"")]);
}
function artificerKnownPlans(c,options=artificerPlanOptions(c)){ /* options: pass them when already built (one catalogue scan) */
 const allowed=new Set(options.map(x=>x[0]));
 return [...new Set(choiceOf(c,"Replicate Magic Item"))].filter(id=>allowed.has(id)).slice(0,artificerPlanLimitsFor(c,"2024",clsLv(c,"Artificer")).known);
}
function artificerReplicas(c){return (c.inv||[]).filter(i=>i.artificerOrigin?.kind==="replica"&&i.artificerOrigin.owner===c.id&&+i.qty===1&&i.ref===i.artificerOrigin.plan);}
// Inventory arrows change presentation, not the age of a creation.
function artificerReplicaOrder(c,persist=true){
 const items=artificerReplicas(c);
 const ord=i=>i.artificerOrigin.replicaOrder;
 const valid=n=>Number.isSafeInteger(n)&&n>0;
 items.sort((a,b)=>(valid(ord(a))?ord(a):Infinity)-(valid(ord(b))?ord(b):Infinity));
 const ranks=items.map(ord);
 // Existing saves had no age marker; their saved order is the best available fallback.
 if(persist&&(ranks.some(n=>!valid(n)||n>=Number.MAX_SAFE_INTEGER-1)||new Set(ranks).size!==ranks.length))
  items.forEach((item,index)=>{item.artificerOrigin.replicaOrder=index+1;});
 return items;
}
function artificerInventoryItem(c,x,kind){
 return {id:uid("i"),ref:x.id,n:x.n,qty:1,w:x.w||0,att:!!x.att,attuned:false,value:x.c,note:kind==="replica"?"Artificer replica; not permanent":"Tinker's Magic; vanishes on Long Rest",artificerOrigin:{kind,owner:c.id,plan:x.id}};
}
function artificerRemove(c,i){
 if(i.artificerInfusion?.owner===c.id)artificerEndInfusion(c,i);
 c.inv=(c.inv||[]).filter(x=>x.id!==i.id);
 if(c.artificerStored?.iid===i.id){delete c.artificerStored;if(c.used)delete c.used.artificerStored;}
}
function artificerForgetPlan(c,id){
 for(const i of artificerReplicas(c).filter(x=>x.ref===id))artificerRemove(c,i);
}
function artificerDeathItems(c){
 return [...artificerInfusions(c).map(i=>[i,i.artificerInfusion]),...artificerReplicas(c).map(i=>[i,i.artificerOrigin])];
}
function artificerRecordDeath(c){
 if(c.subCompanions)delete c.subCompanions.homunculus;
 let started=0;
 for(const [i,origin] of artificerDeathItems(c)){
  if(origin.deathDays>0)continue;
  origin.deathDays=i.artificerInfusion?Math.max(1,c.mods.int):rollDice("1d4").total;
  started++;
 }
 return started;
}
function artificerAdvanceDeathExpiry(c){
 const expired=[];
 for(const [i,origin] of artificerDeathItems(c)){
  if(!(origin.deathDays>0)||--origin.deathDays>0)continue;
  expired.push(i.n);
  if(i.artificerInfusion)artificerEndInfusion(c,i);else artificerRemove(c,i);
 }
 return expired.length?"Expired: "+expired.join(", ")+". Place any container contents in or around its space.":"Advanced the expiry timers by one campaign day.";
}
function artificerTinkerOptions(c){
 if(edOf(c)!=="2024"||clsLv(c,"Artificer")<1)return [];
 itLoad();return IT.data["2024"].filter(x=>x.kind==="gear"&&TINKER_GEAR.includes(x.n)&&!itemRulesIncomplete(x)).map(x=>[x.id,x.n]);
}
function artificerCreateTinker(c,id){
 if(!artificerTinkerOptions(c).some(x=>x[0]===id))return "No eligible gear.";
 const x=itFind(id);c.inv=c.inv||[];c.inv.push(artificerInventoryItem(c,x,"tinker"));return "Created "+x.n+" until the next Long Rest.";
}
function artificerCreateOptions(c){
 /* one catalogue scan: the known plans used to be rebuilt for every plan, about 5 s per sheet render at level 10 */
 const active=new Set(artificerReplicas(c).map(i=>i.ref)),options=artificerPlanOptions(c),known=new Set(artificerKnownPlans(c,options));
 return options.filter(x=>known.has(x[0])&&!active.has(x[0]));
}
function artificerReplicaDisplacements(c,ordered=artificerReplicaOrder(c,false)){
 const cap=artificerPlanLimitsFor(c,"2024",clsLv(c,"Artificer")).active;
 return cap>0?ordered.slice(0,Math.max(0,ordered.length-cap+1)):[];
}
function artificerReplacementTargets(c,action,choice){
 const legacy=action==="Apply Infusion";
 const options=legacy?artificerInfusionOptions(c):artificerCreateOptions(c);
 if(!options.some(([id])=>id===choice))return null;
 return (legacy?artificerInfusionDisplacements(c):artificerReplicaDisplacements(c)).map(item=>{
  const origin=legacy?item.artificerInfusion:item.artificerOrigin;
  return {item,origin,label:legacy?item.n+" ("+(origin.original?"Replicate Magic Item":origin.name)+")":item.n};
 });
}
function artificerCreateReplica(c,id){
 if(!artificerCreateOptions(c).some(x=>x[0]===id))return "Select a known plan not already active.";
 const x=itFind(id);
 c.inv=c.inv||[];const active=artificerReplicaOrder(c);
 const replica=artificerInventoryItem(c,x,"replica");
 replica.artificerOrigin.replicaOrder=(active.at(-1)?.artificerOrigin.replicaOrder||0)+1;
 for(const previous of artificerReplicaDisplacements(c,active))artificerRemove(c,previous);
 c.inv.push(replica);return "Created "+x.n+".";
}
function artificerDrainOptions(c){
 if(edOf(c)!=="2024"||clsLv(c,"Artificer")<6)return [];
 return artificerReplicas(c).filter(i=>["Common","Uncommon","Rare"].includes(itFind(i.ref)?.r)).map(i=>[i.id,i.n]);
}
function artificerDrain(c,id){
 if(!artificerDrainOptions(c).some(x=>x[0]===id))return "No eligible replica.";
 const i=artificerReplicas(c).find(x=>x.id===id),L=itFind(i.ref).r==="Common"?1:2;
 if(temporarySlotCount(c,L)>=999)return "Temporary slot limit reached.";
 artificerRemove(c,i);createTemporarySlot(c,L);return "Replica dismissed; created level "+L+" slot until Long Rest.";
}
function artificerTransmuteOptions(c){
 if(edOf(c)!=="2024"||clsLv(c,"Artificer")<6)return [];
 const options=artificerCreateOptions(c);
 return artificerReplicas(c).flatMap(i=>options.map(([id,n])=>[JSON.stringify([i.id,id]),i.n+" → "+n]));
}
function artificerTransmute(c,key){
 if(!artificerTransmuteOptions(c).some(x=>x[0]===key))return "No eligible transformation.";
 const [iid,id]=JSON.parse(key),i=artificerReplicaOrder(c).find(x=>x.id===iid);
 const replacement=artificerInventoryItem(c,itFind(id),"replica");
 replacement.artificerOrigin.replicaOrder=i.artificerOrigin.replicaOrder;
 if(+i.artificerOrigin.deathDays>0)replacement.artificerOrigin.deathDays=i.artificerOrigin.deathDays;
 const at=c.inv.indexOf(i);artificerRemove(c,i);c.inv.splice(at,0,replacement);
 return "Transmuted "+i.n+" into "+replacement.n+".";
}
function artificerChargeOptions(c){
 if(edOf(c)!=="2024"||clsLv(c,"Artificer")<6)return [];
 const slots=pcResources(c).filter(r=>(/^slot[1-9]$/.test(r.key)||r.key==="pact")&&resLeft(c,r)>0);
 return artificerReplicas(c).flatMap(i=>{
  const x=itFind(i.ref),q=itemChargeContract(x),s=itemChargeState(i,x);
  if(!q||!s||s.left>=q.max)return [];
  return slots.map(r=>[JSON.stringify([i.id,r.key]),i.n+" · "+r.name]);
 });
}
function artificerCharge(c,key){
 if(!artificerChargeOptions(c).some(x=>x[0]===key))return "No eligible charged replica or slot.";
 const [iid,slot]=JSON.parse(key),i=artificerReplicas(c).find(x=>x.id===iid),x=itFind(i.ref),q=itemChargeContract(x),s=itemChargeState(i,x),r=pcResources(c).find(x=>x.key===slot);
 const L=slot==="pact"?+(r.name.match(/level (\d)/)||[])[1]:+slot.slice(4);
 if(!L)return "Unknown slot level.";
 const gain=Math.min(L,q.max-s.left);c.used=c.used||{};c.used[slot]=(+c.used[slot]||0)+1;s.left+=gain;
 return "Restored "+gain+" charges to "+i.n+".";
}
function artificerExpire(c){
 const old=(c.inv||[]).length;
 c.inv=(c.inv||[]).filter(i=>!(i.artificerOrigin?.owner===c.id&&i.artificerOrigin.kind==="tinker"));
 return old-c.inv.length;
}
// Alternate-cost recovery restores a use; it does not itself activate the feature.
function subclassRecoverySpecs(c){
 if(edOf(c)!=="2024")return [];
 return [
  {name:"Restore Intimidating Presence",owner:"Path of the Berserker",cls:"Barbarian",lv:14,target:"berserkerPresence",pay:"rage",cost:1,text:"Spend one Rage use to recover Intimidating Presence."},
  {name:"Restore Dragon Wings",owner:"Draconic Sorcery",cls:"Sorcerer",lv:14,target:"draconicWings",pay:"sorc",cost:3,text:"Spend three Sorcery Points to recover Dragon Wings."},
  {name:"Restore Holy Nimbus",owner:"Oath of Devotion",cls:"Paladin",lv:20,target:subAblKey("Holy Nimbus"),pay:"slot5",cost:1,text:"Spend one level 5 spell slot to recover Holy Nimbus."},
  {name:"Restore Hurl Through Hell",owner:"Fiend Patron",cls:"Warlock",lv:14,target:subAblKey("Hurl Through Hell"),pay:"pact",cost:1,text:"Spend one Pact Magic spell slot to recover Hurl Through Hell."},
  {name:"Restore Beguiling Magic",owner:"College of Glamour",cls:"Bard",lv:3,target:subAblKey("Beguiling Magic"),pay:"bardic",cost:1,text:"Spend one Bardic Inspiration use to recover Beguiling Magic."},
  {name:"Restore Mantle of Majesty",owner:"College of Glamour",cls:"Bard",lv:6,target:subAblKey("Mantle of Majesty"),pay:"slot3+",cost:1,text:"Spend one available level 3 or higher spell slot to recover Mantle of Majesty."}
 ].filter(s=>(s.name==="Restore Dragon Wings"?draconicSorceryOwner(c)?.level||0:characterSubclassLevel(c,s.cls,s.owner))>=s.lv);
}
function subclassRecoverySlots(c,name){
 const spec=subclassRecoverySpecs(c).find(s=>s.name===name&&s.pay==="slot3+");
 if(!spec)return [];
 return pcResources(c).filter(r=>resLeft(c,r)>0&&(/^slot[3-9]$/.test(r.key)||r.key==="pact"&&+(r.name.match(/level (\d)/)||[])[1]>=3)).map(r=>[r.key,r.name]);
}
function restoreSubclassUse(c,name,choice){
 const spec=subclassRecoverySpecs(c).find(s=>s.name===name);
 if(!spec)return "Feature not available.";
 const R=pcResources(c),target=R.find(x=>x.key===spec.target),pay=R.find(x=>x.key===(spec.pay==="slot3+"?subclassRecoverySlots(c,name).find(([id])=>id===choice)?.[0]:spec.pay));
 if(!target||resLeft(c,target)>=target.max)return "The feature is already available.";
 if(!pay||resLeft(c,pay)<spec.cost)return "Not enough resources to restore this feature.";
 c.used=c.used||{};c.used[pay.key]=(+c.used[pay.key]||0)+spec.cost;
 c.used[target.key]=Math.max(0,(+c.used[target.key]||0)-1);
 return spec.name.replace("Restore ","")+" recovered.";
}
function quiveringPalmOptions(c){
 const pending=c.quiveringPalm?.edition===edOf(c)&&clsLv(c,"Monk")>=17;
 return [["set","Set vibrations on a confirmed Unarmed Strike hit"],...(pending?[["release","End vibrations offensively (same plane)"],["dismiss","End harmlessly"]]:[])];
}
function quiveringPalmUse(c,ch){
 if(ch==="set"){c.quiveringPalm={edition:edOf(c),days:clsLv(c,"Monk")};return "Vibrations set on one target for up to "+c.quiveringPalm.days+" days. Record the target and expiry with the DM; any previous target is replaced.";}
 if(!c.quiveringPalm||c.quiveringPalm.edition!==edOf(c))return "No vibrations are recorded.";
 delete c.quiveringPalm;
 if(ch==="dismiss")return "Vibrations ended harmlessly.";
 const dc=8+c.prof+c.mods.wis;
 if(edOf(c)==="2024")return roll("Quivering Palm","10d12","damage","Force damage (CON save DC "+dc+" for half). Confirm the marked target and same plane.",true);
 const rr=rollDice("10d10");return "Quivering Palm: CON save DC "+dc+". Failure reduces the marked target to 0 HP; success takes "+rr.total+" Necrotic damage ("+rr.text+"). Apply the appropriate result manually.";
}
// Warcraft Shaman (Barbarian variant): the source replaces Primal Knowledge with these totems.
const TOTEM_EFFECTS={
 "Earthbind Totem":"Enemies within 30 ft lose 10 ft Speed until your next turn ends.",
 "Primal Knowledge Totem":"Allies within 30 ft can use Strength for Acrobatics, Intimidation, Perception, Stealth or Survival until your next turn ends.",
 "Tremor Totem":"Allies within 30 ft have Charmed/Frightened immunity until your next turn ends; existing instances suppressed until their next turn ends.",
 "Wind Rush Totem":"Allies within 30 ft gain 10 ft Speed until your next turn ends."
};
function shamanTotemOptions(c){
 if(edOf(c)!=="2024"||clsLv(c,"Shaman")<3)return [];
 return Object.entries(TOTEM_EFFECTS).filter(([n])=>n!=="Primal Knowledge Totem"||monkCanPay(c,"totemPrimal",1)).map(([n,d])=>[n,n,d]);
}
function shamanTotemCreate(c,ch){
 if(!shamanTotemOptions(c).some(x=>x[0]===ch))return "Choose an available totem.";
 if(ch==="Primal Knowledge Totem"&&!monkPay(c,"totemPrimal",1))return "Restore the use first.";
 c.shamanTotem={name:ch,hp:1,ac:10};return ch+" placed. "+TOTEM_EFFECTS[ch]+" Resolve each pulse, placement and expiry with the DM.";
}
function shamanTotemRestore(c){
 if(edOf(c)!=="2024"||clsLv(c,"Shaman")<3||!(+c.used?.totemPrimal))return "No expended totem use.";
 if(!monkPay(c,"rage",1))return "No Rage use available.";
 c.used.totemPrimal=0;return "Primal Knowledge Totem use restored.";
}

function battleSmithLevel(c){return Math.max(companionLevel(c,"steel"),companionLevel(c,"steel24"));}
function arcaneJoltChoices(c){return battleSmithLevel(c)>=9&&!c.arcaneJoltThisTurn?[["damage","Extra Force damage (confirm hit)"],["heal","Heal creature/object within 30 ft of hit target"]]:[];}
function arcaneJoltUse(c,ch){
 if(!arcaneJoltChoices(c).some(x=>x[0]===ch)||!monkPay(c,"arcaneJolt",1))return "No eligible Arcane Jolt use.";
 c.arcaneJoltThisTurn=true;
 return roll("Arcane Jolt",(battleSmithLevel(c)>=15?4:2)+"d6",ch==="heal"?"heal":"damage",ch==="heal"?"Confirm qualifying hit and recipient within 30 feet.":"Extra Force damage on confirmed magic weapon or defender hit.");
}
function tomeBiteAttack(c,label){
  const ab="str",hit=c.mods.str+c.prof;
  const result=rollD20(c,label+" attack",hit,"attack",ab);
  return "Bite attack: "+(result.fail?"automatic failure":result.total)+". Resolve the attack against the target's AC, then use the Bite damage roll on the sheet.";
}
function battleMedicChoices(c){
  if(edOf(c)!=="2024"||!featTaken(c,"Healer")||c.death?.dead||COND_INCAP.some(k=>condOn(c,k)))return [];
  const hd=pcResources(c).find(r=>r.key==="hd"),dice=[...new Set(c.hdList||[c.hd])];
  const self=hd&&resLeft(c,hd)>0&&dice.length===1&&[6,8,10,12].includes(+dice[0])&&!darakhulHungerBlocked(c)&&+c.hpCur<c.hp;
  return [["manual","Confirm kit use; calculate for a recipient manually"],...(self?[["self","Confirm kit use; spend my Hit Die and heal myself"]]:[]),...[6,8,10,12].map(d=>["d"+d,"Confirm kit use and recipient spent a d"+d+" Hit Die"])];
}
function battleMedicUse(c,choice,roller=n=>rollDice("1d"+n).total){
  if(!battleMedicChoices(c).some(([id])=>id===choice))return "Battle Medic unavailable; check feat, conditions and remaining Hit Dice.";
  if(choice==="manual")return "Expend one healer's kit use, then have the willing recipient spend a Hit Die. Select its die size to calculate healing, or resolve the roll at the table. No resources changed.";
  const self=choice==="self",sides=self?+(c.hdList||[c.hd])[0]:+choice.slice(1);
  const r=healerHealingDice(1,sides,roller),amount=r.total+c.prof;
  const detail="d"+sides+" result "+r.total+(r.rerolls?" (rerolled 1)":"")+" + "+c.prof+" proficiency = "+amount+" HP.";
  if(!self)return "Battle Medic: "+detail+" Apply to the confirmed recipient and record kit charge and their Hit Die manually. No other sheet was changed.";
  c.used||={};c.used.hd=(+c.used.hd||0)+1;
  return "Battle Medic: "+detail+" Restored "+healSelf(c,amount)+" HP; one Hit Die spent. Record the kit charge manually.";
}
function musicianSongChoices(c){
  if(edOf(c)!=="2024"||!featTaken(c,"Musician")||!c.musicianRestReady||c.death?.dead)return [];
  const limit=Math.max(0,Math.min(6,Math.trunc(+c.prof||0)));
  return INSTRUMENTS.filter(n=>featTrainingTool(c,n)).flatMap(n=>Array.from({length:limit},(_,i)=>[n+"|"+(i+1),"Confirm "+n+" and "+(i+1)+" eligible "+(i?"allies":"ally")]));
}
function musicianSongUse(c,choice){
  if(!musicianSongChoices(c).some(([id])=>id===choice))return "No eligible performance; check the rest and instrument proficiency.";
  const [instrument,n]=choice.split("|");delete c.musicianRestReady;
  return "Encouraging Song ("+instrument+"): confirm Heroic Inspiration for "+n+" distinct allies who heard the song. Record it on their own sheets; Inspiration does not stack. No other sheet changed.";
}
function crafterFastChoices(c){
  if(edOf(c)!=="2024"||!featTaken(c,"Crafter")||!c.crafterRestReady||c.crafterCrafted||c.death?.dead)return [];
  return Object.entries(CRAFTER_FAST_TABLE).filter(([tool])=>featTrainingTool(c,tool)).flatMap(([tool,items])=>items.map(item=>[tool+"|"+item,"Confirm "+tool+": "+item]));
}
function crafterFastUse(c,choice){
  if(!crafterFastChoices(c).some(([id])=>id===choice))return "No eligible Fast Crafting choice; finish a long rest and confirm the required tools.";
  const [tool,item]=choice.split("|");c.crafterCrafted={tool,item};delete c.crafterRestReady;
  return "Fast Crafting: "+item+" recorded as temporary gear in Abilities. It expires at your next long rest. Resolve its use at the table.";
}
// Ability enumeration is called by pcFx; inspect held gear directly here, never call pcAttacks or pcAC.
function generalFeatHeldWeapons(c){
  const ed=edOf(c);
  return (c.inv||[]).filter(i=>i.eq&&+i.qty>0).flatMap(i=>{
    const w=eqWeaponOf(i,ed);if(!w)return [];
    const props=w.st?.find(([k])=>k==="Properties")?.[1]||"";
    return [{iid:i.id,weaponName:w.n,melee:!/Ranged/.test(w.cat),heavy:/\bHeavy\b/i.test(props),reach:/\bReach\b/i.test(props),finesse:/\bFinesse\b/i.test(props)}];
  });
}
function generalFeatShieldHeld(c){
  const ed=edOf(c);return (c.inv||[]).some(i=>i.eq&&+i.qty>0&&eqArmorOf(i,ed)?.cat==="Shield");
}
function generalFeatHeavyArmorHeld(c){
  const ed=edOf(c);return (c.inv||[]).some(i=>i.eq&&+i.qty>0&&eqArmorOf(i,ed)&&armorKind(eqArmorOf(i,ed))==="heavy");
}
function heavyArmorMasterDamage(c,amount,type,context){
  if(!Number.isSafeInteger(amount)||amount<0)return null;
  if(!featTaken(c,"Heavy Armor Master")||!generalFeatHeavyArmorHeld(c)||!["bludgeoning","piercing","slashing"].includes(type))return amount;
  const qualifying=edOf(c)==="2024"?context==="attack"||context==="nonmagicalAttack"||context==="magicalAttack":context==="nonmagicalAttack"||context==="nonmagicalOther";
  return qualifying?Math.max(0,amount-(edOf(c)==="2024"?c.prof:3)):amount;
}
function heavyArmorMasterDialog(c){
  ACTX.c=c;
  actDialog(`<h3 id="actTitle">Heavy Armor Master</h3><label>Incoming damage of one type<input id="hamAmount" type="number" min="0" step="1" value="10"></label><label>Damage type<select id="hamType"><option value="bludgeoning">Bludgeoning</option><option value="piercing">Piercing</option><option value="slashing">Slashing</option><option value="other">Other</option></select></label><label>Damage source<select id="hamContext"><option value="other">Other / unconfirmed</option><option value="attack">Confirmed attack hit (magical or unspecified)</option><option value="nonmagicalAttack">Confirmed nonmagical attack hit</option><option value="nonmagicalOther">Nonmagical damage from another source</option></select></label><p class="hint">Calculate one damage type at a time. Apply resistance/vulnerability afterward, then record the adjusted damage once; this does not change HP.</p><button class="btn" type="button" data-actclose>Close</button> <button class="btn primary" type="button" data-ham-calc>Calculate</button><p role="status" data-ham-result></p>`);
}
function defensiveDuelistAC(c){
  if(edOf(c)!=="2024"||!featTaken(c,"Defensive Duelist")||c.death?.dead||COND_INCAP.some(k=>condOn(c,k)))return null;
  if(!generalFeatHeldWeapons(c).some(a=>a.finesse))return null;
  const ac=c.acManual?+c.ac:pcAC(c).ac;
  return ac+c.prof;
}
function generalFeatWeaponChoices(c,name){
  if(edOf(c)!=="2024"||!featTaken(c,name)||c.death?.dead||COND_INCAP.some(k=>condOn(c,k)))return [];
  return pcAttacks(c).filter(a=>name==="Polearm Master"?revisedPolearmEligible(c,a):!!a.iid&&a.melee&&!a.poleStrike).map(a=>[a.iid,a.name]);
}
function generalFeatWeaponRoll(c,name,id){
  if(!generalFeatWeaponChoices(c,name).some(([key])=>key===id))return "Qualifying weapon no longer available.";
  const a=pcAttacks(c).find(a=>a.iid===id&&!a.poleStrike),label=name==="Polearm Master"?"Reactive Strike":"Hew";
  const result=rollD20(c,label+" · "+a.name,a.hit,"attack",a.ab,{tags:a.tags,crit:a.crit});
  ROLL.lastCrit=result?.crit?a.name:"";
  return result?.fail?label+": attack automatically fails.":label+": "+result.total+" to hit; if it hits, use this weapon’s ordinary damage button, not the Heavy Weapon Mastery option.";
}
function shieldBashUse(c,choice){
  if(edOf(c)!=="2024"||!featTaken(c,"Shield Master")||!generalFeatShieldHeld(c)||c.shieldBashUsed||c.death?.dead||COND_INCAP.some(k=>condOn(c,k))||!["push","prone"].includes(choice))return "Shield Bash unavailable.";
  c.shieldBashUsed=true;
  return "Shield Bash: target makes STR save DC "+(8+c.mods.str+c.prof)+". On failure, "+(choice==="push"?"push it 5 ft away.":"it falls Prone.")+" Apply to the confirmed target at the table.";
}
const GENERAL_HIT_FEATS={
  "Crusher Push":{feat:"Crusher",key:"crusherPushUsed",message:"Move the qualifying creature 5 ft to an empty space. Record movement at the table."},
  "Hamstring":{feat:"Slasher",key:"slasherSlowUsed",message:"Target Speed decreases by 10 ft until your next turn starts. Record on the target at the table."},
  "Charge Push":{feat:"Charger",key:"chargerUsed",message:"Push the confirmed eligible target up to 10 ft away. Charge damage option is no longer available this turn."},
  "Punch and Grab":{feat:"Grappler",key:"grapplerUsed",message:"Resolve the Unarmed Strike's damage and the grapple option. Target chooses STR or DEX save; apply Grappled only on failure."}
};
function generalHitFeatUse(c,name){
  const f=GENERAL_HIT_FEATS[name];
  if(!f||edOf(c)!=="2024"||!featTaken(c,f.feat)||c[f.key]||c.death?.dead||COND_INCAP.some(k=>condOn(c,k)))return "Feat action unavailable.";
  c[f.key]=true;return f.message+(name==="Punch and Grab"?" Standard DC "+(8+c.mods.str+c.prof)+"; apply any feature that changes your grapple DC.":"");
}
function durableRecoveryDie(c){
  if(edOf(c)!=="2024"||!featTaken(c,"Durable")||c.death?.dead||COND_INCAP.some(k=>condOn(c,k))||darakhulHungerBlocked(c)||+c.hpCur>=+c.hp)return 0;
  const dice=[...new Set(c.hdList||[c.hd])],hd=pcResources(c).find(r=>r.key==="hd");
  return dice.length===1&&[6,8,10,12].includes(+dice[0])&&hd&&resLeft(c,hd)>0?+dice[0]:0;
}
function durableRecoveryUse(c,roller=n=>rollDice("1d"+n).total){
  const sides=durableRecoveryDie(c);if(!sides)return "Speedy Recovery unavailable.";
  const roll=roller(sides);if(!Number.isInteger(roll)||roll<1||roll>sides)return "Invalid Hit Die roll.";
  c.used||={};c.used.hd=(+c.used.hd||0)+1;
  return "Speedy Recovery: d"+sides+" rolled "+roll+"; healed "+healSelf(c,roll)+" HP, one Hit Die spent.";
}
function quickSkillFeatChoices(c,name){
  if(edOf(c)!=="2024"||!featTaken(c,name)||c.death?.dead||COND_INCAP.some(k=>condOn(c,k)))return [];
  const skills=name==="Keen Mind"?["Arcana","History","Investigation","Nature","Religion"]:["Insight","Medicine","Perception","Survival"];
  return (c.skills||[]).filter(s=>skills.includes(s.s)).map(s=>[s.s,s.s+" ("+sgn(s.v)+")"]);
}
function quickSkillFeatUse(c,name,choice){
  if(!quickSkillFeatChoices(c,name).some(([id])=>id===choice))return "Skill unavailable.";
  const s=c.skills.find(x=>x.s===choice),r=rollD20(c,(name==="Keen Mind"?"Study":"Search")+" · "+s.s,s.v,"check",s.ab,{skill:s.s});
  return r.fail?"Check automatically fails.":"Check total "+r.total+". Confirm the result with the DM.";
}
function inspiringLeaderAmount(c){
  if(!featTaken(c,"Inspiring Leader"))return null;
  if(edOf(c)==="2014")return Math.max(0,totalLv(c)+c.mods.cha);
  const b=(c.bonusFeats||[]).find(x=>x.n==="Inspiring Leader"),p=Object.entries(c.asiPicks||{}).find(([lv,x])=>+lv<=c.level&&x?.feat==="Inspiring Leader")?.[1],ab=b?.a||["wis","cha"].find(x=>p?.[x]);
  return ["wis","cha"].includes(ab)?Math.max(0,totalLv(c)+c.mods[ab]):null;
}
function inspiringLeaderUse(c,choice){
  const n=inspiringLeaderAmount(c);
  if(n===null||c.death?.dead||COND_INCAP.some(k=>condOn(c,k))||edOf(c)==="2024"&&!c.inspiringRestReady||!["self","others"].includes(choice))return "Performance unavailable.";
  if(edOf(c)==="2024")delete c.inspiringRestReady;
  if(choice==="self")giveTemp(c,n);
  return "Bolstering Performance: "+n+" temporary HP per confirmed recipient, up to six total"+(choice==="self"?" including you.":"; no self award.")+" Other sheets unchanged; temporary HP does not stack.";
}
function chefTreatBatches(c){
  if(edOf(c)!=="2024"||!featTaken(c,"Chef"))return [];
  return (Array.isArray(c.chefTreats)?c.chefTreats:[]).filter(b=>b&&typeof b.id==="string"&&Number.isInteger(b.count)&&b.count>0&&Number.isInteger(b.amount)&&b.amount>0);
}
function chefTreatMake(c,choice){
  if(edOf(c)!=="2024"||!featTaken(c,"Chef")||c.death?.dead||COND_INCAP.some(k=>condOn(c,k))||!["hour","rest"].includes(choice)||choice==="rest"&&!c.chefTreatRestReady)return "Treat preparation unavailable.";
  if(choice==="rest")delete c.chefTreatRestReady;
  const n=Math.max(1,Math.trunc(c.prof)),b={id:uid("treat"),count:n,amount:n};
  c.chefTreats=[...chefTreatBatches(c),b];return "Prepared "+n+" treats. Each grants "+n+" temporary HP when eaten; expire this batch after eight game hours.";
}
function chefTreatUse(c,id,mode){
  const b=chefTreatBatches(c).find(x=>x.id===id);if(!b||c.death?.dead||COND_INCAP.some(k=>condOn(c,k))||!["self","transfer","expire"].includes(mode))return "Treat unavailable.";
  if(mode==="expire"){c.chefTreats=chefTreatBatches(c).filter(x=>x.id!==id);return "Expired batch removed.";}
  b.count--;if(mode==="self")giveTemp(c,b.amount);
  c.chefTreats=chefTreatBatches(c);
  return mode==="self"?"Consumed one treat; "+b.amount+" temporary HP offered.":"Transferred one treat; recipient records "+b.amount+" temporary HP only when they eat it before expiry.";
}
function poisonerDC(c){
  if(edOf(c)!=="2024"||!featTaken(c,"Poisoner"))return null;
  const b=(c.bonusFeats||[]).find(x=>x.n==="Poisoner"),p=Object.entries(c.asiPicks||{}).find(([lv,x])=>+lv<=c.level&&x?.feat==="Poisoner")?.[1],ab=b?.a||["dex","int"].find(x=>p?.[x]);
  return ["dex","int"].includes(ab)?8+c.prof+c.mods[ab]:null;
}
function poisonerDoseCount(c){return poisonerDC(c)===null?0:Math.max(0,Math.trunc(+c.poisonerDoses||0));}
function poisonerCoatings(c){return poisonerDC(c)===null?[]:(Array.isArray(c.poisonerCoated)?c.poisonerCoated:[]).filter(x=>typeof x==="string"&&(c.inv||[]).some(i=>i.id===x&&+i.qty>0));}
function poisonerBrew(c){
  if(poisonerDC(c)===null||!hasPoisonersKit(c)||c.death?.dead||COND_INCAP.some(k=>condOn(c,k)))return "Poison brewing unavailable.";
  if(!payCoins(c,50))return "Not enough coins for 50 gp of materials.";
  c.poisonerDoses=poisonerDoseCount(c)+c.prof;return "Brewed "+c.prof+" doses; 50 gp spent.";
}
function poisonerApply(c,id){
  if(!poisonerDoseCount(c)||c.death?.dead||COND_INCAP.some(k=>condOn(c,k))||!generalFeatHeldWeapons(c).some(a=>a.iid===id)||poisonerCoatings(c).includes(id))return "Coating unavailable.";
  c.poisonerDoses=poisonerDoseCount(c)-1;c.poisonerCoated=[...poisonerCoatings(c),id];return "Dose applied; confirm its one-minute expiry or first damage.";
}
function poisonerResolve(c,id,expire=false,roller=n=>rollDice("1d"+n).total){
  if(!poisonerCoatings(c).includes(id))return "No active coating.";
  c.poisonerCoated=poisonerCoatings(c).filter(x=>x!==id);
  if(expire)return "Expired coating removed.";
  const n=roller(8)+roller(8);return "CON save DC "+poisonerDC(c)+": on failure, "+n+" poison damage (ignores resistance, not immunity) and Poisoned until your next turn ends. On success, neither effect. Apply manually.";
}
function contextualFeatCheck(c,feat,skill){
  const allowed=feat==="Actor"?["Deception","Performance"]:["Stealth"];
  if(edOf(c)!=="2024"||!featTaken(c,feat)||!allowed.includes(skill)||c.death?.dead||COND_INCAP.some(k=>condOn(c,k)))return "Check unavailable.";
  const s=(c.skills||[]).find(x=>x.s===skill);if(!s)return "Skill unavailable.";
  const r=rollD20(c,feat+" · "+skill,s.v,"check",s.ab,{skill,featContext:feat});
  return r.fail?"Check automatically fails.":"Check total "+r.total+". Confirm the result with the DM.";
}
function peerlessAimUse(c){
  if(edOf(c)!=="2024"||!featTaken(c,"Boon of Combat Prowess")||c.boonPeerlessUsed||c.death?.dead||COND_INCAP.some(k=>condOn(c,k)))return "Peerless Aim unavailable.";
  c.boonPeerlessUsed=true;return "Confirmed missed attack becomes a hit, not a critical hit. Resolve ordinary damage.";
}
function escapeArtistUse(c){
  if(edOf(c)!=="2024"||!featTaken(c,"Boon of Speed")||c.death?.dead||COND_INCAP.some(k=>condOn(c,k)))return "Escape Artist unavailable.";
  if(c.conds)delete c.conds.grappled;return "Disengage taken as a Bonus Action; Grappled ended.";
}
function boonIncreasedAbility(c,name,allowed){
  const b=(c.bonusFeats||[]).find(x=>x.n===name),p=Object.entries(c.asiPicks||{}).find(([lv,x])=>+lv<=c.level&&x?.feat===name)?.[1],ab=b?.a||allowed.find(a=>p?.[a]);
  return allowed.includes(ab)?ab:null;
}
function boonFortitudeHeal(c){
  if(edOf(c)!=="2024"||!featTaken(c,"Boon of Fortitude")||c.boonFortitudeUsed||c.death?.dead||darakhulHungerBlocked(c)||+c.hpCur>=+c.hp||!(c.mods.con>0))return "Fortitude healing unavailable.";
  const n=healSelf(c,c.mods.con);if(n>0)c.boonFortitudeUsed=true;return "Fortitude: "+n+" additional HP regained.";
}
function boonRecoveryChoices(c){
  const res=pcResources(c).find(x=>x.key==="boonVitality");
  const n=res?Math.max(0,Math.min(10,Math.floor(resLeft(c,res)))):0;
  return Array.from({length:n},(_,i)=>[String(i+1),"Spend "+(i+1)+"d10"]);
}
function wickedAwarenessChoices(c){
 if(!legacyBackgroundIs(c,"tdcs_recovered-cultist")||c.death?.dead||COND_INCAP.some(k=>condOn(c,k)))return [];
 return [...Object.keys(c.mods||{}).filter(a=>["str","dex","con","int","wis","cha"].includes(a)).map(a=>["ability:"+a,AB_FULL[a]+" check"]),...(c.skills||[]).map(s=>["skill:"+s.s,s.s+" check"])];
}
function wickedAwarenessUse(c,key){
 if(!wickedAwarenessChoices(c).some(([id])=>id===key))return "Check unavailable.";
 const [kind,name]=key.split(":"),s=kind==="skill"?c.skills.find(x=>x.s===name):null,ab=s?.ab||name;
 const result=rollD20(c,"Wicked Awareness · "+(s?s.s:AB_FULL[ab]),s?s.v:c.mods[ab],"check",ab,{skill:s?.s,bgContext:"wickedAwareness"});
 return result.fail?"Check automatically fails.":"Check total "+result.total+". Confirm the result with the GM.";
}
function aberrantHitDie(c){
 const dice=[...new Set((c.hdList||[c.hd]).map(Number))],hd=pcResources(c).find(r=>r.key==="hd");
 return dice.length===1&&[6,8,10,12].includes(dice[0])&&hd&&resLeft(c,hd)>0?{sides:dice[0],left:resLeft(c,hd)}:null;
}
function aberrantFortitudeChoices(c){return revisedAberrantMark(c)?[["4","Confirm failed CON save; add 1d4"],...(greaterAberrantMark(c)?[["6","Confirm failed CON save; add 1d6"]]:[])]:[];}
function aberrantSurgeChoices(c){return revisedAberrantMark(c)&&c.aberrantSurgeReady&&c.aberrantSurgeReady===aberrantSpellChoice(c,1)&&aberrantHitDie(c)?[["target","Confirm another creature within 30 ft"],["self","Confirm no other creature within 30 ft"]]:[];}
function aberrantInspirationChoices(c){
 const hd=aberrantHitDie(c);return greaterAberrantMark(c)&&c.aberrantInspirationReady&&hd?Array.from({length:Math.min(2,hd.left)},(_,i)=>[String(i+1),"Confirm another creature within 30 ft; spend "+(i+1)+" Hit Dice"]):[];
}
function aberrantSurgeUse(c,choice,roller=n=>rollDice("1d"+n).total){
 if(!aberrantSurgeChoices(c).some(([id])=>id===choice))return "Aberrant Surge unavailable.";
 const hd=aberrantHitDie(c),n=roller(hd.sides);
 if(!Number.isInteger(n)||n<1||n>hd.sides)return "Invalid Hit Die roll.";
 c.used||={};c.used.hd=(+c.used.hd||0)+1;delete c.aberrantSurgeReady;
 if(n%2===0){giveTemp(c,n);return "Aberrant Surge: "+n+" temporary HP offered; higher existing temporary HP retained.";}
 return "Aberrant Surge: "+n+" Force damage to "+(choice==="self"?"you (no other creature in range)":"the confirmed other creature")+". Apply damage manually.";
}
function aberrantInspirationUse(c,choice,roller=n=>rollDice("1d"+n).total){
 if(!aberrantInspirationChoices(c).some(([id])=>id===choice))return "Mark of Inspiration unavailable.";
 const hd=aberrantHitDie(c),count=+choice,dice=Array.from({length:count},()=>roller(hd.sides));
 if(dice.some(n=>!Number.isInteger(n)||n<1||n>hd.sides))return "Invalid Hit Die roll.";
 const n=dice.reduce((a,b)=>a+b,0),temp=Math.max(0,n+c.mods.con);
 c.used||={};c.used.hd=(+c.used.hd||0)+count;delete c.aberrantInspirationReady;giveTemp(c,temp);
 return "Mark of Inspiration: "+temp+" temporary HP offered; "+n+" Force damage to the confirmed creature. Apply damage manually.";
}
const ACT = {
 "Improved Handling":{kind:"instant",choices:[["move","Confirm mounted melee hit, target within 5 ft of mount, and mount's Reaction: move"],["attack","Confirm mounted melee hit, target within 5 ft of mount, and mount's Reaction: one attack"]],use:(c,ch)=>ch==="move"?"Mount spends its Reaction to move up to its Speed. Resolve manually.":"Mount spends its Reaction to take the Attack action for one attack. Resolve manually."},
 "Improved Hospitality":{kind:"instant",choices:[["confirm","Confirm you are casting Purify Food and Drink and choose the creatures within 30 ft"]],use:c=>{const ab=greaterHospitalityAbility(c);return "Each chosen creature: Exhaustion −1 and "+(c.prof+(ab?c.mods[ab]:0))+" temporary HP. Apply to each creature manually.";}},
 "Inspired Scribing":{kind:"instant",choices:[["confirm","Confirm you are casting Comprehend Languages and choose up to three willing creatures within 30 ft"]],use:()=>"The chosen creatures share the spell's benefits, and you can all speak telepathically within 1 mile, for its duration."},
 "Improved Warding":{kind:"instant",choices:[["confirm","Confirm an attack roll against you or a visible creature within 30 ft, and your Reaction is available"]],use:()=>"The attacker has Disadvantage on that attack roll."},
 "Subdue Animal":{kind:"instant",choices:[["confirm","Confirm Magic action and a visible Beast or Monstrosity within 30 ft"]],use:c=>"WIS save DC "+(8+c.mods.wis+c.prof)+". On failure, apply Frightened until the start of your next turn. Resolve target, save and duration manually."},
 "Aberrant Fortitude":{kind:"instant",choices:aberrantFortitudeChoices,use:(c,ch)=>"Add "+rollDice("1d"+ch).total+" to the confirmed failed Constitution save. Reassess success manually."},
 "Aberrant Surge":{kind:"instant",choices:aberrantSurgeChoices,use:(c,ch)=>aberrantSurgeUse(c,ch)},
 "Mark of Inspiration":{kind:"instant",choices:aberrantInspirationChoices,use:(c,ch)=>aberrantInspirationUse(c,ch)},
 "Wicked Awareness":{kind:"instant",choices:wickedAwarenessChoices,use:wickedAwarenessUse},
 "Fortune's Grace":{kind:"instant",choices:[["confirm","Confirm qualifying legacy Lucky use"]],use:()=>"One Luck point spent. Roll the additional d20 and resolve the die choice under the 2014 Lucky rules."},
  "Improve Fate":{kind:"instant",choices:[["plus","Confirm completed test; add 2d4"],["minus","Confirm completed test; subtract 2d4"]],use:(c,ch)=>"Improve Fate: "+(ch==="minus"?"−":"+")+rollDice("2d4").total+" to the confirmed roll; reassess outcome manually."},
  "Last Stand":{kind:"instant",choices:[["confirm","Confirm would drop to 0 HP; choose Last Stand before applying damage"]],use:c=>"Set HP to 1, then regain "+Math.floor(c.hp/2)+" HP (maximum "+c.hp+"). Apply manually before any zero-HP effects."},
  "Recover Vitality":{kind:"instant",choices:boonRecoveryChoices,cost:(c,ch)=>+ch,use:(c,ch)=>"Recover Vitality: regained "+healSelf(c,rollDice(ch+"d10").total)+" HP."},
  "Fortitude healing":{kind:"instant",choices:[["confirm","Confirm HP just regained and unused allowance"]],use:boonFortitudeHeal},
  "Reset Fortitude healing":{kind:"instant",choices:[["confirm","Confirm own next turn"]],use:c=>{delete c.boonFortitudeUsed;return "Fortitude healing ready.";}},
  "Energy Redirection":{kind:"instant",choices:c=>boonEnergyTypes(c).map(t=>[t,"Confirm "+t+" damage, visible target and reaction"]),use:(c,t)=>"DEX save DC "+(8+c.mods.con+c.prof)+"; on failure "+Math.max(0,rollDice("2d12").total+c.mods.con)+" "+t+" damage. Apply to confirmed target manually."},
  "Overwhelming Strike":{kind:"instant",choices:[["confirm","Confirm natural 20 and attack damage type"]],use:c=>{const ab=boonIncreasedAbility(c,"Boon of Irresistible Offense",["str","dex"]);return ab?"Add "+c.scores[ab]+" damage of the attack's type; not doubled.":"Verify the feat's original STR/DEX increase first.";}},
  "Merge with Shadows":{kind:"instant",choices:[["confirm","Confirm dim light or darkness and available Bonus Action"]],use:()=>"Invisible until immediately after your next action, Bonus Action or Reaction. Track expiration manually."},
  "Interception":{kind:"instant",choices:[["confirm","Confirm hit on another creature within 5 ft and available reaction"]],use:c=>"Reduce the confirmed damage by "+(rollDice("1d10").total+c.prof)+" (minimum zero). Apply to the target manually."},
  "Protection":{kind:"instant",choices:[["confirm","Confirm shield, eligible target and reaction"]],use:c=>edOf(c)==="2024"?"Impose disadvantage on the triggering attack and subsequent attacks against that target until your next turn while within 5 ft.":"Impose disadvantage on the triggering attack."},
  "Grappled creature damage":{kind:"instant",choices:[["confirm","Confirm start of your turn and creature grappled by you"]],use:()=>rollDice("1d4").total+" bludgeoning damage. Apply to the selected creature manually."},
  "Peerless Aim":{kind:"instant",choices:[["confirm","Confirm missed attack and unused allowance"]],use:peerlessAimUse},
  "Reset Peerless Aim":{kind:"instant",choices:[["confirm","Confirm start of own next turn"]],use:c=>{delete c.boonPeerlessUsed;return "Peerless Aim ready.";}},
  "Blink Steps":{kind:"instant",choices:[["confirm","Confirm Attack or Magic action and visible empty destination"]],use:()=>"Teleport up to 30 feet immediately after that action; update position manually."},
  "Escape Artist":{kind:"instant",choices:[["confirm","Confirm available Bonus Action"]],use:escapeArtistUse},
  "Change Weapon Master mastery":{kind:"instant",choices:c=>weaponMasterOptions(c).filter(([n])=>n!==weaponMasterSelected(c)),use:weaponMasterChange},
  "Impersonation Check":{kind:"instant",choices:[["Deception","Confirm impersonation: Deception"],["Performance","Confirm impersonation: Performance"]],use:(c,ch)=>contextualFeatCheck(c,"Actor",ch)},
  "Mimicry":{kind:"instant",choices:[["confirm","Confirm imitation and listener"]],use:c=>"Listener Wisdom (Insight) check DC "+(8+c.mods.cha+c.prof)+". Resolve at the table."},
  "Fog of War":{kind:"instant",choices:[["Stealth","Confirm Hide action during combat"]],use:(c,ch)=>contextualFeatCheck(c,"Skulker",ch)},
  "Brew Poison":{kind:"instant",choices:[["confirm","Confirm one hour and spend 50 gp materials"]],use:poisonerBrew},
  "Apply Poison Dose":{kind:"instant",choices:c=>generalFeatHeldWeapons(c).filter(a=>!poisonerCoatings(c).includes(a.iid)).map(a=>[a.iid,a.weaponName]),use:poisonerApply},
  "Resolve Poison Dose":{kind:"instant",choices:c=>poisonerCoatings(c).map(id=>[id,"Confirm damage by "+c.inv.find(i=>i.id===id).n]),use:(c,id)=>poisonerResolve(c,id)},
  "Expire Poison Dose":{kind:"instant",choices:c=>poisonerCoatings(c).map(id=>[id,"Confirm expiry: "+c.inv.find(i=>i.id===id).n]),use:(c,id)=>poisonerResolve(c,id,true)},
  "Mounted Strike":{kind:"instant",choices:[["confirm","Confirm mounted and target eligibility"]],use:()=>"Select Advantage for the next qualifying attack only. Do not use it on an unrelated target."},
  "Leap Aside / Veer":{kind:"instant",choices:[["save","Confirm qualifying mount DEX save and both able"],["hit","Confirm hit on mount and rider able"]],use:(c,ch)=>ch==="save"?"Mount takes no damage on success, half on failure.":"Apply the confirmed hit to the rider instead; do not apply it to the mount."},
  "Guarded Mind":{kind:"instant",choices:[["int","Confirm failed INT save"],["wis","Confirm failed WIS save"],["cha","Confirm failed CHA save"]],use:(c,ch)=>"Guarded Mind: confirmed "+ch.toUpperCase()+" save succeeds instead. Use restored on short or long rest."},
  "Replenishing Meal":{kind:"instant",choices:[["confirm","Confirm ingredients, utensils and eligible diners"]],use:c=>"Prepare a meal for up to "+(4+c.prof)+" creatures; each eligible diner selects the meal in their short-rest dialog after spending a Hit Die to heal."},
  "Make Bolstering Treats":{kind:"instant",choices:c=>[["hour","Confirm one hour of work, ingredients and utensils"],...(c.chefTreatRestReady?[["rest","Confirm long rest finished, ingredients and utensils"]]:[])],use:chefTreatMake},
  "Use Bolstering Treat":{kind:"instant",choices:c=>chefTreatBatches(c).flatMap((b,i)=>[["self|"+b.id,"Batch "+(i+1)+" ("+b.count+"): eat one (confirm not expired)"],["transfer|"+b.id,"Batch "+(i+1)+": transfer one (confirm not expired)"]]),use:(c,ch)=>{const [mode,id]=ch.split("|");return chefTreatUse(c,id,mode);}},
  "Expire Bolstering Treats":{kind:"instant",choices:c=>chefTreatBatches(c).map((b,i)=>[b.id,"Expire batch "+(i+1)+" ("+b.count+" remaining)"]),use:(c,ch)=>chefTreatUse(c,ch,"expire")},
  "Bolstering Performance":{kind:"instant",choices:[["self","Confirm eligible audience including yourself"],["others","Confirm eligible audience excluding yourself"]],use:inspiringLeaderUse},
  "Speedy Recovery":{kind:"instant",choices:[["confirm","Confirm available Bonus Action and spend one Hit Die"]],use:c=>durableRecoveryUse(c)},
  "Quick Study":{kind:"instant",choices:c=>quickSkillFeatChoices(c,"Keen Mind"),use:(c,ch)=>quickSkillFeatUse(c,"Keen Mind",ch)},
  "Quick Search":{kind:"instant",choices:c=>quickSkillFeatChoices(c,"Observant"),use:(c,ch)=>quickSkillFeatUse(c,"Observant",ch)},
  "Crusher Push":{kind:"instant",choices:[["confirm","Confirm bludgeoning hit, eligible size and empty space"]],use:c=>generalHitFeatUse(c,"Crusher Push")},
  "Hamstring":{kind:"instant",choices:[["confirm","Confirm slashing hit and unused allowance"]],use:c=>generalHitFeatUse(c,"Hamstring")},
  "Charge Push":{kind:"instant",choices:[["confirm","Confirm straight movement, melee hit and eligible size"]],use:c=>generalHitFeatUse(c,"Charge Push")},
  "Punch and Grab":{kind:"instant",choices:[["confirm","Confirm Attack-action Unarmed Strike hit on your turn"]],use:c=>generalHitFeatUse(c,"Punch and Grab")},
  "Crusher Critical":{kind:"instant",choices:[["confirm","Confirm bludgeoning critical hit"]],use:()=> "All attacks against the target have advantage until your next turn begins. Record duration at the table."},
  "Slasher Critical":{kind:"instant",choices:[["confirm","Confirm slashing critical hit"]],use:()=> "Target attack rolls have disadvantage until your next turn begins. Record duration at the table."},
  "Improved Dash":{kind:"instant",choices:[["confirm","Confirm Dash action"]],use:c=>"Gain 10 ft Speed for this Dash action only (walking Speed for the action: "+(Math.max(0,+c.speed||0)+10)+" ft)."},
  "Grappler Advantage / Movement":{kind:"instant",choices:[["attack","Confirm attack against creature grappled by you"],["move","Confirm grappled creature is your size or smaller"]],use:(c,ch)=>ch==="attack"?"Choose Advantage for the next attack against that creature only; do not apply it to other targets.":"Move that creature with no extra movement cost."},
  "Reset hit feats":{kind:"instant",choices:[["confirm","Confirm new creature's turn"]],use:c=>{delete c.crusherPushUsed;delete c.slasherSlowUsed;delete c.piercerUsed;return "Crusher, Slasher and Piercer ready for the new turn.";}},
  "Reset own-turn feats":{kind:"instant",choices:[["confirm","Confirm start of your own next turn"]],use:c=>{delete c.chargerUsed;delete c.grapplerUsed;return "Charger and Grappler ready for your turn.";}},
  "Heavy Armor Master reduction":{kind:"instant",dialog:heavyArmorMasterDialog},
  "Reactive Spell":{kind:"instant",choices:[["confirm","Confirm provoking creature and available reaction"]],use:()=> "Choose a one-action spell from your Spells tab targeting only the provoking creature. Spend its normal resources; confirm target and reaction at the table."},
  "Hew":{kind:"instant",choices:c=>generalFeatWeaponChoices(c,"Great Weapon Master"),use:(c,ch)=>generalFeatWeaponRoll(c,"Great Weapon Master",ch)},
  "Reactive Strike":{kind:"instant",choices:c=>generalFeatWeaponChoices(c,"Polearm Master"),use:(c,ch)=>generalFeatWeaponRoll(c,"Polearm Master",ch)},
  "Guardian / Halt":{kind:"instant",choices:[["guardian","Confirm Guardian trigger within 5 ft"],["halt","Confirm Opportunity Attack hit"]],use:(c,ch)=>ch==="guardian"?"Make an Opportunity Attack against the triggering creature; use the weapon attack on your sheet.":"Target Speed is 0 until the current turn ends; record on the target or adjudicate at the table."},
  "Parry":{kind:"instant",choices:[["confirm","Confirm melee hit and available reaction"]],use:c=>{const ac=defensiveDuelistAC(c);return ac===null?"Parry unavailable.":"Parry: melee-only AC "+ac+" until your next turn starts. Recheck the triggering attack. Base AC unchanged.";}},
  "Shield Bash":{kind:"instant",choices:[["push","Confirm hit; push on failed save"],["prone","Confirm hit; Prone on failed save"]],use:shieldBashUse},
  "Reset Shield Bash":{kind:"instant",choices:[["confirm","Confirm start of your next turn"]],use:c=>{delete c.shieldBashUsed;return "Shield Bash ready.";}},
  "Interpose Shield":{kind:"instant",choices:[["confirm","Confirm successful half-damage DEX save and reaction"]],use:c=>generalFeatShieldHeld(c)?"Interpose Shield: take no damage from the qualifying effect; resolve before applying damage.":"Shield no longer held."},
  "Lucky (feat)":{kind:"instant",noCost:true,choices:c=>edOf(c)==="2024"?[["arm","Arm next D20 Test"],["cancel","Cancel armed roll"],["incoming","Confirm incoming attack; impose disadvantage"]]:[["manual","Record one legacy use"]],use:(c,ch)=>{
    if(ch==="cancel"){delete c.luckyNext;return "Lucky not armed.";}
    if(ch==="arm"){const r=revisedLuckyResource(c);if(!r||!resLeft(c,r))return "No Luck Points remain.";c.luckyNext=true;return "Lucky armed for your next D20 Test; no point spent yet.";}
    if(ch==="incoming"){if(!revisedLuckySpend(c))return "No Luck Points remain.";return "One Luck Point spent. Resolve the incoming attack with disadvantage at the table.";}
    const r=pcResources(c).find(x=>x.key==="luckfeat");if(edOf(c)!=="2014"||!r||!resLeft(c,r))return "No Luck Points remain.";
    c.used||={};c.used[r.key]=(+c.used[r.key]||0)+1;return "Legacy Lucky: one point spent. Resolve the extra d20 and die choice at the table.";
  }},
  "Initiative Swap":{kind:"instant",choices:[["confirm","Confirm willing ally, same combat, neither incapacitated"]],use:c=>{if(!c.alertSwapReady||edOf(c)!=="2024"||!featTaken(c,"Alert")||COND_INCAP.some(k=>condOn(c,k)))return "Initiative Swap unavailable.";delete c.alertSwapReady;return "Initiative Swap confirmed. Exchange the two initiative totals in the encounter tracker now."}},
  "Reset Savage Attacker":{kind:"instant",choices:[["confirm","Confirm a new creature's turn"]],use:c=>{delete c.savageAttackerUsed;return "Savage Attacker ready for the new turn."}},
  "Encouraging Song":{kind:"instant",choices:musicianSongChoices,use:(c,ch)=>musicianSongUse(c,ch)},
  "Fast Crafting":{kind:"instant",choices:crafterFastChoices,use:(c,ch)=>crafterFastUse(c,ch)},
  "Battle Medic":{kind:"instant",choices:battleMedicChoices,use:(c,ch)=>battleMedicUse(c,ch)},
  "Bouncy":{kind:"instant",dialog:c=>wowDamageDialog(c,"fall")},

  "Quaking Palm":{kind:"instant",choices:[["hit","Confirm melee hit on your turn"]],use:()=>"Your movement does not provoke opportunity attacks from that creature until this turn ends."},
  "Goring Rush":{kind:"instant",choices:[["dash","Confirm Dash and 20 ft movement on your turn"]],use:()=>"Make one Unarmed Strike as a bonus action; use the Attacks panel."},
  "Hammering Horns":{kind:"instant",choices:[["hit","Confirm melee Attack-action hit within 5 ft"]],use:c=>"Resolve Shove (DC "+(8+c.prof+c.mods.str)+"); push up to 10 feet or use the normal prone option."},
  "War Stomp":{kind:"instant",choices:[["grounded","Confirm eligible Attack action, grounded and not prone"]],use:c=>"Chosen creatures within 5 ft: Constitution save DC "+wowTaurenDC(c)+" or Stunned until end of your turn."},
  "Highmountain Charge":{kind:"instant",choices:[["charge","Confirm action and movement path"]],use:c=>"Move up to your Speed through creatures without opportunity attacks. Eligible creatures save Strength DC "+wowTaurenDC(c)+" or take "+Math.max(0,c.prof+c.mods.str)+" bludgeoning and fall Prone."},
  "Darkspear Dash":{kind:"instant",choices:[["dash","Confirm Dash action"]],use:()=>"Ignore extra movement cost from ice, rubble, snow and undergrowth until the end of this turn."},
  "Resolve Zandalari Inspiration":{kind:"instant",choices:[["end","Confirm end of turn"]],use:c=>{delete c.wowZandalariPending;c.heroicInspiration=true;return "Heroic Inspiration gained (if already held, adjudicate the extra inspiration at the table)."}},
  "Record external first damage":{kind:"instant",dialog:c=>wowDamageDialog(c,"nose")},
  "Record Vulpera initiative":{kind:"instant",choices:[["roll","Confirm a new initiative roll"]],use:c=>{wowInitiative(c);return "Nose for Trouble ready for the first incoming damage."}},
  "Use Instinctual Shift":{kind:"instant",choices:[["confirm","Confirm initiative-triggered transformation"]],use:c=>actRun(c,"Darkflight")},
  "Darkflight movement":{kind:"instant",choices:[["end","Confirm eligible nearby creature ended its turn"]],use:()=>"Move up to 10 feet without provoking opportunity attacks; confirm movement and reaction at the table."},
  "Darkflight":{kind:"toggle",start:c=>{delete c.wowShiftInitiative;giveTemp(c,2*c.prof);return startSpeciesForm(c,"Darkflight")+" Temporary HP offered: "+2*c.prof+"."},fx:c=>speciesFormActive(c,"Darkflight")?{speed:[10,"Darkflight"],res:["necrotic"],notes:["Darkflight: reactive movement available."]}:{}},

  "Nimble Escape":{kind:"instant",choices:[["hide","Hide"],["disengage","Disengage"]],use:(c,ch)=>ch==="hide"?"Resolve the Hide action and Stealth check as a bonus action.":"Disengage as a bonus action; adjudicate movement this turn."},
  "Fury of the Small":{kind:"instant",choices:[["confirm","Confirm damaging a larger creature"]],use:c=>{c.wowFuryTurn=true;return "Add "+c.prof+" damage of the triggering type."}},
  "Reset Fury turn":{kind:"instant",choices:[["confirm","Confirm new turn"]],use:c=>{delete c.wowFuryTurn;return "Fury of the Small turn restriction reset."}},
  "Built for Success":{kind:"instant",choices:[["confirm","Confirm D20 Test before outcome"]],use:c=>{const n=rollDice("1d4").total;rollLog(c,{label:"Built for Success",total:n,note:"Add to the triggering D20 Test."});return "Add "+n+" to the triggering test."}},
  "Emergency Fail-Safe":{kind:"instant",choices:[["confirm","Confirm newly Bloodied and reaction"]],use:c=>{c.used.hd=(+c.used.hd||0)+1;const n=Math.max(1,rollDice("1d"+c.hd).total+c.mods.con);return "Emergency Fail-Safe: healed "+healSelf(c,n)+" HP."}},

  [REVISED_SHIFT]:{kind:"toggle",start:revisedShift,fx:revisedShiftEffects},
  "Azerite Surge":{kind:"instant",choices:[["confirm","Confirm replacing one attack on your turn"]],use:c=>{
    const heal=rollDice(azeriteDice(c)).total,damage=rollDice(azeriteDice(c)).total,dc=8+c.prof+c.mods.con;
    rollLog(c,{label:"Azerite Surge",total:damage,note:"Radiant damage; healing "+heal+"; DEX DC "+dc});
    return "15-foot cone: chosen creatures each regain "+heal+" HP. Other creatures make DEX DC "+dc+" saves, taking "+damage+" radiant damage on failure or "+Math.floor(damage/2)+" on success, before defenses. Resolve targets manually.";
  }},
  "Touch of the Grave":{kind:"instant",choices:[["damage","Confirm damage dealt to a creature"]],use:c=>{
    const n=rollDice(c.prof+"d4").total;c.wowGravePending=n;rollLog(c,{label:"Touch of the Grave",total:n,note:"Extra necrotic damage before defenses"});return "Extra necrotic damage "+n+". Resolve defenses, then use Resolve Touch of the Grave.";
  }},
  "Resolve Touch of the Grave":{kind:"instant",choices:c=>Array.from({length:(c.wowGravePending||0)+1},(_,i)=>[String(i),i+" actual necrotic damage"]),use:(c,ch)=>"Touch of the Grave: restored "+resolveGraveHealing(c,Number(ch))+" HP."},
  "Visage":{kind:"instant",choices:c=>dracthyrNatural(c)?[["visage","Assume humanoid visage"]]:[["natural","Return to natural form"]],use:(c,ch)=>{
    if(ch==="visage")c.wowVisage=true;else delete c.wowVisage;
    syncSpeciesForm(c);return dracthyrNatural(c)?"Natural form restored.":"Humanoid visage assumed; wing-based abilities are unavailable.";
  }},
  "Gliding Wings":{kind:"instant",dialog:c=>dracthyrGlideDialog(c)},
  "Natural Weaponry":{kind:"instant",choices:[["shove","Confirm target in reach and bonus action"]],use:c=>"Use Shove: target chooses Strength or Dexterity saving throw (DC "+(8+c.prof+c.mods.str)+"). On failure, push 5 feet or knock Prone if eligible by size. Resolve at the table."},
  "Shape Self":{kind:"instant",choices:c=>lorwynShape(c)==="beast"?[["humanoid","Assume two-legged humanoid shape"]]:[["beast","Assume four-legged beast shape"]],use:(c,ch)=>{
    c.lflShape=ch;return ch==="beast"?"Beast shape assumed. Confirm armor and clothing fit; other statistics remain unchanged.":"Humanoid shape assumed. Your identity remains recognizable.";
  }},
  "Shape-Shifter":{kind:"instant",choices:[["Small","Assume Small appearance"],["Medium","Assume Medium appearance"],["original","Restore original appearance"]],use:(c,ch)=>{
    if(ch==="original")delete c.efotaShape;else c.efotaShape=ch;
    return ch==="original"?"Original appearance restored.":"Transformed: "+ch+" size and advantage on Charisma checks.";
  }},
  "Select dream skill":{kind:"instant",choices:c=>(c.skills||[]).filter(s=>!s.p).map(s=>[s.s,s.s]),use:(c,ch)=>{
    c.efotaDreamSkill=ch;delete c.efotaDreamReady;pcRecompute(c);return ch+" proficiency until your next long rest.";
  }},
  "Choose Skill Versatility":{kind:"instant",choices:khoravarVersatilityOptions,use:(c,ch)=>{
    if(!ch)return "No proficiency selected.";
    c.efotaVersatility=ch;delete c.efotaVersatilitySwap;pcRecompute(c);
    return "Skill Versatility: "+ch.replace(/^tool:/,"")+" proficiency.";
  }},
  "Lethargy Resilience":{kind:"instant",choices:[["failed","Confirm a failed save against unconsciousness"]],use:c=>{
    c.efotaLethargyRests=rollDice("1d4").total;
    return "Treat the confirmed save as successful. Recover after "+c.efotaLethargyRests+" long rest(s).";
  }},

  "Empower Vampiric Bite":{kind:"instant",dialog:c=>rthwBiteDialog(c)},
  "Expire Vampiric Bite bonus":{kind:"instant",choices:[["expire","Confirm one minute elapsed"]],use:c=>{delete c.rthwBiteBonus;return "Vampiric Bite bonus expired.";}},
  "Create Eerie Token":{kind:"instant",choices:[["create","Confirm creation using a bonus action"]],use:c=>{c.rthwEerieToken={viewing:false};return "Eerie Token created.";}},
  "Distant Message":{kind:"instant",choices:[["confirm","Confirm token carrier within 10 miles and message of at most 25 words"]],use:()=> "Deliver the confirmed telepathic message at the table. The token remains active."},
  "Remote Viewing":{kind:"instant",choices:[["confirm","Confirm token within 10 miles"]],use:c=>{c.rthwEerieToken.viewing=true;return "Remote viewing started. Confirm game time; end after one minute, voluntarily, or when incapacitated. Your normal senses remain available.";}},
  "End Remote Viewing":{kind:"instant",choices:[["end","Confirm voluntary termination or one minute elapsed"]],use:c=>{delete c.rthwEerieToken;return "Remote viewing ended; the token is destroyed.";}},
  "Record token destroyed":{kind:"instant",choices:[["destroyed","Confirm token destruction"]],use:c=>{delete c.rthwEerieToken;return "Token destroyed. Creation recharges on a long rest.";}},
  "Feral Pounce":{kind:"instant",choices:[["hit","Confirm qualifying Attack-action unarmed strike hit"]],use:c=>{c.rthwPounceTurn=true;return "Apply the strike damage and resolve a Shove. Feral Pounce is used for this turn.";}},
  "Begin next Feral Pounce turn":{kind:"instant",choices:[["next","Confirm your next turn"]],use:c=>{delete c.rthwPounceTurn;return "Feral Pounce is available again.";}},
  "Howl":{kind:"instant",choices:[["confirm","Confirm bonus action and chosen creatures within 15 ft"]],use:c=>{const dc=8+c.mods.con+c.prof;return "Wisdom save DC "+dc+". On failure, disadvantage on attacks and saves until the start of your next turn. Resolve each chosen creature separately.";}},
  "Recall a Past Life":{kind:"instant",choices:[["failed","Confirm a failed ability check"]],use:c=>{const bonus=rollDice("1d6").total;rollLog(c,{label:"Knowledge from a Past Life",total:bonus,note:"Add to the failed ability check; confirm the new outcome."});return "Add "+bonus+" to the failed ability check. Confirm whether it now succeeds.";}},
  "Adaptable Camouflage":{kind:"instant",choices:[["adapt","Confirm one minute in suitable natural vegetation or fungi"]],use:c=>{c.tomeCamouflage=true;return "Camouflage active for 24 game hours in the matching environment. Confirm environment when rolling Stealth."}},
  "End Adaptable Camouflage":{kind:"instant",use:c=>{delete c.tomeCamouflage;return "Adaptable Camouflage ended."}},
  "Integrate weapon":{kind:"instant",choices:gearIntegrationChoices,use:gearIntegrate},
  "Remove integrated weapon":{kind:"instant",choices:c=>Object.keys(gearIntegratedArms(c)).map(arm=>[arm,arm+" arm"]),use:gearRemoveIntegration},
  "Conceal integrated weapon":{kind:"instant",choices:[["confirm","Confirm concealment of an integrated weapon"]],use:c=>{
    const skill=c.skills.find(s=>s.s==="Sleight of Hand"),r=rollD20(c,"Conceal integrated weapon",skill?.v??c.mods.dex,"check","dex",{skill:"Sleight of Hand",speciesCheck:"integratedConceal",proficient:!!skill?.p});
    return r.fail?"Check automatically fails.":"Sleight of Hand: "+r.total+".";
  }},
  "Inspired Ingenuity":{kind:"instant",choices:()=>Array.from({length:9},(_,i)=>[String(i+1),"Confirm original d20: "+(i+1)]),use:(c,ch)=>{
    const increase=10-Number(ch);return "Treat the confirmed d20 as 10: increase that ability check total by "+increase+". Other modifiers remain unchanged.";
  }},
  "Adaptable Acumen tool check":{kind:"instant",choices:()=>AB.map(ab=>[ab,AB_FULL[ab]]),use:(c,ab)=>{
    const tool=gearAcumenExpertise(c).slice(5),result=rollD20(c,tool+" ("+AB_FULL[ab]+")",c.mods[ab]+2*c.prof,"check",ab,{proficient:true,markTool:tool});
    return result.fail?"Check automatically fails.":tool+" check: "+result.total+".";
  }},
  "Quick Fix":{kind:"instant",use:c=>{
    const gained=giveTemp(c,c.prof);
    return gained?"Gain "+c.prof+" temporary HP.":"Keep your existing "+c.hpTemp+" temporary HP.";
  }},
  "Record Hunger for Flesh":{kind:"instant",choices:[["fed","Confirm daily meal (at least 1 lb raw meat)"],["missed","Confirm 24 hours without required meal"],["feast","Confirm recovery meal (10 lb over at least one hour)"]],use:darakhulHungerRecord},
  "Record Calculating Insanity":{kind:"instant",choices:[["cast","Confirm casting legacy True Strike"]],use:()=>"Legacy True Strike cast recorded. Resolve its concentration and advantage using the original spell rules."},
  "Ill Fortune":{kind:"instant",choices:[["reroll","Confirm attacker rolled a natural 20"],["miss","Confirm the required reroll missed"]],use:(c,ch)=>ch==="miss"?{title:"Ill Fortune",kind:"damage",amount:Math.max(2,2*c.mods.con),msg:"Necrotic damage to the attacker after the confirmed missed reroll."}:"The attacker rerolls its attack and must use the new result. Resolve the reroll with the original attack modifiers; if it misses, record Ill Fortune damage."},
  "Clutch Aide":{kind:"instant",choices:[["help","Confirm a legal Help action"]],use:()=>"Help as a bonus action; resolve its target and benefit using the applicable edition."},
  "Corrupted Bite":{kind:"instant",choices:[["attack","Make bonus-action bite attack"]],use:c=>tomeBiteAttack(c,"Corrupted Bite")+" On a hit, add "+totalLv(c)+" necrotic damage."},
  "Regenerative Bite":{kind:"instant",choices:[["attack","Confirm eligible living target"]],use:c=>tomeBiteAttack(c,"Regenerative Bite")+" On a hit, heal half the actual damage dealt (rounded down, minimum 1). Record healing on the sheet."},
  "Sudden Bite and Flight":{kind:"instant",choices:[["attack","Confirm surprised target during first combat round"]],use:c=>tomeBiteAttack(c,"Sudden Bite and Flight")+" On a hit you may immediately Dodge as a reaction."},

  "Poison Bite (Darakhul)":{kind:"instant",choices:[["hit","Confirm bite hit"],["critical","Confirm critical bite hit"]],use:(c,ch)=>roll("Poison Bite",((totalLv(c)>=11?3:1)*(ch==="critical"?2:1))+"d6","damage","Poison damage added to the confirmed bite.")},
  "Devious Bite":{kind:"instant",choices:[["hit","Confirm bite hit with advantage"],["critical","Confirm critical bite hit with advantage"]],use:(c,ch)=>roll("Devious Bite",ch==="critical"?"2d4":"1d4","damage","Additional piercing damage.")},
  "Magical Hunger":{kind:"instant",choices:[["spell","Confirm visible caster within 30 ft"]],use:c=>{
    const amount=Math.max(1,c.mods.con),gained=giveTemp(c,amount);
    return gained?"Gain "+amount+" temporary HP; the triggering spell is unchanged.":"Keep your existing "+c.hpTemp+" temporary HP; the triggering spell is unchanged.";
  }},
  "Necrotic Rebuke":{kind:"instant",choices:[["hit","Confirm weapon hit against you"]],use:c=>({title:"Necrotic Rebuke",kind:"damage",amount:Math.max(1,c.mods.cha),msg:"Necrotic damage. Apply disadvantage to the attacker until the end of its next turn; confirm expiration with the DM."})},

  "Acid Spores (Mushroomfolk)":{kind:"instant",choices:[["hit","Confirm melee weapon hit from within 5 ft"]],use:c=>({title:"Acid Spores",kind:"damage",amount:Math.ceil(totalLv(c)/2),msg:"Acid Spores: "+Math.ceil(totalLv(c)/2)+" acid damage to the confirmed attacker."})},

  "Charge (Tome of Heroes)":{kind:"instant",choices:[["hit","Confirm eligible horn hit"],["critical","Confirm eligible critical horn hit"]],use:(c,ch)=>{
    c.tomeChargeTurn=true;return roll("Charge",ch==="critical"?"2d6":"1d6","damage","Piercing. Optional bonus action push up to "+(totalLv(c)>=11?10:5)+" ft; confirm movement with the DM.");
  }},
  "Begin next Charge turn":{kind:"instant",choices:[["next","Confirm a new turn"]],use:c=>{delete c.tomeChargeTurn;return "Charge may be used on this turn.";}},
  "Spines (Erina)":{kind:"instant",choices:[["grapple","Confirm current grapple and start of your turn"]],use:()=>roll("Spines","1d4","damage","Piercing to the confirmed grappling or grappled creature.")},
  "Carrier of Rot":{kind:"instant",choices:[["target","Confirm one visible creature within 10 ft"]],use:c=>{
    const dice=(1+(totalLv(c)>=6)+(totalLv(c)>=11)+(totalLv(c)>=16))+"d4",dc=8+c.prof+c.mods.con;
    return area("Carrier of Rot",dice,"con",dc,"necrotic","Failed save also causes rot for 1 minute; use the ongoing damage action until removed by magical healing or a successful Medicine check (action, DC "+dc+", self or within 5 ft). Confirm remaining duration and target state with the DM.",{singleTarget:true,chooseTargets:true});
  }},
  "Carrier of Rot ongoing damage":{kind:"instant",choices:[["rot","Confirm end of affected creature's turn and active rot"]],use:c=>roll("Carrier of Rot ongoing damage",(1+(totalLv(c)>=6)+(totalLv(c)>=11)+(totalLv(c)>=16))+"d4","damage","Necrotic; only if the confirmed rot remains active.")},

 "Rune Carver inscriptions":{kind:"instant",choices:runeKnightInscriptions,use:(c,choice)=>{
   const [name,item]=JSON.parse(choice);
   c.runeKnightInscriptions={...c.runeKnightInscriptions,[name]:item};
   return `${name} Rune inscribed until the next long rest.`;
 }},
 "Giant's Might":{kind:"instant",choices:c=>[["large","Confirm growing to Large"],
   ...(runeKnightLevel(c)>=18?[["huge","Confirm growing to Huge"]]:[]),["same","Keep your size (space or already large enough)"]],use:(c,size)=>{
   runeKnightStart(c,"might",1,{size,used:!!runeKnightEffect(c,"might")?.used});
   return "Giant’s Might active for 1 minute.";
 }},
 "Giant’s Might damage":{kind:"instant",choices:[["hit","Confirm hit on your turn"],["critical","Confirm critical hit on your turn"]],use:(c,choice)=>runeKnightDamage(c,choice==="critical")},
 "Begin Giant’s Might turn":{kind:"instant",choices:[["next","Confirm start of your turn"]],use:c=>{
   const might=runeKnightEffect(c,"might");
   if(might)might.used=false;
   return "Giant’s Might damage is available on the new turn.";
 }},
 "End Giant’s Might":{kind:"instant",use:c=>{delete c.runeKnightEffects.might;return "Giant’s Might ended.";}},
 "Runic Shield":{kind:"instant",choices:[["hit","Confirm a hit on another eligible creature"]],use:c=>{
   const die=d20();
   rollLog(c,{label:"Runic Shield reroll",d:[die],keep:die,total:die,note:"The attacker uses this d20 with its original attack modifier."});
   return `Runic Shield reroll ${die}. Apply the original attack modifier.`;
 }},
 "Great Stature":{kind:"instant",choices:c=>c.runeKnightGrowth?[]:[["grow","Roll once for permanent height gain"]],use:c=>{
   c.runeKnightGrowth=rollDice("3d4").total;
   return `Great Stature adds ${c.runeKnightGrowth} inches to your height.`;
 }},
 ...Object.fromEntries(Object.entries(KNIGHT_RUNES).map(([name,rune])=>[`Invoke ${name} Rune`,{
   kind:"instant",choices:name==="Fire"?[["hit","Confirm weapon hit"],["critical","Confirm weapon critical hit"]]:[["invoke",rune.trigger||`Confirm ${name} Rune invocation`]],
   use:(c,choice)=>runeKnightInvoke(c,name,choice)
 }])),
 "Storm Rune foresight":{kind:"instant",choices:[["advantage","Advantage"],["disadvantage","Disadvantage"]],use:(c,choice)=>`Apply ${choice} to the qualifying d20 roll and expend your Reaction.`},
 "Symbiotic Entity":{kind:"toggle",choices:c=>[["take",`Use ${4*sporesLevel(c)} temporary HP from Symbiotic Entity`]],start:c=>{
   delete c.armorerFieldSuit;c.hpTemp=4*sporesLevel(c);return `Symbiotic Entity grants ${c.hpTemp} temporary HP.`;
 }},
 "Halo of Spores":{kind:"instant",use:c=>sporesDamage(c,"Halo of Spores","Confirm the visible creature’s movement or turn start within 10 feet and spend your Reaction.")},
 "Fungal Infestation":{kind:"instant",choices:fungalCorpseChoices,use:animateFungalZombie},
 "Spreading Spores":{kind:"toggle",start:()=>"Place a 10-foot cube within 30 feet for up to 1 minute."},
 "Spreading Spores damage":{kind:"instant",use:c=>sporesDamage(c,"Spreading Spores","Confirm the creature entered the cube or started its turn there, and has not taken this damage this turn.")},
 "Arcane Shot":{kind:"instant",choices:arcaneShotChoices,use:arcaneShotUse},
 "Begin Arcane Archer turn":{kind:"instant",choices:[["next","Confirm a new creature turn"]],use:c=>{delete c.arcaneShotUsedThisTurn;return "Arcane Shot turn limit reset.";}},
 "Curving Shot":{kind:"instant",choices:archerAttackChoices,use:(c,id)=>archerReroll(c,id,"Curving Shot")},
 "Unwavering Mark":{kind:"instant",choices:c=>c.death?.dead||COND_INCAP.some(key=>condOn(c,key))?[]:cavalierWeapons(c).map(a=>[a.iid,a.name]),use:(c,id)=>{
   const a=cavalierWeapons(c).find(x=>x.iid===id),extra=Math.floor(xgeFighterLevel(c,"Cavalier")/2);
   const outcome=rollD20(c,`Unwavering Mark · ${a.name}`,a.hit,"attack",a.ab,{tags:[...(a.tags||[]),"advantage (Unwavering Mark)"],crit:a.crit});
   ROLL.lastCrit=outcome.crit?a.name:"";
   if(outcome.fumble)return "Unwavering Mark misses.";
   return `Unwavering Mark attack ${outcome.total}${outcome.crit?" (critical)":""}. On a hit, roll ${a.name} damage and add ${extra} damage.`;
 }},
 "Warding Maneuver":{kind:"instant",choices:c=>cavalierWardingReady(c)?[["hit","Confirm eligible target just got hit"]]:[],use:()=>rollMsg("Warding Maneuver","1d8","Add the result to the target’s AC for this attack. If it still hits, the target has resistance to this attack’s damage.")},
 "Fighting Spirit":{kind:"toggle",choices:c=>c.death?.dead||COND_INCAP.some(key=>condOn(c,key))?[]:[["turn","Confirm bonus action on your turn"]],start:c=>{
   const level=xgeFighterLevel(c,"Samurai"),hp=level>=15?15:level>=10?10:5;
   const gained=giveTemp(c,hp);
   return gained?`Gain ${hp} temporary HP and advantage on weapon attacks until the current turn ends.`:`Keep your ${c.hpTemp} temporary HP and gain advantage on weapon attacks until the current turn ends.`;
 },fx:()=>({atk:[{f:"weapon",adv:"advantage (Fighting Spirit)"}]})},
 "Strength before Death":{kind:"instant",choices:c=>c.samuraiDeathTurn==="pending"&&samuraiDeathReady(c)?[["reaction","Confirm available reaction and nonfatal damage"]]:[],
   use:c=>{c.samuraiDeathTurn="active";return "Take the extra turn now, interrupting the current turn. Finish it with End Strength before Death turn.";}},
 "Decline Strength before Death":{kind:"instant",use:c=>endSamuraiDeathTurn(c).join(". ")},
 "End Strength before Death turn":{kind:"instant",use:c=>endSamuraiDeathTurn(c).join(". ")||"Resume the interrupted turn."},
 "Soul Cleave":{kind:"instant",choices:c=>c.soulCleaveThisTurn||c.death?.dead?[]:[["attack","Confirm an Attack-action attack on your turn"]],use:c=>{
   const level=demonHunterOwner(c).level,wis=c.mods.wis;
   c.soulCleaveThisTurn=true;
   return area("Soul Cleave",(level>=15?"2d12":"1d12")+sgn(wis),"dex",8+c.prof+wis,"psychic",
     "Choose every creature in your 10-foot emanation. A successful save prevents damage.",
     {chooseTargets:true,noneOnSave:true,healPerFailedTarget:Math.max(0,wis)});
 }},
 "Begin Demon Hunter turn":{kind:"instant",choices:[["turn","Confirm the start of your turn"]],use:c=>{delete c.soulCleaveThisTurn;return "Soul Cleave can be used this turn."}},
 "Regain Soul Fragment":{kind:"instant",choices:[["kill","Confirm visible enemy died within 30 feet and you can use a reaction"]],use:c=>{
   c.used.soulFragments=Math.max(0,Math.min(demonFragments(c),+c.used.soulFragments)-1);
   return "Recovered one soul fragment.";
 }},
 "Spiritual Protectors":{kind:"instant",choices:[["distract","Distract"],["slow","Apply Slow"],["cold","Strike · Cold"],["fire","Strike · Fire"],["lightning","Strike · Lightning"]],
   use:(c,kind)=>kind==="distract"?"The target has disadvantage on attacks against others until your next turn starts. Attacks against you and other Barbarians with this feature are exempt.":kind==="slow"?
     "Apply the Slow weapon mastery in addition to the other mastery you are using on this weapon.":rollMsg("Spiritual Protectors","1d4",cap1(kind)+" damage on the confirmed hit.")},
 "Spirit Shield (Spiritual Guardian)":{kind:"instant",choices:[["confirm","Confirm another visible creature within 30 feet took damage"]],use:c=>{
   const level=spiritualGuardianOwner(c).level,dice=level>=16?4:level>=9?3:2;
   return rollMsg("Spirit Shield",dice+"d6","Reduce the triggering damage by the result.");
 }},
 "Magical Ammunition":{kind:"instant",choices:c=>arcaneArcherWeapons(c).flatMap(({item})=>Object.keys(REVISED_MAGICAL_AMMO).map(name=>[JSON.stringify([name,item.id]),`${name} · ${item.n}`])),use:(c,key)=>{
   const [name]=JSON.parse(key);return REVISED_MAGICAL_AMMO[name]+" Confirm the selected weapon, ammunition, and surface at the table.";
 }},
 "Restore Magical Ammunition":{kind:"instant",use:c=>{c.used.magicalAmmunition=0;return "Recovered Magical Ammunition.";}},
 "Masterful Shots":{kind:"instant",choices:c=>[["move","Resolve movement only"],...arcaneArcherWeapons(c,false).map(({item})=>[item.id,item.n])],use:(c,id)=>id==="move"?"Move up to half your Speed away from the attacker without provoking Opportunity Attacks.":archerReroll(c,id,"Masterful Shots",false)},
 "Drake’s Breath":{kind:"instant",noCost:true,choices:drakeBreathChoices,use:drakeBreathUse},
 "Reflexive Resistance":{kind:"instant",choices:[["ranger","Confirm Ranger took damage within 30 feet of the drake"],["drake","Confirm drake took damage within 30 feet of the Ranger"]],use:(c,target)=>`Apply resistance to this instance of damage to the ${target}.`},
 "Enhanced Bond":{kind:"instant",use:()=>rollMsg("Enhanced Bond","1d8","Add the result to one fire damage or healing roll of the qualifying spell.")},
 "Cauterizing Flames":{kind:"instant",choices:[["heal","Heal the entering creature"],["damage","Deal fire damage to the entering creature"]],use:(c,kind)=>roll("Cauterizing Flames","2d10"+sgn(c.mods.wis),kind,"Confirm the qualifying flame, visible creature entering its space, and Reaction. Extinguish that flame.")},
 "Blazing Revival":{kind:"instant",choices:[["confirmed","Confirm spirit within 120 feet and eligible drop to 0 HP"]],use:c=>{
   companionSetHP(c,"wildfire",0);
   return `Blazing Revival: ${healSelf(c,Math.floor(c.hp/2))} HP regained. The spirit has vanished.`;
 }},
 "Arcane Jolt":{kind:"instant",noCost:true,choices:arcaneJoltChoices,use:arcaneJoltUse},
 "Arcane Jolt — next turn":{kind:"instant",use:c=>{delete c.arcaneJoltThisTurn;return "Arcane Jolt turn limit reset; confirm a different creature turn.";}},
 "Totems":{kind:"instant",choices:shamanTotemOptions,use:shamanTotemCreate},
 "Restore Primal Knowledge Totem":{kind:"instant",use:shamanTotemRestore},
 "End Totem":{kind:"instant",use:c=>{delete c.shamanTotem;return "Totem ended.";}},
 "Magical Tinkering":{kind:"instant",choices:legacyTinkeringOptions,use:legacyTinkeringApply},
 "End Magical Tinkering":{kind:"instant",choices:c=>(c.inv||[]).filter(i=>i.artificerTinkering?.owner===c.id).map(i=>[i.id,i.n+" · "+i.artificerTinkering.kind]),use:legacyTinkeringEnd},
 "The Right Tool for the Job":{kind:"instant",choices:legacyRightToolOptions,use:legacyRightTool},

 "Convert Arcane Armor":{kind:"instant",choices:armorerArcaneArmorOptions,use:armorerSetArcaneArmor},
 "Tool Expertise":{kind:"instant",choices:artificerToolExpertiseOptions,use:artificerRollToolExpertise},
 "Roll Eldritch Cannon":{kind:"instant",choices:artilleristCannonRollOptions,use:artilleristCannonRoll},
 "Create Eldritch Cannon":{kind:"instant",choices:artilleristCreateCannonOptions,use:artilleristCreateCannon},
 "Remove tracked Eldritch Cannon":{kind:"instant",choices:artilleristRemoveCannonOptions,use:artilleristRemoveCannon},
 "Roll Experimental Elixirs":{kind:"instant",use:alchemistRollElixirs},
 "Brew another Experimental Elixir":{kind:"instant",choices:alchemistExtraElixirOptions,use:alchemistBrewElixir},
 "Choose a rolled Elixir effect":{kind:"instant",choices:alchemistChooseElixirOptions,use:alchemistChooseElixir},
 "Remove Experimental Elixir":{kind:"instant",choices:alchemistRemoveElixirOptions,use:alchemistRemoveElixir},
 "Drink or administer Experimental Elixir":{kind:"instant",choices:alchemistDrinkElixirOptions,use:alchemistDrinkElixir},
 "Record Adventurer’s Atlas":{kind:"instant",choices:cartographerAtlasOptions,use:cartographerRecordAtlas},
 "Put away your Atlas map":{kind:"instant",use:c=>{cartographerAtlasActive(c).carrying=false;return "Your Atlas map no longer adds to your initiative."}},
 "Record carrying your Atlas map":{kind:"instant",use:c=>{cartographerAtlasActive(c).carrying=true;return "Your carried Atlas map now adds 1d4 to initiative."}},
 "Mapping Magic teleport":{kind:"instant",choices:cartographerMovementOptions,use:cartographerMovement},
 "Safe Haven (your Atlas map)":{kind:"instant",choices:cartographerSafeHavenOptions,use:cartographerSafeHaven},

 [ARMORER_GIANT_STATURE]:{kind:"toggle",choices:armorerGiantStatureOptions,start:c=>{
   const state=armorerGiantStature(c);
   return "Giant Stature: +"+state.reach+" feet of reach for 1 minute. End it when the minute expires.";
 }},
 "Armorer Defensive Field":{kind:"instant",use:armorerDefensiveField},
 "Apply Infusion":{kind:"instant",choices:artificerInfusionOptions,use:artificerApplyInfusion},
 "Death Coil":{kind:"instant",choices:deathCoilChoices,cost:(c,choice)=>+choice.split(":")[1],use:deathCoilUse},
 "End Infusion":{kind:"instant",choices:c=>artificerInfusions(c).map(i=>[i.id,i.artificerInfusion.original?i.n:i.n+" · "+i.artificerInfusion.name]),use:(c,id)=>artificerEndInfusion(c,c.inv.find(i=>i.id===id))?"Infusion ended.":"No active infusion."},
 "Soul of Artifice survival":{kind:"instant",choices:artificerLegacyDeathOptions,use:artificerLegacyDeath},
 "Cheat Death":{kind:"instant",choices:artificerCheatDeathOptions,use:artificerCheatDeath},

 "Breath of the Dragon":{kind:"instant",noCost:true,choices:dragonBreathChoices,use:dragonBreathUse},
 "Wings Unfurled":{kind:"instant",use:()=> "Fly at walking speed until end of your turn; confirm Step of the Wind and resolve movement."},
 "Aspect of the Wyrm":{kind:"toggle",noCost:true,choices:dragonAuraChoices,start:dragonAuraStart,fx:(c,ch)=>ch==="fear"?{notes:["Frightful Presence: 10-ft aura; resolve Wisdom save and fear manually."]}:{res:[ch],notes:["Allies within 10 ft also resist "+ch+"; 1 minute."]}},
 "Frightful Presence (Wyrm)":{kind:"instant",use:c=>c.active?.["Aspect of the Wyrm"]==="fear"?"Choose a creature within aura: WIS save DC "+(8+c.prof+c.mods.wis)+" or Frightened for 1 minute; repeat at end of target turns.":"Fear aura must be active."},
 "Explosive Fury (Wyrm)":{kind:"instant",choices:c=>c.dragonFuryPending&&c.active?.["Aspect of the Wyrm"]?dragonElements.map(x=>[x,x]):[],use:(c,ch)=>{if(!c.dragonFuryPending||!c.active?.["Aspect of the Wyrm"]||!dragonElements.includes(ch))return "Available only once on aura activation.";delete c.dragonFuryPending;return roll("Explosive Fury","3d10","damage",ch+"; DEX save DC "+(8+c.prof+c.mods.wis)+" for no damage; only on activation.");}},
 "Radiant Sun Bolt":{kind:"instant",choices:[["one","One Attack-action bolt"],["two","Two bonus-action bolts · 1 ki"]],use:(c,ch)=>{if(ch==="two"&&!monkPay(c,"ki",1))return "Insufficient ki.";const r=rollDice("1d20"+sgn(c.mods.dex+c.prof));const d=rollDice("1d"+maDie(c)+sgn(c.mods.dex));return "Radiant Sun Bolt: "+r.text+" attack; "+d.text+" radiant on hit."+(ch==="two"?" Second bolt: "+rollDice("1d20"+sgn(c.mods.dex+c.prof)).text+" attack; "+rollDice("1d"+maDie(c)+sgn(c.mods.dex)).text+" radiant on hit.":"");}},
 "Searing Arc Strike":{kind:"instant",choices:c=>Array.from({length:Math.max(0,Math.min(Math.floor(sunMonk(c)/2),resLeft(c,monkResource(c,"ki")||{key:"ki",max:0}))-1)},(_,i)=>[String(i+2),(i+2)+" ki · level "+(i+1)]),cost:(c,ch)=>+ch,use:(c,ch)=>roll("Searing Arc Strike",(+ch+1)+"d6","damage","Fire in 15-ft cone; DEX save DC "+(8+c.prof+c.mods.wis)+" for half. Confirm Attack action.",true)},
 "Searing Sunburst":{kind:"instant",choices:c=>Array.from({length:1+Math.min(3,resLeft(c,monkResource(c,"ki")||{key:"ki",max:0}))},(_,i)=>[String(i),i+" ki · "+(2+2*i)+"d6"]),use:(c,ch)=>{if(+ch&&!monkPay(c,"ki",+ch))return "Insufficient ki.";return roll("Searing Sunburst",(2+2*(+ch))+"d6","damage","Radiant; 20-ft sphere within 150 ft; CON save DC "+(8+c.prof+c.mods.wis)+" for no damage; opaque total cover exempt.");}},
 "Sun Shield":{kind:"toggle",fx:()=>({notes:["Bright light 30 feet; dim light 30 additional feet."]})},
 "Sun Shield retaliation":{kind:"instant",use:c=>c.active?.["Sun Shield"]?roll("Sun Shield",String(5+c.mods.wis),"damage","Radiant; confirm melee hit."): "Sun Shield must be active."},

 "Touch of Death":{kind:"instant",use:c=>{const n=Math.max(1,clsLv(c,"Monk")+c.mods.wis);giveTemp(c,n);return "Touch of Death: "+n+" temporary HP offered. Confirm you reduced a creature within 5 feet to 0 HP."}},
 "Hour of Reaping":{kind:"instant",use:c=>"Every creature within 30 feet that sees you makes a Wisdom save (DC "+(8+c.prof+c.mods.wis)+") or becomes Frightened of you until the end of your next turn."},
 "Mastery of Death":{kind:"instant",noCost:true,use:c=>{
  if(+c.hpCur!==0||c.hpCur==="")return "Use only when reduced to 0 HP.";
  const r=pcResources(c).find(x=>x.key==="ki");if(!r||resLeft(c,r)<1)return "Not enough ki or Focus Points.";
  c.used=c.used||{};c.used.ki=(+c.used.ki||0)+1;c.hpCur=1;pcHealed(c,true);return "Mastery of Death: spend 1 point and remain at 1 HP.";
 }},
 "Touch of the Long Death":{kind:"instant",choices:c=>{const r=pcResources(c).find(x=>x.key==="ki");return Array.from({length:Math.min(10,r?resLeft(c,r):0)},(_,i)=>[String(i+1),i+1+" points · "+(2*(i+1))+"d10"]);},cost:(c,ch)=>+ch,use:(c,ch)=>roll("Touch of the Long Death",2*(+ch)+"d10","damage","Necrotic damage; CON save DC "+(8+c.prof+c.mods.wis)+" for half. Confirm target within 5 feet.",true)},
 "Mighty Impel":{kind:"instant",use:c=>{if(!c.active?.Rage)return "Rage must be active.";return "Move one "+(clsLv(c,"Barbarian")>=14?"Large":"Medium")+" or smaller creature within reach to a visible unoccupied space within 30 feet. Unwilling: STR save DC "+(8+c.prof+c.mods.str)+". Resolve movement, falling and prone manually.";}},

 "Restore Intimidating Presence":{kind:"instant",use:c=>restoreSubclassUse(c,"Restore Intimidating Presence")},
 "Restore Dragon Wings":{kind:"instant",use:c=>restoreSubclassUse(c,"Restore Dragon Wings")},
 "Restore Holy Nimbus":{kind:"instant",use:c=>restoreSubclassUse(c,"Restore Holy Nimbus")},
 "Restore Hurl Through Hell":{kind:"instant",use:c=>restoreSubclassUse(c,"Restore Hurl Through Hell")},
 "Restore Beguiling Magic":{kind:"instant",use:c=>restoreSubclassUse(c,"Restore Beguiling Magic")},
 "Restore Mantle of Majesty":{kind:"instant",choices:c=>subclassRecoverySlots(c,"Restore Mantle of Majesty"),use:(c,ch)=>restoreSubclassUse(c,"Restore Mantle of Majesty",ch)},
 "Intimidating Presence":{kind:"instant",use:c=>edOf(c)==="2024"?"Chosen creatures within a 30-foot Emanation: WIS save DC "+(8+c.prof+c.mods.str)+" or Frightened for 1 minute, repeat at end of each turn.":"One creature within 30 feet that can see or hear you: WIS save DC "+(8+c.prof+c.mods.cha)+". Frightened until the end of your next turn; extend with an action. Confirm target eligibility."},
 "Nature's Sanctuary":{kind:"toggle",fx:c=>({notes:["15-foot Cube within 120 ft for 1 minute; you and allies inside have Half Cover. Allies also gain "+({Arid:"fire",Polar:"cold",Temperate:"lightning",Tropical:"poison"}[choiceOf(c,"Circle of the Land Spells")[0]]||"your selected land")+" resistance. Move up to 60 ft as a Bonus Action; adjudicate positions manually."]})},

 "Tinker's Magic":{kind:"instant",choices:artificerTinkerOptions,use:artificerCreateTinker},
 "Replicate Magic Item":{kind:"instant",choices:artificerCreateOptions,use:artificerCreateReplica},
 "Drain Magic Item":{kind:"instant",choices:artificerDrainOptions,use:artificerDrain},
 "Transmute Magic Item":{kind:"instant",choices:artificerTransmuteOptions,use:artificerTransmute},
 "Charge Magic Item":{kind:"instant",choices:artificerChargeOptions,use:artificerCharge},
  "Store spell in item":{kind:"instant",noCost:true,choices:artificerStoreOptions,use:artificerStore},
  "Spell-Storing Item":{kind:"instant",choices:c=>edOf(c)==="2024"&&c.artificerStored?.usedThisTurn?[]:[["use","Confirm eligible holder and timing"]],use:c=>{
    const x=artificerStoredSpell(c);if(!x)return "No eligible stored spell.";
    if(edOf(c)==="2024")c.artificerStored.usedThisTurn=true;
    return artificerStoredEffect(c,x);
  }},
  "Lend Spell-Storing Item use":{kind:"instant",choices:artificerHandoffTargets,use:(c,holder)=>{
    if(!artificerHandoffTargets(c).some(([id])=>id===holder))return "Choose a saved sheet in this local roster.";
    c.artificerStored.handoff={owner:c.id,holder,key:uid("stored-loan")};
    return "Stored-spell use assigned. The Artificer keeps the inventory record and remaining charges.";
  }},
  "Recall Spell-Storing Item":{kind:"instant",choices:[["recall","Return stored-spell access to the Artificer"]],use:c=>{
    if(!artificerLocalRosterSheet(c)||!c.artificerStored?.handoff)return "No local handoff to recall.";
    delete c.artificerStored.handoff;return "Stored-spell access returned. Charges and turn restrictions are unchanged.";
  }},
  "Use borrowed Spell-Storing Item":{kind:"instant",choices:artificerBorrowedChoices,use:artificerBorrowedUse},
  "Reset borrowed Spell-Storing Item turn":{kind:"instant",choices:c=>artificerBorrowedChoices(c,true),use:(c,key)=>artificerBorrowedUse(c,key,true)},
  "Reset Spell-Storing Item turn":{kind:"instant",choices:[["next","Confirm the previous user’s next turn"]],use:c=>{delete c.artificerStored.usedThisTurn;return "Spell-Storing Item can be used again if charges remain.";}},
  "Record Artificer death":{kind:"instant",choices:[["dead","Confirm the Artificer died"]],use:c=>"Started expiry for "+artificerRecordDeath(c)+" Artificer item(s)."},
  "Advance Artificer item expiry":{kind:"instant",choices:[["day","Confirm one campaign day elapsed"]],use:artificerAdvanceDeathExpiry},
  "Cunning Strike":{kind:"instant",choices:cunningStrikeOptions,use:(c,ch)=>{if(!ch)return "Choose an eligible effect.";const critical=ch.endsWith(":crit"),ids=ch.replace(/:crit$/,"").split("+"),p=cunningStrikePlan(clsLv(c,"Rogue"),ids,hasPoisonersKit(c),critical,characterSubclassLevel(c,"Rogue","Thief")>=9);if(!p)return "Invalid Cunning Strike.";const n=p.dice?rollDice(p.dice+"d6").total:0;return "Cunning Strike: "+n+" extra damage (weapon damage type), "+p.cost+" dice forgone; save DC "+(8+c.mods.dex+c.prof)+". "+p.effects.join(" ");}},
  "Brutal Strike":{kind:"instant",choices:brutalStrikeOptions,use:(c,ch)=>{if(!isActive(c,"Reckless Attack")||!brutalStrikeOptions(c).some(([id])=>id===ch))return "Requires an eligible Reckless Attack; forgo Advantage before rolling.";const critical=ch.endsWith(":crit"),n=(classFeatureLevel(c,"Barbarian")>=17?2:1)*(critical?2:1);return rollMsg("Brutal Strike",n+"d10",ch.replace(/:crit$/,"").replaceAll("+"," and ")+"; resolve target and movement effects manually.");}},
  "Arcane Apotheosis":{kind:"none"},
  "Flash of Genius":{kind:"instant",use:c=>"Flash of Genius: "+sgn(edOf(c)==="2024"?Math.max(1,c.mods.int):c.mods.int)+" to the eligible check or save. Apply manually."+(cartographerLevel(c)>=9?" Ingenious Movement: as part of this Reaction, you or a willing creature you see within 30 feet may teleport up to 30 feet to a visible unoccupied space.":"")},
  "Wild Companion":{kind:"instant",choices:wildCompanionOptions,use:castWildCompanion},
  "Divine Intervention":{kind:"instant",choices:divineInterventionChoices,noCost:true,use:(c,ch)=>{const u=pcResources(c).find(r=>r.key==="divineIntervention");if(!u||!resLeft(c,u)||(+c.divineInterventionCooldown||0)>0||!divineInterventionChoices(c).some(([id])=>id===ch)||isActive(c,"Rage")||c.armorUntrained)return "No eligible spell or Divine Intervention use available.";const sp=spellOf("2024",ch);c.used=c.used||{};c.used.divineIntervention=1;const end=sp.co?concStart(c,ch):"";if(ch==="Wish")c.divineInterventionCooldown=rollDice("2d4").total;return {msg:"Divine Intervention: cast "+ch+" without a slot or Material components. Resolve spell effects manually."+(end?" "+end:"")+(ch==="Wish"?" Cooldown: "+c.divineInterventionCooldown+" Long Rests.":"")};}},
  "Uncanny Metabolism":{kind:"instant",use:c=>{const n=restoreResource(c,"ki",clsLv(c,"Monk")),healed=healSelf(c,clsLv(c,"Monk")+rollDice("1d"+maDie(c)).total);return "Uncanny Metabolism: regained "+n+" Focus Points and "+healed+" HP."}},
  "Perfect Focus":{kind:"instant",use:c=>"Perfect Focus: regained "+restoreResource(c,"ki",4)+" Focus Points."},
  "Superior Defense":{kind:"toggle",cost:3,fx:()=>({res:["acid","bludgeoning","cold","fire","lightning","necrotic","piercing","poison","psychic","radiant","slashing","thunder"],notes:["Superior Defense: 1 minute or until Incapacitated; end manually."]})},
  "Persistent Rage recovery":{kind:"instant",noCost:true,use:c=>{const R=pcResources(c),r=R.find(x=>x.key==="rage"),u=R.find(x=>x.key==="persistentRage");if(!r||!u||!resLeft(c,u))return "No recovery use remains.";const n=restoreResource(c,"rage",r.max);c.used.persistentRage=1;return "Recovered "+n+" Rage uses."}},
  "Wild Resurgence":{kind:"instant",choices:c=>[...pcResources(c).filter(r=>/^slot[1-9]$/.test(r.key)&&resLeft(c,r)>0).map(r=>[r.key,"Spend "+r.name+" to regain Wild Shape"]),["create","Spend Wild Shape to recover a level 1 slot"]],use:wildResurgence},
  "Sorcery Incarnate":{kind:"instant",noCost:true,use:c=>{const R=pcResources(c),i=R.find(x=>x.key==="innateSorcery"),s=R.find(x=>x.key==="sorc");if(!i||!s||resLeft(c,i)>0||resLeft(c,s)<2||isActive(c,"Innate Sorcery"))return "Requires no remaining Innate Sorcery uses, an inactive effect and 2 Sorcery Points.";c.used.sorc=(+c.used.sorc||0)+2;c.active={...(c.active||{}),"Innate Sorcery":true};return "Innate Sorcery activated for 1 minute."}},
  "Innate Sorcery":{kind:"toggle",fx:()=>({notes:["Sorcerer spells: +1 save DC and Advantage on spell attacks. End after 1 minute."]})},
  "Eldritch Master":{kind:"instant",noCost:true,use:c=>{const n=magicalCunningRecovery(c);return n?`Eldritch Master: recovered ${n} Pact Magic slot(s). Finish a long rest before using it again.`:"No expended Pact Magic slots or no use remains."}},
  "Magical Cunning":{kind:"instant",noCost:true,use:c=>{const n=magicalCunningRecovery(c);return n?`Magical Cunning: recovered ${n} Pact Magic slot(s).`:"No eligible expended Pact Magic slots or no use remains."}},
  "Tireless":{kind:"instant",use:c=>{const n=Math.max(1,rollDice("1d8").total+c.mods.wis);const applied=giveTemp(c,n);return `Tireless: rolled ${n} temporary HP${applied?"; applied.":"; existing temporary HP is at least as high."}`;}},
  "Nature’s Veil":{kind:"instant",use:c=>{c.conds={...(c.conds||{}),invisible:true};return "Invisible until the end of your next turn; remove the condition then."; }},
  "Telekinetic Shove": { kind: "instant", choices:[["toward","Confirm visible creature within 30 ft; pull"],["away","Confirm visible creature within 30 ft; push"]],use: (c,ch) => `Telekinetic Shove: Strength save DC ${8 + c.prof + c.mods[featCastingAbility(c, "Telekinetic")]}. On failure move 5 ft ${ch==="toward"?"toward":"away from"} you. Apply to the confirmed target at the table.` },
  // ---------- Barbarian
  /* Wizard (Bladesinging 2014, Bladesinger 2024): 1 minute; AC and Speed bonuses, notes for the checks (QA, Wizard batch 1) */
  Bladesong: { kind: "toggle", block: c => bladesongBlock(c), fx: c => bladesongBlock(c) ? {} : ({ ac: [Math.max(1, c.mods.int), "Bladesong (INT)"], speed: [10, "Bladesong"],
    notes: ["Bladesong: advantage on Dexterity (Acrobatics) checks; add " + sgn(Math.max(1, c.mods.int)) + " to Constitution saves to keep concentration; 1 minute, ends if you are incapacitated or put on disallowed armor or a shield."] }),
    start: c => "Bladesong active: AC " + sgn(Math.max(1, c.mods.int)) + ", Speed +10 ft, advantage on Acrobatics, " + sgn(Math.max(1, c.mods.int)) + " to concentration saves." },
  Rage: { kind: "toggle", block: c => edOf(c) === "2024" && wearingHeavyArmor(c) ? "You can't enter a Rage while wearing Heavy armor." : "", fx: c => wearingHeavyArmor(c) ? { notes: ["Heavy armor: Rage gives no damage bonus, resistance or Strength advantage while you wear it (you still can't cast spells or concentrate)"] } : ({ atk: [{ f: edOf(c)==="2024"?"strWeapon":"strMelee", dmg: rageDmg(c), label: `Rage +${rageDmg(c)}` }, ...barbarianRageAtk(c)], res: ["bludgeoning", "piercing", "slashing", ...barbarianRageRes(c)], notes: ["Advantage on Strength checks and Strength saving throws", "You can't cast spells or concentrate while raging", ...barbarianRageNotes(c)] }),
    start: c => { const bl=characterSubclassLevel(c,"Barbarian","Path of the World Tree"),tree=bl>=3&&giveTemp(c,bl); if (c.conc) { toast(`Rage ends your concentration on ${c.conc.spell}.`); delete c.conc; } if (wearingHeavyArmor(c)) return `${c.name} rages, but heavy armor blocks every benefit of Rage until it comes off.`; return `${c.name} rages: +${rageDmg(c)} damage on Strength ${edOf(c) === "2024" ? "weapon and Unarmed Strike attacks" : "melee attacks"}, resistance to bludgeoning, piercing and slashing.${tree ? ` Vitality of the Tree: ${bl} temporary hit points.` : ""}`; } },
  "Reckless Attack": { kind: "toggle", fx: c => ({ atk: [{ f: edOf(c) === "2024" ? "strWeapon" : "strMelee", adv: "advantage (Reckless)" }], notes: ["Attacks against you have advantage until your next turn"] }), start: () => "Reckless Attack: advantage on your Strength attacks this turn; attacks against you have advantage until your next turn." },
  "Relentless Rage": { kind: "instant", noCost: true, use: c => {
    if (!isActive(c, "Rage")) return "Relentless Rage only works while you are raging.";
    const dc = 10 + 5 * (+c.relentlessUses || 0), r = rollDice("1d20"), con = pcSaveBonus(c, "con"), total = r.total + con, hp = edOf(c) === "2024" ? 2 * classFeatureLevel(c, "Barbarian") : 1;
    c.relentlessUses = (+c.relentlessUses || 0) + 1;
    if (total >= dc) { c.hpCur = hp; c.death = { s:0, f:0 }; if (c.conds) delete c.conds.unconscious; return `Relentless Rage: Constitution save ${total} vs DC ${dc}. Success: you drop to ${hp} hit points instead of 0. Next DC ${dc + 5}.`; }
    return `Relentless Rage: Constitution save ${total} vs DC ${dc}. Failure: you drop to 0 hit points. Next DC ${dc + 5}.`;
  } },
  "Storm Aura": { kind: "persist", choices: [["desert", "Desert"], ["sea", "Sea"], ["tundra", "Tundra"]], fx: (c, ch) => {
    const l = classFeatureLevel(c, "Barbarian"), n = 2 + (l >= 5) + (l >= 10) + (l >= 15) + (l >= 20), dice = 1 + (l >= 10) + (l >= 15) + (l >= 20), dc = 8 + c.prof + (c.mods?.con || 0), out = { notes: [], res: [] };
    if (isActive(c, "Rage")) out.notes.push(ch === "desert" ? `Storm Aura (Desert): at the end of each of your turns every other creature in your 10 ft aura takes ${n} fire damage, no save` : ch === "sea" ? `Storm Aura (Sea): as a bonus action choose one creature you can see in the aura; DEX save DC ${dc}, ${dice}d6 lightning on a failure, half on a success` : `Storm Aura (Tundra): when it activates, each creature you choose in the aura gains ${n} temporary hit points`);
    if (l >= 6) { /* Storm Soul */
      if (ch === "desert") { out.res.push("fire"); out.notes.push("Storm Soul (Desert): fire resistance, you ignore extreme heat, and you can ignite a flammable object by touch"); }
      if (ch === "sea") { out.res.push("lightning"); out.swim = 30; out.notes.push("Storm Soul (Sea): lightning resistance, breathe underwater, swim speed 30 ft"); }
      if (ch === "tundra") { out.res.push("cold"); out.notes.push("Storm Soul (Tundra): cold resistance, you ignore extreme cold, and you can freeze a 5 ft cube of water by touch"); }
    }
    if (l >= 10 && isActive(c, "Rage")) out.notes.push("Shielding Storm: allies you choose inside your aura share your Storm Soul resistance");
    if (l >= 14 && isActive(c, "Rage")) out.notes.push(ch === "desert" ? `Raging Storm (Desert): when a creature in your aura hits you, DEX save DC ${dc} or it takes ${Math.floor(l / 2)} fire damage` : ch === "sea" ? `Raging Storm (Sea): when you hit a creature in your aura, STR save DC ${dc} or it falls prone` : `Raging Storm (Tundra): when your aura activates, a creature you choose in it makes a STR save DC ${dc} or its speed becomes 0 until your next turn`);
    return out;
  } },
  Retaliation: { kind: "instant", noCost: true, use: c => {
    const a = (c.attacks || []).find(x => x.melee !== false && !/unarmed/i.test(x.name)) || (c.attacks || [])[0];
    if (!a) return "Retaliation: no melee attack on the sheet.";
    const hit = rollDice("1d20"), tot = hit.total + (+a.hit || 0);
    return `Retaliation (reaction): you took damage from a creature within 5 ft. Melee attack with ${a.name}: d20 ${hit.total} ${sgn(+a.hit || 0)} = ${tot}. Roll its damage from the attack list on a hit.`;
  } },
  Frenzy: { kind: "toggle", needs: "Rage", fx: c => edOf(c) === "2024" ? { notes: [`Frenzy: the first Reckless Strength hit each turn deals +${rageDmg(c)}d6`] } : { notes: ["Frenzy: one melee weapon attack as a bonus action each turn; one level of exhaustion when the rage ends"] } },
  "Totem Spirit": { kind: "persist", choices: [["bear", "Bear"], ["eagle", "Eagle"], ["wolf", "Wolf"]], fx: (c, ch) => !isActive(c, "Rage") ? {} : ch === "bear" ? { res: DMG_LIST.filter(d => d !== "psychic"), notes: ["Bear totem: resistance to all damage except psychic while raging"] } : ch === "eagle" ? { notes: ["Eagle totem: enemies have disadvantage on opportunity attacks against you; Dash as a bonus action"] } : { notes: ["Wolf totem: friends have advantage on melee attacks against enemies within 5 ft of you"] } },
  "Aspect of the Beast": { kind: "persist", choices: [["bear", "Bear"], ["eagle", "Eagle"], ["wolf", "Wolf"]], fx: (c, ch) => ({ notes: [ch === "bear" ? "Aspect of the Bear: double carrying capacity, advantage on Strength checks to push, pull, lift or break" : ch === "eagle" ? "Aspect of the Eagle: see clearly up to 1 mile; dim light doesn't hinder Perception" : "Aspect of the Wolf: track at a fast pace, move stealthily at a normal pace"] }) },
  "Totemic Attunement": { kind: "persist", choices: [["bear", "Bear"], ["eagle", "Eagle"], ["wolf", "Wolf"]], fx: (c, ch) => !isActive(c, "Rage") ? {} : ch === "eagle" ? { fly: "speed", notes: ["Eagle attunement: fly at your walking speed while raging (you fall at the end of your turn if nothing holds you up)"] } : ch === "bear" ? { notes: ["Bear attunement: enemies within 5 ft have disadvantage attacking anyone but you"] } : { notes: ["Wolf attunement: bonus action to knock a Large or smaller creature you hit prone"] } },
  "Rage of the Wilds": { kind: "persist", choices: [["bear", "Bear"], ["eagle", "Eagle"], ["wolf", "Wolf"]], fx: (c, ch) => !isActive(c, "Rage") ? {} : ch === "bear" ? { res: DMG_LIST.filter(d => !["necrotic", "psychic", "radiant"].includes(d)), notes: ["Bear: resistance to every damage type except force, necrotic, psychic and radiant while raging"] } : ch === "eagle" ? { notes: ["Eagle: Dash and Disengage as part of entering the rage, and as a bonus action while raging"] } : { notes: ["Wolf: allies have advantage on attacks against enemies within 5 ft of you"] } },
  "Aspect of the Wilds": { kind: "persist", choices: [["owl", "Owl"], ["panther", "Panther"], ["salmon", "Salmon"]], fx: (c, ch) => ch === "owl" ? { notes: ["Owl: darkvision 60 ft (or +60 ft)"] } : ch === "panther" ? { climb: "speed" } : { swim: "speed" } },
  "Power of the Wilds": { kind: "persist", choices: [["falcon", "Falcon"], ["lion", "Lion"], ["ram", "Ram"]], fx: (c, ch) => !isActive(c, "Rage") ? {} : ch === "falcon" ? (wearingArmor(c) ? { notes: ["Falcon: fly only works while you aren't wearing armor"] } : { fly: "speed" }) : ch === "lion" ? { notes: ["Lion: enemies within 5 ft have disadvantage attacking anyone but you"] } : { notes: ["Ram: knock a Large or smaller creature you hit with a melee attack prone"] } },
  "Warrior of the Gods": { kind: "instant", use: c => healMsg(c, "Warrior of the Gods", rollDice("1d12")) },
  "Rage of the Gods": { kind: "toggle", fx: () => ({ fly: 60, res: ["necrotic", "psychic", "radiant"], notes: ["Rage of the Gods: when an ally within 30 ft would drop to 0 hit points, spend a rage use to set them to hit points equal to your barbarian level"] }) },
  "Zealous Presence": { kind: "instant", use: () => "Zealous Presence: up to ten creatures within 60 ft gain advantage on attacks and saves until your next turn." },
  // ---------- Bard
  "Bardic Inspiration": { kind: "instant", use: c => `Bardic Inspiration: give a creature within 60 ft a d${clsLv(c,"Bard") >= 15 ? 12 : clsLv(c,"Bard") >= 10 ? 10 : clsLv(c,"Bard") >= 5 ? 8 : 6}.` },
  "Cutting Words": { kind: "instant", use: c => rollMsg("Cutting Words", `1d${clsLv(c,"Bard") >= 15 ? 12 : clsLv(c,"Bard") >= 10 ? 10 : clsLv(c,"Bard") >= 5 ? 8 : 6}`, "Subtract it from the creature's roll") },
  "Peerless Skill": { kind: "instant", use: c => rollMsg("Peerless Skill", `1d${clsLv(c,"Bard") >= 15 ? 12 : clsLv(c,"Bard") >= 10 ? 10 : clsLv(c,"Bard") >= 5 ? 8 : 6}`, "Add it to your roll") },
  "Beguiling Magic": {kind:"instant",choices:[["charm","Charmed"],["fear","Frightened"]],use:(c,ch)=>`Confirm you just cast an Enchantment or Illusion spell with a slot. One visible creature within 60 ft makes a WIS save (DC ${8+c.prof+c.mods.cha}); on failure it is ${ch==="fear"?"Frightened":"Charmed"} for 1 minute. Repeat the save at the end of each of its turns. Apply manually.`},
  "Mantle of Inspiration": { kind: "instant", use: c => { const bl = clsLv(c,"Bard"), die = `1d${bl >= 15 ? 12 : bl >= 10 ? 10 : bl >= 5 ? 8 : 6}`, n = Math.max(1, c.mods.cha);
    if (edOf(c) === "2014") { const t = bl >= 15 ? 14 : bl >= 10 ? 11 : bl >= 5 ? 8 : 5; /* Xanathar's: a fixed 5, 8, 11 or 14, not a roll */ return { title: "Mantle of Inspiration", msg: `Mantle of Inspiration: up to ${n} creature${n === 1 ? "" : "s"} you can see within 60 ft (that can see you) each gain ${t} temporary hit points and can use their reaction to move up to their speed without provoking opportunity attacks.`, amount: t, kind: "temp" }; }
    const r = rollDice(die); return { title: "Mantle of Inspiration", msg: `Mantle of Inspiration: ${r.text}. Up to ${n} creature${n === 1 ? "" : "s"} within 60 ft gain ${2 * r.total} temporary hit points each and can use their Reaction to move up to their Speed without provoking opportunity attacks.`, amount: 2 * r.total, kind: "temp" }; } },
  "Mantle of Majesty": {kind:"instant",noCost:true,dialog:c=>castDialog(c,edOf(c),"Command",{prefer:majestyActive(c)?"majestyRepeat":"majestyStart",featureOnly:"majesty"})},
  "Unbreakable Majesty": { kind: "toggle", fx: () => ({ notes: ["Unbreakable Majesty: a creature that attacks you must make a CHA save or pick a new target"] }) },
  // ---------- Cleric
  "Channel Divinity": channelDivinityAction(c=>classFeatureLevel(c,"Cleric")>=2?"Cleric":"Paladin"),
  "Channel Divinity (Cleric)":channelDivinityAction(()=>"Cleric"),
  "Channel Divinity (Paladin)":channelDivinityAction(()=>"Paladin"),
  "Warding Flare": { kind: "instant", use: () => "Warding Flare: impose disadvantage on that attack roll." },
  "Wrath of the Storm": { kind: "instant", use: c => roll("Wrath of the Storm", "2d8", "damage", `Lightning or thunder damage to the attacker (DEX save DC ${8 + c.prof + c.mods.wis} for half)`, true) },
  "War Priest": { kind: "instant", use: () => "War Priest: make one weapon attack as a bonus action." },
  "Channel Divinity: Preserve Life": { kind: "instant", use: c => ({ title: "Preserve Life", msg: `Preserve Life: restore up to ${5 * clsLv(c,"Cleric")} hit points among creatures within 30 ft (none above half their maximum). Apply it to one creature here, or use the target's own sheet to split it.`, amount: 5 * clsLv(c,"Cleric"), kind: "heal", halfHpCap:true }) },
  "Preserve Life": { kind: "instant", use: c => ({ title: "Preserve Life", msg: `Preserve Life: restore up to ${5 * clsLv(c,"Cleric")} hit points among creatures within 30 ft (none above half their maximum). Apply it to one creature here, or use the target's own sheet to split it.`, amount: 5 * clsLv(c,"Cleric"), kind: "heal", halfHpCap:true }) },
  "Channel Divinity: Radiance of the Dawn": { kind: "instant", use: c => area("Radiance of the Dawn", `2d10+${clsLv(c,"Cleric")}`, "con", 8 + c.prof + c.mods.wis, "Radiant", "Magical darkness within 30 ft is dispelled. Each hostile creature within 30 ft makes a CON save: radiant damage, half on a success.") },
  "Radiance of the Dawn": { kind: "instant", use: c => area("Radiance of the Dawn", `2d10+${clsLv(c,"Cleric")}`, "con", 8 + c.prof + c.mods.wis, "Radiant", "Magical darkness within 30 ft is dispelled. Each creature you choose within 30 ft makes a CON save: radiant damage, half on a success.") },
  "Channel Divinity: Destructive Wrath": { kind: "instant", use: () => "Destructive Wrath: deal maximum lightning or thunder damage on this roll." },
  "Channel Divinity: Guided Strike": { kind: "instant", use: () => "Guided Strike: +10 to this attack roll." },
  "Guided Strike": { kind: "instant", use: () => "Guided Strike: +10 to the missed attack roll." },
  "Channel Divinity: War God's Blessing": { kind: "instant", use: () => "War God's Blessing: +10 to an ally's attack roll." },
  "War God's Blessing": { kind: "toggle", fx: () => ({ notes: ["War God's Blessing: shield of faith or spiritual weapon without concentration for 1 minute"] }) },
  "Channel Divinity: Invoke Duplicity": { kind: "toggle", fx: () => ({ notes: ["Invoke Duplicity: cast spells from your duplicate's space; advantage on attacks against creatures within 5 ft of both of you"] }) },
  "Invoke Duplicity": { kind: "toggle", fx: () => ({ notes: ["Invoke Duplicity: cast spells from the illusion's space; advantage on attacks against creatures within 5 ft of it"] }) },
  "Channel Divinity: Cloak of Shadows": { kind: "toggle", fx: () => ({ notes: ["Invisible until the end of your next turn, or until you attack or cast a spell"] }) },
  "Channel Divinity: Charm Animals and Plants": { kind: "instant", use: c => `Charm Animals and Plants: beasts and plants within 30 ft make a WIS save (DC ${8 + c.prof + c.mods.wis}) or are charmed for 1 minute.` },
  "Channel Divinity: Knowledge of the Ages": { kind: "toggle", fx: () => ({ notes: ["Knowledge of the Ages: proficiency with one skill or tool for 10 minutes"] }) },
  "Channel Divinity: Read Thoughts": { kind: "instant", use: c => `Read Thoughts: a creature within 60 ft makes a WIS save (DC ${8 + c.prof + c.mods.wis}).` },
  "Blessing of the Trickster": { kind: "instant", use: () => "Blessing of the Trickster: advantage on Stealth checks for the target." },
  // ---------- Druid
  "Wild Shape": { kind: "toggle", cost: (c, ch) => (ch && (b => b && drIsElemental(b.m))(beastForm(ch)) ? 2 : 1), choices: c => wildBeasts(c).map(m => [bsPrintingRef(m,edOf(c)),beastFormLabel(m)]),
    fx: (c, ch) => { const B = beastForm(ch), moon = druidSub(c) === "Circle of the Moon", ed = edOf(c); if (!B) return { notes: ["Wild Shape: exact stat block unavailable; verify manually. Saved form HP retained."] };
      const ac = ed === "2024" && moon ? Math.max(B.m.ac, 13 + c.mods.wis) : B.m.ac;
      return { form: { name: B.m.n, ac, acNote: ed === "2024" && moon && ac > B.m.ac ? "Circle Forms" : B.m.acd || "", sp: B.sp, attacks: B.attacks, scores: B.m.scores.slice(0, 3), hp: B.m.hp, traits: (B.m.traits || []).map(t => t[0]), senses: B.m.senses, size: B.m.size, magic: moon && clsLv(c,"Druid") >= 6 },
        notes: [...(isLegacyBeastForm(ch)?["Legacy Wild Shape ID: verify baseline printing against the original selection. New activations save exact source identity."]:[]), `You keep your INT, WIS and CHA, features, proficiencies and hit points${ed === "2014" ? " (the beast's hit points come first)" : ""}. ${ed === "2014" ? "You can't cast spells in beast form." : "You can't cast spells, but you can keep concentrating on one."}${clsLv(c,"Druid") >= 18 ? " Beast Spells (level 18) lets you cast spells in beast form." : ""}`] }; },
    start: (c, ch) => { const ed = edOf(c), moon = druidSub(c) === "Circle of the Moon", B = beastForm(ch), t = ed === "2024" ? (moon ? 3 * clsLv(c,"Druid") : clsLv(c,"Druid")) : 0, got = t && giveTemp(c, t); if (ed === "2014" && B) c.formHp = B.m.hp; return `${c.name} becomes ${B ? (/^[aeiou]/i.test(B.m.n) ? "an " : "a ") + B.m.n : "a beast"}.${got ? ` ${t} temporary hit points.` : ""}${ed === "2014" && B ? ` Beast hit points: ${B.m.hp}.` : ""}`; } },
  "Combat Wild Shape": { kind: "none" }, "Circle Forms": { kind: "none" },
  "Starry Form":{kind:"toggle",choices:c=>c.death?.dead||COND_INCAP.some(key=>condOn(c,key))?[]:STAR_FORMS,
    start:(c,form)=>{
      c.starryFormUntil=Date.now()+10*60_000;
      return form==="archer"?"Starry Form for 10 minutes. You may make one Luminous Arrow attack now as part of this bonus action.":"Starry Form for 10 minutes.";
    },
    fx:c=>{
      const form=starryForm(c),level=starDruidLevel(c);
      if(!form)return {};
      const die=level>=10?"2d8":"1d8",wis=c.mods.wis,fx={res:level>=14?["bludgeoning","piercing","slashing"]:[]};
      if(form==="archer")fx.attacks=[{name:"Luminous Arrow",hit:c.prof+wis,die,mod:wis,type:"radiant",ab:"wis",altNote:"Ranged spell attack, 60 ft. Use on activation or as a bonus action on a subsequent turn."}];
      if(form==="dragon"){
        if(level>=10)fx.fly=20;
        fx.notes=["Dragon: low Intelligence and Wisdom checks and concentration saves use 10 on the d20."];
        if(level>=10)fx.notes.push("Dragon: fly 20 ft and hover.");
      }
      return fx;
    }},
  "Change constellation":{kind:"instant",choices:c=>STAR_FORMS.filter(([id])=>id!==starryForm(c)),use:(c,id)=>{
    c.active["Starry Form"]=id;
    return `Change to ${STAR_FORMS.find(([key])=>key===id)[1]} at the start of your turn.`;
  }},
  "Chalice healing":{kind:"instant",choices:[["heal","Confirm a spell slot just restored hit points"]],use:c=>roll("Chalice",(starDruidLevel(c)>=10?"2d8":"1d8")+sgn(c.mods.wis),"heal","Apply to yourself or one creature within 30 feet.")},
  "Wrath of the Sea": { kind: "toggle", fx: c => { const n = Math.max(1, c.mods.wis); return { attacks: [{ name: "Wrath of the Sea (bonus action)", save: `CON save DC ${8 + c.prof + c.mods.wis}`, die: `${n}d6`, mod: 0, type: "cold", altNote: "pushed up to 15 ft" }], ...(clsLv(c,"Druid") >= 10 && (c.feats || []).some(f => f.f === "Stormborn") ? { fly: "speed", res: ["cold", "lightning", "thunder"] } : {}), notes: [`Wrath of the Sea: ${clsLv(c,"Druid") >= 6 ? 10 : 5} ft emanation for 10 minutes`] }; } },
  "Land's Aid": { kind: "instant", use: c => { const n = clsLv(c,"Druid") >= 14 ? 4 : clsLv(c,"Druid") >= 10 ? 3 : 2, h = rollDice(`${n}d6`); return area("Land's Aid", `${n}d6`, "con", 8 + c.prof + c.mods.wis, "Necrotic", "Creatures you choose in a 10 ft sphere make a CON save: necrotic damage, half on a success.", { note: `One creature of your choice in the sphere also regains ${h.text.split(" = ").pop()} hit points (${h.text}).`, heal: h.total }); } },
  "Moonlight Step": { kind: "instant", use: () => "Moonlight Step: teleport up to 30 ft; advantage on your next attack this turn." },
  "Nature's Sanctuary": { kind: "toggle", fx: () => ({ notes: ["Nature's Sanctuary: you and allies in the trees have half cover and resistance to your land's damage type"] }) },
  "Star Map":{kind:"instant",dialog:c=>castDialog(c,edOf(c),"Guiding Bolt",{prefer:"starMapGuidingBolt"})},
  "Consult Star Map":{kind:"instant",choices:[["consult","Confirm the most recent long rest"]],use:c=>{
    const n=rollDice("1d6").total;
    c.starsOmen=n%2===0?"weal":"woe";
    return `Star Map rolled ${n}. ${cap1(c.starsOmen)} is active until the next long rest.`;
  }},
  "Cosmic Omen":{kind:"instant",choices:c=>!c.starsOmen||c.death?.dead||COND_INCAP.some(key=>condOn(c,key))?[]:[["omen","Confirm the creature is visible, within 30 feet, and about to roll"]],
    use:c=>rollMsg("Cosmic Omen","1d6",c.starsOmen==="weal"?"Add the d6 to the creature’s roll.":"Subtract the d6 from the creature’s roll.")},
  "Natural Recovery": { kind: "instant", dialog: (c, a) => recoveryDialog(c, "Natural Recovery", a.res) },
  // ---------- Fighter
  "Second Wind": { kind: "instant", use: c => healMsg(c, "Second Wind", rollDice(`1d10+${classFeatureLevel(c, "Fighter")}`)) },
  "Action Surge": { kind: "instant", use: () => "Action Surge: take one additional action this turn." },
  Indomitable: { kind: "instant", use: c => `Indomitable: reroll the failed saving throw${edOf(c) === "2024" ? `, adding +${classFeatureLevel(c, "Fighter")}` : ""}.` },
  "Combat Superiority": { kind: "instant", choices: c => {
    const selected=new Set(choiceOf(c,"Combat Superiority"));
    return MANEUVERS.filter(m=>selected.has(m[0])&&(!m[3]||m[3]===edOf(c))).map(m=>[m[0],m[1]]);
  },
    use: (c,ch) => {
      const m=MANEUVERS.find(m=>m[0]===ch&&(!m[3]||m[3]===edOf(c)));
      if(!m)return "That maneuver is unavailable.";
      const lv=characterSubclassLevel(c,"Fighter","Battle Master"),revised=edOf(c)==="2024",d=lv>=18?12:lv>=10?10:8;
      const dc=8+c.prof+Math.max(c.mods.str,c.mods.dex),lab=m[1],expr="1d"+d;
      if(ch==="rally"){
        const r=roll(lab,expr+sgn(revised?Math.floor(lv/2):c.mods.cha),"temp","Choose an eligible target; temporary hit points do not stack.");
        r.amount=Math.max(0,r.amount);return r;
      }
      if(ch==="parry")return rollMsg(lab,expr+sgn(revised?Math.max(c.mods.str,c.mods.dex):c.mods.dex),"Reduce the triggering damage by this amount (minimum 0); confirm the reaction and qualifying attack.");
      if(["ambush","presence","tactical","bait","evasive","precision","grapple"].includes(ch))return rollMsg(lab,expr,m[2]+" Confirm the applicable roll or AC bonus manually.");
      if(["commander","riposte","feint","lunge","sweep"].includes(ch))return rollMsg(lab,expr,m[2]+" Confirm any required attack or hit before applying damage.");
      const saves={disarm:"STR",push:"STR",trip:"STR",menace:"WIS",goad:"WIS"};
      return roll(lab,expr,"damage",m[2]+(saves[ch]?" Save: "+saves[ch]+" DC "+dc+".":"")+" Confirm the triggering hit and apply the other effects manually.");
    } },
  "Protective Field":{kind:"instant",use:c=>{const r=rollDice("1d"+psiDie(c,"Fighter")+sgn(c.mods.int));return "Protective Field: "+r.text+". Reduce damage by "+Math.max(1,r.total)+"; confirm reaction and target.";}},
  "Psionic Strike":{kind:"instant",use:c=>{const r=roll("Psionic Strike","1d"+psiDie(c,"Fighter")+sgn(c.mods.int),"damage","Force damage after a qualifying hit."+(psiLevel(c,"Fighter")>=7?" Optional Telekinetic Thrust: STR save DC "+(8+c.prof+c.mods.int)+" or Prone/push 10 feet.":""));r.amount=Math.max(0,r.amount);return r;}},
  "Telekinetic Movement":{kind:"instant",use:()=> "Confirm eligible target and destination within the movement limits."},
  "Psi-Powered Leap":{kind:"instant",use:()=> "Fly at twice your Speed until the end of this turn; resolve movement manually."},
  "Psi Warrior: Guarded Mind":{kind:"instant",use:()=> "End all effects giving you Charmed or Frightened; confirm and remove conditions at the table."},
  "Bulwark of Force":{kind:"instant",use:c=> "Choose up to "+Math.max(1,c.mods.int)+" eligible creatures; Half Cover for 1 minute or until Incapacitated."},
  "Telekinetic Master":{kind:"instant",dialog:c=>castDialog(c,edOf(c),"Telekinesis")},
  "Restore Telekinetic Movement":{kind:"instant",use:c=>psiRestore(c,"Fighter","psiMovement")},
  "Restore Psi-Powered Leap":{kind:"instant",use:c=>psiRestore(c,"Fighter","psiLeap")},
  "Restore Bulwark of Force":{kind:"instant",use:c=>psiRestore(c,"Fighter","psiBulwark")},
  "Restore Telekinetic Master":{kind:"instant",use:c=>psiRestore(c,"Fighter","psiMaster")},
  "Psi Warrior: Recover die":{kind:"instant",noCost:true,use:c=>psiLegacyRecover(c,"Fighter")},
  "Soulknife: Recover die":{kind:"instant",noCost:true,use:c=>psiLegacyRecover(c,"Rogue")},
  "Psi-Bolstered Knack":{kind:"instant",noCost:true,choices:c=>psiConditionalChoices(c,"Psi-Bolstered Knack"),use:(c,ch)=>psiConditional(c,"Psi-Bolstered Knack",ch)},
  "Psychic Whispers":{kind:"instant",noCost:true,use:psiWhispers},
  "Homing Strikes":{kind:"instant",noCost:true,choices:c=>psiConditionalChoices(c,"Homing Strikes"),use:(c,ch)=>psiConditional(c,"Homing Strikes",ch)},
  "Psychic Teleportation":{kind:"instant",use:c=>{const r=rollDice("1d"+psiDie(c,"Rogue"));return "Psychic Teleportation: "+r.text+". Teleport up to "+(10*r.total)+" feet."}},
  "Restore Psychic Veil":{kind:"instant",use:c=>psiRestore(c,"Rogue","psiVeil")},
  "Restore Rend Mind":{kind:"instant",use:c=>psiRestore(c,"Rogue","psiRend",3)},
  // ---------- Monk
  Ki: { kind: "instant", choices: [["flurry", "Flurry of Blows"], ["patient", "Patient Defense"], ["step", "Step of the Wind"]], use: (c, ch) => ch === "flurry" ? "Flurry of Blows: two unarmed strikes as a bonus action." : ch === "patient" ? "Patient Defense: Dodge as a bonus action." : "Step of the Wind: Dash or Disengage as a bonus action; jump distance doubled." },
  "Monk's Focus":{kind:"instant",choices:[["flurry","Flurry of Blows (1)"],["patient","Patient Defense (1)"],["step","Step of the Wind (1)"],["freeDash","Dash (free)"],["freeDisengage","Disengage (free)"]],cost:(c,ch)=>ch.startsWith("free")?0:1,use:(c,ch)=>{if(ch==="freeDash")return "Dash as a Bonus Action.";if(ch==="freeDisengage")return "Disengage as a Bonus Action.";if(ch==="flurry")return "Flurry of Blows: "+(clsLv(c,"Monk")>=10?3:2)+" Unarmed Strikes.";if(ch==="patient"){const n=clsLv(c,"Monk")>=10?rollDice("2d"+maDie(c)).total:0;if(n)giveTemp(c,n);return "Disengage and Dodge as a Bonus Action."+(n?" Rolled "+n+" temporary HP.":"");}return "Dash and Disengage; double jump distance.";}},
  "Stunning Strike": {kind:"instant",use:c=>edOf(c)==="2024"?`CON save DC ${8+c.prof+c.mods.wis}: on failure Stunned until your next turn starts; on success halved Speed and Advantage on next incoming attack until then.`:`CON save DC ${8+c.prof+c.mods.wis} or Stunned until the end of your next turn.`},
  "Wholeness of Body": {kind:"instant",use:c=>{const rr=rollDice(edOf(c)==="2024"?`1d${maDie(c)}${sgn(c.mods.wis)}`:String(3*clsLv(c,"Monk")));if(rr.total<1){rr.total=1;rr.text+=" (minimum 1)";}return healMsg(c,"Wholeness of Body",rr);}},
  "Quivering Palm": {kind:"instant",choices:quiveringPalmOptions,cost:(c,ch)=>ch==="set"?(edOf(c)==="2024"?4:3):0,use:quiveringPalmUse},
  "Shadow Arts": { kind: "instant", use: () => "Shadow Arts: cast darkness (you can see through it)." },
  "Improved Shadow Step": { kind: "instant", use: () => "Improved Shadow Step: teleport up to 60 ft and make an Unarmed Strike." },
  "Cloak of Shadows": { kind: "toggle", fx: () => ({ notes: ["Cloak of Shadows: invisible while in dim light or darkness"] }) },
  "Disciple of the Elements": { kind: "instant", choices: c => fourElementsKnown(c).map(([name, , ki]) => [name, `${name} (${ki} ki)`]),
    cost: (c, ch) => fourElementsKnown(c).find(d => d[0] === ch)?.[2] ?? 0,
    use: (c, ch) => {
      const d = fourElementsKnown(c).find(x => x[0] === ch);
      if (!d) return "Choose a discipline you know.";
      const lv = characterSubclassLevel(c, "Monk", "Way of the Four Elements"), dc = 8 + c.prof + c.mods.wis;
      const most = lv >= 17 ? 6 : lv >= 13 ? 5 : lv >= 9 ? 4 : lv >= 5 ? 3 : 0;
      const extra = most ? ` At your level, spend up to ${most} ki in all on one spell; each ki over the base cost raises its level by one (spend the extra from Ki).` : "";
      if (d[0] === "Water Whip" || d[0] === "Fist of Unbroken Air") return roll(d[0], "3d10", "damage", `Bludgeoning; ${d[0] === "Water Whip" ? "DEX" : "STR"} save DC ${dc} for half. ${d[4]}${extra}`, true);
      if (d[3]) return `${d[0]}: cast ${d[3]} without material components; spell save DC ${dc}.${extra}`;
      return `${d[0]}: ${d[4]}`;
    } },
  "Elemental Attunement": { kind: "toggle", fx: c => ({ atk: [{ f: "unarmed", label: "reach +10 ft, elemental damage" }], ...(clsLv(c,"Monk") >= 11 && (c.feats || []).some(f => f.f === "Stride of the Elements") ? { fly: "speed", swim: "speed" } : {}), notes: ["Elemental Attunement: Unarmed Strikes reach 10 ft farther, can deal acid, cold, fire, lightning or thunder damage, and push or pull 10 ft (STR save)"] }) },
  "Elemental Burst": { kind: "instant", use: c => area("Elemental Burst", `3d${maDie(c)}`, "dex", 8 + c.prof + c.mods.wis, "Elemental", "Each creature in a 20 ft sphere within 120 ft makes a DEX save: acid, cold, fire, lightning or thunder damage (your choice), half on a success.") },
  "Hand of Harm": { kind: "instant", use: c => roll("Hand of Harm", `1d${maDie(c)}${sgn(c.mods.wis)}`, "damage", "Necrotic damage") },
  "Hand of Healing": { kind: "instant", use: c => roll("Hand of Healing", `1d${maDie(c)}${sgn(c.mods.wis)}`, "heal", "Hit points restored to the creature you touch") },
  "Flurry of Healing and Harm": { kind: "instant", use: () => "Hand of Harm used with Flurry of Blows without spending a Focus Point." },
  "Hand of Ultimate Mercy": { kind: "instant", use: c => roll("Hand of Ultimate Mercy", `4d10${sgn(c.mods.wis)}`, "heal", "The creature returns to life with that many hit points") },
  // ---------- Paladin
  "Lay on Hands": { kind: "instant", choices: c => [["self", "Heal yourself"], ["5", "5 points to another"], ["10", "10 points to another"], ["cure", edOf(c) === "2024" ? "Remove Poisoned (5 points)" : "Cure a disease or poison (5 points)"], ...(edOf(c) === "2024" && clsLv(c, "Paladin") >= 14 ? [["restore", "Restoring Touch: remove a condition (5 points)"]] : [])],
    cost: (c, ch) => ch === "self" ? Math.min(resLeft(c, pcResources(c).find(r => r.key === "loh")), Math.max(0, (+c.hp || 0) - (+c.hpCur || 0))) : ch === "10" ? 10 : 5,
    use: (c, ch, spent) => ch === "self" ? `Lay on Hands: you regain ${healSelf(c, spent)} hit points (${c.hpCur}/${c.hp}).` : ch === "cure" ? (edOf(c)==="2024"?"Lay on Hands: remove the Poisoned condition from the touched creature.":"Lay on Hands: one poison or disease ended.") : ch === "restore" ? "Restoring Touch: remove Blinded, Charmed, Deafened, Frightened, Paralyzed or Stunned from the touched creature. Spend another 5 points from the pool for each further condition." : { title: "Lay on Hands", msg: `Lay on Hands: ${spent} hit points from your pool.`, amount: spent, kind: "heal" } },
  "Divine Smite": { kind: "instant", choices: c => pcResources(c).filter(r => /^slot\d$/.test(r.key) && resLeft(c, r) > 0).map(r => [r.key, `${r.name.replace(" slots", "")} slot`]),
    noCost: true, use: (c, ch) => { if (!ch) return "No spell slots left to smite with."; const L = +ch.slice(4), n = Math.min(5, 1 + L); c.used = c.used || {}; c.used[ch] = (+c.used[ch] || 0) + 1; return roll(`Divine Smite (level ${L} slot)`, `${n}d8`, "damage", "Radiant damage on the hit (roll another 1d8 against undead and fiends)"); } },
  "Divine Sense": { kind: "instant", use: () => "Divine Sense: celestials, fiends and undead within 60 ft revealed." },
  "Cleansing Touch": { kind: "instant", use: () => "Cleansing Touch: one spell ended." },
  "Channel Divinity: Sacred Weapon": { kind: "toggle", fx: c => ({ atk: [{ f: "weapon", hit: Math.max(1, c.mods.cha), label: `Sacred Weapon +${Math.max(1, c.mods.cha)}` }], notes: ["Sacred Weapon: your weapon sheds light and counts as magical"] }) },
  "Sacred Weapon": { kind: "toggle", fx: c => ({ atk: [{ f: "weapon", hit: Math.max(1, c.mods.cha), label: `Sacred Weapon +${Math.max(1, c.mods.cha)}` }], notes: ["Sacred Weapon: your weapon sheds light and can deal radiant damage"] }) },
  "Channel Divinity: Vow of Enmity": { kind: "toggle", fx: () => ({ atk: [{ f: "all", adv: "advantage vs vowed foe" }] }) },
  "Vow of Enmity": { kind: "toggle", fx: () => ({ atk: [{ f: "all", adv: "advantage vs vowed foe" }] }) },
  "Channel Divinity: Abjure Enemy": { kind: "instant", use: c => `Abjure Enemy: a creature within 60 ft makes a WIS save (DC ${8 + c.prof + c.mods.cha}) or is frightened with speed 0.` },
  "Channel Divinity: Turn the Unholy": { kind: "instant", use: c => `Turn the Unholy: fiends and undead within 30 ft make a WIS save (DC ${8 + c.prof + c.mods.cha}).` },
  "Channel Divinity: Turn the Faithless": { kind: "instant", use: c => `Turn the Faithless: fey and fiends within 30 ft make a WIS save (DC ${8 + c.prof + c.mods.cha}).` },
  "Channel Divinity: Nature's Wrath": { kind: "instant", use: () => "Nature's Wrath: spectral vines restrain the target." },
  "Nature's Wrath": { kind: "instant", use: c => `Nature's Wrath: creatures within 15 ft make a STR save (DC ${8 + c.prof + c.mods.cha}) or are restrained.` },
  "Inspiring Smite": { kind: "instant", use: c => roll("Inspiring Smite", `2d8+${clsLv(c,"Paladin")}`, "temp", "Temporary hit points to share among creatures within 30 ft") },
  "Peerless Athlete": { kind: "toggle", fx: () => ({ notes: ["Peerless Athlete: advantage on Athletics and Acrobatics checks; longer jumps"] }) },
  "Glorious Defense": { kind: "instant", use: c => `Glorious Defense: +${Math.max(1, c.mods.cha)} to the ally's AC against that attack.` },
  "Holy Nimbus": {kind:"toggle",fx:c=>({notes:[edOf(c)==="2024"?`Holy Nimbus: 10 minutes; enemies starting their turns in Aura of Protection take ${c.mods.cha+c.prof} Radiant damage; sunlight; Advantage on saves imposed by Fiends or Undead.`:"Holy Nimbus: 1 minute; enemies starting their turn within 30 feet take 10 radiant damage; advantage on saves against spells cast by fiends and undead."]})},
  "Elder Champion": { kind: "toggle", fx: () => ({ notes: ["Elder Champion: regain 10 hit points at the start of each turn; paladin spells as a bonus action; enemies nearby have disadvantage on saves against your spells"] }) },
  "Avenging Angel": { kind: "toggle", fx: () => ({ fly: 60, notes: ["Avenging Angel: frightening aura; attacks against frightened creatures have advantage"] }) },
  "Living Legend": { kind: "toggle", fx: () => ({ notes: ["Living Legend: advantage on Charisma checks; once per turn turn a miss into a hit; reroll failed saves"] }) },
  "Undying Sentinel": { kind: "instant", use: c => { c.hpCur = edOf(c) === "2024" ? Math.min(+c.hp || 0, 1 + 3 * clsLv(c,"Paladin")) : 1; return `Undying Sentinel: you drop to ${c.hpCur} hit point${c.hpCur === 1 ? "" : "s"} instead of 0.`; } },
  // ---------- Ranger
  "Hunter's Mark": { kind: "toggle", fx: c => ({ atk: [{ f: "weapon", extra: `${(c.feats || []).some(f => f.f === "Foe Slayer") ? "1d10" : "1d6"} force vs marked`, label: "Hunter's Mark" }] }), start: c => { const ended = concStart(c, "Hunter's Mark"); return `Hunter's Mark cast without a spell slot. Concentrating on Hunter's Mark.${ended ? " " + ended : ""}`; } },
  "Dread Ambusher": { kind: "instant", use: c => {
    /* 2014 (XGE): the extra attack on your first turn of a fight, +1d8 weapon damage; no use counter. 2024: Psychic damage, Wisdom-modifier uses. */
    const f = (c.feats || []).find(x => x.f === "Dread Ambusher");
    if (edOf(c) === "2014" || f?.subEdition === "2014") return roll("Dread Ambusher", "1d8", "damage", "Extra damage of the weapon's type when the one extra attack you make on the first turn of the fight hits");
    return roll("Dread Ambusher", (c.feats || []).some(f => f.f === "Stalker's Flurry") ? "2d8" : "2d6", "damage", "Psychic damage on this hit");
  } },
  "Primeval Awareness": { kind: "instant", noCost: true, choices: c => pcResources(c).filter(r => /^slot[1-5]$/.test(r.key) && resLeft(c, r) > 0).map(r => [r.key, `Level ${r.key.slice(4)} slot (${r.key.slice(4)} minute${r.key === "slot1" ? "" : "s"})`]),
    use: (c, ch) => { if (!/^slot[1-5]$/.test(ch || "")) return "No Ranger spell slot left."; c.used[ch] = (+c.used[ch] || 0) + 1; const n = +ch.slice(4); return `Primeval Awareness for ${n} minute${n === 1 ? "" : "s"}: sense aberrations, celestials, dragons, elementals, fey, fiends and undead within 1 mile (6 miles in favored terrain). No location or count.`; } },
  "Fey Reinforcements": { kind: "instant", dialog: c => castDialog(c,edOf(c),"Summon Fey") },
  "Misty Wanderer": { kind: "instant", dialog: c => castDialog(c,edOf(c),"Misty Step") },
  "Steps of the Fey": { kind: "instant", dialog: c => castDialog(c,edOf(c),"Misty Step") },
  // ---------- Rogue
  "Psychic Veil": { kind: "toggle", fx: () => ({ notes: ["Psychic Veil: invisible for 1 hour, until you damage a creature or force a save"] }) },
  "Rend Mind": { kind: "instant", use: c => `Rend Mind: the target makes a WIS save (DC ${8 + c.prof + c.mods.dex}) or is stunned for 1 minute; repeat the save at the end of each target turn.` },
  "Spell Thief": { kind: "instant", use: c => `Spell Thief: the caster makes an INT save against DC ${8 + c.prof + c.mods.int}.` },
  "Stroke of Luck": { kind: "instant", use: c => edOf(c)==="2024"?"Stroke of Luck: the failed D20 Test (attack, check or save) counts as a 20.":"Stroke of Luck: the miss becomes a hit, or the check's d20 counts as a 20." },
  // ---------- Sorcerer
  "Font of Magic":{kind:"instant",noCost:true,choices:c=>[...[1,2,3,4,5].filter(L=>canCreateSorcererSlot(c,L)).map(L=>["make"+L,"Make level "+L+" slot (−"+SLOT_CREATION_COST[L]+" SP)"]),...pcResources(c).filter(r=>(/^slot[1-9]$/.test(r.key)||r.key==="pact")&&resLeft(c,r)>0).map(r=>["burn"+(r.key==="pact"?"pact":r.key.slice(4)),"Burn "+r.name.replace(/ slots?$/i," slot")+" (+SP)"])],use:convertFontOfMagic},
  Metamagic:{kind:"instant",choices:metamagicOptions,cost:metamagicCost,use:(c,ch,spent)=>{if(!ch)return "Select a learned Metamagic option.";if(ch.startsWith("free:"))c.apotheosisUsedThisTurn=true;const id=ch.replace(/^free:/,""),base=id.split(":")[0],m=METAMAGIC.find(x=>x[0]===base),lab=(m?m[1]:id)+(id.startsWith("twinned:")?(+id.split(":")[1]?" (level "+id.split(":")[1]+" spell)":" (cantrip)"):"");return "Metamagic: "+lab+"; "+spent+" Sorcery Point"+(spent===1?"":"s")+" spent. Resolve casting modifications manually.";}},
  "Dragon Wings": {kind:"toggle",fx:c=>({fly:edOf(c)==="2024"?60:"speed",notes:[edOf(c)==="2024"?"Dragon Wings: 60-foot Fly Speed for 1 hour; end manually when duration expires.":"Dragon Wings: fly at walking speed; cannot manifest while wearing armor not made for them."]})},
  "Draconic Presence": { kind: "toggle", fx: () => ({ notes: ["Draconic Presence: 60 ft aura of awe or fear (WIS save)"] }) },
  "Revelation in Flesh": { kind: "toggle", choices: [["sight", "See the Invisible"], ["fly", "Glistening Flight"], ["swim", "Aquatic Adaptation"], ["worm", "Wormlike Movement"]], fx: (c, ch) => ch === "fly" ? { fly: "speed" } : ch === "swim" ? { swim: "2speed", notes: ["Aquatic Adaptation: breathe underwater"] } : ch === "sight" ? { notes: ["See invisible creatures within 60 ft"] } : { notes: ["Wormlike Movement: squeeze through 1-inch spaces, escape grapples with 5 ft of movement"] } },
  "Trance of Order": { kind: "toggle", fx: () => ({ notes: ["Trance of Order: attacks against you can't have advantage; your d20 rolls of 9 or lower count as 10"] }) },
  "Tides of Chaos": { kind: "instant", use: () => "Tides of Chaos: advantage on this roll." },
  "Bend Luck": { kind: "instant", cost: c => edOf(c) === "2024" ? 1 : 2, use: () => rollMsg("Bend Luck", "1d4", "Add it to or subtract it from the roll") },
  "Bastion of Law": { kind: "instant", choices: [["1", "1 point"], ["2", "2 points"], ["3", "3 points"], ["4", "4 points"], ["5", "5 points"]], cost: (c, ch) => +ch || 1, use: (c, ch, spent) => `Bastion of Law: the creature gets ${spent}d8 ward dice.` },
  "Psionic Sorcery": { kind: "none" },
  // ---------- Warlock
  "Fiendish Resilience": { kind: "persist", choices: c=>DMG_LIST.filter(d=>edOf(c)!=="2024"||d!=="force").map(d=>[d,d.charAt(0).toUpperCase()+d.slice(1)]), fx: (c,ch)=>({res:DMG_LIST.includes(ch)&&(edOf(c)!=="2024"||ch!=="force")?[ch]:[]}) },
  "Dark One's Blessing": { kind: "instant", use: c => { const n = Math.max(1, c.mods.cha + clsLv(c,"Warlock")); giveTemp(c, n); return `Dark One's Blessing: ${n} temporary hit points.`; } },
  "Dark One's Own Luck": { kind: "instant", use: () => rollMsg("Dark One's Own Luck", "1d10", "Add it to the check or save") },
  "Healing Light": { kind: "instant", choices: c => {
    const r=pcResources(c).find(r=>r.key===subAblKey("Healing Light"));
    const n=r?Math.min(Math.max(1,c.mods.cha),resLeft(c,r)):0;
    return Array.from({length:n},(_,i)=>[String(i+1),(i+1)+"d6"]);
  }, cost: (c,ch)=>+ch, use: (c,ch,spent)=>roll("Healing Light",spent+"d6","heal","Restore HP to yourself or one visible creature within 60 ft; confirm Bonus Action and recipient.") },
  "Searing Vengeance": { kind: "instant", use: c => area("Searing Vengeance", `2d8${sgn(c.mods.cha)}`, null, 0, "Radiant", "The creature stands up with half its hit points. Each creature of your choice within 30 ft takes radiant damage and is blinded until the end of the turn.") },
  "Hurl Through Hell": { kind: "instant", use: c => edOf(c) === "2024" ? roll("Hurl Through Hell", "8d10", "damage", `Psychic damage if the target fails a CHA save (DC ${8 + c.prof + c.mods.cha}); it is incapacitated until the end of your next turn`) : roll("Hurl Through Hell", "10d10", "damage", "Psychic damage when the creature returns (none if it is a fiend)") },
  "Pact of the Talisman": { kind: "instant", use: c => rollMsg("Pact of the Talisman", "1d4", "Added to the wearer's failed ability check.") },
  "Protection of the Talisman": { kind: "instant", use: c => rollMsg("Protection of the Talisman", "1d4", "Added to the wearer's failed saving throw.") },
  "Cloak of Flies": { kind: "instant", use: c => `Cloak of Flies: for 1 minute creatures starting or entering within 5 ft take ${Math.max(0,c.mods.cha)} necrotic damage.` },
  "Ghostly Gaze": { kind: "instant", use: c => "Ghostly Gaze: you see through solid objects within 30 ft for 1 minute (concentration)." },
  "Tomb of Levistus": { kind: "instant", use: c => { const n = 10 * clsLv(c,"Warlock"); giveTemp(c, n); return `Tomb of Levistus: ${n} temporary hit points. You are vulnerable to fire, your speed is 0 and you are incapacitated until the end of your next turn.`; } },
  "Trickster's Escape": { kind: "instant", use: c => "Trickster's Escape: you cast Freedom of Movement on yourself, no slot." },
  "Undying Servitude": { kind: "instant", use: c => "Undying Servitude: you cast Animate Dead without a spell slot." },
  "Bond of the Talisman": { kind: "instant", use: c => "Bond of the Talisman: teleport to within 30 ft of the talisman's wearer (or the wearer to you)." },
  "Elemental Gift": { kind: "toggle", fx: c => { const k = genieKind(c), t = GENIE_KINDS[k]; return { res: t ? [t] : [], notes: [t ? `Elemental Gift (${k}): resistance to ${t} damage and a 30 ft flying speed for 10 minutes` : "Elemental Gift: choose your Genie kind under Genie's Vessel"] }; }, start: c => { const k = genieKind(c); return k ? `Elemental Gift: resistance to ${GENIE_KINDS[k]} damage and a flying speed of 30 ft for 10 minutes.` : "Elemental Gift: pick your Genie kind in Genie's Vessel first."; } },
  "Form of Dread": { kind: "toggle", fx: c => ({ notes: ["Form of Dread: immune to frightened; once per turn a creature you hit makes a WIS save or is frightened until the end of your next turn"] }), start: c => { const r = rollDice("1d10"), n = r.total + clsLv(c,"Warlock"); giveTemp(c, n); return `Form of Dread: ${n} temporary hit points (${r.text} + Warlock level) for 1 minute.`; } },
  "Draconic Mien": { kind: "persist", choices: c => ["acid","cold","fire","lightning","poison"].map(d => [d, d.charAt(0).toUpperCase() + d.slice(1)]), fx: (c, ch) => ({ res: ["acid","cold","fire","lightning","poison"].includes(ch) ? [ch] : [] }) },
  "Adaptive Shroud": { kind: "toggle", choices: () => DMG_LIST.map(d => [d, d.charAt(0).toUpperCase() + d.slice(1)]), fx: (c, ch) => ({ res: DMG_LIST.includes(ch) ? [ch] : [], notes: ["Adaptive Shroud: resistance until the start of your next turn (a number of rounds equal to your proficiency bonus if you also expended a spell slot)"] }), start: (c, ch) => `Adaptive Shroud: resistance to ${ch} damage.` },
  "Hexblade's Curse": { kind: "toggle", fx: c => ({ atk: [{ f: "all", extra: `+${c.prof} damage vs the cursed target`, label: "Hexblade's Curse" }], notes: ["Hexblade's Curse: attack rolls against the cursed target score a critical hit on a 19 or 20", `If the cursed target dies you regain ${clsLv(c,"Warlock") + c.mods.cha} hit points`] }), start: c => "Hexblade's Curse: choose a creature you can see within 30 ft. For 1 minute you add +" + c.prof + " to damage against it, crit on 19–20, and regain " + (clsLv(c,"Warlock") + c.mods.cha) + " HP if it dies." },
  "Celestial Resilience": { kind: "instant", use: c => { const n = clsLv(c,"Warlock") + c.mods.cha; giveTemp(c, n); return `Celestial Resilience: ${n} temporary hit points.`; } },
  "Warping Implosion": { kind: "instant", use: c => area("Warping Implosion", "3d10", "str", 8 + c.prof + c.mods.cha, "Force", "You teleport up to 120 ft. Each creature within 30 ft of the space you left makes a STR save: force damage and pulled next to that space, half and not pulled on a success.") },
  // ---------- Wizard
  "Arcane Recovery": { kind: "instant", dialog: (c, a) => recoveryDialog(c, "Arcane Recovery", a.res) },
  Portent:{kind:"instant",noCost:true,choices:portentChoices,use:usePortent},
  "Recharge Arcane Ward":{kind:"instant",choices:arcaneWardRechargeOptions,use:arcaneWardRecharge},
  "Projected Ward":{kind:"instant",choices:projectedWardOptions,use:projectedWardUse},
  "Resolve Spell Breaker":{kind:"instant",choices:[["stopped","Stopped a spell"],["failed","Failed to stop a spell (refund slot)"]],use:spellBreakerResolve},
  "Illusory Self": { kind: "instant", use: () => "Illusory Self: the attack misses." },
  // ---------- species
  "Breath Weapon": {kind:"instant",choices:c=>edOf(c)==="2024"?Object.entries(REVISED_BREATH_SHAPES):[["ancestry",characterDragonBreath(c)?.shape]],use:dragonbornBreathAction},
  "Healing Hands (2014)":{kind:"instant",use:c=>`Restore ${totalLv(c)} hit points to the creature you touch.`},
  "Healing Hands": { kind: "instant", use: c => roll("Healing Hands", `${c.prof}d4`, "heal", "Hit points restored to the creature you touch") },
  "Vigilant Guardian":{kind:"instant",choices:[["confirm","Confirm a visible creature within 5 ft was hit and your reaction is available"]],use:c=>{
    rollLog(c,{label:"Vigilant Guardian",total:"✦",note:"Exchange spaces with the creature and resolve the attack against you instead."});
    return "Exchange positions and take the hit instead. Apply the damage and effects manually.";
  }},
  "Relentless Endurance": {kind:"instant",choices:c=>+c.hpCur===0&&c.hpCur!==""&&!c.death?.dead?[["confirm","Confirm reduced to 0 HP, not killed outright"]]:[],use:c=>{c.hpCur=1;pcHealed(c,true);return "Relentless Endurance: you drop to 1 HP instead of 0.";}},
  "Fey Step":{kind:"instant",choices:eladrinFeyStepChoices,use:eladrinFeyStep},
  [RAVEN_QUEEN_BLESSING]:{kind:"instant",choices:[["confirm","Confirm a visible, open destination within 30 ft"]],use:startRavenQueenBlessing},
  "End Raven Queen resistance":{kind:"instant",choices:[["turn","Confirm start of your next turn"]],use:c=>{delete c.ravenQueenBlessing;return "Blessing of the Raven Queen resistance ended.";}},
  "Record a bonus-action Blade Ward":{kind:"instant",choices:[["cast","Confirm you cast the 2014 Blade Ward at the table"]],use:c=>{
    rollLog(c,{label:"Blade Ward · Merge with Stone",total:"✦",note:"Bonus action use recorded. Resolve the 2014 effect at the table."});
    return "Recorded one Earth Genasi bonus-action use.";
  }},
  "Celestial Revelation":{kind:"toggle",choices:[["wings","Heavenly Wings"],["radiance","Inner Radiance"],["shroud","Necrotic Shroud"]],
    start:(c,mode)=>{
      delete c.revelationTurn;
      const msg=startSpeciesForm(c,"Celestial Revelation");
      return mode==="shroud"?msg+` Each non-ally within 10 feet makes a DC ${8+c.prof+c.mods.cha} Charisma save now. On failure it is frightened until the end of your next turn.`:msg;
    },
    fx:(c,mode)=>mode==="wings"?{fly:"speed",notes:["Heavenly Wings grants flight at your current Speed."]}:mode==="radiance"?{notes:["Inner Radiance sheds bright light for 10 feet and dim light for 10 feet beyond that."]}:{}},
  ...Object.fromEntries(Object.entries(LEGACY_AASIMAR_FORMS).map(([name,{mode}])=>[name,{
    kind:"toggle",start:c=>legacyAasimarForm(c,name,mode),
    fx:()=>mode==="wings"?{fly:30}:mode==="radiance"?{notes:["Radiant Consumption gives 10 feet of bright light and 10 more feet of dim light."]}:{}
  }])),
  "Revelation damage":{kind:"instant",choices:[["damage","Confirm attack or spell damage on your turn"]],use:c=>{
    c.revelationTurn={...c.revelationTurn,damage:true};
    const form=aasimarTransformation(c);
    return `Add ${form.damage} ${form.mode==="shroud"?"necrotic":"radiant"} damage to the target.`;
  }},
  "Inner Radiance":{kind:"instant",choices:[["end","Confirm end of your turn"]],use:c=>{
    c.revelationTurn={...c.revelationTurn,aura:true};
    return `Apply ${c.prof} radiant damage to each creature within 10 feet, including allies.`;
  }},
  "Radiant Consumption damage":{kind:"instant",choices:[["end","Confirm end of your turn"]],use:c=>{
    c.revelationTurn={...c.revelationTurn,aura:true};
    return `You and every creature within 10 feet take ${aasimarTransformation(c).aura} radiant damage before resistances or other defenses.`;
  }},
  "Begin Revelation turn":{kind:"instant",choices:[["turn","Confirm start of your next turn"]],use:c=>{delete c.revelationTurn;return "New Revelation turn started.";}},

  "Roll a conditional species save":{kind:"instant",choices:speciesSaveOptions,use:speciesConditionalSave},
  "Roll a conditional species check":{kind:"instant",choices:speciesCheckOptions,use:speciesConditionalCheck},
  "Friend of the Sea":{kind:"instant",choices:[[ "confirm","Confirm a beast with an innate swimming speed that perceives your sounds or gestures"]],use:()=>"Convey a simple idea; the DM resolves understanding and response. This is communication, not a spell or magical control."},
  "Speak with Small Beasts":{kind:"instant",choices:[["confirm","Confirm a Small or smaller beast that can perceive your sounds or gestures"]],use:()=>"Communicate a simple idea; the DM resolves the beast's understanding and response. No spell or resource is expended."},
  "Roll a dragonmark tool check":{kind:"instant",choices:c=>(legacyMarkChecks(c)?.tools||[]).flatMap(tool=>AB.flatMap(ab=>[0,1,2].map(p=>[JSON.stringify([tool,ab,p]),tool+" · "+AB_FULL[ab]+" · "+["untrained","proficient","expertise"][p]]))),use:(c,id)=>{
    const [tool,ab,p]=JSON.parse(id);
    if(!legacyMarkChecks(c)?.tools.includes(tool)||!AB.includes(ab)||![0,1,2].includes(p))return "Invalid tool check.";
    rollD20(c,tool+" ("+AB_FULL[ab]+")",c.mods[ab]+p*c.prof,"check",ab,{markTool:tool,proficient:p>0});return "";
  }},
  "Stonework History check":{kind:"instant",choices:[["stone","Confirm the origin of stonework"]],use:c=>{
    rollD20(c,"Stonework History",c.mods.int+2*c.prof,"check","int",{skill:"History",proficient:true});
    return "";
  }},
  "Escape a grapple":{kind:"instant",choices:[["Athletics","Strength (Athletics)"],["Acrobatics","Dexterity (Acrobatics)"]],use:grappleEscapeRoll},
  [EBERRON_SHIFTING]:{kind:"toggle",start:eberronShift,fx:eberronShiftEffects},
  "Artificer's Lore History check":{kind:"instant",choices:[["lore","Confirm a magical, alchemical or technological subject"]],use:c=>{
    rollD20(c,"Artificer's Lore History",c.mods.int+2*c.prof,"check","int",{skill:"History",proficient:true});
    return "";
  }},
  "Build a legacy Tinker device":{kind:"instant",choices:()=>Object.entries(LEGACY_TINKER_TYPES).map(([id,[label]])=>[id,label]),use:legacyTinkerCreate},
  "Use a legacy Tinker device":{kind:"instant",choices:legacyTinkerChoices,use:legacyTinkerUse},
  "Maintain a legacy Tinker device":{kind:"instant",choices:legacyTinkerChoices,use:legacyTinkerMaintain},
  "Dismantle a legacy Tinker device":{kind:"instant",choices:legacyTinkerChoices,use:legacyTinkerRemove},
  "Advance legacy Tinker time":{kind:"instant",choices:legacyTinkerHourChoices,use:legacyTinkerAdvance},
  "Record legacy Tinker device expiry":{kind:"instant",choices:legacyTinkerChoices,use:legacyTinkerRemove},
  "Build a clockwork device":{kind:"instant",choices:()=>Object.entries(CLOCKWORK_EFFECTS).map(([id,[label]])=>[id,label]),use:createClockworkDevice},
  "Activate a clockwork device":{kind:"instant",choices:clockworkDeviceChoices,use:useClockworkDevice},
  "Remove a clockwork device":{kind:"instant",choices:clockworkDeviceChoices,use:removeClockworkDevice},
  "Large Form": {kind:"toggle",choices:[["room","Confirm room to become Large"]],start:c=>startSpeciesForm(c,"Large Form"),
    fx:c=>speciesFormActive(c,"Large Form")?{speed:[10,"Large Form"],notes:["Large Form: your size is Large and your Strength checks have advantage."]}:{}},
  "Draconic Flight (Dracthyr)":{kind:"toggle",start:c=>startSpeciesForm(c,"Draconic Flight (Dracthyr)"),fx:c=>speciesFormActive(c,"Draconic Flight (Dracthyr)")?{fly:"speed",notes:["Dracthyr flight: Fly Speed equals current Speed."]}:{}},
  "Draconic Flight": {kind:"toggle",start:c=>startSpeciesForm(c,"Draconic Flight"),
    fx:c=>speciesFormActive(c,"Draconic Flight")?{fly:"speed",notes:["Draconic Flight: your Fly Speed equals your Speed."]}:{}},
  "Adrenaline Rush": { kind: "instant", use: c => { giveTemp(c, c.prof); return `Adrenaline Rush: Dash as a bonus action and gain ${c.prof} temporary hit points.`; } },
  "Giant Ancestry": { kind:"instant",use:giantBoonUse },
  "Stonecunning":{kind:"toggle",start:c=>startSpeciesForm(c,"Stonecunning"),fx:()=>({notes:["Stonecunning: 60 ft Tremorsense whenever you are on or touching natural or worked stone. Confirm surface at the table."]})},
  "Heroic Inspiration":{kind:"instant",use:c=>{if(!c.heroicInspiration)return "No Heroic Inspiration available.";delete c.heroicInspiration;const recovery=wowLineage(c,"troll")==="Amani Troll"&&(+c.used?.hd||0)>0;if(recovery)c.used.hd--;return "Heroic Inspiration spent: immediately reroll the chosen die and use the new result."+(recovery?" Amani: one Hit Die recovered.":"");}}
};
// spend a recovery on the highest spent slots that fit (5th level at most)
function slotRecover(c, budget, label) {
  c.used = c.used || {}; const got = [];
  for (let L = 5; L >= 1; L--) while (budget >= L && (+c.used["slot" + L] || 0) > 0) { c.used["slot" + L] -= 1; budget -= L; got.push(L); }
  return got.length ? `${label}: recovered ${got.map(L => `a level ${L}`).join(", ")} slot${got.length > 1 ? "s" : ""}.` : `${label}: no spent slots that it can recover.`;
}
const DRACONIC_PRESENCE_REROLL = {kind:"instant",noCost:true,choices:dragonPresenceChoices,use:dragonPresenceUse};
/* "Shape-Shifter" is the Changeling's appearance change and also the 2024 Transmuter's Polymorph feature: only the Changeling's uses the appearance handler (QA, Wizard pass 1). */
const actSpec = a => a.res === "dragonPresence" ? DRACONIC_PRESENCE_REROLL : (a.name === "Shape-Shifter" && a.src !== "Changeling" ? null : ACT[a.name]) || (a.res ? { kind: "instant" } : null);
const actChoices = (c, S) => typeof S.choices === "function" ? S.choices(c) : S.choices || [];
/* Warlock patron features that are always on: resistances, a swim speed and condition immunities (Warlock QA, 2026-12-17) */
const WARLOCK_PASSIVES=[
  [["The Celestial","Celestial Patron"],6,{res:["radiant"],note:"Radiant Soul: resistance to radiant damage."}],
  [["The Fathomless"],1,{swim:40,note:"Gift of the Sea: breathe underwater and swim 40 ft."}],
  [["The Fathomless"],6,{res:["cold"],note:"Oceanic Soul: resistance to cold damage."}],
  [["The Great Old One","Great Old One Patron","The Great Elder Thing"],10,{res:["psychic"],note:"Thought Shield / Mental Barrier: resistance to psychic damage."}],
  [["The Undead","Undead Patron"],10,{res:["necrotic"],note:"Necrotic Husk: resistance to necrotic damage (immunity during Form of Dread)."}],
  [["Old Wood","The Old Wood"],10,{note:"Nature's Endurance: resistance to damage from spells of a level you can cast or lower."}],
  [["Vestige Patron"],6,{note:"Vestige Power: within 30 ft of your Vestige Companion you share its damage resistances."}]
];
const WARLOCK_CONDITION_IMMUNITIES=[
  [["The Archfey","Archfey Patron","The Ancient Fey Court"],10,"Charmed"],
  [["Hunter in Darkness"],10,"Frightened"]
];
const warlockPatronHas=(c,names,lv)=>names.some(n=>characterSubclassLevel(c,"Warlock",n)>=lv);
function warlockPatronPassives(c,F){
  for(const [names,lv,fx] of WARLOCK_PASSIVES){
    if(!warlockPatronHas(c,names,lv))continue;
    (fx.res||[]).forEach(r=>F.res.add(r));
    if(fx.swim&&(F.swim==null||F.swim<fx.swim))F.swim=fx.swim;
    if(fx.note)F.notes.push(fx.note);
  }
  const gk=genieKind(c);
  if(gk&&warlockPatronHas(c,["The Genie"],edOf(c)==="2024"?3:1))F.atk.push({f:"all",extra:`+${c.prof} ${GENIE_KINDS[gk]} (Genie's Wrath, once per turn)`,label:"Genie's Wrath"});
}
/* Genie patron: the chosen kind sets Genie's Wrath damage and Elemental Gift resistance */
const GENIE_KINDS={Dao:"bludgeoning",Djinni:"thunder",Efreeti:"fire",Marid:"cold"};
const genieKind=c=>{const k=(choiceOf(c,"Genie's Vessel")||[])[0];return GENIE_KINDS[k]?k:"";};
/* patron riders on spells, shown in the cast window */
function warlockSpellRiders(c,sp,P,ed){
  const out=[],cha=Math.max(0,c.mods.cha),dmg=P&&P.dice&&!P.heal;
  if(!dmg||!clsLv(c,"Warlock"))return out;
  const type=String(P.type||"").toLowerCase();
  if(warlockPatronHas(c,["The Celestial","Celestial Patron"],6)&&(type==="radiant"||type==="fire"))out.push(`Radiant Soul: +${cha} to one damage roll`);
  if(ed==="2024"&&warlockPatronHas(c,["Great Old One Patron"],6)&&Array.isArray(sp.c)&&sp.c.includes("Warlock"))out.push("Psychic Spells: you may change this spell's damage to psychic");
  if(ed==="2024"&&warlockPatronHas(c,["Undead Patron"],6)&&Array.isArray(sp.c)&&sp.c.includes("Warlock"))out.push("Grave Touched: you may change this spell's damage to necrotic and roll one extra damage die");
  return out;
}
/* the damage types a Warlock's patron always resists (shown with Resistant) */
const warlockPassiveResistances=c=>WARLOCK_PASSIVES.filter(([names,lv])=>warlockPatronHas(c,names,lv)).flatMap(x=>x[2].res||[]);
/* the condition names a Warlock's patron makes them immune to (shown with Condition immunities) */
const warlockConditionImmunities=c=>WARLOCK_CONDITION_IMMUNITIES.filter(([names,lv])=>warlockPatronHas(c,names,lv)).map(x=>x[2]);
// everything active right now, merged into one set of effects
function pcFx(c) {
  const F = { ac: [], acMin: null, acUnarm: [], speed: [], mult: 1, fly: null, climb: null, swim: null, res: new Set(), atk: [], attacks: [], notes: [], on: [], form: null };
  if(revisedDragonmarkDefinition(c,"Mark of Storm"))F.res.add("lightning");
  if(wowLineage(c,"tauren")==="Taunka")F.res.add("cold");
  if(ravenQueenBlessingActive(c)){
    for(const type of [...DMG_LIST,"force"])F.res.add(type);
    F.notes.push("Blessing of the Raven Queen makes you look ghostly and grants resistance to all damage until your next turn starts.");
  }
  const giant=runeKnightEffect(c,"might");
  if(giant)F.notes.push(`Giant’s Might: ${giant.size==="same"?"unchanged size":giant.size==="huge"?"Huge, with 5 feet of extra reach":"Large"}. Advantage on Strength checks and saves.`);
  if(runeKnightEffect(c,"Hill"))for(const type of ["bludgeoning","piercing","slashing"])F.res.add(type);
  if(runeKnightEffect(c,"Frost"))F.notes.push("Frost Rune: +2 on Strength and Constitution checks and saves.");
  if(runeKnightEffect(c,"Storm"))F.notes.push("Storm Rune: prophetic state active.");
  if(runeKnightWorn(c,"Hill"))F.res.add("poison");
  if(runeKnightWorn(c,"Stone"))F.notes.push("Stone Rune: darkvision out to 120 feet.");
  if(sporesActive(c)){
    const source=subclassEntry(edOf(c),"Druid","Circle of Spores",false,characterSubclassPrinting(c,"Druid"));
    F.atk.push({f:"meleeWeapon",extra:`1d6 ${source.src==="ggr"?"poison":"necrotic"} (Symbiotic Entity)`});
  }
  const essence=companionLevel(c,"drake")>=7&&companionState(c,"drake")?.form;
  if(essence)F.res.add(essence);
  const armorResistance=artificerInfusionEquipped(c,"Resistant Armor")?.artificerInfusion.damageType;
  if(INFUSION_RESISTANCES.includes(armorResistance))F.res.add(armorResistance);
  if(artificerInfusionEquipped(c,"Arcane Propulsion Armor"))F.speed.push([5,"Arcane Propulsion Armor"]);
  if(characterSubclassLevel(c,"Cleric","War Domain")>=17){
    for(const type of ["bludgeoning","piercing","slashing"])F.res.add(type);
    F.notes.push(edOf(c)==="2024"?"Avatar of Battle: resistance to Bludgeoning, Piercing and Slashing damage, including from magical sources.":"Avatar of Battle: the resistance is to nonmagical Bludgeoning, Piercing and Slashing damage.");
  }
  clericDomainFx(c,F);
  if(characterSubclassLevel(c,"Artificer","Alchemist")>=15){F.res.add("acid");F.res.add("poison");F.notes.push("Chemical Mastery: immune to Poisoned.");}
  warlockPatronPassives(c,F);
  sorcererPassives(c,F);
  if(edOf(c)==="2024"){
    const land=choiceOf(c,"Circle of the Land Spells")[0],ward={Arid:"fire",Polar:"cold",Temperate:"lightning",Tropical:"poison"}[land];
    if(characterSubclassLevel(c,"Druid","Circle of the Land")>=10&&ward){F.res.add(ward);F.notes.push("Nature's Ward: immune to Poisoned.");}
    const affinity=choiceOf(c,"Elemental Affinity")[0];
    if((draconicSorceryOwner(c)?.level||0)>=6&&["acid","cold","fire","lightning","poison"].includes(affinity)){F.res.add(affinity);F.notes.push("Elemental Affinity: add Charisma modifier to one matching spell damage roll.");}
  }
  if(psiLevel(c,"Fighter")>=10)F.res.add("psychic");
  if((ebonBladeOwner(c)?.level||0)>=7&&!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))){
    for(const type of ["cold","necrotic","psychic"])F.res.add(type);
  }
  paladinPassiveFx(c,F);
  const act = c.active || {}; if (!Object.keys(act).length) return F;
  /* the free Hunter's Mark lasts only while you concentrate on it (damage, a rest or another concentration spell ends it) */
  if (act["Hunter's Mark"] && c.conc?.spell !== "Hunter's Mark") delete act["Hunter's Mark"];
  const have = new Set(pcAbilities(c).map(a => a.name));
  for (const [name, val] of Object.entries(act)) {
    const S = ACT[name]; if (!val || !S || !S.fx || !have.has(name)) continue;
    if(Object.hasOwn(SPECIES_FORMS,name)&&!speciesFormActive(c,name))continue;
    if (S.needs && !act[S.needs]) continue;
    const ch = val === true ? null : val, x = S.fx(c, ch) || {};
    F.on.push(name);
    if (x.form) F.form = x.form;
    if (x.ac) F.ac.push(x.ac); if (x.acMin && (!F.acMin || x.acMin[0] > F.acMin[0])) F.acMin = x.acMin; if (x.acUnarm) F.acUnarm.push(x.acUnarm);
    if (x.speed) F.speed.push(x.speed); if (x.mult) F.mult *= x.mult;
    ["fly", "climb", "swim"].forEach(k => { if (x[k] != null) F[k] = x[k]; });
    (x.res || []).forEach(r => F.res.add(r)); F.atk.push(...(x.atk || [])); F.attacks.push(...(x.attacks || [])); F.notes.push(...(x.notes || []));
  }
  return F;
}
function actControls(c, a, R) {
  const S = actSpec(a); if (!S || S.kind === "none") return "";
  const rawOn = Object.hasOwn(SPECIES_FORMS,a.name)?speciesFormActive(c,a.name)&&(c.active||{})[a.name]:(c.active||{})[a.name];
  const on=a.name==="Wild Shape"&&rawOn?(beastFormRef(rawOn)||rawOn):rawOn;
  const ch = actChoices(c, S), k = esc(a.name);
  if((a.name==="Rune Carver inscriptions"||a.name==="Great Stature"||a.name==="Use borrowed Spell-Storing Item")&&!ch.length)return "";
  const sel = cur => ch.length ? `<select class="act-sel" data-actsel="${k}" aria-label="${k} option"${S.kind === "persist" ? ` data-actpersist="${k}"` : ""}>${S.kind === "persist" ? `<option value="">Choose…</option>` : ""}${ch.map(([id, l]) => `<option value="${esc(id)}" ${cur === id ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>` : "";
  if (S.kind === "persist") return `<span class="act">${sel(on || "")}</span>`;
  if (S.kind === "toggle") return on ? `<span class="act">${ch.length ? `<span class="tag">${esc((ch.find(x => x[0] === on) || [, ""])[1])}</span>` : ""}<button type="button" class="btn sm primary" data-act="${k}">■ End</button></span>`
    : `<span class="act">${sel()}<button type="button" class="btn sm" data-act="${k}"${a.res && R[a.res] && resLeft(c, R[a.res]) < 1 && !S.noCost ? " disabled" : ""}>▶ Activate</button></span>`;
  if (S.kind === "instant" && (S.use || S.dialog || a.res)) return `<span class="act">${sel()}<button type="button" class="btn sm" data-act="${k}"${a.res && R[a.res] && resLeft(c, R[a.res]) < 1 && !S.noCost && !ch.some(([id])=>typeof S.cost==="function"&&S.cost(c,id)===0) ? " disabled" : ""}>Use</button></span>`;
  return "";
}
function rcActiveHTML(c) {
  const F = pcFx(c), act = c.active || {}, list = Object.entries(act).filter(([n, v]) => v && ACT[n] && pcAbilities(c).some(a => a.name === n) && (!Object.hasOwn(SPECIES_FORMS,n)||speciesFormActive(c,n)));
  const runic=["might","Hill","Frost","Storm"].filter(name=>runeKnightEffect(c,name));
  const blessing=ravenQueenBlessingActive(c);
  if (!list.length&&!runic.length&&!blessing) return "";
  const lab = ([n, v]) => { const ch = actChoices(c, ACT[n]).find(x => x[0] === (n==="Wild Shape"?beastFormRef(v):v)); return ch ? `${n}: ${ch[1]}` : n; };
  const res = [...F.res], move = pcSpeed(c).other;
  return `<div class="active-fx"><div class="row" style="flex-wrap:wrap;gap:6px;align-items:center"><b style="flex:0 0 auto">Active</b>${blessing?`<span class="tag act-on">${RAVEN_QUEEN_BLESSING}</span>`:""}${runic.map(name=>`<span class="tag act-on">${name==="might"?"Giant’s Might":`${name} Rune`}</span>`).join("")}${list.map(e => `<span class="tag act-on">${esc(lab(e))}${ACT[e[0]].kind === "toggle" ? ` <button type="button" class="icon-btn" data-act="${esc(e[0])}" title="End ${esc(e[0])}" aria-label="End ${esc(e[0])}">✕</button>` : ""}</span>`).join("")}</div>
    ${F.form ? `<div class="beast"><b>${esc(F.form.name)}</b> <span class="muted">${esc(cap1(F.form.size || ""))} beast</span> · AC ${F.form.ac} · STR ${F.form.scores[0]} (${sgn(mod(F.form.scores[0]))}) · DEX ${F.form.scores[1]} (${sgn(mod(F.form.scores[1]))}) · CON ${F.form.scores[2]} (${sgn(mod(F.form.scores[2]))})${F.form.senses ? ` · ${esc(F.form.senses)}` : ""}${F.form.traits.length ? `<br><span class="muted">Traits: ${F.form.traits.map(esc).join(", ")}</span>` : ""}
      ${edOf(c) === "2014" ? `<div class="slot" style="margin-top:6px"><span>Beast hit points</span><span class="ctr"><input type="number" min="0" max="${F.form.hp}" data-formhp="1" value="${esc(c.formHp ?? F.form.hp)}" aria-label="Beast hit points"><span class="ctr-max">/ ${F.form.hp}</span></span>${(c.formHp ?? F.form.hp) <= 0 ? ` <span class="tag">at 0: you revert; extra damage carries over to you</span>` : ""}</div>` : ""}</div>` : ""}
    ${res.length ? `<p style="margin:6px 0 0"><b>Resistances:</b> ${res.map(esc).join(", ")}</p>` : ""}${move.length ? `<p style="margin:4px 0 0"><b>Movement:</b> ${move.map(esc).join(" · ")}</p>` : ""}
    ${F.notes.length ? `<ul class="plain" style="margin:6px 0 0">${F.notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}</div>`;
}
/* ---- ability dialogs: results applied to a target, Wild Shape forms, slot recovery, short rests ---- */
const ACTX = {};
function actDialog(html) {
  let m = $("#actModal");
  if (!m) {
    document.body.insertAdjacentHTML("beforeend", `<div id="actModal" role="dialog" aria-modal="true" aria-labelledby="actTitle"><div class="box" id="actBox"></div></div>`);
    m = $("#actModal");
    m.addEventListener("click", e => { if (e.target === m || e.target.closest("[data-actclose]")) actClose(); else actDialogClick(e); });
    m.addEventListener("input", e => { if (e.target.matches("[data-recn]")) recoverySum(); });
    m.addEventListener("change", e => { const t = e.target; if (t.id === "shotAll") { $$("[data-shot]").forEach(x => { x.value = t.value; }); return; } if(t.matches("[data-cc-pic]")){ccPic(t);return;} if(t.matches("[data-cast-target]")){castSupportTargetsUpdate();return;} if(t.id==="castSource"){const {ed,name}=ACTX.cast;$("#castFx").textContent=castPreview(ACTX.c,spellOf(ed,name),$("#castSlot").value,ed,t.value);castSupportTargetsUpdate();return;} if (t.name === "mcPick") { ACTX.mc.pick = t.value; ACTX.mc.sub = ""; mcRefresh(); return; } if (t.id === "mcSubSel") { ACTX.mc.sub = t.value; mcRefresh(); return; } if (t.id === "mcOverride") { mcRefresh(); return; } if (t.matches("[data-aoeok]") && ACTX.aoe) { const r = ACTX.aoe[+t.dataset.aoeok]; r.saveOk = t.value === "" ? null : t.value === "1"; $(`[data-aoeamt="${t.dataset.aoeok}"]`).textContent = ACTX.aoeAmt(r)??"Pending"; } });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && m.classList.contains("open")) actClose(); });
  }
  ACTX.back = document.activeElement;
  const box = $("#actBox"); box.className = "box"; box.innerHTML = html; m.classList.add("open"); /* a dialog may add its own class (spell-box) after this */
  const f = $("#actBox [autofocus]") || $("#actBox select, #actBox input, #actBox button"); if (f) f.focus();
}
function actClose() { const m = $("#actModal"); if (m) m.classList.remove("open"); const c = ACTX.c; if (c && location.hash === "#roster") { renderRosterMain(); } if (ACTX.back && document.contains(ACTX.back)) ACTX.back.focus(); }
const area = (title, expr, save, dc, dtype, desc, extra) => ({ aoe: true, title, expr, save, dc, dtype, desc, msg: desc, ...(extra || {}) });
const roll = (title, expr, kind, tail, half) => { const r = rollDice(expr); return { title, msg: `${title}: ${r.text}${tail ? ". " + tail : ""}`, amount: r.total, kind, half: !!half }; };
// A sheet can target itself and the characters and encounters of its linked campaigns.
function actTargets(c) {
  const linked = Store.list().filter(k => k.party?.some(p => p.pcId === c.id));
  const openFight = FIGHT.eid && findEnc(Store.get(activeId), FIGHT.eid);
  const camps = openFight ? linked.filter(k => k.id === activeId) : linked;
  const ids = new Set([c.id, ...camps.flatMap(k => k.party.map(p => p.pcId))]);
  if (window.Portal?.cloud && !Portal.isDM() && Portal.inParty?.(c.id)) {
    for (const p of PCS.roster) if (Portal.inParty(p.id)) ids.add(p.id);
  }
  const pcs = standardRoster().filter(p => ids.has(p.id)).map(p => ({ id: "pc:" + p.id, label: `${p.name}${p.id === c.id ? " (you)" : ""} · ${p.hpCur ?? p.hp}/${p.hp} HP${+p.hpTemp ? ` +${p.hpTemp} temp` : ""}`, self: p.id === c.id }));
  const foes = [];
  camps.forEach(k => (k.encounters || []).filter(e => (!openFight || e === openFight) && e.status !== "Done" && e.status !== "Completed").forEach(e => (e.enemies || []).filter(m => m.hp > 0&&encounterCreaturePresent(m,e,k)).forEach(m => foes.push({
    id: `foe:${k.id}:${e.id}:${m.id}`, label: `${m.name} · ${m.hp}/${m.max} HP`,
    group: `${k.name} — ${e.name}${encounterAlly(m)?" · Allies":""}`, ally:encounterAlly(m)
  }))));
  return { pcs: pcs.sort((a, b) => b.self - a.self), foes };
}
// Typed amounts are raw damage of one known type; untyped amounts keep the existing workflow.
function pcTypedDamageDefenses(c,type){
  if(!FIGHT_DAMAGE_TYPES.includes(type))return null;
  const fx=pcFx(c),res=fightDefenseTypes(c.res),imm=fightDefenseTypes(c.imm),vul=fightDefenseTypes(c.vul);
  if(!res||!imm||!vul||fx.form)return null;
  if(edOf(c)==="2014"&&c.active?.["Fiendish Resilience"]===type&&!res.has(type))return null;
  for(const itemType of itemResistanceTypes(c))if(FIGHT_DAMAGE_TYPES.includes(itemType))res.add(itemType);
  for(const itemType of itemDamageImmunities(c))if(FIGHT_DAMAGE_TYPES.includes(itemType))imm.add(itemType);
  for(const itemType of itemDamageVulnerabilities(c))if(FIGHT_DAMAGE_TYPES.includes(itemType))vul.add(itemType);
  for(const value of fx.res)if(FIGHT_DAMAGE_TYPES.includes(value))res.add(value);
  if(condOn(c,"petrified"))res.add(type);
  return {resistant:res.has(type),immune:imm.has(type),vulnerable:vul.has(type)};
}
function pcDamageThroughWard(amount,defense,edition,absorb){
  const adjust=n=>{
    let v=defense.resistant?Math.floor(n/2):n;
    return defense.vulnerable?v*2:v;
  };
  // 2014: ward first, then personal defenses.
  // 2024: resistance/vulnerability first, then ward, then personal immunity.
  const ward=absorb(edition==="2024"?adjust(amount):amount);
  const left=defense.immune?0:edition==="2024"?ward.left:adjust(ward.left);
  return {absorbed:ward.absorbed,left};
}

function pcMixedDamagePlan(c,parts,options={}){
  const grouped=fightDamageParts(parts);if(!grouped)return null;
  const plan=[];
  for(const p of grouped){
    const defense=pcTypedDamageDefenses(c,p.type);if(!defense)return null;
    const context=options.context;
    const qualifying=context==="nonmagicalAttack"||(edOf(c)==="2024"&&(context==="attack"||context==="magicalAttack"));
    const amount=qualifying?heavyArmorMasterDamage(c,p.amount,p.type,context):p.amount;
    // The ward takes damage instead of the wizard; avoid assuming which reduction applies.
    if(amount===null||amount!==p.amount&&arcaneWardHP(c)>0)return null;
    plan.push({...p,amount,defense:{...defense,resistant:defense.resistant&&options.bypassType!==p.type}});
  }
  return plan;
}
function pcMixedDamageThroughWard(plan,edition,absorb){
  let absorbed=0,left=0;
  for(const p of plan){
    const result=pcDamageThroughWard(p.amount,p.defense,edition,absorb);
    absorbed+=result.absorbed;left+=result.left;
  }
  return {absorbed,left};
}

function actApply(targetId, amount, kind, options={}) {
  const [t, a, b, d] = targetId.split(":");
  if (t === "pc") {
    const g = PCS.roster.find(c => c.id === a && CharacterProgression.isGestalt(c)); if (g && !fightCanChangePC(g)) return `Only the DM or ${g.name}'s player can change that sheet.`; if (g) return GP.gestaltRecordError(g) || !g.gestaltBuild ? "That character can't be changed here." : gbActApply(g, amount, kind); /* 07da */
    const p = standardPCById(a); if (!p) return "That character is gone.";
    if (!fightCanChangePC(p)) return `Only the DM or ${p.name}'s player can change that sheet.`; /* C8.4 */
    const cur = +(p.hpCur ?? p.hp) || 0, max = +p.hp || 0;
    if (kind === "heal") { if(darakhulHungerBlocked(p))return p.name+" cannot regain hit points until the Hunger for Flesh recovery meal."; p.hpCur = Math.max(cur,Math.min(options.halfHpCap?Math.floor(max/2):max,cur+Math.max(0,amount))); const hn = pcHealed(p, cur === 0&&p.hpCur>0); pcPersist(); return `${p.name} regains ${p.hpCur - cur} hit points (${p.hpCur}/${max}).${hn.length ? " " + hn.join(". ") + "." : ""}`; }
    if (kind === "temp") { const gained=giveTemp(p,amount);pcPersist();return gained?`${p.name} has ${amount} temporary hit points.`:`${p.name} keeps their ${+p.hpTemp||0} temporary hit points (they don't stack).`; }
    if(!Number.isSafeInteger(amount)||amount<0)return "Enter nonnegative whole damage.";
    const isMixed=options.damageParts!==undefined,plan=isMixed?pcMixedDamagePlan(p,options.damageParts,options):null;
    const typed=isMixed||!!options.damageType,defense=!isMixed&&typed?pcTypedDamageDefenses(p,options.damageType):null;
    if((isMixed&&!plan)||(!isMixed&&typed&&!defense))return "Damage defenses need DM adjudication. Pick Final (manual) as the damage type and enter the adjusted amount.";
    if(!isMixed&&typed&&defense.vulnerable&&amount>Math.floor(Number.MAX_SAFE_INTEGER/2))return "Damage amount is too large.";
    const absorb=n=>arcaneWardAbsorb(p,n);
    const ward=isMixed?pcMixedDamageThroughWard(plan,edOf(p),absorb):typed?pcDamageThroughWard(amount,defense,edOf(p),absorb):absorb(amount);
    const blessing=!typed&&options.rolledDamage&&ward.left>0&&ravenQueenBlessingActive(p);
    const damage=ward.left>0?wowNoseDamage(p,blessing?Math.floor(ward.left/2):ward.left):0;
    let left = damage; const tmp = +p.hpTemp || 0; if (tmp) { const use = Math.min(tmp, left); p.hpTemp = tmp - use || ""; if(!p.hpTemp)delete p.armorerFieldSuit; left -= use; }
    if(damage>0&&!+p.hpTemp)endSymbioticEntity(p);
    p.hpCur = Math.max(0, cur - left); const dn = pcDamaged(p, damage, cur === 0, Math.max(0,left-cur)); pcPersist(); return `${p.name} takes ${damage} damage${typed?" "+(isMixed?"(mixed types)":options.damageType)+" after recorded defenses":blessing?" after Raven Queen resistance":""}${ward.absorbed?` (${ward.absorbed} absorbed by Arcane Ward)`:""} (${p.hpCur}/${max}${+p.hpTemp ? `, ${p.hpTemp} temp left` : ""}).${dn.length ? " " + dn.map(cap1).join(". ") + "." : ""}`;
  }
  const k = Store.get(a), e = k && (k.encounters || []).find(x => x.id === b), m = e && e.enemies.find(x => x.id === d);
  if (!m||!encounterCreaturePresent(m,e,k)) return "That creature is gone.";
  if(kind==="damage"&&options.damageType){ /* C8.1: the foe's own defenses (Elemental Adept ignores resistance to its type) */
    if(!Number.isSafeInteger(amount)||amount<0)return "Enter nonnegative whole damage.";
    const typed=fightTypedFoeDamage(fightCreatureDamageProfile(m,k),amount,options.damageType,{context:options.context||"other",bypassType:options.bypassType||""});
    if(typed===null)return `${m.name}: its defenses need the DM. Apply the final ${options.damageType} damage in the fight window (${amount} before defenses).`;
    if(typed===0)return `${m.name} takes no ${options.damageType} damage after defenses.`;
    amount=typed;
  }
  if(m.summoned?.companion){
    if(!["damage","heal"].includes(kind)||!Number.isSafeInteger(amount)||amount<0)return "Apply companion HP changes manually on its sheet.";
    const before=combatSnapshot(e),ownerBefore=combatConcentrationSnapshot(k,e,m.summoned.pcId);
    const hp=kind==="damage"?m.hp-amount:Math.max(m.hp,Math.min(options.halfHpCap?Math.floor(m.max/2):m.max,m.hp+amount));
    if(!encounterCompanionHP(m,k,hp))return "Companion HP change unavailable.";
    combatRecord(e,before,m.name+" "+kind,ownerBefore,k);Store.save(k);rerenderEnc(k,e);return m.name+" · "+m.hp+"/"+m.max+" HP.";
  }
  if (kind === "damage") {
    if(!Number.isSafeInteger(amount)||amount<0)return "Enter nonnegative whole damage.";
    const before=combatSnapshot(e), concentrationBefore=combatConcentrationSnapshot(k,e);
    if(fightApplyFoeDamage(k,e,m,amount))combatRecord(e,before,m.name+" took "+amount+" damage",concentrationBefore,k);
  } else m.hp=Math.max(m.hp,Math.min(options.halfHpCap?Math.floor(m.max/2):m.max,m.hp+Math.max(0,amount)));
  Store.save(k);
  return kind === "damage" ? `${m.name} takes ${amount} damage (${m.hp}/${m.max}).${m.hp === 0 ? ` ${m.name} is down.` : ""}` : `${m.name} regains hit points (${m.hp}/${m.max}).`;
}
/* Per-shot targeting (2026-12-17): multi-dart, multi-ray and multi-beam spells (Magic Missile, Scorching Ray, Eldritch Blast) let each shot pick its own target; shots on the same target are added up and applied together. Returns false when there is nothing to aim at, so the caller falls back to the one-target dialog. */
function actShotsDialog(c, R) {
  const T = actTargets(c), foes = T.foes.filter(f => !f.ally), allies = T.foes.filter(f => f.ally);
  if (!foes.length && !allies.length) return false;
  ACTX.c = c; ACTX.r = R; ACTX.shots = R.shots;
  const opt = x => `<option value="${esc(x.id)}">${esc(x.label)}</option>`;
  const groups = [...new Set(T.foes.map(f => f.group))];
  const sel = (cls, extra) => `<select class="${cls}" ${extra || ""}>${groups.map(g => `<optgroup label="${esc(g)}">${T.foes.filter(f => f.group === g).map(opt).join("")}</optgroup>`).join("")}<optgroup label="Characters">${T.pcs.map(opt).join("")}</optgroup></select>`;
  const verb = R.verb || "shot", hits = R.shots.filter(s => s.amount > 0).length;
  const rows = R.shots.map((s, i) => `<tr><td>${cap1(verb)} ${i + 1}</td><td>${esc(s.text)}</td><td>${s.amount > 0 ? `<b>${s.amount}</b>${R.dtype ? " " + esc(String(R.dtype).toLowerCase()) : ""}` : `<span class="muted">miss</span>`}</td><td>${s.amount > 0 ? sel("shot-t", `data-shot="${i}" aria-label="Target of ${esc(verb)} ${i + 1}"`) : "—"}</td></tr>`).join("");
  actDialog(`<h3 id="actTitle">${esc(R.title)}</h3><p style="margin:10px 0">${esc(R.msg)}</p>
    ${hits ? `<div class="field" style="margin:0 0 8px"><label for="shotAll">Send every ${esc(verb)} at</label>${sel("", 'id="shotAll"')}</div>
    <p class="hint" style="margin:0 0 6px">Pick a target for each ${esc(verb)}, such as two on one monster and one on another. Shots at the same target are added together.</p>
    <div style="overflow-x:auto"><table class="foes aoe-res"><thead><tr><th>${cap1(verb)}</th><th>Roll</th><th>Damage</th><th>Target</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="hint">Every ${esc(verb)} missed.</p>`}
    <div class="row" style="justify-content:flex-end;margin-top:14px;flex-wrap:wrap"><button class="btn" type="button" data-actclose style="flex:0 0 auto">${hits ? "Don't apply" : "OK"}</button>${hits ? `<button class="btn primary" type="button" data-shotsapply style="flex:0 0 auto" autofocus>Apply damage</button>` : ""}</div>`);
  const first = (foes[0] || allies[0]).id;
  $$("#actBox select").forEach(x => { x.value = first; });
  return true;
}
function actShotsApply() {
  const R = ACTX.r, c = ACTX.c, by = new Map();
  $$("[data-shot]").forEach(s => { const sh = ACTX.shots[+s.dataset.shot]; if (sh && sh.amount > 0) by.set(s.value, (by.get(s.value) || 0) + sh.amount); });
  const dt = String(R.dtype || "").toLowerCase().trim(), typed = FIGHT_DAMAGE_TYPES.includes(dt) ? dt : "";
  const how = typed ? { damageType: typed, context: "spell", ...(R.elemental ? { bypassType: typed } : {}) } : { rolledDamage: true };
  const msgs = [...by].map(([id, n]) => actApply(id, n, "damage", how));
  actClose(); toast(msgs.join(" "));
}
function actResultDialog(c, R) {
  ACTX.c = c; ACTX.r = R;
  const T = actTargets(c), kind = R.kind === "either" ? "damage" : R.kind, wantFoe = kind === "damage";
  const opt = x => `<option value="${esc(x.id)}">${esc(x.label)}</option>`;
  const groups = [...new Set(T.foes.map(f => f.group))];
  const noFoe = wantFoe && !T.foes.some(f => !f.ally); /* QA 2026-12-17: damage with no foe in a fight starts on no target, so one tap can't hurt you */
  const sel = `<select id="actTarget" aria-label="Target">${noFoe ? `<option value="">Choose a target…</option>` : ""}<optgroup label="Characters">${T.pcs.map(opt).join("")}</optgroup>${groups.map(g => `<optgroup label="${esc(g)}">${T.foes.filter(f => f.group === g).map(opt).join("")}</optgroup>`).join("")}</select>`;
  const kinds = R.kind === "either" ? `<div class="seg" style="margin:10px 0 0"><label class="opt"><input type="radio" name="actKind" value="heal"><span>Heal</span></label><label class="opt"><input type="radio" name="actKind" value="damage" checked><span>Damage</span></label></div>` : "";
  const saveAmount=R.halfAmount??Math.floor(R.amount/2);
  const saveLabel=R.halfAmount===undefined?"Apply half":"Apply on successful save";
  actDialog(`<h3 id="actTitle">${esc(R.title || "Result")}</h3><p style="margin:10px 0">${esc(R.msg)}</p>
    ${R.amount ? `<div class="field" style="margin:0"><label for="actTarget">${kind === "heal" ? "Heal" : kind === "temp" ? "Give temporary hit points to" : "Apply damage to"}</label>${sel}${!T.foes.length && wantFoe ? `<p class="hint" style="margin:6px 0 0">No monsters in an active encounter. Add an encounter in the Campaign Tracker to apply damage to it.</p>` : ""}</div>${kinds}
    <div class="row" style="justify-content:flex-end;margin-top:16px;flex-wrap:wrap"><button class="btn" type="button" data-actclose style="flex:0 0 auto">Don't apply</button>${R.half ? `<button class="btn" type="button" data-actapply="half" style="flex:0 0 auto">${saveLabel} (${saveAmount})</button>` : ""}<button class="btn primary" type="button" data-actapply="full" style="flex:0 0 auto" autofocus>Apply ${R.amount}</button></div>`
    : `<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" type="button" data-actclose style="flex:0 0 auto" autofocus>OK</button></div>`}`);
  const s = $("#actTarget"); if (s) s.value = noFoe ? "" : (wantFoe && T.foes.find(f=>!f.ally)?.id) || "pc:" + c.id;
}
function rthwBiteEmpower(c,amount,mode,eligible){
  if(!revisedRavenloftSpecies(c,"dhampir")||c.death?.dead||!eligible||!Number.isSafeInteger(amount)||amount<=0||!["drain","strengthen"].includes(mode))return "Confirm eligible target and positive actual piercing damage.";
  const r=pcResources(c).find(x=>x.key==="rthwBiteEmpower");if(!r||resLeft(c,r)<1)return "No Vampiric Bite empowerment uses remain.";
  c.used||={};c.used[r.key]=(+c.used[r.key]||0)+1;
  if(mode==="drain")return "Vampiric Bite: restored "+healSelf(c,amount)+" HP.";
  c.rthwBiteBonus=amount;return "Vampiric Bite: +"+amount+" to your next attack roll or ability check within one minute.";
}
function rthwBiteDialog(c){
  ACTX.c=c;
  actDialog(`<h3 id="actTitle">Vampiric Bite empowerment</h3><p class="hint">Record actual piercing damage dealt after resistance or immunity. Confirm that the target is neither a Construct nor Undead.</p><label>Actual piercing damage<input id="rthwBiteDamage" type="number" min="1" step="1" value="1"></label><label><input id="rthwBiteEligible" type="checkbox"> Eligible target damaged by bite</label><label>Empowerment<select id="rthwBiteMode"><option value="drain">Drain · restore HP</option><option value="strengthen">Strengthen · next attack or ability check</option></select></label><div class="row"><button class="btn" type="button" data-actclose>Cancel</button><button class="btn primary" type="button" data-rthw-bite-apply>Confirm empowerment</button></div>`);
}
function dracthyrGlideDialog(c){
  ACTX.c=c;actDialog(`<h3 id="actTitle">Gliding Wings</h3><label>Fall distance in feet<input id="wowFallFeet" type="number" min="0" step="any" value="30"></label><p class="hint">Confirm fall distance, natural form and ability to act. This calculates movement and effective distance only.</p><div class="row"><button class="btn" type="button" data-actclose>Close</button><button class="btn primary" type="button" data-wow-glide>Calculate</button></div><p role="status" data-wow-glide-result></p>`);
}
function wowDamageDialog(c,mode){
  ACTX.c=c;ACTX.wowDamageMode=mode;
  actDialog(`<h3 id="actTitle">${mode==="fall"?"Bouncy":"Nose for Trouble"}</h3><label>Incoming damage<input id="wowDamageAmount" type="number" min="1" step="1" value="10"></label><p class="hint">${mode==="fall"?"Only bludgeoning damage from falling. Calculate before applying damage.":"Only for external damage. Confirming consumes the first-damage reduction."}</p><button class="btn" type="button" data-actclose>Close</button> <button class="btn primary" type="button" data-wow-damage-calc>Calculate</button><p role="status" data-wow-damage-result></p>`);
}
function actDialogClick(e) {
  if(ccDialogClick(e))return;
  if(e.target.closest("[data-companion-track]")){companionEncounterApply();return;}
  if(e.target.closest("[data-summon-track]")){summonTrackApply();return;}
  if(e.target.closest("[data-cannon-fight-go]")){cannonFightApply();return;}
  if(e.target.closest("[data-summon-creatures]")){summonCreatureApply();return;}
  if(e.target.closest("[data-comp-fight-go]")){compFightGo();return;}
  if(e.target.closest("[data-ham-calc]")){
    const input=$("#hamAmount"),n=input.value.trim()===""?NaN:Number(input.value),r=heavyArmorMasterDamage(ACTX.c,n,$("#hamType").value,$("#hamContext").value);
    $("[data-ham-result]").textContent=r===null?"Enter a nonnegative whole damage amount.":"Apply "+r+" damage before resistance/vulnerability (reduction "+(n-r)+").";return;
  }
  if(e.target.closest("[data-wow-damage-calc]")){
    const n=Number($("#wowDamageAmount").value),c=ACTX.c,fall=ACTX.wowDamageMode==="fall";
    if(!Number.isInteger(n)||n<1||(!fall&&!c.wowNoseReady)){$("[data-wow-damage-result]").textContent="Enter positive damage and confirm the feature is available.";return;}
    const adjusted=fall?wowFallDamage(c,n):wowNoseDamage(c,n);
    $("[data-wow-damage-result]").textContent="Apply "+adjusted+" damage after the feature.";
    if(!fall){pcPersist();e.target.closest("[data-wow-damage-calc]").disabled=true;}
    return;
  }
  if(e.target.closest("[data-wow-glide]")){
    const field=$("#wowFallFeet"),r=field.value.trim()===""?null:dracthyrGlide(ACTX.c,Number(field.value));
    $("[data-wow-glide-result]").textContent=r?"Effective fall for damage: "+r.effectiveFall+" ft. Maximum horizontal movement: "+r.horizontal+" ft.":"Gliding is unavailable or the distance is invalid.";return;
  }
  if(e.target.closest("[data-rthw-bite-apply]")){
    const c=ACTX.c,msg=rthwBiteEmpower(c,Number($("#rthwBiteDamage").value),$("#rthwBiteMode").value,$("#rthwBiteEligible").checked);pcPersist();actClose();toast(msg);return;
  }
  if (e.target.closest("[data-shotsapply]") && ACTX.shots) { actShotsApply(); return; }
  const ap = e.target.closest("[data-actapply]");
  if (ap && ACTX.r) {
    const R = ACTX.r, k = R.kind === "either" ? (($("input[name=actKind]:checked") || {}).value || "damage") : R.kind, n = ap.dataset.actapply === "half" ? (R.halfAmount??Math.floor(R.amount / 2)) : R.amount;
    if (!$("#actTarget")?.value) { toast("Choose a target first."); return; }
    const msg = actApply($("#actTarget").value,n,k,{halfHpCap:!!R.halfHpCap,rolledDamage:true}); actClose(); toast(msg); return;
  }
  const spellDiceButton = e.target.closest("[data-spell-dice]");
  if (spellDiceButton) {
    const expression = spellDiceButton.dataset.spellDice;
    const roll = rollDice(expression);
    $("[data-spell-roll]").textContent = roll.text;
    if (ACTX.c) rollLog(ACTX.c, { label: `${ACTX.cast.name} · ${expression}`, total: roll.total, note: roll.text });
    return;
  }
  const rc = e.target.closest("[data-recover]"); if (rc) { recoveryConfirm(); return; }
  if (e.target.closest("[data-castgo]")) { castGo(); return; }
  const lvb = e.target.closest("[data-castlv]"); if (lvb && !lvb.disabled) { castPick(lvb.dataset.castlv); return; }
  if (e.target.closest("[data-mcgo]")) { mcGo(); return; }
  if (e.target.closest("[data-aoeroll]")) { aoeRoll(); return; }
  if (e.target.closest("[data-aoeapply]")) { aoeApply(); return; }
  const hd = e.target.closest("[data-hdroll]"); if (hd) { shortRestRoll(); return; }
  const fin = e.target.closest("[data-restfinish]"); if (fin) { shortRestFinish(); return; }
}
/* ---- choose which spent slots Arcane Recovery or Natural Recovery brings back ---- */
function recoveryDialog(c, name, resKey) {
  const budget = Math.ceil((classFeatureLevel(c, name === "Arcane Recovery" ? "Wizard" : "Druid") || c.level) / 2), spent = [1, 2, 3, 4, 5].map(L => ({ L, n: Math.min(+((c.used || {})["slot" + L]) || 0, (pcResources(c).find(r => r.key === "slot" + L) || { max: 0 }).max) })).filter(x => x.n > 0);
  ACTX.c = c; ACTX.rec = { name, resKey, budget };
  if (!spent.length) { actDialog(`<h3 id="actTitle">${esc(name)}</h3><p style="margin:10px 0">You have no spent spell slots of 5th level or lower to recover.</p><div class="row" style="justify-content:flex-end"><button class="btn primary" type="button" data-actclose style="flex:0 0 auto">OK</button></div>`); return; }
  actDialog(`<h3 id="actTitle">${esc(name)}</h3><p style="margin:10px 0">Recover spent slots with a combined level of up to <b>${budget}</b>.</p>
    ${spent.map(x => `<div class="slot" style="margin:6px 0"><span style="min-width:120px">Level ${x.L} (${x.n} spent)</span><input type="number" min="0" max="${Math.min(x.n, Math.floor(budget / x.L))}" value="0" data-recn="${x.L}" aria-label="Level ${x.L} slots to recover" style="width:70px"></div>`).join("")}
    <p class="hint" id="recSum">0 of ${budget} levels chosen.</p>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" type="button" data-actclose style="flex:0 0 auto">Cancel</button><button class="btn primary" type="button" data-recover style="flex:0 0 auto" disabled>Recover</button></div>`);
}
function recoverySum() {
  const { budget } = ACTX.rec, tot = $$("[data-recn]").reduce((s, i) => s + (+i.value || 0) * +i.dataset.recn, 0);
  $("#recSum").textContent = `${tot} of ${budget} levels chosen.${tot > budget ? " That's too many." : ""}`;
  $("[data-recover]").disabled = !tot || tot > budget;
}
function recoveryConfirm() {
  const c = ACTX.c, { name, resKey, budget } = ACTX.rec, pick = $$("[data-recn]").map(i => [+i.dataset.recn, +i.value || 0]).filter(x => x[1] > 0);
  if (pick.reduce((s, [L, n]) => s + L * n, 0) > budget) return;
  c.used = c.used || {}; const r = pcResources(c).find(x => x.key === resKey);
  if (r && resLeft(c, r) < 1) { actClose(); toast(`No ${name} use left`); return; }
  if (r) c.used[resKey] = (+c.used[resKey] || 0) + 1;
  pick.forEach(([L, n]) => c.used["slot" + L] = Math.max(0, (+c.used["slot" + L] || 0) - n));
  pcPersist(); actClose(); toast(`${name}: recovered ${pick.map(([L, n]) => `${n} level ${L} slot${n > 1 ? "s" : ""}`).join(", ")}`);
}
/* A multiclass character's hit dice by size (QA 2026-12-17): [{ d, max, left }], largest first. c.used.hd stays the total spent;
   c.used.hdBy notes which sizes the short rest spent. Spends made elsewhere (feats, a long rest's regain) are matched up:
   extra regained dice come back largest first, and spends with no size noted come from the smallest dice. */
function hdPools(c) {
  const list = (c.hdList || [c.hd]).map(Number), multi = Array.isArray(c.multi) ? c.multi : [], counts = {};
  const mainLv = Math.max(0, totalLv(c) - multi.reduce((s, m) => s + (+m.lv || 0), 0));
  counts[list[0]] = (counts[list[0]] || 0) + mainLv;
  multi.forEach((m, i) => { const d = list[i + 1] || list[0]; counts[d] = (counts[d] || 0) + (+m.lv || 0); });
  const dice = Object.keys(counts).map(Number).filter(d => d > 0 && counts[d] > 0).sort((a, b) => b - a);
  const used = Math.max(0, +((c.used || {}).hd) || 0), by = {};
  dice.forEach(d => { by[d] = clamp(Math.floor(+(((c.used || {}).hdBy || {})[d]) || 0), 0, counts[d]); });
  let sum = dice.reduce((t, d) => t + by[d], 0);
  for (const d of dice) while (sum > used && by[d] > 0) { by[d]--; sum--; }
  const left = Object.fromEntries(dice.map(d => [d, counts[d] - by[d]]));
  let extra = used - sum;
  for (const d of [...dice].reverse()) { const t = Math.min(extra, left[d]); left[d] -= t; extra -= t; }
  return { pools: dice.map(d => ({ d, max: counts[d], left: Math.max(0, left[d]) })), by };
}
/* ---- short rest: spend hit dice to heal, then regain short-rest abilities ---- */
function shortRestDialog(c) {
  ACTX.c = c; ACTX.log = [];
  const hd = pcResources(c).find(r => r.key === "hd"), left = resLeft(c, hd), { pools } = hdPools(c), mixed = pools.length > 1;
  const first = pools.find(x => x.left > 0) || pools[0] || { d: c.hd };
  actDialog(`<h3 id="actTitle">Short rest</h3><p style="margin:10px 0">An hour of rest. Spend hit dice to heal: each one rolls ${mixed ? "its own class's die" : `a d${c.hd}`} and adds your CON modifier (${sgn(c.mods.con)}).</p>
    ${mixed ? `<label style="display:inline-flex;gap:6px;align-items:center;margin:0 0 8px">Die <select id="srDie" aria-label="Which hit dice to spend">${pools.map(x => `<option value="${x.d}" ${x.d === first.d ? "selected" : ""} ${x.left ? "" : "disabled"}>d${x.d} (${x.left} of ${x.max} left)</option>`).join("")}</select></label>` : ""}
    <p style="margin:0 0 8px"><b>Hit points:</b> <span id="srHp">${c.hpCur}/${c.hp}</span> · <b>Hit dice left:</b> <span id="srHd">${left}/${hd.max}</span></p>
    <div class="row" style="flex-wrap:wrap;gap:8px"><label style="flex:0 0 auto;display:inline-flex;gap:6px;align-items:center">Spend <input type="number" id="srN" min="1" max="${mixed ? Math.min(left, first.left) : left}" value="${left ? 1 : 0}" style="width:64px" ${left ? "" : "disabled"}> hit dice</label><button class="btn" type="button" data-hdroll style="flex:0 0 auto" ${left ? "" : "disabled"}>Roll and heal</button></div>
    <div id="srLog" class="hint"></div>
    ${featTaken(c,"Chef")?`<label class="check"><input type="checkbox" id="srChefMeal"><span>Confirm I ate a qualifying Chef meal and spent a Hit Die to heal during this rest (extra 1d8 once).</span></label>`:""}
    ${edOf(c)==="2024"&&classFeatureLevel(c,"Sorcerer")>=5&&resLeft(c,pcResources(c).find(r=>r.key==="sorcerousRestore"))>0?`<label class="check"><input type="checkbox" id="srSorcerousRestoration"><span>Use Sorcerous Restoration (regain up to ${Math.floor(classFeatureLevel(c,"Sorcerer")/2)} Sorcery Points)</span></label>`:""}
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" type="button" data-actclose style="flex:0 0 auto">Cancel</button><button class="btn primary" type="button" data-restfinish style="flex:0 0 auto" autofocus>Finish short rest</button></div>`);
  const die = $("#srDie"); /* picking another die size sets the most you can spend to what's left of that size */
  if (die) die.addEventListener("change", () => { const cur = hdPools(c).pools.find(x => x.d === +die.value), n = $("#srN"); if (!cur || !n) return; n.max = Math.min(resLeft(c, hd), cur.left); if (+n.value > +n.max) n.value = n.max; });
}
function azeriteDice(c){const lv=totalLv(c);return (1+(lv>=5)+(lv>=11)+(lv>=17))+"d10";}
function quietContemplationBonus(c,n){return azerothSpecies(c,"earthen")||azerothSpecies(c,"pandaren")?Math.max(0,Math.trunc(n)||0):0;}
function resolveGraveHealing(c,n){
  if(!azerothSpecies(c,"forsaken")||!Number.isInteger(n)||n<0||!c.wowGravePending||n>c.wowGravePending)return 0;
  delete c.wowGravePending;return healSelf(c,n);
}
function mushroomRestfulSelf(c,hitDiceHealing){
  if(!tomeLineage(c,"mushroomfolk","Favored")||c.tomeRestfulSporesUsed||hitDiceHealing<=0)return 0;
  c.tomeRestfulSporesUsed=true;
  return healSelf(c,c.prof);
}
function shortRestRoll() {
  if(darakhulHungerBlocked(ACTX.c)){toast("Hunger for Flesh prevents healing. Record the recovery meal first.");return;}
  const c = ACTX.c, hd = pcResources(c).find(r => r.key === "hd"), hp = hdPools(c), pick = $("#srDie") && hp.pools.find(x => x.d === +$("#srDie").value);
  const die = pick ? pick.d : c.hd, n = clamp(parseInt($("#srN").value) || 0, 0, Math.min(resLeft(c, hd), pick ? pick.left : Infinity)); if (!n) return;
  c.used = c.used || {}; c.used.hd = (+c.used.hd || 0) + n;
  if (pick) { hp.by[die] = (hp.by[die] || 0) + n; c.used.hdBy = hp.by; }
  const rolls = Array.from({ length: n }, () => wowRestDie(c,1+Math.floor(Math.random()*die))), tot = rolls.reduce((s, x) => s + x, 0), bonus=quietContemplationBonus(c,n), got = healSelf(c, tot+bonus);
  const spores=mushroomRestfulSelf(c,got);
  ACTX.log.push(`${n}d${die}${c.mods.con ? ` ${sgn(c.mods.con)} each` : ""}: ${rolls.join(" + ")} = ${tot}${bonus?` + ${bonus} ${azerothSpecies(c,"pandaren")?"Inner Peace":"Quiet Contemplation"}`:""}, healed ${got}${spores?`, Restful Spores +${spores}`:""}`);
  pcPersist();
  const left = resLeft(c, hd);
  $("#srHp").textContent = `${c.hpCur}/${c.hp}`; $("#srHd").textContent = `${left}/${hd.max}`; $("#srLog").innerHTML = ACTX.log.map(esc).join("<br>");
  $("#srN").max = left; $("#srN").value = left ? 1 : 0; $("#srN").disabled = !left; $("[data-hdroll]").disabled = !left;
  if ($("#srDie")) { const P = hdPools(c).pools; $("#srDie").innerHTML = P.map(x => `<option value="${x.d}" ${x.d === die && x.left ? "selected" : ""} ${x.left ? "" : "disabled"}>d${x.d} (${x.left} of ${x.max} left)</option>`).join(""); const cur = P.find(x => x.d === +$("#srDie").value); if (cur) $("#srN").max = Math.min(left, cur.left); }
}
function shortRestFinish() {
  const c = ACTX.c, restoreSorcery=!!$("#srSorcerousRestoration")?.checked||edOf(c)==="2014", back = pcRest(c, "short"), fxEnded = c.fxEnded; delete c.fxEnded;
  if(restoreSorcery){const n=sorcerousRestoration(c);if(n)back.push(n+" Sorcery Points");}
  if($("#srChefMeal")?.checked&&ACTX.log.length&&!c.death?.dead&&!darakhulHungerBlocked(c)){const n=healSelf(c,rollDice("1d8").total);back.push("Chef meal: "+n+" HP");}
  pcPersist();
  const healed = ACTX.log.length ? ` Hit points ${c.hpCur}/${c.hp}.` : "";
  toast(`${c.name} takes a short rest${back.length ? `: ${back.join(", ").toLowerCase()} regained` : ""}.${healed}${fxEnded ? " Active abilities ended." : ""}`);
  // offer slot recovery while resting
  const rec = pcAbilities(c).find(a => (a.name === "Arcane Recovery" || a.name === "Natural Recovery") && a.res && resLeft(c, pcResources(c).find(r => r.key === a.res)) > 0);
  const spentSlots = [1, 2, 3, 4, 5].some(L => +((c.used || {})["slot" + L]) > 0);
  if (rec && spentSlots) recoveryDialog(c, rec.name, rec.res); else actClose();
}
/* ---- Wild Shape: pick a beast; its AC, speeds and attacks replace yours ---- */
const crText = v => v === 0.125 ? "1/8" : v === 0.25 ? "1/4" : v === 0.5 ? "1/2" : String(v);
/* the Druid's subclass, whether Druid is the first class or a multiclass */
function druidSub(c) { return c.cls === "Druid" ? c.subclass : ((c.multi || []).find(x => x.cls === "Druid") || {}).subclass; }
function wildShapeLimit(c) {
  const lv = clsLv(c, "Druid") || c.level, ed = edOf(c), moon = druidSub(c) === "Circle of the Moon";
  let cr = lv >= 8 ? 1 : lv >= 4 ? 0.5 : 0.25;
  if (moon) cr = ed === "2024" ? Math.max(1, Math.floor(lv / 3)) : lv >= 6 ? Math.floor(lv / 3) : 1;
  if (druidSub(c) === "Circle of the Many" && lv >= 2) cr = lv >= 6 ? Math.floor(lv / 3) : 1;
  const wind = druidSub(c) === "Circle of Wind" && lv >= 2;
  return { cr, noFly: lv < 8 && !wind, noSwim: ed === "2014" && lv < 4 };
}
/* the extra books' beasts join the list once their file has loaded (it loads on first need, then the sheet redraws once) */
let wildExtraWait = false;
function wildBeasts(c) {
  if (!extraMonstersReady && !wildExtraWait) { wildExtraWait = true; dmLoadExtraMonsters().then(ok => { wildExtraWait = false; if (ok && location.hash === "#roster" && rosterCur()) renderRosterMain(); }); }
  bsLoad(); const L = wildShapeLimit(c);
  return BS.data[edOf(c) === "2014" ? "2014" : "2024"].filter(m => !monsterReferenceOnly(m) && (m.type === "beast" || (drElementalForms(c) && drIsElemental(m))) && beastFormRecord(bsPrintingRef(m,edOf(c)),BS.data)===m && m.cr <= (m.type === "beast" ? L.cr : 5) && !(L.noFly && /fly/i.test(m.speed)) && !(L.noSwim && /swim/i.test(m.speed))).sort((a, b) => a.cr - b.cr || a.n.localeCompare(b.n));
}
function isLegacyBeastForm(id){return typeof id==="string"&&/^(?:2014|2024)-\d+$/.test(id);}
function beastFormRef(id){
  if(isLegacyBeastForm(id))return LEGACY_BEAST_FORM_REFS[id]||null;
  if(typeof id!=="string")return null;
  try{const x=JSON.parse(id);return Array.isArray(x)&&x.length===4&&["2014","2024"].includes(x[0])&&typeof x[1]==="string"&&typeof x[2]==="string"&&(x[3]===null||Number.isFinite(x[3]))?JSON.stringify(x):null;}catch{return null;}
}
function beastFormLabel(m){return m.n+" (CR "+crText(m.cr)+") · "+(m.src?dmBook(m.src).short:"SRD")+(m.page!=null?" · p. "+m.page:"");}
function beastFormRecord(id,pool){
  const ref=beastFormRef(id);if(!ref)return null;
  const ed=JSON.parse(ref)[0],matches=(pool[ed]||[]).filter(x=>(x.type==="beast"||drIsElemental(x))&&bsPrintingRef(x,ed)===ref);
  return matches.length===1&&!matches[0].archiveMonster&&!monsterReferenceOnly(matches[0])?matches[0]:null;
}
function beastForm(id) {
  bsLoad(); const m=beastFormRecord(id,BS.data);if(!m)return null;
  const sp = {}; String(m.speed).split(",").forEach(p => { const mm = p.trim().match(/^(?:(fly|swim|climb|burrow)\s+)?(\d+)\s*ft/i); if (mm) sp[(mm[1] || "walk").toLowerCase()] = +mm[2]; });
  const attacks = (m.actions || []).map(([n, t0]) => {
    const t = String(t0 || "").replace(/[_*]/g, ""); /* Black Flag marks "_Melee Weapon Attack:_" in italics (QA-2, 2026-11-24) */
    const hit = (t.match(/Attack(?: Roll)?:\s*\+(\d+)/) || [])[1], d = t.match(/(\d+)\s*\((\d+d\d+)\s*(?:([+\-−])\s*(\d+))?\)\s*([A-Za-z]+) damage/);
    /* a tiny beast's flat damage, "Hit: 1 piercing damage" or "1 Piercing damage" (QA-4, 2026-11-23) */
    const flat = !d && t.match(/(?:Hit:\s*|ft\.\s+|\.\s+)(\d+)\s+(acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder)(?: damage|\.|$)/i); /* ToB3 writes "1 piercing." */
    /* book-reference style, "Melee attack +5, reach 5 ft. Damage listed: 1d8 + 3 piercing" (QA-6, 2026-11-24) */
    const ref = !d && !flat && t.match(/\b(?:Melee|Ranged) attack \+(\d+)[^.]*\..*?Damage listed:\s*(\d+d\d+)\s*(?:([+\-−])\s*(\d+))?\s*(acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder)/i);
    if (ref) return { name: n, hit: +ref[1], die: ref[2], mod: ref[3] ? (ref[3] === "+" ? 1 : -1) * +ref[4] : 0, type: ref[5].toLowerCase(), melee: /Melee/.test(t), prof: true, beast: true, ab: "beast" };
    if (hit === undefined || (!d && !flat)) return null;
    if (flat) return { name: n, hit: +hit, die: "", mod: +flat[1], type: flat[2].toLowerCase(), melee: /Melee/.test(t), prof: true, beast: true, ab: "beast" };
    return { name: n, hit: +hit, die: d[2], mod: d[3] ? (d[3] === "+" ? 1 : -1) * +d[4] : 0, type: d[5].toLowerCase(), melee: /Melee/.test(t), prof: true, beast: true, ab: "beast" };
  }).filter(Boolean);
  return { m, sp, attacks };
}
/* ---- area effects: pick every creature caught in it; each gets its own damage roll and its own saving throw ---- */
const AB_KEY = { str: "Str", dex: "Dex", con: "Con", int: "Int", wis: "Wis", cha: "Cha" };
// a monster's saving throw bonus from its stat block (by its stat name), or null when the app doesn't know it
function foeSaveBonus(m, ab, ed, campaign) {
  if(allyStatic(m))return encounterAllySaveBonus(m,campaign,ab);
  bsLoad();
  const edition=m.statEdition||ed;
  let sb;
  if(campaign||m.statRef){
    sb=fightMonster(m,campaign)?.mon;
  }else{
    const name=String(m.stat||m.name||"").replace(/\s+\d+$/,"").toLowerCase();
    const matches=(BS.data[edition]||[]).filter(x=>x.n.toLowerCase()===name);
    sb=matches.length===1?matches[0]:null;
  }
  if(!sb||monsterReferenceOnly(sb))return null;
  const listed=(sb.saves||[]).find(x=>x.startsWith(AB_KEY[ab]+" "));
  if(listed){const value=Number(listed.split(" ")[1]);return Number.isFinite(value)?value:null;}
  const score=sb.scores?.[["str","dex","con","int","wis","cha"].indexOf(ab)];
  return Number.isFinite(score)?mod(score):null;
}
function pcSaveBonus(p, ab) { return (p.mods || {})[ab] + ((p.saves || []).includes(ab) ? p.prof : 0) + itemSaveBonus(p); }
// remembered between uses: separate rolls (default) or one shared roll
const aoeShared = () => { try { return localStorage.getItem("dmforge.aoeShared") === "1"; } catch { return false; } };
function aoeTargets(c, ed, includeSelf=false) {
  const T = actTargets(c), out = [];
  T.foes.forEach(f => { const [, k, e, id] = f.id.split(":"), camp = Store.get(k), enc = camp && camp.encounters.find(x => x.id === e), m = enc && enc.enemies.find(x => x.id === id); if (m) out.push({ id: f.id, label: f.label, group: f.group, foe: m, campaign:camp, encounter:enc, ally: f.ally }); });
  T.pcs.filter(x => includeSelf||!x.self).forEach(x => out.push({ id: x.id, label: x.label, group: "Characters", pc: x.self ? c : standardPCById(x.id.slice(3)) }));
  return out;
}
function actAoeDialog(c, R) {
  ACTX.c = c; ACTX.r = R; ACTX.aoe = null;
  const L = aoeTargets(c, edOf(c), R.includeSelf), groups = [...new Set(L.map(t => t.group))];
  actDialog(`<h3 id="actTitle">${esc(R.title)}</h3><p style="margin:10px 0">${esc(R.desc)}</p>
    ${L.length ? `<p class="hint" style="margin:0 0 6px">${R.singleTarget ? "Select the target" : "Tick every creature in the area"}${R.save ? `. Each one makes its own ${R.save.toUpperCase()} save against DC ${R.dc}` : ""}.</p>
      <div class="aoe-list">${groups.map(g => `<fieldset><legend>${esc(g)}</legend>${L.filter(t => t.group === g).map(t => `<label class="aoe-t"><input type="${R.singleTarget ? "radio" : "checkbox"}" name="aoeTarget" data-aoet="${esc(t.id)}" ${t.foe && !t.ally && !R.singleTarget && !R.chooseTargets ? "checked" : ""}> ${esc(t.label)}</label>`).join("")}</fieldset>`).join("")}</div>
      <div class="seg" role="radiogroup" aria-label="Damage rolls" style="margin-top:10px"><label class="opt"><input type="radio" name="aoeShare" value="0" ${aoeShared() ? "" : "checked"}><span>Separate ${esc(R.expr)} roll for each target</span></label><label class="opt"><input type="radio" name="aoeShare" value="1" ${aoeShared() ? "checked" : ""}><span>One shared roll for everyone (rules as written)</span></label></div>
      <div class="row" style="justify-content:flex-end;margin-top:14px;flex-wrap:wrap"><button class="btn" type="button" data-actclose style="flex:0 0 auto">Cancel</button><button class="btn primary" type="button" data-aoeroll style="flex:0 0 auto" autofocus>Roll damage</button></div>`
    : `<p class="hint">No creatures to target. Add an encounter with monsters in the Campaign Tracker, or other characters on the Characters tab.</p><div class="row" style="justify-content:flex-end"><button class="btn primary" type="button" data-actclose style="flex:0 0 auto">OK</button></div>`}`);
}
// Area saves share the exact-printing encounter save engine. Unknown results require DM confirmation.
function aoeSavePreview(target,ability,dc,roller=d20){
  if(!target)return null;
  const w=target.foe?{t:"foe",m:target.foe,id:target.foe.id}:target.pc?{t:"pc",pc:target.pc}:null;
  if(!w)return null;
  return fightSavePreview(fightSaveTargetSpec(target.campaign,target.encounter,w,ability,dc,false),"normal",roller);
}
/* C8.1: Evasion for heroes (Rogue, Monk, Hunter) and monsters with the trait, besides the homunculus companion */
function aoeTargetEvasion(t,R){
  if(!t||R.save!=="dex"||R.noneOnSave)return false;
  if(companionAreaEvasion(t,R.save,R.noneOnSave))return true;
  if(t.pc)return areaEvasionPC(t.pc);
  return !!(t.foe&&t.encounter&&!t.foe.summoned?.companion&&areaEvasionFoe(t.campaign,t.encounter,t.foe));
}
/* C8.1: the damage type, when it's one the defenses know; each target's resistance, immunity and vulnerability then apply */
function aoeDamageType(R){const t=String(R.dtype||"").toLowerCase().trim();return FIGHT_DAMAGE_TYPES.includes(t)?t:"";}
function aoeSaveDamage(row,noneOnSave){
  if(!row.save)return row.dmg.total;
  if(typeof row.saveOk!=="boolean")return null;
  if(row.evasion&&!noneOnSave)return companionEvasionDamage(row.dmg.total,row.saveOk);
  return row.saveOk?(noneOnSave?0:Math.floor(row.dmg.total/2)):row.dmg.total;
}

function aoeRoll() {
  const c = ACTX.c, R = ACTX.r, ed = edOf(c), L = aoeTargets(c, ed, R.includeSelf), ids = $$("[data-aoet]").filter(i => i.checked).map(i => i.dataset.aoet);
  if (!ids.length) { toast("Tick at least one creature"); return; }
  if(ids.some(id=>!L.some(t=>t.id===id&&(t.foe||t.pc)))){toast("A target changed or is missing. Close and reopen the area effect.");return;}
  const shared = (($("input[name=aoeShare]:checked") || {}).value) === "1"; try { localStorage.setItem("dmforge.aoeShared", shared ? "1" : "0"); } catch { }
  const damageRoll=()=>R.elementalSpell?elementalSpellRoll(c,R.expr,R.dtype):rollDice(R.expr);
  const one = shared ? damageRoll() : null;
  ACTX.aoe = ids.map(id => {
    const t = L.find(x => x.id === id), dmg = one || damageRoll();
    let save = null;
    if (R.save) {
      save=aoeSavePreview(t,R.save,R.dc)||{ok:null,text:"Saving throw unresolved; confirm success or failure manually."};
    }
    return { id, name: t.foe ? t.foe.name : t.pc.name, dmg, save, evasion:!!save&&aoeTargetEvasion(t,R) };
  });
  const amt = r => aoeSaveDamage(r,R.noneOnSave);
  ACTX.aoe.forEach(r => r.saveOk = r.save ? r.save.ok : false);
  const row = (r, i) => `<tr><td><b>${esc(r.name)}</b></td><td>${one ? (i ? `<span class="muted">same roll</span>` : esc(r.dmg.text)) : esc(r.dmg.text)}</td><td>${r.save ? `${esc(r.save.text)}<br><select data-aoeok="${i}" aria-label="${esc(r.name)} save result">${r.saveOk===null?`<option value="" selected>Confirm manually</option>`:""}<option value="0" ${r.saveOk===false?"selected":""}>Failed: ${r.evasion?"half damage (Evasion)":"full damage"}</option><option value="1" ${r.saveOk===true ? "selected" : ""}>Saved: ${r.evasion?"no damage (Evasion)":R.noneOnSave ? "no damage" : "half damage"}</option></select>` : "No save"}</td><td class="aoe-amt" data-aoeamt="${i}">${amt(r)??"Pending"}</td></tr>`;
  ACTX.aoeAmt = amt;
  $("#actBox").innerHTML = `<h3 id="actTitle">${esc(R.title)}</h3>${R.note ? `<p class="hint" style="margin:8px 0 0">${esc(R.note)}</p>` : ""}
    ${one ? `<p style="margin:8px 0 0"><b>Shared damage roll:</b> ${esc(one.text)}</p>` : ""}<div style="overflow-x:auto;margin-top:10px"><table class="foes aoe-res"><thead><tr><th>Target</th><th>Damage roll${one ? " (shared)" : ""}</th><th>Saving throw</th><th>${esc(R.dtype || "")} damage${aoeDamageType(R) ? " (before each one's resistance)" : ""}</th></tr></thead><tbody>${ACTX.aoe.map(row).join("")}</tbody></table></div>
    <div class="row" style="justify-content:flex-end;margin-top:14px;flex-wrap:wrap"><button class="btn" type="button" data-actclose style="flex:0 0 auto">Don't apply</button><button class="btn primary" type="button" data-aoeapply style="flex:0 0 auto" autofocus>Apply to all</button></div>`;
  const f = $("#actBox [autofocus]"); if (f) f.focus();
}
function aoeApply() {
  if(!ACTX.aoe||ACTX.aoe.some(r=>ACTX.aoeAmt(r)===null)){toast("Confirm all unresolved saving throws before applying damage.");return;}
  const current=aoeTargets(ACTX.c,edOf(ACTX.c),ACTX.r.includeSelf);
  if(ACTX.aoe.some(r=>{
    const target=current.find(t=>t.id===r.id);
    return !!r.evasion!== (!!r.save&&aoeTargetEvasion(target,ACTX.r));
  })){toast("Evasion eligibility changed. Reopen the area effect to resolve it safely.");return;}
  const type=aoeDamageType(ACTX.r),how=type?{damageType:type,context:ACTX.r.spell?"spell":"other",...(ACTX.r.elementalSpell?{bypassType:type}:{})}:{rolledDamage:true};
  const msgs = ACTX.aoe.map(r => { const n = ACTX.aoeAmt(r); return n ? actApply(r.id, n, "damage",how) : `${r.name} takes no damage.`; });
  const R = ACTX.r, c = ACTX.c;
  if(R.healPerFailedTarget){
    const count=ACTX.aoe.filter(target=>target.save&&!target.saveOk).length;
    if(count)msgs.push(actApply("pc:"+c.id,count*R.healPerFailedTarget,"heal"));
  }
  actClose(); toast(msgs.join(" "));
  if (R.heal) actResultDialog(c, { title: `${R.title}: healing`, msg: `One creature of your choice in the area regains ${R.heal} hit points.`, amount: R.heal, kind: "heal" });
}

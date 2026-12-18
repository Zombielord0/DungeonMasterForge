/* Generic, DM-only encounter mechanics. Config and live state are kept in the encounter,
   not on the monster or player-facing feed. All mutations use the normal combat undo. */
const BOSS_SCHEMA = "dmforge-boss-kit";
function bossInt(v, min, max, fallback = min) { const n = Number(v); return v === "" || v == null || !Number.isFinite(n) ? fallback : Math.max(min, Math.min(max, Math.trunc(n))); }
function bossText(v, n = 4000) { return String(v ?? "").trim().slice(0, n); }
function bossConfig(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error("Expected a boss configuration object.");
  const list = (v, limit, fn) => (Array.isArray(v) ? v : []).slice(0, limit).map(fn);
  const ids = new Set();
  const id = (v, i, prefix) => { const k = bossText(v, 80) || prefix + (i + 1); if (!/^[a-zA-Z0-9_-]+$/.test(k) || ["__proto__","constructor","prototype"].includes(k)) throw Error("Invalid ID: "+k); if (ids.has(k)) throw Error("Duplicate ID: " + k); ids.add(k); return k; };
  const location = o => ({x:o.x===""||o.x==null?null:bossInt(o.x,0,999),y:o.y===""||o.y==null?null:bossInt(o.y,0,999),radius:bossInt(o.radius,0,60,0),visible:o.visible===true,publicLabel:bossText(o.publicLabel,60)});
  const objects = list(raw.objects, 40, (o, i) => ({ id: id(o.id,i,"object"), name: bossText(o.name,120) || "Object", ac: bossInt(o.ac,1,40,15), hp: bossInt(o.hp,1,9999,30), threshold: bossInt(o.threshold,0,999,0), dc: bossInt(o.dc,0,40,0), immunities: bossText(o.immunities,300), text: bossText(o.text), ...location(o) }));
  const clocks = list(raw.clocks, 20, (o,i) => ({id:id(o.id,i,"clock"), name:bossText(o.name,120)||"Clock", max:bossInt(o.max,1,100,6), auto:o.auto !== false, stopOnObjects:list(o.stopOnObjects,40,x=>bossText(x,80)).filter(Boolean), stopOnClocks:list(o.stopOnClocks,20,x=>bossText(x,80)).filter(Boolean), visible:o.visible===true,publicLabel:bossText(o.publicLabel,60), text:bossText(o.text)}));
  const actions = list(raw.actions, 40, (a,i) => ({ id:id(a.id,i,"action"), name:bossText(a.name,120)||"Lair action", text:bossText(a.text), requires:bossText(a.requires,80), uses:bossInt(a.uses,0,99,0), heal:bossInt(a.heal,0,999,0), delay:bossInt(a.delay,0,20,0), duration:bossInt(a.duration,0,20,0), ...location(a) }));
  for (const a of actions) if (a.requires && !objects.some(o=>o.id===a.requires)) throw Error("Unknown required object: "+a.requires);
  for(const k of clocks){for(const id of k.stopOnObjects)if(!objects.some(o=>o.id===id))throw Error("Unknown stop object: "+id);for(const id of k.stopOnClocks)if(id===k.id||!clocks.some(c=>c.id===id))throw Error("Invalid stop clock: "+id);}
  const phases = list(raw.phases, 12, (p,i) => ({id:id(p.id,i,"phase"),name:bossText(p.name,120)||"Phase",hp:bossInt(p.hp,1,99999,1),text:bossText(p.text)})).sort((a,b)=>b.hp-a.hp);
  const powers = list(raw.powers, 60, (p,i) => ({id:id(p.id,i,"power"),name:bossText(p.name,120)||"Power",text:bossText(p.text),max:bossInt(p.max,1,99,1),reset:["turn","round","manual"].includes(p.reset)?p.reset:"manual",recharge:p.recharge==null||p.recharge===""?0:bossInt(p.recharge,0,6,0)}));
  const legendaryActions=list(raw.legendaryActions,40,(p,i)=>({id:id(p.id,i,"legend"),name:bossText(p.name,120)||"Legendary action",text:bossText(p.text),cost:bossInt(p.cost,1,20,1)}));
  const slots = Array.from({length:9},(_,i)=>bossInt((raw.slots||[])[i],0,30,0));
  return { app:BOSS_SCHEMA,v:1, name:bossText(raw.name,120)||"Boss & lair", initiative:bossInt(raw.initiative,-50,100,20), repeat:raw.repeat===true, owner:bossText(raw.owner,120), mapKey:bossText(raw.mapKey,300), legendary:bossInt(raw.legendary,0,20,0), resistance:bossInt(raw.resistance,0,20,0), slots, actions, objects, clocks, phases, powers, legendaryActions, regional:bossText(raw.regional,12000) };
}
function bossFresh(config) {
  return {config, state:{resolved:0,pending:0,last:"",lastRound:0,used:{},effects:[],objects:Object.fromEntries(config.objects.map(o=>[o.id,{hp:o.hp,disabled:false}])),clocks:Object.fromEntries(config.clocks.map(o=>[o.id,{value:0,stopped:false}])),phases:[],powers:Object.fromEntries(config.powers.map(p=>[p.id,p.max])),legendary:config.legendary,resistance:config.resistance,slots:config.slots.slice(),rechargeRolls:{},legendaryWindow:""}};
}
function bossOwner(e) { const id=e.bossKit?.config.owner; return id ? e.enemies.find(m=>m.id===id) : null; }
function bossCanAct(e) { const b=e.bossKit, m=bossOwner(e); return !b.config.owner || !!m && m.hp>0 && !(m.conds||[]).some(c=>["incapacitated","unconscious","paralyzed","petrified","stunned"].includes(c.k)); }
function bossAvailable(e,a) { const b=e.bossKit,s=b.state,o=a.requires&&s.objects[a.requires]; return bossCanAct(e)&&(!a.requires||o&&o.hp>0&&!o.disabled)&&(!a.uses||(s.used[a.id]||0)<a.uses)&&(b.config.repeat||s.last!==a.id||s.lastRound!==s.pending-1); }
function bossMark(e, round) { const b=e.bossKit; if(b&&b.config.actions.length&&round>0&&b.state.resolved<round&&!b.state.pending) b.state.pending=round; }
function bossDependencies(e){const b=e.bossKit;if(!b)return;const s=b.state;for(const k of b.config.clocks){if((k.stopOnObjects||[]).some(id=>s.objects[id]&&(s.objects[id].disabled||s.objects[id].hp===0))||(k.stopOnClocks||[]).some(id=>{const c=b.config.clocks.find(x=>x.id===id);return c&&s.clocks[id]?.value>=c.max;}))s.clocks[k.id].stopped=true;}s.effects=(s.effects||[]).filter(f=>{const a=b.config.actions.find(x=>x.id===f.id);return a&&(!a.requires||s.objects[a.requires]?.hp>0&&!s.objects[a.requires]?.disabled);});}
function bossPhase(e) { const b=e.bossKit,m=bossOwner(e); if(!b||!m||m.hp<=0)return; for(const p of b.config.phases) if(m.hp<=p.hp&&!b.state.phases.includes(p.id)) b.state.phases.push(p.id); }
function bossOnTurn(c,e,prevTurn,prevRound) {
  const b=e.bossKit;if(!b)return;const s=b.state, cfg=b.config, round=e.round||0;
  bossDependencies(e);
  if(round>prevRound&&prevRound>0) {
    for(const k of cfg.clocks){const v=s.clocks[k.id];if(k.auto&&!v.stopped)v.value=Math.min(k.max,v.value+1);}
    for(const p of cfg.powers)if(p.reset==="round")s.powers[p.id]=p.max;
  }
  if(e.turn&&e.turn===cfg.owner){s.legendary=cfg.legendary;for(const p of cfg.powers)if(p.reset==="turn")s.powers[p.id]=p.max;}
  const cur=encOrder(c,e).find(o=>o.key===e.turn);
  if(cur&&cur.init<cfg.initiative)bossMark(e,round);
  bossPhase(e);
}
/* Stop before crossing initiative (ties go first) or wrapping a round. Resolve/skip explicitly,
   then Next turn continues. When the first creature rolls below initiative, bossOnTurn marks it. */
function bossGate(c,e) {
  const b=e.bossKit;if(!b||!b.config.actions.length)return false;
  if(b.state.pending)return true;
  const order=encOrder(c,e).filter(o=>!o.down), i=order.findIndex(o=>o.key===e.turn), r=e.round||1;
  if(i>=0&&b.state.resolved<r&&(i===order.length-1||order[i+1].init<b.config.initiative)){bossMark(e,r);return !!b.state.pending;}
  return false;
}
function bossResolve(e,a) {
  const b=e.bossKit,s=b.state;if(!s.pending)throw Error("No pending lair turn.");
  s.effects=(s.effects||[]).filter(f=>f.end>s.pending);
  if(a){if(!bossAvailable(e,a))throw Error("This action is unavailable.");s.used[a.id]=(s.used[a.id]||0)+1;s.last=a.id;s.lastRound=s.pending;const m=bossOwner(e);if(a.heal&&m&&m.hp>0)m.hp=Math.min(m.max,m.hp+a.heal);if(a.delay||a.duration)(s.effects||=([])).push({id:a.id,due:s.pending+(a.delay||0),end:s.pending+(a.delay||0)+(a.duration||0)});}
  s.resolved=s.pending;s.pending=0;
}
// Seed only explicit resource declarations; missing or summary-only mechanics are manual.
function bossResourceSeed(mon, ed) {
  const slots=Array(9).fill(0),powers=[],legendaryActions=[];
  let resistance=0,legendary=0;
  if(!mon)return {slots,powers,legendaryActions,resistance,legendary};
  const valid=t=>typeof t==="string"&&t.trim()&&!/\b(?:placeholder|rules text (?:is )?(?:unavailable|not included|not reproduced)|see (?:the )?(?:sourcebook|book) for (?:the )?(?:full|complete) rules)\b/i.test(t);
  const clean=t=>t.replace(/[*_]/g,"").trim();
  const add=(name,text,max,recharge=0)=>{
    if(!Number.isInteger(max)||max<1||max>99||powers.length>=60)return;
    powers.push({id:"seedpower"+(powers.length+1),name,text,max,reset:"manual",recharge});
  };
  for(const section of ["traits","actions","bonus","reacts","legend"]){
    for(const row of mon[section]||[]){
      if(!Array.isArray(row)||!valid(row[0])||!valid(row[1]))continue;
      const name=clean(row[0]),text=clean(row[1]);
      const lr=/^Legendary Resistance\s*\((\d+)\s*\/\s*Day(?:,?\s*or\s*\d+\s*\/\s*Day in (?:Lair|Domain))?\)$/i.exec(name);
      if(lr){resistance=+lr[1];continue;}
      const daily=/\((\d+)\s*\/\s*Day\)$/i.exec(name);
      const recharge=/\(Recharge\s+(?:([2-5])\s*[-–—]\s*6|(6))\)$/i.exec(name);
      if(daily)add(name,text,+daily[1]);
      if(recharge)add(name,text,1,+(recharge[1]||recharge[2]));
      if(/^(?:Innate\s+)?Spellcasting\b/i.test(name)){
        for(const line of text.split("\n")){
          const l=line.replace(/^\s*[-•]\s*/,"").trim();
          const slot=/^([1-9])(?:st|nd|rd|th)\s+level\s*\((\d+)\s+slots?\)\s*:/i.exec(l);
          if(slot){slots[+slot[1]-1]=Math.max(slots[+slot[1]-1],Math.min(30,+slot[2]));continue;}
          const uses=/^(\d+)\s*\/\s*day(\s+each)?\s*:\s*(.+)$/i.exec(l);
          if(!uses)continue;
          const spells=uses[3].split(",").map(x=>x.trim());
          if(uses[2]){
            // Parenthesized or otherwise ambiguous names remain for manual setup.
            if(spells.every(x=>/^[\p{L}\p{N}][\p{L}\p{N} '’\-]*$/u.test(x)))for(const spell of spells)add(spell+" ("+uses[1]+"/day)",name+" — "+l,+uses[1]);
          }else add(name+" ("+uses[1]+"/day pool)",l,+uses[1]);
        }
      }
      if(section==="legend"){
        const printed=/\(Costs?\s+(\d+)\s+Actions?\)$/i.exec(name);
        if(/\bcosts?\b/i.test(name)&&!printed)continue;
        const cost=printed?+printed[1]:1;
        if(cost>=1&&cost<=20)legendaryActions.push({id:"seedlegend"+(legendaryActions.length+1),name,text,cost});
      }
    }
  }
  if(legendaryActions.length)legendary=Number.isInteger(mon.legN)&&mon.legN>=0?mon.legN:3;
  return {slots,powers,legendaryActions,resistance,legendary};
}
function bossSeed(c, e, ownerId) {
  const m=e.enemies.find(x=>x.id===ownerId)||e.enemies.find(x=>x.boss)||e.enemies[0];
  const f=m&&fightMonster(m,c), mon=f?.mon;
  const entry=m&&!m.statRef&&campaignCreature(c,m.stat);
  const stored=entry&&(!m.statEdition||entry.ed===m.statEdition)?entry:null;
  const kit=mon?.bossKit||stored?.bossKit;
  /* Phase 14: a builder monster's boss phases, unless its boss kit has its own */
  const phases=(Array.isArray(mon?.phases)?mon.phases:Array.isArray(stored?.phases)?stored.phases:[]).map(p=>({name:p.name,hp:p.hp,text:p.text}));
  if(kit) return bossConfig({...kit,phases:kit.phases?.length?kit.phases:phases,owner:m.id});
  const incomplete=mon&&(mon.ref||mon.referenceOnly||mon.referenceSummary||mon.rulesSummary||mon.pend||(mon.src&&dmBook(mon.src)?.lic==="reference"));
  const lair=incomplete?[]:mon?.lair||stored?.lair||[];
  const resources=bossResourceSeed(incomplete?null:mon,f?.ed);
  return bossConfig({name:mon?.n||stored?.name||"Encounter mechanics",owner:m?.id||"",...resources,actions:lair.map((a,i)=>({name:Array.isArray(a)?a[0]:"Lair action "+(i+1),text:Array.isArray(a)?a[1]:a})),objects:[],clocks:[],phases,regional:!incomplete&&typeof mon?.regional==="string"?mon.regional:""});
}
function bossLegendaryWindow(e){return (e.round||0)+":"+String(e.turn||"");}
function bossLegendaryAvailable(e,p){
  const b=e.bossKit;
  return !!b&&!!p&&!!b.config.owner&&e.round>0&&!!e.turn&&e.turn!==b.config.owner&&bossCanAct(e)&&b.state.legendary>=p.cost&&b.state.legendaryWindow!==bossLegendaryWindow(e);
}
function bossTryRecharge(e,p,roll){
  const b=e.bossKit;
  if(!b||!p||!p.recharge||!b.config.owner||e.turn!==b.config.owner||!(e.round>0)||!(bossOwner(e)?.hp>0)||b.state.powers[p.id]!==0||!Number.isInteger(roll)||roll<1||roll>6)return false;
  const key=bossLegendaryWindow(e),log=b.state.rechargeRolls||={};
  if(log[p.id]===key)return false;
  log[p.id]=key;
  if(roll>=p.recharge)b.state.powers[p.id]=p.max;
  return true;
}
/* C6.4 (2026-12-08): suggested lair actions. The free rules have none, so these are written for the Forge (not copied
   from a book): three per kind of creature, with the save DC from the boss's challenge rating (CR_REC_TABLE) and damage
   that grows with it. The DM adds them with one click and can edit them like any other lair action. */
const LAIR_SUGGEST = {
  generic: [
    ["Tremor", "The ground shakes. Each creature on the ground within 60 feet of {boss} makes a DC {dc} Dexterity saving throw. On a failure it falls prone."],
    ["Falling debris", "Rubble drops from above onto a point {boss} can see within 120 feet. Each creature within 10 feet of that point makes a DC {dc} Dexterity saving throw, taking {dmg} bludgeoning damage on a failure, or half as much on a success."],
    ["Sudden darkness", "The lair's lights gutter out. Magical darkness fills a 20-foot-radius sphere centred on a point {boss} can see within 120 feet, until initiative count 20 on the next round."],
  ],
  dragon: [
    ["Tremor", "The cavern shakes. Each creature on the ground within 60 feet of {boss} makes a DC {dc} Dexterity saving throw. On a failure it falls prone."],
    ["Searing vents", "Cracks in the floor vent the dragon's element. Each creature in a 10-foot-wide, 60-foot-long line {boss} chooses makes a DC {dc} Dexterity saving throw, taking {dmg} damage of {boss}'s breath weapon type on a failure, or half as much on a success."],
    ["Choking haze", "A cloud of smoke or freezing mist fills a 20-foot-radius sphere {boss} can see within 120 feet, heavily obscuring it until initiative count 20 on the next round. A creature that starts its turn there makes a DC {dc} Constitution saving throw or is Poisoned until the end of its turn."],
  ],
  undead: [
    ["Grasping dead", "Hands of the dead claw up from the ground in a 20-foot square {boss} can see. Each creature there makes a DC {dc} Strength saving throw or is Restrained until initiative count 20 on the next round (escape DC {dc})."],
    ["Grave chill", "A wave of cold rolls out from {boss}. Each living creature within 30 feet of it makes a DC {dc} Constitution saving throw, taking {dmg} necrotic damage on a failure, or half as much on a success. On a failure it also can't regain hit points until the start of its next turn."],
    ["Whispers of the dead", "Voices of the lair's dead fill one creature's mind. A creature {boss} can see makes a DC {dc} Wisdom saving throw or is Frightened of {boss} until the end of its next turn."],
  ],
  fiend: [
    ["Hellfire vents", "Fire bursts from the floor in a 10-foot-radius circle {boss} can see within 120 feet. Each creature there makes a DC {dc} Dexterity saving throw, taking {dmg} fire damage on a failure, or half as much on a success."],
    ["Infernal pull", "Chains or a sucking wind drag at one creature {boss} can see within 60 feet. It makes a DC {dc} Strength saving throw or is pulled up to 15 feet toward {boss}."],
    ["Despair", "Each creature {boss} chooses within 60 feet of it makes a DC {dc} Wisdom saving throw. On a failure it has Disadvantage on attack rolls until initiative count 20 on the next round."],
  ],
  aberration: [
    ["Warped reality", "Space twists around one creature {boss} can see within 120 feet. It makes a DC {dc} Intelligence saving throw, taking {dmg} psychic damage on a failure, or half as much on a success."],
    ["Grasping tendrils", "Tendrils burst from the walls in a 20-foot square {boss} can see. Each creature there makes a DC {dc} Strength saving throw or is Restrained until initiative count 20 on the next round (escape DC {dc})."],
    ["Mind fog", "A haze settles over thought. Each creature {boss} chooses within 60 feet of it makes a DC {dc} Wisdom saving throw. On a failure it can't take Reactions until initiative count 20 on the next round."],
  ],
  fey: [
    ["Beguiling lights", "Dancing lights swirl around one creature {boss} can see within 60 feet. It makes a DC {dc} Wisdom saving throw or is Charmed by {boss} until the end of its next turn."],
    ["Shifting paths", "The lair rearranges itself. One creature {boss} can see within 60 feet makes a DC {dc} Charisma saving throw or is teleported up to 30 feet to an unoccupied space {boss} chooses."],
    ["Grasping briars", "Thorny vines sprout in a 20-foot-radius circle {boss} can see; the area is difficult terrain until initiative count 20 on the next round. Each creature there when they appear makes a DC {dc} Strength saving throw or is Restrained (escape DC {dc})."],
  ],
  elemental: [
    ["Tremor", "The ground heaves. Each creature on the ground within 60 feet of {boss} makes a DC {dc} Dexterity saving throw. On a failure it falls prone."],
    ["Elemental surge", "The lair's element erupts in a 15-foot-radius sphere {boss} can see within 120 feet. Each creature there makes a DC {dc} Dexterity saving throw, taking {dmg} damage of the element's type on a failure, or half as much on a success."],
    ["Shifting ground", "A 20-foot square {boss} can see becomes difficult terrain until initiative count 20 on the next round, and each creature there makes a DC {dc} Strength saving throw or is pushed 10 feet out of it."],
  ],
};
function bossLairSuggest(mon) {
  const cr = Number.isFinite(+mon?.cr) ? +mon.cr : 5;
  const row = [...CR_REC_TABLE].reverse().find(r => r[0] <= cr) || CR_REC_TABLE[0], dc = row[5];
  const dmg = cr <= 4 ? "2d6" : cr <= 10 ? "4d6" : cr <= 16 ? "6d6" : "8d6", boss = mon?.n || "the boss";
  const kind = String(mon?.type || "").toLowerCase(), set = LAIR_SUGGEST[kind] || LAIR_SUGGEST.generic;
  return set.map(([name, text]) => ({ name, text: text.replace(/\{boss\}/g, boss).replace(/\{dc\}/g, dc).replace(/\{dmg\}/g, dmg) + " (Suggested by the Forge, not from a rulebook. Edit it to suit your lair.)" }));
}
function bossAddSuggested(c, e) {
  const b = e.bossKit; if (!b || b.config.actions.length) return false;
  const m = bossOwner(e), mon = m && fightMonster(m, c)?.mon;
  const cfg = bossConfig({ ...b.config, actions: bossLairSuggest(mon || null).map((a, i) => ({ id: "suggest" + (i + 1), ...a })) });
  b.config = cfg; bossDependencies(e); return true; /* only the actions change; a fight's counters stay (no action ids existed yet) */
}
/* IDEA-2 (2026-12-01): a kit with no lair actions says why. The free rules (SRD) leave every lair out, so a legendary
   monster's Lair section would otherwise sit empty, looking broken. Shown to the DM only. */
function bossLairNote(cfg,mon){
  if(cfg.actions.length)return "";
  const lairy=!!mon&&((mon.legend||[]).length>0||/\bin lair\b/i.test(JSON.stringify([mon.traits||[],mon.legend||[]])));
  return lairy?"This creature has a lair in the full rules, but its lair actions aren't in the free rules this app uses. Add suggested lair actions, or your own with Edit / import. Until then the round won't stop for the lair."
    :"No lair actions in this kit. If this fight has a lair, add suggested lair actions or your own with Edit / import. Until then the round won't stop for the lair.";
}
function bossButton(action,label,id="",disabled=false) { return '<button type="button" class="btn sm" data-boss="'+esc(action)+'" data-bid="'+esc(id)+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>'; }
function bossPanel(c,e) {
  const b=e.bossKit, selected=FIGHT.sel?.startsWith("foe:")?FIGHT.sel.slice(4):"";
  if(!b) return '<section class="boss-panel"><h3>Boss &amp; lair</h3><p class="muted">Configure initiative actions, resources, objects and objectives for this encounter.</p>'+bossButton("setup","Configure",selected)+'</section>';
  const cfg=b.config,s=b.state,m=bossOwner(e), lairNote=bossLairNote(cfg,m&&typeof fightMonster==="function"?fightMonster(m,c)?.mon:null), btn=bossButton, txt=t=>'<p style="white-space:pre-wrap">'+esc(t)+'</p>', row=(t,buttons)=>'<div class="boss-row"><span>'+t+'</span><div>'+buttons+'</div></div>';
  let h='<section class="boss-panel"><h3>'+esc(cfg.name)+'</h3>'+row(esc(m?.name||"Environmental encounter"),btn("edit","Edit / import")+btn("export","Export")+btn("remove","Remove kit"))+row(cfg.mapKey?"Map linked":"Map not linked",btn("bindMap","Link open map","",!currentMap)+btn("unbindMap","Unlink","",!cfg.mapKey))+row("What players see",btn("preview","👁 Preview TV"))+
  '<h4>Lair · initiative '+cfg.initiative+'</h4>'+(lairNote?'<p class="hint boss-lair-note">'+esc(lairNote)+'</p>'+btn("suggestLair","Add suggested lair actions"):'<p role="status">'+(s.pending?'Resolve round '+s.pending+' before advancing.':s.resolved===e.round&&e.round?'Resolved this round.':'Waiting for initiative.')+'</p>');
  for(const f of (s.effects||[])){const a=cfg.actions.find(x=>x.id===f.id);if(!a)continue;h+='<p class="boss-effect"><b>'+esc(a.name)+'</b> · '+(s.pending&&f.due===s.pending?'Resolve effect now':s.pending&&f.end<=s.pending?'Effect expires now':f.due>(e.round||0)?'Scheduled for round '+f.due:'Active until round '+f.end)+'</p>';}
  for(const a of cfg.actions) h+='<details><summary>'+esc(a.name)+(bossAvailable(e,a)?'':' · unavailable')+'</summary>'+txt(a.text)+btn("action","Use",a.id,!s.pending||!bossAvailable(e,a))+'</details>';
  if(s.pending)h+=btn("skip","Skip lair turn");
  if(cfg.legendary||cfg.resistance||cfg.slots.some(Boolean)||cfg.powers.length) h+='<h4>Boss resources</h4>';
  if(cfg.legendary){
    const named=cfg.legendaryActions||[];
    h+=row('Legendary actions '+s.legendary+'/'+cfg.legendary,named.length?"":btn("legend","Spend 1","",!s.legendary||!bossCanAct(e)||e.turn===cfg.owner)+btn("legend2","Spend 2","",s.legendary<2||!bossCanAct(e)||e.turn===cfg.owner));
    for(const p of named)h+='<details><summary>'+esc(p.name)+' · cost '+p.cost+'</summary>'+txt(p.text)+btn("legendNamed","Use at end of another turn",p.id,!bossLegendaryAvailable(e,p))+'</details>';
  }
  if(cfg.resistance)h+=row('Legendary resistance '+s.resistance+'/'+cfg.resistance,btn("resist","Use","",!s.resistance||!m||m.hp<=0));
  cfg.slots.forEach((n,i)=>{if(n)h+=row('Spell level '+(i+1)+' · '+s.slots[i]+'/'+n,btn("slot","Spend",String(i),!s.slots[i]||!bossCanAct(e))+btn("slotBack","Restore",String(i),s.slots[i]>=n));});
  for(const p of cfg.powers)h+='<details><summary>'+esc(p.name)+' · '+s.powers[p.id]+'/'+p.max+'</summary>'+txt(p.text)+btn("power","Spend",p.id,!s.powers[p.id]||!bossCanAct(e))+btn("powerBack","Restore",p.id,s.powers[p.id]>=p.max)+(p.recharge?btn("recharge","Roll recharge d6",p.id,s.powers[p.id]!==0||!cfg.owner||e.turn!==cfg.owner||!e.round||!(m?.hp>0)||s.rechargeRolls?.[p.id]===bossLegendaryWindow(e)):"")+'</details>';
  if(cfg.objects.length)h+='<h4>Environmental objects</h4>';
  for(const o of cfg.objects){const v=s.objects[o.id];h+='<details><summary>'+esc(o.name)+' · '+(v.hp===0?'Destroyed':v.disabled?'Disabled':v.hp+'/'+o.hp+' HP')+'</summary>'+txt('AC '+o.ac+' · damage threshold '+o.threshold+(o.dc?' · sabotage DC '+o.dc:'')+(o.immunities?' · immune: '+o.immunities:'')+'\n'+o.text)+'<label>Damage <input type="number" min="0" max="9999" data-boss-damage="'+esc(o.id)+'" value="10"></label>'+btn("damage","Damage",o.id,!v.hp)+btn("disable",v.disabled?'Re-enable':'Disable',o.id,!v.hp)+'</details>';}
  if(cfg.clocks.length)h+='<h4>Objectives &amp; clocks</h4>';
  for(const k of cfg.clocks){const v=s.clocks[k.id];h+='<details open><summary>'+esc(k.name)+' · '+v.value+'/'+k.max+(v.stopped?' · stopped':v.value===k.max?' · complete':'')+'</summary>'+txt(k.text)+btn("clockPlus","+1",k.id,v.stopped||v.value>=k.max)+btn("clockMinus","−1",k.id,!v.value)+btn("clockStop",v.stopped?'Resume':'Stop',k.id)+'</details>';}
  if(cfg.phases.length)h+='<h4>Boss phases</h4>';
  for(const p of cfg.phases)h+='<details '+(s.phases.includes(p.id)?'open':'')+'><summary>'+esc(p.name)+' · '+(s.phases.includes(p.id)?'Triggered':'At '+p.hp+' HP')+'</summary>'+txt(p.text)+'</details>';
  if(cfg.regional)h+='<details><summary>Regional effects</summary>'+txt(cfg.regional)+'</details>';
  return h+'<p class="hint">Apply saves, damage, conditions and map effects using the existing fight and map tools. Resource controls record DM decisions; they do not cast spells.</p></section>';
}
/* Human-editable form; JSON remains a portable advanced representation. */
const BOSS_EDIT_FIELDS={
  actions:[["id","ID"],["name","Name"],["text","Rules","long"],["requires","Required object ID"],["uses","Uses (0 unlimited)","number"],["heal","Healing","number"],["delay","Delay (initiative counts)","number"],["duration","Duration (initiative counts)","number"],["x","Marker column (0-based)","number"],["y","Marker row (0-based)","number"],["radius","Marker radius (squares)","number"],["visible","Show marker to players","check"],["publicLabel","Player label"]],
  objects:[["id","ID"],["name","Name"],["ac","AC","number"],["hp","HP","number"],["threshold","Damage threshold","number"],["dc","Sabotage DC","number"],["immunities","Damage immunities"],["text","Rules / location","long"],["x","Marker column (0-based)","number"],["y","Marker row (0-based)","number"],["visible","Show marker to players","check"],["publicLabel","Player label"]],
  clocks:[["id","ID"],["name","Name"],["max","Steps","number"],["auto","Advance at round end","check"],["stopOnObjects","Stop if object disabled/destroyed (comma-separated IDs)","array"],["stopOnClocks","Stop if clock completes (comma-separated IDs)","array"],["text","Outcome / rules","long"],["visible","Show clock to players","check"],["publicLabel","Player label"]],
  phases:[["id","ID"],["name","Name"],["hp","Trigger HP","number"],["text","Phase rules","long"]],
  powers:[["id","ID"],["name","Name"],["max","Uses","number"],["reset","Reset: turn, round or manual"],["recharge","Recharge d6 threshold (0 = manual)","number"],["text","Rules / recharge","long"]],
  legendaryActions:[["id","ID"],["name","Name"],["cost","Action cost","number"],["text","Rules","long"]]
};
function bossEditField(key,label,type,value){
  const attr=' data-boss-field="'+esc(key)+'"';
  const ctl=type==="long"?'<textarea rows="3"'+attr+'>'+esc(value||"")+'</textarea>':type==="check"?'<input type="checkbox"'+attr+(value?' checked':'')+'>':'<input type="'+(type==="number"?"number":"text")+'"'+attr+' value="'+esc(type==="array"?(value||[]).join(", "):value??"")+'">';
  return '<label>'+esc(label)+ctl+'</label>';
}
function bossEditHTML(cfg){
  const field=(key,label,type)=>bossEditField(key,label,type,cfg[key]);
  let h='<div class="boss-edit-grid">'+field("name","Encounter name")+field("initiative","Lair initiative","number")+field("repeat","Allow consecutive repeat","check")+field("legendary","Legendary actions","number")+field("resistance","Legendary resistance","number")+'</div><details><summary>Spell slots</summary><div class="boss-edit-grid">'+cfg.slots.map((n,i)=>bossEditField("slots."+i,"Level "+(i+1),"number",n)).join("")+'</div></details>';
  for(const [list,fields] of Object.entries(BOSS_EDIT_FIELDS)){
    h+='<details open><summary>'+esc(list[0].toUpperCase()+list.slice(1))+' ('+(cfg[list]||[]).length+')</summary>';
    (cfg[list]||[]).forEach((x,i)=>{h+='<details><summary>'+esc(x.name||"New entry")+'</summary><div class="boss-edit-grid">'+fields.map(([k,label,type])=>bossEditField(list+"."+i+"."+k,label,type,x[k])).join("")+'</div>'+bossButton("delEntry","Remove",list+"."+i)+'</details>';});
    h+=bossButton("addEntry","Add "+({actions:"action",objects:"object",clocks:"clock",phases:"phase",powers:"power",legendaryActions:"legendary action"}[list]),list)+'</details>';
  }
  return h+field("regional","Regional effects / notes","long");
}
function bossEditor(c,e,ownerId) {
  let draft=bossConfig(e.bossKit?.config||bossSeed(c,e,ownerId));const old=document.getElementById("bossConfigEditor");if(old)old.remove();
  const d=document.createElement("dialog");d.id="bossConfigEditor";d.className="boss-editor";d.innerHTML='<h3>Boss &amp; lair configuration</h3><p>Choose a boss and configure mechanics. Saving resets kit counters, not encounter HP; Undo can restore the previous kit.</p><label>Boss<select id="bossOwner"><option value="">Environmental encounter</option>'+e.enemies.map(m=>'<option value="'+esc(m.id)+'" '+(m.id===draft.owner?'selected':'')+'>'+esc(m.name)+'</option>').join("")+'</select></label><label>Load JSON <input type="file" id="bossFile" accept=".json,application/json"></label><div id="bossVisual"></div><details><summary>Advanced JSON</summary><textarea id="bossJSON" rows="12" spellcheck="false" aria-label="Boss configuration JSON"></textarea>'+bossButton("applyJSON","Apply JSON to form")+'</details><p id="bossError" role="alert"></p>'+bossButton("saveConfig","Save configuration")+bossButton("cancelConfig","Cancel");
  document.body.append(d);const visual=d.querySelector("#bossVisual"),json=d.querySelector("#bossJSON"),error=d.querySelector("#bossError");
  const refresh=()=>{visual.innerHTML=bossEditHTML(draft);json.value=JSON.stringify(draft,null,2);};
  const apply=raw=>{draft=bossConfig(raw);draft.owner=d.querySelector("#bossOwner").value;refresh();error.textContent="";};
  refresh();
  d.addEventListener("input",ev=>{const el=ev.target,key=el.dataset.bossField;if(!key)return;const ks=key.split("."),last=ks.pop(),target=ks.reduce((o,k)=>o[k],draft);const old=target[last];target[last]=el.type==="checkbox"?el.checked:Array.isArray(old)?el.value.split(",").map(x=>x.trim()).filter(Boolean):el.type==="number"?el.value===""?"":+el.value:el.value;json.value=JSON.stringify(draft,null,2);});
  d.querySelector("#bossFile").addEventListener("change",async ev=>{try{const f=ev.target.files[0];if(!f)return;if(f.size>300000)throw Error("File too large.");apply(JSON.parse(await f.text()));}catch(err){error.textContent=err.message;}});
  d.addEventListener("click",ev=>{const el=ev.target.closest("[data-boss]"),a=el?.dataset.boss,id=el?.dataset.bid;
    try{
      if(a==="cancelConfig"){d.close();return;}
      if(a==="applyJSON"){apply(JSON.parse(json.value));return;}
      if(a==="addEntry"&&BOSS_EDIT_FIELDS[id]){const k=uid("boss");const defaults={actions:{id:k,name:"New action",text:"",requires:"",uses:0,heal:0,delay:0,duration:0,x:null,y:null,radius:0,visible:false,publicLabel:""},objects:{id:k,name:"New object",ac:15,hp:30,threshold:0,dc:0,immunities:"",text:"",x:null,y:null,radius:0,visible:false,publicLabel:""},clocks:{id:k,name:"New clock",max:6,auto:true,stopOnObjects:[],stopOnClocks:[],text:"",visible:false,publicLabel:""},phases:{id:k,name:"New phase",hp:50,text:""},powers:{id:k,name:"New power",max:1,reset:"manual",recharge:0,text:""},legendaryActions:{id:k,name:"New legendary action",cost:1,text:""}};draft[id].push(defaults[id]);refresh();return;}
      if(a==="delEntry"){const [list,i]=id.split(".");if(BOSS_EDIT_FIELDS[list]){draft[list].splice(+i,1);refresh();}return;}
      if(a!=="saveConfig")return;
      if(curCamp()?.id!==c.id||findEnc(c,e.id)!==e)throw Error("Encounter changed; reopen the editor.");
      const raw=JSON.parse(json.value);raw.owner=d.querySelector("#bossOwner").value;const cfg=bossConfig(raw),before=combatSnapshot(e);e.bossKit=bossFresh(cfg);e.bossKit.state.resolved=Math.max(0,(e.round||1)-1);if(e.round)bossOnTurn(c,e,null,e.round);combatRecord(e,before,"Configured boss mechanics");Store.save(c);d.close();rerenderEnc(c,e);
    }catch(err){error.textContent=err.message;}
  });
  d.addEventListener("close",()=>d.remove());d.showModal();
}
/* IDEA-3 (2026-12-01): Preview TV shows the DM the TV's picture for this fight and lists what in the kit is public,
   so nothing private goes out by mistake. Built from the same public lists the TV uses (bossPublicClocks, bossMapMarkers). */
function bossTvPreview(c,e){
  const b=e.bossKit;if(!b)return;document.getElementById("bossTvPreview")?.remove();
  const d=document.createElement("dialog");d.id="bossTvPreview";d.className="boss-editor";
  const cfg=b.config,map=currentMap&&cfg.mapKey===fogKey(currentMap.params)?currentMap:null;
  const clocks=bossPublicClocks(e),marks=map?bossMapMarkers(map,e,true):[];
  const hiddenClocks=cfg.clocks.length-clocks.length,hiddenMarks=map?bossMapMarkers(map,e,false).length-marks.length:0;
  const li=t=>'<li>'+esc(t)+'</li>';
  let src="";try{src=tvPreviewCanvas(c,e).toDataURL("image/png");}catch{}
  d.innerHTML='<h3>Preview TV</h3><p class="hint">What the player screen would show for this fight right now. Tokens aren\'t drawn here.</p>'+
    (src?'<img alt="Preview of the player screen" style="display:block;width:100%;max-height:55vh;object-fit:contain;background:#0b0a09;border:1px solid var(--line);border-radius:4px">':'<p class="muted">The picture couldn\'t be drawn.</p>')+
    '<h4>Shown to players</h4><ul class="plain">'+
    (clocks.length?clocks.map(k=>li("Clock: "+k.label+" · "+k.value+"/"+k.max)).join(""):li("No clocks"))+
    (cfg.mapKey?map?(marks.length?marks.map(m=>li("Map marker: "+m.label)).join(""):li("No map markers")):li("Map markers: open the linked map to preview them"):li("No map linked"))+
    '</ul><p class="hint">Kept from players: '+(hiddenClocks?hiddenClocks+' hidden clock'+(hiddenClocks>1?'s':'')+', ':'')+(hiddenMarks?hiddenMarks+' hidden marker'+(hiddenMarks>1?'s':'')+', ':'')+'rules text, DCs, HP and names you didn\'t make public.</p>'+
    '<div class="row"><button type="button" class="btn sm" data-preview-close>Close</button></div>';
  if(src)d.querySelector("img").src=src;
  d.addEventListener("click",ev=>{if(ev.target.closest("[data-preview-close]"))d.close();});
  d.addEventListener("close",()=>d.remove());document.body.append(d);d.showModal();
}
document.addEventListener("click",ev=>{
  const el=ev.target.closest("#fightWin [data-boss]");if(!el)return;
  const c=curCamp(),e=c&&findEnc(c,FIGHT.eid);if(!e)return;
  const a=el.dataset.boss,id=el.dataset.bid,b=e.bossKit;
  if(a==="setup"||a==="edit"){bossEditor(c,e,id);return;}if(!b)return;
  if(a==="preview"){bossTvPreview(c,e);return;}
  if(a==="remove"){const before=combatSnapshot(e);e.bossKit=null;combatRecord(e,before,"Removed boss mechanics");Store.save(c);rerenderEnc(c,e);return;}
  if(a==="bindMap"||a==="unbindMap"){if(a==="bindMap"&&!currentMap)return;const before=combatSnapshot(e);b.config.mapKey=a==="bindMap"?fogKey(currentMap.params):"";combatRecord(e,before,a==="bindMap"?"Linked encounter map":"Unlinked encounter map");Store.save(c);rerenderEnc(c,e);return;}
  if(a==="suggestLair"){const before=combatSnapshot(e);if(bossAddSuggested(c,e)){combatRecord(e,before,"Added suggested lair actions");Store.save(c);rerenderEnc(c,e);}return;}
  if(a==="export"){saveFile("boss-kit.json",new Blob([JSON.stringify({...b.config,owner:"",mapKey:""},null,2)],{type:"application/json"}));return;}
  const s=b.state,cfg=b.config,before=combatSnapshot(e),o=cfg.objects.find(x=>x.id===id),k=cfg.clocks.find(x=>x.id===id),p=cfg.powers.find(x=>x.id===id),v=s.objects[id],cl=s.clocks[id];
  try{
    if(a==="action"){const act=cfg.actions.find(x=>x.id===id);if(!act)return;bossResolve(e,act);}
    else if(a==="skip")bossResolve(e,null);
    else if(a==="legend"||a==="legend2"){const n=a==="legend"?1:2;if((cfg.legendaryActions||[]).length||!bossCanAct(e)||s.legendary<n||e.turn===cfg.owner)return;s.legendary-=n;}
    else if(a==="legendNamed"){const act=(cfg.legendaryActions||[]).find(x=>x.id===id);if(!bossLegendaryAvailable(e,act))return;s.legendary-=act.cost;s.legendaryWindow=bossLegendaryWindow(e);}
    else if(a==="recharge"){const roll=1+Math.floor(Math.random()*6);if(!bossTryRecharge(e,p,roll))return;toast(p.name+": rolled "+roll+(roll>=p.recharge?" — recharged":" — unavailable"));}
    else if(a==="resist"&&s.resistance>0)s.resistance--;
    else if(a==="slot"&&s.slots[+id]>0&&bossCanAct(e))s.slots[+id]--;
    else if(a==="slotBack"&&s.slots[+id]<cfg.slots[+id])s.slots[+id]++;
    else if(a==="power"&&p&&s.powers[id]>0&&bossCanAct(e))s.powers[id]--;
    else if(a==="powerBack"&&p&&s.powers[id]<p.max)s.powers[id]++;
    else if(a==="damage"&&o&&v){const n=bossInt([...document.querySelectorAll("[data-boss-damage]")].find(x=>x.dataset.bossDamage===id)?.value,0,9999,0);if(n>=o.threshold)v.hp=Math.max(0,v.hp-n);}
    else if(a==="disable"&&v&&v.hp>0)v.disabled=!v.disabled;
    else if(a==="clockPlus"&&k&&!cl.stopped)cl.value=Math.min(k.max,cl.value+1);
    else if(a==="clockMinus"&&k)cl.value=Math.max(0,cl.value-1);
    else if(a==="clockStop"&&k)cl.stopped=!cl.stopped;
    else return;
    bossDependencies(e);combatRecord(e,before,"Boss: "+(cfg.actions.find(x=>x.id===id)?.name||o?.name||k?.name||p?.name||(cfg.legendaryActions||[]).find(x=>x.id===id)?.name||a));Store.save(c);rerenderEnc(c,e);
  }catch(err){toast(err.message);}
});

/* Map/TV overlays: only encounter explicitly shown on the TV, explicitly linked map, and opt-in public labels.
   No HP, rules text, DCs or hidden markers are included in player rendering. All map painting happens below fog. */
function bossMapMarkers(d,e,player=false){
  const b=e?.bossKit;if(!b||!b.config.mapKey||b.config.mapKey!==fogKey(d.params))return [];
  if(player&&bossOwner(e)?.hidden)return []; /* players see no lair markers while the boss is hidden */
  const s=b.state,out=[];
  const add=(v,state,kind)=>{if(v.x==null||v.y==null||v.x>=d.W||v.y>=d.H||player&&!v.visible)return;out.push({x:v.x,y:v.y,radius:kind==="hazard"?v.radius||0:0,label:player?(v.publicLabel||"Objective"):(v.name||"Objective"),state,kind});};
  for(const o of b.config.objects){const v=s.objects[o.id];if(v)add(o,v.hp===0?"destroyed":v.disabled?"disabled":"active","object");}
  for(const f of (s.effects||[])){const a=b.config.actions.find(x=>x.id===f.id);if(a)add(a,f.due>(e.round||0)?"warning":"active","hazard");}
  return out;
}
function bossDrawMarkers(g,marks){
  for(const m of marks||[]){const x=(m.x+.5)*CS,y=(m.y+.5)*CS,off=m.state==="disabled"||m.state==="destroyed";g.save();g.lineWidth=1.8;g.strokeStyle=off?"#aaa":m.kind==="hazard"?"#ffbd57":"#b18cff";g.fillStyle=off?"#303030aa":m.kind==="hazard"?"#ff9d3438":"#5738a4b0";
    if(m.kind==="hazard"&&m.radius){g.beginPath();g.arc(x,y,m.radius*CS,0,Math.PI*2);g.fill();g.stroke();}
    g.fillRect(x-CS*.38,y-CS*.38,CS*.76,CS*.76);g.strokeRect(x-CS*.38,y-CS*.38,CS*.76,CS*.76);
    g.textAlign="center";g.textBaseline="middle";g.font="bold 9px Georgia";g.fillStyle="#fff";g.fillText(off?"×":m.kind==="hazard"?"!":"◇",x,y);
    g.restore();}
}
function bossPublicClocks(e){
  const b=e?.bossKit;if(!b)return [];
  if(bossOwner(e)?.hidden)return []; /* a hidden boss keeps its lair clocks hidden too (owner, 2026-12-18) */
  return b.config.clocks.filter(k=>k.visible).slice(0,6).map(k=>({label:k.publicLabel||"Objective",value:b.state.clocks[k.id].value,max:k.max,stopped:b.state.clocks[k.id].stopped}));
}
function bossDrawClocks(cv,e){
  const rows=bossPublicClocks(e);if(!rows.length)return;const g=cv.getContext("2d"),w=cv.width,h=Math.max(32,Math.min(64,Math.round(w*.045)));g.save();g.setTransform(1,0,0,1,0,0);
  const fs=Math.max(12,Math.min(22,h*.34));g.font="bold "+fs+"px Georgia";g.textBaseline="middle";g.textAlign="left";
  const col=Math.floor(w/rows.length),y=cv.height-h;g.fillStyle="#17131bee";g.fillRect(0,y,w,h);
  rows.forEach((r,i)=>{const x=i*col+8,bw=Math.max(1,col-16),label=r.label+" · "+r.value+"/"+r.max+(r.stopped?" · stopped":"");g.save();g.beginPath();g.rect(x,y,bw,h);g.clip();g.fillStyle="#f1eaff";g.fillText(label,x,y+h*.32,bw);g.fillStyle="#42364f";g.fillRect(x,y+h*.64,bw,h*.16);g.fillStyle=r.stopped?"#75b99a":"#b28af6";g.fillRect(x,y+h*.64,bw*r.value/r.max,h*.16);g.restore();});
  g.restore();
}

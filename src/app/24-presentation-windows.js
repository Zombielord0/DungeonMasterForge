/* Local, same-origin presentation. The main tab owns gameplay state; player
   pop-outs only receive painted public frames, never campaign/map objects. */
const ruDisplays = new Map(), ruConsoles = new Map();
window.ruDungeonWindow = () => ruDisplays.get("dungeon");
const ruWindowNames = { dungeon: "Dungeon Controls", combat: "Fight Controls", world: "World Map", fight: "Turn Order" };
function ruOpenPopup(url, kind, launcher = window) {
  const w = launcher.open(url, "ru-presentation-" + kind, "popup,width=1080,height=780");
  if (!w) toast("Your browser blocked the window. Allow pop-ups for this site and try again.");
  else w.focus();
  return w;
}
function ruDisplayIs(kind, key, value) {
  const state = window.ruPresentationDisplays?.().get(kind);
  return !!state && !state.win.closed && state.source[key] === value;
}
function ruDisplayClose(kind) {
  const state = ruDisplays.get(kind);
  if (!state) return;
  state.win.close();
  ruDisplays.delete(kind);
  if (kind === "dungeon") ruDungeonDisplayState();
}
window.ruPresentationDisplays = () => ruDisplays;
function ruDungeonDisplayLive() {
  const state=window.ruDungeonWindow?.();
  return !!state && !state.win.closed && state.source.map===currentMap && state.source.key===HOST.key;
}
function ruDisplayPing(kind,x,y) {
  const state=ruDisplays.get(kind);
  if(state?.ready&&!state.win.closed)state.win.postMessage({kind,t:"ping",x,y},location.origin);
}
function ruDungeonPing(x,y) {
  if(ruDungeonDisplayLive())ruDisplayPing("dungeon",x,y);
}
function ruDungeonDisplayState() {
  const old=HOST.on;
  HOST.on=hostLive()||ruDungeonDisplayLive();
  if(old!==HOST.on||ruDungeonDisplayLive()){hostStatus();drawMapDM();}
}
function ruDisplayOpen(kind, source, launcher = window) {
  let state = ruDisplays.get(kind);
  if (state?.win && !state.win.closed) {
    state.source = source;
    state.signature = null;
    state.win.focus();
  } else {
    const url = new URL("player.html", location.href);
    if (launcher !== window) url.searchParams.set("from", "dm-console");
    url.hash = kind;
    const win = ruOpenPopup(url.href, "player-" + kind, launcher);
    if (!win) return;
    state = { win, source, ready: false, signature: null, version: 0 };
    ruDisplays.set(kind, state);
  }
  if(kind==="dungeon")ruDungeonDisplayState();
  ruDisplaySync(kind, state);
}
/* the Player Display's dungeon picture: the player view, with no token the DM has hidden, and the live table's public spell areas */
function ruDungeonCanvas() {
  const canvas=document.createElement("canvas");
  drawDungeon(canvas,currentMap,$("#mapGrid").checked,{player:true,fog:HOST.fog,found:HOST.found,numbers:HOST.numbers,scale:2,tokens:tokenPublic(),bossMarkers:bossMapMarkers(currentMap,hostEnc()?.e,true)});
  livePublicOverlay(canvas,currentMap);
  return canvas;
}
function ruDisplaySync(kind, state) {
  if (!state.ready || state.win.closed) return;
  const c = kind === "fight" ? Store.get(state.source.cid) : null;
  const e = c ? findEnc(c, state.source.eid) : null;
  const a = kind === "world" ? atlasOf(state.source.id) : null;
  const signature = kind === "world"
    ? JSON.stringify([state.source.id, a, a && atlasPins(state.source.id, true), a?.img && ATLAS_PICS.has(a.img)])
    : kind === "dungeon"
      ? ruDungeonDisplayLive() && JSON.stringify([HOST.key,HOST.fog&&fogEncode(HOST.fog),[...HOST.found],HOST.numbers,$("#mapGrid").checked,tokenPublic(),hostEnc()?.e.bossKit,JSON.stringify(liveAreasPublic()),JSON.stringify(liveBubblesPublic()),JSON.stringify(bossMapMarkers(currentMap,hostEnc()?.e,true))])
      : JSON.stringify([e && tvInitRows(c, e, { conds: true }), e?.round, e?.bossKit]);
  if (signature === state.signature) return;
  state.signature = signature;
  const version = ++state.version;
  const send = data => {
    if (version !== state.version || state.win.closed || ruDisplays.get(kind) !== state) return;
    state.win.postMessage({ kind, ...data }, location.origin);
  };
  let canvas = kind === "world" ? atlasTvCanvas(state.source.id) : e ? tvInitBoard(tvInitRows(c, e, { conds: true }), e.round) : null;
  if(kind === "dungeon" && ruDungeonDisplayLive()) canvas=ruDungeonCanvas();
  if (!canvas) { send({ t: "bye" }); return; }
  if (e) bossDrawClocks(canvas, e);
  canvas.toBlob(blob => { if (blob) send({ t: "frame", blob }); }, "image/png");
}
addEventListener("message", event => {
  if (event.origin !== location.origin || event.data?.t !== "ru-present-ready") return;
  const { kind } = event.data, display = ruDisplays.get(kind);
  if (!display || event.source !== display.win) return;
  display.ready = true; display.signature = null;
  ruDisplaySync(kind, display);
});
function ruConsoleOpen(kind, source, setup) {
  const existing = ruConsoles.get(kind);
  if (existing?.win && !existing.win.closed) {
    existing.source = source;
    existing.win.focus();
    existing.render();
    return true;
  }
  const win = ruOpenPopup("", "dm-" + kind);
  if (!win) return false;
  const doc = win.document, state = { win, doc, source, render: () => {} };
  doc.title = ruWindowNames[kind] + " · Realms Unbound";
  doc.documentElement.lang = "en";
  const viewport = doc.createElement("meta");
  viewport.name = "viewport"; viewport.content = "width=device-width, initial-scale=1";
  const style = doc.createElement("style");
  style.textContent = `
    :root{color-scheme:dark}body{background:#17110d;color:#f4e6cb;font:16px system-ui;margin:16px}
    h1{font:700 26px Georgia,serif;color:#efc981;margin:0 0 4px;overflow-wrap:anywhere}p{margin:6px 0 12px}
    .tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0}
    button,select{font:inherit;color:inherit;background:#2b2018;border:1px solid #9b7848;border-radius:12px;padding:8px 12px;min-height:44px}
    button{cursor:pointer}button:disabled{opacity:.45;cursor:default}
    button:focus-visible,select:focus-visible{outline:2px solid #ffe0a1;outline-offset:2px}
    .primary{background:#722323}canvas{display:block;width:100%;height:auto;border:1px solid #9b7848}
    table{border-collapse:collapse;width:100%;text-align:left}th,td{padding:8px;border-bottom:1px solid #62482d}
    tr[aria-current]{background:#722323}.map{overflow:auto;max-height:70vh}.map canvas{touch-action:none}
  `;
  doc.head.replaceChildren(viewport, style);
  doc.body.replaceChildren();
  state.add = (tag, label, parent = doc.body) => {
    const el = doc.createElement(tag);
    if (label) el.textContent = label;
    parent.append(el); return el;
  };
  state.button = (label, fn, parent, primary = false) => {
    const el = state.add("button", label, parent); el.type = "button";
    if (primary) el.className = "primary";
    el.addEventListener("click", fn); return el;
  };
  ruConsoles.set(kind, state);
  setup(state);
  state.render();
  return true;
}
function ruDungeonConsole() {
  if (!currentMap) { toast("Open a dungeon map first."); return; }
  ruConsoleOpen("dungeon", { map: currentMap, key: HOST.key }, state => {
    const { add, button, win } = state;
    const h = add("h1"), status = add("p"); status.setAttribute("role", "status");
    const bar = add("div"); bar.className = "tools";
    button("Back to site", () => window.focus(), bar);
    button("Open player display", () => {
      if (!valid()) return;
      ruDisplayOpen("dungeon", state.source, state.win); state.render();
    }, bar, true);
    button("Close player display", () => {
      ruDisplayClose("dungeon"); state.render();
    },bar);
    const liveButton = button("Go live for remote players", () => {
      if (valid() && !LIVE.role && Portal.linkedTrackerId()) $("#liveGo").click();
    },bar);
    const edit = add("div"); edit.className = "tools";
    const label = add("label", "Map tool ", edit), tool = add("select", "", label);
    for (const [value, text] of [["room","Room"],["brush","Brush"],["box","Box"],["secret","Secret door"],["token","Move token"],["ping","Ping"]]) add("option", text, tool).value = value;
    const modeLabel = add("label","Fog mode ",edit), mode = add("select","",modeLabel);
    add("option","Reveal",mode).value="1"; add("option","Hide",mode).value="0";
    const brushLabel = add("label","Brush size ",edit), brush = add("select","",brushLabel);
    for (const n of [1,3,5]) add("option", n + " squares", brush).value = n;
    brush.value = "3";
    const fogButtons = [["Reveal all","#fogAll"],["Hide all","#fogNone"],["Undo fog","#fogUndo"],["Add party tokens","#tokParty"],["Add fight tokens","#tokFight"]]
      .map(([label,id]) => button(label, () => { if (active()) $(id).click(); }, edit));
    const roomsLabel = add("label","Room key ",edit), rooms = add("select","",roomsLabel);
    const toggleRoom = button("Toggle room visibility", () => {
      if (!active()) return;
      const r = currentMap.rooms.find(r => r.num === +rooms.value);
      if (r) reveal(r.cx, r.cy, HOST.fog[r.cy * currentMap.W + r.cx] ? 0 : 1);
    },edit);
    const roomNotes = add("p");
    const frame = add("div"); frame.className = "map";
    const cv = add("canvas","",frame); cv.setAttribute("aria-label","Dungeon map, DM view");
    const valid = () => state.source.map === currentMap && state.source.key === HOST.key;
    const active = () => valid() && (ruDungeonDisplayLive() || liveHostCurrent());
    function reveal(x,y,v) {
      const d = currentMap, tmp = new Uint8Array(d.W * d.H);
      fogRevealRoom(d,tmp,x,y); fogSnap(); tmp.forEach((on,i) => { if (on) HOST.fog[i] = v; }); fogChanged();
    }
    const cell = event => {
      const d=currentMap,r=cv.getBoundingClientRect(), fx=(event.clientX-r.left)/r.width,fy=(event.clientY-r.top)/r.height;
      const x=Math.floor(fx*d.W),y=Math.floor((fy*(d.H*CS+TOP)-TOP)/CS);
      return { x, y, fx, fy, inGrid:x>=0 && x<d.W && y>=0 && y<d.H };
    };
    let drag = null;
    cv.addEventListener("pointerdown", ev => {
      if (!active() || ev.button !== 0) return;
      const d=currentMap, p=cell(ev), t=ev.shiftKey?"ping":tool.value,v=+mode.value;
      if(t==="ping"){
        ruDungeonPing(p.fx,p.fy);
        if(liveHostCurrent())liveSendAll(()=>({t:"ping",x:p.fx,y:p.fy,by:"DM"}));
        return;
      }
      if(!p.inGrid)return;
      if(t==="room"){reveal(p.x,p.y,v);return;}
      if(t==="secret"){
        const door=d.doors.find(o=>o.secret&&o.x===p.x&&o.y===p.y); if(!door)return;
        fogSnap();const k=door.x+","+door.y; if(HOST.found.has(k))HOST.found.delete(k);else HOST.found.add(k);fogChanged();return;
      }
      const token=t==="token"&&mapCampaignTokens().find(o=>o.x===p.x&&o.y===p.y);
      if(t==="token"&&!token)return;
      drag={...p,t,v,token,id:ev.pointerId,source:state.source}; cv.setPointerCapture(ev.pointerId);
      if(t==="brush"){fogSnap();fogPaint(HOST.fog,d,p.x,p.y,+brush.value,v);fogChanged();}
    });
    cv.addEventListener("pointermove", ev => {
      if(!drag||drag.id!==ev.pointerId||drag.source!==state.source||!active())return;
      const p=cell(ev); if(!p.inGrid)return;
      if(drag.t==="brush"){fogPaint(HOST.fog,currentMap,p.x,p.y,+brush.value,drag.v);fogChanged();}
      if(drag.token&&!mapCampaignTokens().some(o=>o!==drag.token&&o.x===p.x&&o.y===p.y)){drag.token.x=p.x;drag.token.y=p.y;fogChanged();}
    });
    cv.addEventListener("pointerup", ev => {
      const g=drag;drag=null;
      if(g?.t!=="box"||g.source!==state.source||!active())return;
      const p=cell(ev); if(!p.inGrid)return;
      fogSnap();fogBox(HOST.fog,currentMap,g.x,g.y,p.x,p.y,g.v);fogChanged();
    });
    cv.addEventListener("pointercancel",()=>{drag=null;});
    let lastMap=null,lastSignature="";
    const text = (el, value) => { if (el.textContent !== value) el.textContent = value; };
    const notes = () => {
      if(!valid())return;
      const o=currentMap.rooms.find(r=>r.num===+rooms.value);
      const card=o && document.querySelectorAll("#roomKey .key-room")[currentMap.rooms.indexOf(o)];
      text(roomNotes,card?.innerText.replace(/Hide on TV|Reveal on TV/g,"").trim() || "");
    };
    rooms.addEventListener("change", notes);
    state.render = () => {
      const ok=valid(), on=active(), d=state.source.map;
      text(h,(d.params.name || "Dungeon") + " · DM");
      const remote=liveHostCurrent(), local=ruDungeonDisplayLive();
      liveButton.hidden=!window.Portal?.linkedTrackerId();
      liveButton.disabled=!ok||remote||$("#liveGo").disabled;
      text(status,!ok ? "The map changed. Open Present to players again for the new dungeon." :
        remote ? (local ? "Live for remote players and on the local display." : "Live for remote players.") :
        local ? "Showing this dungeon on the player display." : "Open a local player display or go live to control the fog.");
      [tool,mode,brush,toggleRoom,...fogButtons].forEach(b=>{b.disabled=!on;});
      rooms.disabled=!ok;
      frame.hidden=!ok;
      if(!ok){text(roomNotes,"");return;}
      if(lastMap!==d){lastSignature="";lastMap=d;rooms.replaceChildren();for(const r of d.rooms)add("option","Room "+r.num,rooms).value=r.num;}
      notes();
      const fight=hostEnc();
      const signature=JSON.stringify([HOST.on, HOST.found.size,[...HOST.found],HOST.fog&&fogEncode(HOST.fog),tokenView(),$("#mapGrid").checked,fight?.e.bossKit]);
      if(signature===lastSignature&&cv.dataset.map===HOST.key&&lastMap===d)return;
      cv.dataset.map=HOST.key;lastSignature=signature;
      drawDungeon(cv,d,$("#mapGrid").checked,{fog:HOST.on?HOST.fog:null,found:HOST.found,scale:2,tokens:HOST.on?tokenView():[],bossMarkers:bossMapMarkers(d,fight?.e,false)});
    };
  });
}
function ruFightConsole(eid) {
  const c=curCamp(), e=c&&findEnc(c,eid);
  if(!e)return;
  const opened=ruConsoleOpen("combat",{cid:c.id,eid},state=>{
    const {add,button}=state;
    const h=add("h1"), status=add("p");status.setAttribute("role","status");
    const buttons=add("div");buttons.className="tools";
    const run=(key)=>{
      const {cid,eid}=state.source;
      if(curCamp()?.id!==cid||!findEnc(curCamp(),eid))return;
      const action=document.createElement("button");action.dataset.ea=key;action.dataset.eid=eid;
      Promise.resolve(encClick({target:action})).then(()=>state.render());
    };
    const next=button("Next turn",()=>run("next"),buttons,true);
    const roll=button("Roll enemy initiative",()=>run("roll"),buttons);
    const undo=button("Undo last action",()=>run("undo"),buttons);
    button("Open player turn order display",()=>ruDisplayOpen("fight",state.source,state.win),buttons);
    button("Full fight controls on site",()=>{
      if(curCamp()?.id!==state.source.cid)return;
      window.focus();fightOpen(state.source.eid);
    },buttons);
    button("Back to site",()=>window.focus(),buttons);
    const table=add("table");
    const head=add("tr","",add("thead","",table));
    for(const label of ["Creature","Initiative","HP"])add("th",label,head).scope="col";
    const rows=add("tbody","",table);
    let last="";
    state.render=()=>{
      const c=Store.get(state.source.cid), e=c&&findEnc(c,state.source.eid), active=curCamp()?.id===state.source.cid;
      h.textContent=(e?.name||"Encounter")+" · DM";
      const who=e&&fightAll(c,e), key=e&&fightTurnKey(c,e), turn=who?.find(w=>w.key===key);
      const msg=e?(active?"Round "+(e.round||0)+(turn?" · "+turn.name+"’s turn":""):"Return to this campaign on the main site to change the fight."):"This encounter is no longer available.";
      if(status.textContent!==msg)status.textContent=msg;
      next.disabled=!active||!e||!encOrder(c,e).length;
      roll.disabled=!active||!e;
      undo.disabled=!active||!e||!combatUndoAvailable(e);
      const data=(who||[]).map(w=>[w.key,w.name,w.init??"—",w.pc?fightCharacterHP(w.pc):w.m?.hp??"—"]);
      const sig=JSON.stringify([data,key]);if(sig===last)return;last=sig;rows.replaceChildren();
      for(const [id,name,init,hp] of data){const row=add("tr","",rows);if(id===key)row.setAttribute("aria-current","step");add("th",name,row).scope="row";add("td",String(init),row);add("td",String(hp??"—"),row);}
    };
  });
  if(opened&&FIGHT.eid===eid&&!FIGHT.minimized){fightMinimize(true);ruConsoles.get("combat").win.focus();}
}
document.addEventListener("click",ev=>{
  if(ev.target.closest("[data-ru-dungeon-console]"))ruDungeonConsole();
  if(ev.target.closest("[data-ru-world-display]")) {
    ruDisplayOpen("world",{id:W.atlasId});
    renderWorld();
  }
  if(ev.target.closest("[data-ru-fight-display]")) {
    const c=curCamp(); if(c && findEnc(c,FIGHT.eid))ruDisplayOpen("fight",{cid:c.id,eid:FIGHT.eid});
  }
  const fight=ev.target.closest("[data-ru-fight-console]");
  if(fight)ruFightConsole(fight.dataset.ruEid||FIGHT.eid);
});
setInterval(()=>{
  for(const [kind,state] of ruConsoles){if(state.win.closed)ruConsoles.delete(kind);else state.render();}
  for(const [kind,state] of ruDisplays){
    if(state.win.closed){ruDisplays.delete(kind);if(kind==="dungeon")ruDungeonDisplayState();}
    else {
      if(kind==="dungeon"&&!ruDungeonDisplayLive()&&!hostLive()&&HOST.on)ruDungeonDisplayState();
      ruDisplaySync(kind,state);
    }
  }
},350);
addEventListener("pagehide",()=>{
  for(const state of ruConsoles.values())if(!state.win.closed)state.win.close();
  for(const [kind,state] of ruDisplays)if(!state.win.closed)state.win.postMessage({kind,t:"bye"},location.origin);
});

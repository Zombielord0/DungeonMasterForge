/* RU_ROSTER_40: a presentation layer for the existing character roster. No writes to character data. */
function paintedPortrait(record) {
  const art = document.createElement("span");
  art.className = "ru-painted-portrait";
  art.dataset.speciesPortrait = defaultPortraitKey(record);
  art.title = "Default illustration";
  art.setAttribute("aria-hidden", "true");
  return art;
}

(function () {
  const view = document.getElementById('view-roster'), list = document.getElementById('rosterList');
  const gallery = document.getElementById('ruRosterGallery'), back = document.getElementById('ruRosterBack');
  if (!view || !list || !gallery || !back) return;
  const byId = id => document.getElementById(id);
  const search = byId('ruRosterSearch'), campaign = byId('ruRosterCampaign'), level = byId('ruRosterLevel'), cls = byId('ruRosterClass');
  const listToggle = byId('ruRosterListToggle'), rosterOnlyKey = 'dmforge.rosterOnly.v1';
  function setRosterOnly(on) {
    view.classList.toggle('ru-roster-only', on);
    listToggle.textContent = on ? 'Show quick character list' : 'Hide quick character list';
    listToggle.setAttribute('aria-expanded', String(!on));
  }
  try { setRosterOnly(localStorage.getItem(rosterOnlyKey) === '1'); } catch { setRosterOnly(false); }
  listToggle.addEventListener('click', () => {
    const on = !view.classList.contains('ru-roster-only');
    if (on) setSheetSwitcher(false, false);
    setRosterOnly(on);
    try { localStorage.setItem(rosterOnlyKey, on ? '1' : '0'); } catch {}
  });
  const cards = byId('ruRosterCards'), count = byId('ruRosterCount'), grid = byId('ruRosterGrid'), linear = byId('ruRosterListMode');
  const modeKey = 'dmforge.collectionView.roster';
  let pending = false;
  try { setMode(localStorage.getItem(modeKey)); } catch { setMode('grid'); }
  const favoritesByScope = new Map();
  function favorites() { const scope = typeof rcSessionKey === 'function' ? rcSessionKey() : null; if (!scope) return null; if (!favoritesByScope.has(scope)) favoritesByScope.set(scope, new Set()); return favoritesByScope.get(scope); }
  const node = (tag, text, className) => { const el = document.createElement(tag); if (text != null) el.textContent = text; if (className) el.className = className; return el; };
  const normalize = x => String(x ?? '').normalize('NFKD').toLowerCase();
  function options(select, items, allLabel) {
    const old = select.value, all = node('option', allLabel); all.value = '';
    select.replaceChildren(all, ...items.map(([id, name]) => { const opt = node('option', name); opt.value = id; return opt; }));
    select.value = [...select.options].some(o => o.value === old) ? old : '';
  }
  function currentRows() {
    const permitted = new Map(PCS.roster.map(c => [String(c.id), c]));
    if (pcIsDraft(currentPC)) permitted.set(String(currentPC.id), currentPC);
    // The original rendered roster is the authority for visibility, selection and opening.
    return [...list.querySelectorAll('button[data-rc]:not([hidden])')].flatMap(row => {
      const c = permitted.get(row.dataset.rc); if (!c) return [];
      const draft = pcIsDraft(c), rawLevel = Number(CharacterProgression.isGestalt(c) ? c.characterLevel ?? c.totalLevel ?? c.level : c.totalLevel ?? c.level), lv = Number.isFinite(rawLevel) && rawLevel > 0 ? rawLevel : null;
      const className = String(c.cls || '');
      const ancestry = c.race ? speciesName(edOf(c), c.race) : '';
      const description = (CharacterProgression.isGestalt(c) || (c.multi || []).length) ? classLine(c) : [className, c.subclass ? `(${c.subclass})` : ''].filter(Boolean).join(' ');
      const owner = row.querySelector('.owner-tag')?.textContent || '';
      return [{c,row,draft,lv,className,ancestry,description,owner,camps:[]}];
    });
  }
  function render() {
    if (gallery.hidden) return;
    const entries = currentRows();
    // Campaign links are existing party memberships, not invented assignments.
    // Do not inspect DM-side campaign storage in player/private mode.
    const availableCampaigns = !document.body.classList.contains('portal-player') && !window.Portal?.privateMode?.() ? Store.list() : [];
    for (const entry of entries) entry.camps = availableCampaigns.filter(c => (c.party || []).some(p => p.pcId === entry.c.id));
    const campOptions = [...new Map(entries.flatMap(e => e.camps.map(c => [String(c.id), String(c.name || 'Unnamed campaign')]))).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
    options(campaign, campOptions, 'All campaigns'); campaign.disabled = !campOptions.length;
    options(level, [...new Set(entries.map(e=>e.lv).filter(v=>v!==null))].sort((a,b)=>a-b).map(l=>[String(l),`Level ${l}`]), 'All levels');
    options(cls, [...new Set(entries.map(e=>e.className).filter(Boolean))].sort().map(c=>[c,c]), 'All primary classes');
    const query = normalize(search.value.trim());
    const visible = entries.filter(e => (!campaign.value || e.camps.some(c=>String(c.id)===campaign.value)) && (!level.value || String(e.lv)===level.value) && (!cls.value || e.className===cls.value) && (!query || normalize([e.c.name,e.ancestry,e.description,e.owner,...e.camps.map(c=>c.name)].join(' ')).includes(query)));
    const activeId = document.activeElement?.dataset.ruCharacter, activeAction = document.activeElement?.dataset.ruCardAction;
    const stars = favorites();
    cards.replaceChildren(...visible.map(e=>{
      const b = node('button',null,'ru-roster-card'); b.type='button'; b.dataset.ruCharacter=String(e.c.id);
      b.setAttribute('aria-label',`Open ${e.c.name || 'Unnamed character'} sheet`);
      if(e.row.classList.contains('on')) { b.classList.add('ru-roster-selected'); b.setAttribute('aria-current','true'); }
      const portrait=node('span',null,'ru-roster-portrait'); portrait.setAttribute('aria-hidden','true');
      const fallback=paintedPortrait(e.c);
      const url=window.ruRosterPortraitURL?.(e.c);
      if (url) {
        const photo=node('img',null,'ru-character-portrait-img');
        photo.alt='';photo.loading='lazy';photo.decoding='async';photo.src=url;
        photo.addEventListener('error',()=>photo.replaceWith(fallback),{once:true});portrait.append(photo);
      } else portrait.append(fallback);
      const info=node('span',null,'ru-roster-info');
      info.append(node('strong',e.c.name || 'Unnamed character','ru-roster-name'), node('span',[e.ancestry,e.description].filter(Boolean).join(' · '),'ru-roster-class'));
      const prof=Number(e.c.prof); const stats=[e.lv!==null?`Level ${e.lv}`:'',e.c.prof!=null&&Number.isFinite(prof)?`Proficiency ${prof>=0?'+':''}${prof}`:'',`${edOf(e.c)} rules`].filter(Boolean).join(' • ');
      info.append(node('span',stats,'ru-roster-meta'));
      if(e.camps.length) info.append(node('span',e.camps.map(c=>c.name || 'Unnamed campaign').join(', '),'ru-roster-campaign'));
      if(e.owner) info.append(node('span',e.owner,'ru-roster-owner'));
      if(e.draft) info.append(node('span','New · not saved','ru-roster-draft'));
      info.append(node('span','Open character sheet ›','ru-roster-open'));
      b.append(portrait,info);
      const wrap=node('article',null,'ru-roster-entry');
      if(b.classList.contains('ru-roster-selected')) wrap.classList.add('ru-roster-selected');
      wrap.append(b);
      const actions=node('div',null,'ru-roster-actions');
      const action=(kind,label,title)=>{const a=node('button',label,'btn sm ru-roster-control');a.type='button';a.dataset.ruCardAction=kind;a.dataset.ruCharacter=String(e.c.id);a.setAttribute('aria-label',`${title} ${e.c.name || 'character'}`);return a;};
      if(stars && !e.draft){const starred=stars.has(String(e.c.id));const star=action('favorite',starred?'★':'☆',starred?'Unfavorite':'Favorite');star.setAttribute('aria-pressed',String(starred));star.title='Favorite for this session only';actions.append(star);}
      actions.append(action('edit','Edit','Open sheet to edit'));
      if(!e.draft) actions.append(action('export','Save file','Save character file for'),action('delete','Delete…','Open delete confirmation for'));
      wrap.append(actions);return wrap;
    }));
    count.textContent=`${visible.length} of ${entries.length} ${entries.length===1?'character':'characters'}`;
    byId('ruRosterEmpty').hidden=visible.length!==0;
    byId('ruRosterEmpty').textContent=entries.length?'No characters match these filters.':'No characters yet. Create or import a character to begin.';
    if(activeId) [...cards.querySelectorAll('button[data-ru-character]')].find(b=>b.dataset.ruCharacter===activeId&&b.dataset.ruCardAction===activeAction)?.focus({preventScroll:true});
  }
  function setMode(next,save=false){const mode=next==='list'?'list':'grid';if(save)try{localStorage.setItem(modeKey,mode);}catch{} cards.classList.toggle('ru-roster-linear',mode==='list');grid.setAttribute('aria-pressed',String(mode==='grid'));linear.setAttribute('aria-pressed',String(mode==='list'));}
  function show(on) {
    // Never mask the existing in-combat sheet or unfinished builder.
    if(on && (FIGHT.sheet || CB.on || byId('forgeBox').open)) return;
    if (gallery.hidden === !on) { if(on) render(); return; }
    gallery.hidden=!on; view.classList.toggle('ru-gallery-open',on);
    if(on){render();window.scrollTo({top:0,behavior:'instant'});}
  }
  for(const el of [search,campaign,level,cls]) el.addEventListener('input',render);
  grid.addEventListener('click',()=>setMode('grid',true));linear.addEventListener('click',()=>setMode('list',true));
  byId('ruRosterClear').addEventListener('click',()=>{search.value=campaign.value=level.value=cls.value='';render();search.focus();});
  back.addEventListener('click',()=>{show(true);if(!gallery.hidden) search.focus();});
  cards.addEventListener('click',e=>{
    const b=e.target.closest('button[data-ru-character]');if(!b)return;
    const id=b.dataset.ruCharacter, kind=b.dataset.ruCardAction;
    const original=[...list.querySelectorAll('button[data-rc]:not([hidden])')].find(row=>row.dataset.rc===id);
    if(!original)return;
    if(kind==='favorite'){const stars=favorites();if(stars){stars.has(id)?stars.delete(id):stars.add(id);render();}return;}
    show(false);original.click();
    // Select through the native handler first; never export/delete a different character.
    if(!kind || typeof rosterCur!=='function' || String(rosterCur()?.id)!==id)return;
    const main=byId('rosterMain');if(!main)return;
    if(kind==='edit'){
      if(CharacterProgression.isGestalt(rosterCur())){
        const edit=main.querySelector('button[data-gbedit]');
        if(edit&&!edit.disabled&&!edit.hidden){revealSheetTableTarget(edit);edit.click();}
      }else{
        const field=main.querySelector('[data-rf="name"], .title-input');
        if(field&&typeof sheetHeadEdit==='function')sheetHeadEdit(rosterCur(),true);
        if(field){revealSheetTableTarget(field);foldOpen(field);if(field.getClientRects().length){field.focus({preventScroll:true});field.scrollIntoView({block:'center'});}}
      }
      return;
    }
    const control=main.querySelector(kind==='export'?'[data-pcfile]':kind==='delete'?'[data-delete-character]':'[data-ru-unused]');
    if(control&&!control.disabled&&!control.hidden)control.click();
  });
  byId('ruRosterCreate').addEventListener('click',()=>{show(false);forgeOpen(true);byId('forgeBox').querySelector('summary')?.focus();});
  byId('ruRosterImport').addEventListener('click',()=>{show(false);byId('impCharBtn').click();});
  // Deliberately preserve direct #roster / #character links and all internal sheet routes.
  // Only an explicit click on existing primary navigation opens the gallery.
  document.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    // The phone's bottom Sheet shortcut resumes play; only Characters tools open the gallery.
    const a=e.target.closest('#ruTopnav a[href="#roster"], #fside nav a[href="#roster"], #view-home a[href="#roster"], #homeMain button[data-home-go="roster"]');
    if(!a||a.hidden||window.Portal?.homeGuest?.())return;
    if(location.hash==='#roster'&&view.classList.contains('active')) show(true);
    else pending=true;
  },true);
  // Existing internal routes (including fight returns and sidebar search) must expose the original sheet.
  window.ruRosterBeforeRoute=()=>show(false);
  window.ruOpenCharacterRoster=()=>{if(location.hash==='#roster'&&view.classList.contains('active'))show(true);};
  window.addEventListener('hashchange',()=>{if(!pending)return;pending=false;window.ruOpenCharacterRoster();});
  new MutationObserver(()=>{if(!view.classList.contains('active'))show(false);}).observe(view,{attributes:true,attributeFilter:['class']});
  new MutationObserver(render).observe(list,{childList:true,subtree:true,characterData:true});
  new MutationObserver(render).observe(document.body,{attributes:true,attributeFilter:['class']});
  new MutationObserver(()=>{if(byId('forgeBox').open)show(false);}).observe(byId('forgeBox'),{attributes:true,attributeFilter:['open']});
})();

/* Desktop character overview: read the native sheet, never replace or calculate its mechanics. */
(function () {
  const main=document.getElementById('rosterMain'), view=document.getElementById('view-roster');
  if(!main||!view)return;
  const summary=document.createElement('section');summary.id='ruSheetSummary';summary.hidden=true;summary.setAttribute('aria-label','Character overview');main.before(summary);
  const make=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
  const read=selector=>{const x=main.querySelector(selector);return x ? String('value' in x ? x.value : x.textContent).trim():'';};
  let scheduled=false;
  const localPortraitUrl=c=>typeof c?.portrait==='string'&&c.portrait.length<=70000&&/^data:image\/(?:webp|jpeg);base64,[a-z0-9+/]+={0,2}$/i.test(c.portrait)?c.portrait:'';
  const pictureSlots = new Map();
  function portraitKey(c) {
    if (!c?.id || pcIsDraft(c) || !window.Portal?.canEditPortrait?.(c)) return null;
    const s = Portal.characterScope?.();
    if (!s) return null;
    const [scope, owner, campaign] = s.split(":");
    return {owner, id: scope==="private" ? `private:${c.id}` : `campaign:${campaign}:${c.id}`};
  }
  const portraitSlotKey=slot=>slot && JSON.stringify([slot.owner,slot.id]);
  const portraitUrl=c=>{
    const slot=portraitKey(c), cloud=slot && pictureSlots.get(portraitSlotKey(slot))?.data;
    return cloud?.version>0 ? localPortraitUrl({portrait:cloud.image}) : localPortraitUrl(c);
  };
  window.ruRosterPortraitURL=portraitUrl;
  async function readPortraitSlot(slot, refresh=false){
    const key = portraitSlotKey(slot);
    const entry = pictureSlots.get(key);
    if (!refresh && entry?.task) return entry.task;
    if (!refresh && entry?.data && Date.now()-entry.at<25000) return entry.data;
    const record={data:entry?.data,at:entry?.at,task:null};
    const task=AccountArt.get("character",slot.id,slot.owner).then(data=>{
      if (pictureSlots.get(key)===record) { record.data=data; record.at=Date.now(); }
      return data;
    }).finally(()=>{record.task=null;});
    record.task=task;pictureSlots.set(key,record);
    return task;
  }
  const canEditPortrait=c=>!!c&&rcSessionKey()!==null&&(
    window.Portal?.signedIn?.()?window.Portal.canEditPortrait(c):pcIsDraft(c)||PCS.roster.includes(c));
  const phonePortraitState=new WeakMap();
  async function resizePortrait(file){
    if(!/^(image\/(png|jpeg|webp))$/i.test(file.type)||file.size>12*1024*1024)throw Error('Choose a PNG, JPG or WebP under 12 MB.');
    const blobUrl=URL.createObjectURL(file),image=new Image();
    try{
      image.src=blobUrl;
      await image.decode();
      const w=image.naturalWidth,h=image.naturalHeight;
      if(!w||!h||w*h>40000000)throw Error('Choose an image under 40 megapixels.');
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      for(const limit of [512,384,256,192]){
        const scale=Math.min(1,limit/Math.max(w,h));
        canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
        ctx.fillStyle='#21170f';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(image,0,0,canvas.width,canvas.height);
        for(const type of ['image/webp','image/jpeg']){
          const out=canvas.toDataURL(type,.8);
          if(localPortraitUrl({portrait:out}))return out;
        }
      }
      throw Error('That portrait could not be resized. Try a smaller image.');
    } finally{URL.revokeObjectURL(blobUrl);}
  }
  const playing=()=>view.classList.contains('active')&&!view.classList.contains('ru-gallery-open')&&!document.getElementById('forgeBox')?.open&&!CB.on;
  function portraitWidget(c,name,phone=false){
    const url=portraitUrl(c),edit=canEditPortrait(c), cScope=rcSessionKey();
    const slot=portraitKey(c);
    if (slot) readPortraitSlot(slot).then(()=>{
      if (rcSessionKey()===cScope && portraitUrl(c)!==url) queue();
    }).catch(()=>{});
    const outer=make('div',null,phone?'ru-phone-portrait':'ru-roster-portrait ru-sheet-portrait');
    outer.dataset.ruPortrait='';
    const mark=paintedPortrait(c);
    if(url){
      const img=make('img',null,'ru-character-portrait-img');
      img.alt='';img.decoding='async';img.src=url;
      img.addEventListener('error',()=>img.replaceWith(mark),{once:true});
      outer.append(img);
    }else outer.append(mark);
    if(!edit&&!url){outer.setAttribute('role','img');outer.setAttribute('aria-label','Character portrait placeholder');return outer;}
    const actionLabel=url?'View character portrait':'Import character portrait';
    const open=make('button',phone?'':(url?'View portrait':'Import portrait'),'ru-portrait-trigger');
    open.type='button';open.dataset.portraitAction='';open.setAttribute('aria-label',actionLabel);
    if(phone){open.title=actionLabel;const cue=make('span',url?'View':'+','ru-phone-portrait-cue');cue.setAttribute('aria-hidden','true');open.append(cue);}
    open.addEventListener('click',()=>{
      if(!playing()||rosterCur()!==c||(!url&&!canEditPortrait(c)))return;
      const dialog=make('dialog',null,'ru-portrait-dialog'),title=make('h2','Character portrait');
      title.id='ruPortraitDialogTitle';dialog.setAttribute('aria-labelledby',title.id);
      const controls=make('div',null,'ru-portrait-dialog-actions');
      const close=make('button','Close','btn');close.type='button';close.autofocus=true;
      close.addEventListener('click',()=>dialog.close());controls.append(close);
      dialog.append(title);
      if(url){
        const full=make('img',null,'ru-portrait-view-image');
        full.alt=name+' portrait';full.src=url;dialog.append(full);
      }
      dialog.addEventListener('close',()=>{dialog.remove();if(open.isConnected)open.focus({preventScroll:true});},{once:true});
      if(!canEditPortrait(c)){dialog.append(controls);document.body.append(dialog);dialog.showModal();return;}
      const note=make('p','Choose a PNG, JPG or WebP. The resized portrait is saved with this character and is visible wherever the sheet is shared.');
      const input=make('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';input.setAttribute('aria-label','Choose portrait image');
      const error=make('p');error.setAttribute('role','status');
      const stillHere=()=>dialog.open&&playing()&&rosterCur()===c&&cScope===rcSessionKey()&&canEditPortrait(c);
      let syncing=false;
      const save=async value=>{
        if(!stillHere())throw Error('Reopen the current character to edit its portrait.');
        if(syncing)return;
        syncing=true;
        try {
          if(slot) try {
            const current=await readPortraitSlot(slot);
            const next=value ? await AccountArt.put("character",slot.id,value,current.version,slot.owner)
              : await AccountArt.remove("character",slot.id,current.version,slot.owner);
            pictureSlots.set(portraitSlotKey(slot),{data:next,at:Date.now()});
          } catch(e) { if(e.status!==501)throw e; }
          if(!stillHere())throw Error('Reopen the current character to finish editing its portrait.');
        if(value)c.portrait=value;else delete c.portrait;
        pcPersist();
          dialog.close();queue();
        } finally { syncing=false; }
      };
      if(url){
        const remove=make('button','Remove portrait','btn');remove.type='button';
        remove.addEventListener('click',async()=>{try{await save('');}catch(e){error.textContent=e.message;}});
        controls.append(remove);
      }
      input.addEventListener('change',async()=>{
        const file=input.files?.[0];if(!file)return;
        input.disabled=true;error.textContent='Resizing…';
        try{await save(await resizePortrait(file));}
        catch(e){error.textContent=e.message||'Could not read that image.';}
        finally{input.disabled=false;input.value='';}
      });
      if (slot) {
        readPortraitSlot(slot,true).then(entry=>{
          if (!stillHere()) return;
          if (entry.image) note.textContent="Synced to your account. The sheet keeps its own copy for sharing and export.";
          else if (entry.version===0 && localPortraitUrl(c)) {
            const migrate=make('button','Sync this portrait','btn');migrate.type='button';
            migrate.addEventListener('click',async()=>{
              migrate.disabled=true;
              try {
                const latest=await readPortraitSlot(slot,true);
                if(latest.version!==0)throw Error("The account already has an image change. Reopen the portrait.");
                const next=await AccountArt.put("character",slot.id,localPortraitUrl(c),0,slot.owner);
                pictureSlots.set(portraitSlotKey(slot),{data:next,at:Date.now()});
                note.textContent="Synced to your account.";migrate.remove();
              }catch(e){error.textContent=e.message;migrate.disabled=false;}
            });
            controls.append(migrate);
          }
        }).catch(()=>{});
      }
      dialog.append(note,input,error,controls);document.body.append(dialog);dialog.showModal();
    });
    outer.append(open);return outer;
  }
  function sync(){
    scheduled=false;
    const c=typeof rosterCur==='function'?rosterCur():null;
    const quick=main.querySelector('.mobile-sheet-quick');
    const gestalt=!!c&&CharacterProgression.isGestalt(c);
    const gestaltHeader=gestalt?main.querySelector('[data-gbhead]'):null;
    summary.toggleAttribute('data-ru-gestalt',gestalt);
    // Both sheets draw their own header card (Gestalt's since 2026-12-17); the overview sits at its top and the jumps at its foot.
    const headTop=main.querySelector('[data-ru-head-top]'), headFoot=headTop?main.querySelector('[data-ru-head-foot]'):null;
    if(headTop){if(summary.parentElement!==headTop)headTop.append(summary);}
    else if(summary.nextElementSibling!==main)main.before(summary);
    if(!c||!playing()){summary.hidden=true;return;}
    const mobile=main.querySelector('#sheetTablePanels');
    // Phones show the header card's overview too (owner, 2026-12-17); the sticky strip keeps its own small portrait.
    if(mobile||(!quick&&!gestaltHeader)){
      if(!(mobile&&headTop))summary.hidden=true;
      const compactHeader=mobile?quick?.querySelector('.table-strip-heading'):null;
      if(compactHeader)(()=>{
      const old=compactHeader.querySelector('[data-ru-portrait]');
      const state={c,name:String(c.name||'Unnamed character'),url:portraitUrl(c),edit:canEditPortrait(c),defaultArt:defaultPortraitKey(c)};
      const last=old&&phonePortraitState.get(old);
      if(!last||Object.keys(state).some(key=>last[key]!==state[key])){
        const restoreFocus=old?.contains(document.activeElement);
        const next=portraitWidget(c,state.name,true);
        phonePortraitState.set(next,state);
        if(old)old.replaceWith(next);else compactHeader.prepend(next);
        if(restoreFocus)next.querySelector('button')?.focus({preventScroll:true});
      }
      })();
      if(!(mobile&&headTop))return;
    }
    // Read the native Gestalt view's already rendered values; never
    // derive a second HP, AC, or initiative calculation in the overview.
    const gbStat=key=>main.querySelector(`[data-gbstat="${key}"]`)?.dataset.value??'';
    const hp=gestalt?read('[data-gbhpcur]'):read('[data-rf="hpCur"]')||read('[data-quick-hp]');
    const max=gestalt?gbStat('hp'):read('[data-rf="hp"]')||read('[data-quick-vital="hp"]');
    const ac=gestalt?gbStat('ac'):read('[data-rf="ac"]')||read('[data-quick-vital="ac"]');
    const initiative=gestalt?gbStat('init'):c.init!=null&&Number.isFinite(Number(c.init))?sgn(Number(c.init)):'';
    const initiativeControl=()=>main.querySelector('button[data-roll="init"]');
    const nativeInitiative=initiativeControl();
    const canRollInitiative=!!(initiative&&nativeInitiative&&!nativeInitiative.disabled&&!nativeInitiative.hidden)||!!(gestalt&&initiative);/* Gestalt has no native button: the sheet's click handler rolls it (data-ru-phone-action="initiative") */

    const name=read('[data-rf="name"]')||String(c.name||'Unnamed character');
    const description=[c.race?speciesName(edOf(c),c.race):'',gestalt?gestaltHeader.textContent.trim():[(c.multi||[]).length?classLine(c):[c.cls,c.subclass?`(${c.subclass})`:''].filter(Boolean).join(' '),`Level ${c.totalLevel??c.level??'—'}`,`${edOf(c)} rules`].join(' · ')].filter(Boolean).join(' · ');
    const content=make('div',null,'ru-sheet-summary-content'), head=make('div',null,'ru-sheet-head');
    const iconPaths={"hp":"<path d=\"M12 21S2 14.5 2 8a5.2 5.2 0 0 1 10-2 5.2 5.2 0 0 1 10 2c0 6.5-10 13-10 13Z\"/>","ac":"<path d=\"M12 2 21 6v6c0 5-4 8-9 10-5-2-9-5-9-10V6Z\"/><path d=\"M12 5v13\" fill=\"none\" stroke=\"#7a451c\" stroke-width=\"1.4\"/>","init":"<path d=\"m3 2 4 1 12 12-3 3L4 6Z M21 2l-4 1L5 15l3 3L20 6Z\"/><path d=\"m3 14 7 7m-6-2-2 2m12-1 7-7m-2 6 2 2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\"/>","edit":"<path d=\"M5 16 16 5l3 3L8 19l-4 1z\"/><path d=\"m14 7 3 3\" fill=\"none\" stroke=\"#76451e\" stroke-width=\"1.3\"/>"};
    function icon(kind){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.setAttribute('class','ru-sheet-icon');s.setAttribute('fill','currentColor');s.innerHTML=iconPaths[kind];return s;}
    const portrait=portraitWidget(c,name);
    const identity=make('div',null,'ru-sheet-identity'),title=make('div',null,'ru-sheet-title');title.append(make('h2',name));
    const edit=make('button',null,'ru-sheet-edit');edit.type='button';
    const editLabel=gestalt?'Change Gestalt build':'Edit character name';
    edit.setAttribute('aria-label',editLabel);edit.title=editLabel;edit.append(icon('edit'));
    const editTarget=()=>main.querySelector(gestalt?'button[data-gbedit]':'[data-rf="name"], .title-input');
    edit.hidden=!editTarget();edit.disabled=!!editTarget()?.disabled;
    // The standard sheet keeps name, current and max HP and AC behind this pencil (and the HP and AC plates).
    const openEdit=focusSel=>{
      const open=!sheetHeadEditing(c)||!!focusSel;sheetHeadEdit(c,open);
      edit.setAttribute('aria-expanded',String(open));
      const target=open?main.querySelector(focusSel||'[data-rf="name"]'):null;
      // On phones the name lives in More, under Character setup: open that tab and fold first.
      if(target&&!target.getClientRects().length&&main.querySelector('#sheetTablePanels')){revealSheetTableTarget(target);target.scrollIntoView({block:'center'});}
      if(target?.getClientRects().length&&!target.disabled){target.focus({preventScroll:true});target.select?.();}
    };
    // The card's HP and AC fields decide it: on phones the name field sits under More, outside the card.
    const inHead=!gestalt&&!!headTop&&!!main.querySelector('.sheet-head [data-rf="hpCur"]');
    if(inHead)edit.setAttribute('aria-expanded',String(sheetHeadEditing(c)));
    // On a Gestalt header the HP plate goes to Current HP in the vitals, and the AC plate to the base AC choice under Combat.
    const gbEdit=gestalt&&!!headTop?{hp:'[data-gbhpcur]',ac:'[data-gbac]'}:null;
    // Reveal first: on phones the AC choice sits in a closed fold, with no size until it opens.
    const gbGo=sel=>{const t=main.querySelector(sel);if(!t||t.disabled)return;revealSheetTableTarget(t);foldOpen(t);if(!t.getClientRects().length)return;t.scrollIntoView({block:'center'});t.focus({preventScroll:true});t.select?.();};
    edit.addEventListener('click',()=>{
      if(inHead){openEdit();return;}
      const target=editTarget();if(!target?.getClientRects().length||target.disabled)return;
      if(gestalt){target.click();return;}
      target.scrollIntoView({block:'center'});target.focus({preventScroll:true});
    });
    const meta=make('div',null,'ru-sheet-identity-meta');meta.append(make('p',description),edit);identity.append(title,meta);head.append(portrait,identity);content.append(head);
    const vitals=make('div',null,'ru-sheet-vitals');
    for(const [kind,label,value] of [['hp','HP',hp!==''&&max!==''?`${hp} / ${max}`:''],['ac','AC',ac],['init','Initiative',initiative]]){
      const interactive=kind==='init'&&canRollInitiative, gbSel=gbEdit?.[kind], editable=kind!=='init'&&(inHead&&!!main.querySelector(kind==='hp'?'[data-rf="hpCur"]':'[data-rf="ac"]')||!!gbSel&&!!main.querySelector(gbSel));
      const tile=make(interactive||editable?'button':'div',null,'ru-sheet-vital');
      if(editable){tile.type='button';tile.dataset.ruEdit=kind;tile.title=gbSel?(kind==='hp'?'Change current HP':'Choose how armor class is worked out'):kind==='hp'?'Change current and max HP':'Change armor class';tile.setAttribute('aria-label',`${label} ${value||''}. ${tile.title}`);tile.addEventListener('click',()=>gbSel?gbGo(gbSel):openEdit(kind==='hp'?'[data-rf="hpCur"]':'[data-rf="ac"]'));}
      tile.dataset.kind=kind;
      const caption=make('small',null,'ru-vital-caption');
      caption.append(icon(kind),make('span',interactive?'Roll initiative':label));
      const score=make('strong',kind==='hp'&&value?hp:value||'—');
      if(kind==='hp'&&value)score.append(make('span',` / ${max}`,'ru-vital-max'));
      tile.append(caption,score);
      if(interactive){
        tile.type='button';
        tile.dataset.ruInitiative='';if(gestalt)tile.dataset.ruPhoneAction='initiative';
        tile.setAttribute('aria-label',`Roll initiative (${value})`);
        tile.addEventListener('click',()=>{
          const control=initiativeControl();
          // The current native control owns dice, modifiers, roll history and rule effects.
          if(rosterCur()===c&&view.classList.contains('active')&&!view.classList.contains('ru-gallery-open')
             &&!document.getElementById('forgeBox')?.open&&!CB.on&&control&&!control.disabled&&!control.hidden)control.click();
        });
      }
      vitals.append(tile);
    }
    content.append(vitals);
    const jumps=make('div',null,'ru-sheet-jumps');jumps.setAttribute('role','group');jumps.setAttribute('aria-label','Jump to sheet section');
    const sections=gestalt?[
      ['Play','#sec-gbcombat'],['Attacks','#sec-gbatk'],['Spells','#sec-spells'],
      ['Skills','.sec[data-table-group="skills"]:has([data-gbskill])'],
      ['Gear','#sec-gbgear'],['Features','#sec-features'],
      ['Turn','#sec-gbturn'],['Character','[data-ru-gestalt-setup]'],['Resources','#sec-gbres'],['Feats','#sec-gbfeats'],['Invocations','#sec-invocations'],['Notes','#sec-notes']
    ]:[['Play','[data-table-vitals]','#sec-hp'],['Attacks','#sec-attacks'],['Spells','#sec-spells','[data-table-group="spells"]'],['Skills','[data-table-group="skills"]'],['Gear','#sec-gear','[data-table-group="gear"]'],['Features','#sec-features'],['Character','[data-table-more="setup"]'],['Notes','#sec-notes','[data-table-more="notes"]']];
    for(const [label,...selectors] of sections){
      // CSS selector lists return document order, not the preferred selector's order.
      const target=()=>selectors.map(sel=>main.querySelector(sel)).find(el=>el&&!el.classList.contains('hidden'));
      if(!target())continue;
      const b=make('button',label,'btn ru-roster-control');
      b.type='button';
      b.addEventListener('click',()=>{
        const dest=target();
        if(!dest)return;
        revealSheetTableTarget(dest);
        foldOpen(dest);
        if(!dest.getClientRects().length)return;
        const heading=dest.querySelector('.sec-h h3, h3, summary')||dest;
        const toolbar=document.querySelector('body > header')?.getBoundingClientRect().bottom||0;
        const top=heading.getBoundingClientRect().top;
        window.scrollBy({top:top-Math.max(0,toolbar)-12,behavior:'instant'});
        if(!heading.hasAttribute('tabindex'))heading.tabIndex=-1;
        heading.focus({preventScroll:true});
      });
      jumps.append(b);
    }
    const actions=make('div',null,'ru-sheet-quick');actions.setAttribute('role','group');actions.setAttribute('aria-label','Existing character actions');
    for(const [label,selector] of headFoot&&!gestalt?[]:[['Short rest','[data-rest="short"], [data-gbrest="short"]'],['Long rest','[data-rest="long"], [data-gbrest="long"]']]){const native=main.querySelector(selector);if(!native)continue;const b=make('button',label,'btn ru-roster-control ru-roster-primary');b.type='button';b.disabled=native.disabled;b.addEventListener('click',()=>{const control=main.querySelector(selector);if(control&&!control.disabled&&control.getClientRects().length)control.click();});actions.append(b);}
    const focus=document.activeElement, focusLabel=summary.contains(focus)||focus?.closest?.('.ru-sheet-play-toolbar')?focus.textContent:null;
    const toolbar=make('div',null,'ru-sheet-play-toolbar');
    toolbar.append(jumps,actions);
    summary.replaceChildren(content);summary.hidden=false;
    if(headFoot){headFoot.querySelector('.ru-sheet-play-toolbar')?.remove();headFoot.prepend(toolbar);}
    else summary.append(toolbar);
    if(focus?.matches('[data-portrait-action]'))summary.querySelector('[data-portrait-action]')?.focus({preventScroll:true});
    else if(focus?.matches('[data-ru-initiative], .ru-sheet-edit'))summary.querySelector(focus.matches('.ru-sheet-edit')?'.ru-sheet-edit':'[data-ru-initiative]')?.focus({preventScroll:true});
    else if(focusLabel)[...summary.querySelectorAll('button'),...toolbar.querySelectorAll('button')].find(b=>b.textContent===focusLabel)?.focus({preventScroll:true});
  }
  function queue(){if(scheduled)return;scheduled=true;requestAnimationFrame(sync);}
  // Ignore the overview's own redraws now that it can sit inside the sheet.
  const ownChange=r=>{const el=r.target.nodeType===1?r.target:r.target.parentElement;if(el?.closest('#ruSheetSummary, .ru-sheet-play-toolbar'))return true;const nodes=[...r.addedNodes,...r.removedNodes];return nodes.length>0&&nodes.every(n=>n===summary||n.classList?.contains('ru-sheet-play-toolbar'));};
  new MutationObserver(records=>{if(records.some(r=>!ownChange(r)))queue();}).observe(main,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['value','disabled']});
  new MutationObserver(queue).observe(view,{attributes:true,attributeFilter:['class']});
  main.addEventListener('input',queue);main.addEventListener('change',queue);queue();
})();

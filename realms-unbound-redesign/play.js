'use strict';
const samples = [
  {name:'Lyra Thorne',initials:'LT',meta:'High Elf · Ranger (Hunter) · Level 7',rules:'2014 rules · Proficiency +3',hp:'52 / 52',ac:16,init:4,scores:[10,18,14,12,16,10],attacks:[['Longbow',7,'1d8 + 4 piercing'],['Shortsword',7,'1d6 + 4 piercing']],conditions:['Concentration'],traits:['Hunter · Extra Attack','Favored terrain'],spells:[['Hunter’s Mark','Marks one creature and requires concentration. Consult the full rules in the live sheet.'],['Cure Wounds','A touch-range healing spell.']],skills:['Perception +6','Stealth +7','Survival +6'],gear:['Longbow and quiver','Shortsword','Studded leather']},
  {name:'Mira Stonebrow',initials:'MS',meta:'Dwarf · Fighter (Champion) · Level 5',rules:'2024 rules · Proficiency +3',hp:'42 / 49',ac:18,init:1,scores:[18,12,16,10,12,8],attacks:[['Battleaxe',7,'1d8 + 4 slashing'],['Javelin',7,'1d6 + 4 piercing']],conditions:[],traits:['Champion · Extra Attack','Second Wind'],spells:[],skills:['Athletics +7','Perception +4'],gear:['Battleaxe','Shield','Javelins']}
];
// Store a reduced raster, not the upload or its metadata. No account or server is used.
const PORTRAIT_LIMIT=12*1000*1000, PORTRAIT_EDGE=512, PORTRAIT_DATA_LIMIT=1600000;
const portraitKey=i=>'realms-play:portrait:v1:'+samples[i].initials;
const portraitData=s=>typeof s==='string'&&s.length<=PORTRAIT_DATA_LIMIT&&/^data:image\/(webp|png);base64,[a-z0-9+/=]+$/i.test(s);
const portraits=samples.map((_,i)=>{
 try{const s=localStorage.getItem(portraitKey(i));return portraitData(s)?s:'';}catch{return '';}
});
function storePortrait(index, data){
 portraits[index]=data;
 try{
   if(data)localStorage.setItem(portraitKey(index),data);
   else localStorage.removeItem(portraitKey(index));
   return true;
 }catch{return false;}
}
function renderPortrait(){
 const c=samples[active], data=portraits[active], image=id('portrait-image');
 if(data){if(image.getAttribute('src')!==data)image.src=data;}
 else image.removeAttribute('src');
 image.hidden=!data;id('monogram').hidden=!!data;
 id('portrait-button').setAttribute('aria-label',(data?'Change':'Add')+' portrait for '+c.name);
 id('portrait-mark').textContent=data?'✎':'+';
 if(id('portrait-edit').open)id('portrait-remove').hidden=!data;
}
async function reducedPortrait(file){
 if(file.size>PORTRAIT_LIMIT)throw new Error('Choose an image no larger than 12 MB.');
 const h=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const runs=(start,bytes)=>bytes.every((byte,i)=>h[start+i]===byte);
 const type=runs(0,[0xff,0xd8,0xff])?'image/jpeg'
   :runs(0,[137,80,78,71,13,10,26,10])?'image/png'
   :runs(0,[82,73,70,70])&&runs(8,[87,69,66,80])?'image/webp':'';
 if(!type)throw new Error('Choose a JPG, PNG, or WebP image.');
 const url=URL.createObjectURL(new Blob([file],{type}));
 try{
   const img=new Image();
   img.src=url;
   try{await img.decode();}catch{throw new Error('Couldn’t open this image. Try another file.');}
   const w=img.naturalWidth,h=img.naturalHeight;
   if(!w||!h||w>8192||h>8192||w*h>40e6)throw new Error('This image is too large. Choose a smaller photo.');
   const scale=Math.min(1,PORTRAIT_EDGE/Math.max(w,h));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
   const ctx=canvas.getContext('2d');if(!ctx)throw new Error('This browser couldn’t resize the image.');
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const data=canvas.toDataURL('image/webp',.85);
   if(!portraitData(data))throw new Error('Couldn’t resize this image. Try a smaller photo.');
   return data;
 }finally{URL.revokeObjectURL(url);}
}
const allConditions=['Poisoned','Incapacitated','Concentration','Hidden'];
const state=samples.map(c=>new Set(c.conditions));
let active=0;
const id=x=>document.getElementById(x);
function node(tag,label){const el=document.createElement(tag);if(label!==undefined)el.textContent=label;return el;}
const signed=n=>n<0?String(n):'+'+n;
function dice(bonus, label){const n=Math.floor(Math.random()*20)+1;return label+': '+(n+bonus)+' (d20 '+n+' '+signed(bonus)+').';}
function setList(target, values){id(target).replaceChildren(...values.map(v=>node('li',v)));}
function render(){
 const c=samples[active], flags=state[active];
 Object.entries({'character-name':c.name,'monogram':c.initials,'character-meta':c.meta,rules:c.rules,hp:c.hp,ac:c.ac,initiative:signed(c.init),'condition-count':flags.size}).forEach(([k,v])=>id(k).textContent=v);
 renderPortrait();
 id('attacks-list').replaceChildren(...c.attacks.map(([name,bonus,damage])=>{
   const li=node('li'), detail=node('div'), btn=node('button','Roll');
   detail.append(node('strong',name),node('small',signed(bonus)+' to hit · '+damage));btn.type='button';btn.setAttribute('aria-label','Roll '+name+' attack');
   btn.addEventListener('click',()=>id('roll-log').textContent=dice(bonus,name+' attack'));li.append(detail,btn);return li;
 }));
 id('roll-initiative').setAttribute('aria-label','Roll initiative ('+signed(c.init)+')');
 id('roll-log').textContent='Roll results appear here.';id('initiative-result').textContent='';
 id('scores-list').replaceChildren(...c.scores.map((n,i)=>{
   const cell=node('div'), dd=node('dd',n);dd.append(node('small',signed(Math.floor((n-10)/2))));cell.append(node('dt',['STR','DEX','CON','INT','WIS','CHA'][i]),dd);return cell;
 }));
 id('condition-list').querySelectorAll('label').forEach(x=>x.remove());
 for(const name of allConditions){const label=node('label'), cb=node('input');cb.type='checkbox';cb.checked=flags.has(name);cb.addEventListener('change',()=>{if(cb.checked)flags.add(name);else flags.delete(name);id('condition-count').textContent=flags.size;});label.append(cb,document.createTextNode(name));id('condition-list').append(label);}
 setList('traits',c.traits);setList('skills-list',c.skills);setList('gear-list',c.gear);
 id('spell-list').replaceChildren(...(c.spells.length?c.spells.map(([name,desc])=>{const d=node('details');d.append(node('summary',name),node('p',desc));return d;}):[node('p','No sample spells for this character.')]));
 id('roster-list').replaceChildren(...samples.map((person,i)=>{
   const btn=node('button',person.name);btn.type='button';btn.setAttribute('aria-pressed',String(i===active));
   btn.addEventListener('click',()=>{active=i;id('roster').close();render();activate(tabs[0]);});return btn;
 }));
}
const tabs=[...document.querySelectorAll('[role=tab]')];
function activate(tab,focus=false){for(const other of tabs){const current=other===tab;other.setAttribute('aria-selected',String(current));other.tabIndex=current?0:-1;id(other.getAttribute('aria-controls')).hidden=!current;}if(focus)tab.focus();}
tabs.forEach((tab,index)=>{
 tab.addEventListener('click',()=>activate(tab));
 tab.addEventListener('keydown',e=>{
   const next={ArrowLeft:(index+tabs.length-1)%tabs.length,ArrowRight:(index+1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
   if(next!==undefined){e.preventDefault();activate(tabs[next],true);}
 });
});
let portraitOperation=0;
function openPortrait(){
 const modal=id('portrait-edit');
 id('portrait-title').textContent='Portrait for '+samples[active].name;
 id('portrait-file').value='';
 id('portrait-file').disabled=false;
 id('portrait-message').textContent='';
 modal.showModal();
 renderPortrait();
 id('portrait-file').focus();
}
document.querySelectorAll('[data-open]').forEach(btn=>btn.addEventListener('click',()=>btn.dataset.open==='portrait-edit'?openPortrait():id(btn.dataset.open).showModal()));
id('manage-portrait').addEventListener('click',()=>{id('manage').close();openPortrait();});
id('portrait-edit').addEventListener('close',()=>{
 portraitOperation++;
 id('portrait-button').focus();
});
id('portrait-file').addEventListener('change',async e=>{
 const input=e.currentTarget,file=input.files[0];
 if(!file)return;
 const target=active,operation=++portraitOperation,status=id('portrait-message');
 input.disabled=true;status.textContent='Resizing image…';
 try{
   const portrait=await reducedPortrait(file);
   if(operation!==portraitOperation||!id('portrait-edit').open)return;
   const saved=storePortrait(target,portrait);
   renderPortrait();
   status.textContent=saved?'Portrait saved.':'Portrait updated for this session. This browser did not allow it to be saved.';
 }catch(error){
   if(operation===portraitOperation&&id('portrait-edit').open)status.textContent=error.message||'Couldn’t read this file.';
 }finally{
   if(operation===portraitOperation&&id('portrait-edit').open){input.disabled=false;input.value='';}
 }
});
id('portrait-remove').addEventListener('click',()=>{
 portraitOperation++;id('portrait-file').disabled=false;id('portrait-file').value='';
 const saved=storePortrait(active,'');
 renderPortrait();
 id('portrait-message').textContent=saved?'Portrait removed.':'Portrait removed for this session. This browser did not allow it to be saved.';
 id('portrait-file').focus();
});

id('show-character-spells').addEventListener('click',()=>{id('spell-nav').close();activate(id('tab-spells'),true);id('tab-spells').scrollIntoView({block:'nearest'});});
id('roll-initiative').addEventListener('click',()=>id('initiative-result').textContent=dice(samples[active].init,'Initiative'));
const narrow=matchMedia('(max-width:700px)');
function conditionLayout(){id('conditions').open=!narrow.matches;id('ability-scores').open=!narrow.matches;}
narrow.addEventListener('change',conditionLayout);
conditionLayout();
render();

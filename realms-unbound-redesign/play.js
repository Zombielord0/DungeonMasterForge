'use strict';
const samples = [
  {name:'Lyra Thorne',initials:'LT',meta:'High Elf · Ranger (Hunter) · Level 7',rules:'2014 rules · Proficiency +3',hp:'52 / 52',ac:16,init:4,scores:[10,18,14,12,16,10],attacks:[['Longbow',7,'1d8 + 4 piercing'],['Shortsword',7,'1d6 + 4 piercing']],conditions:['Concentration'],traits:['Hunter · Extra Attack','Favored terrain'],spells:[['Hunter’s Mark','Marks one creature and requires concentration. Consult the full rules in the live sheet.'],['Cure Wounds','A touch-range healing spell.']],skills:['Perception +6','Stealth +7','Survival +6'],gear:['Longbow and quiver','Shortsword','Studded leather']},
  {name:'Mira Stonebrow',initials:'MS',meta:'Dwarf · Fighter (Champion) · Level 5',rules:'2024 rules · Proficiency +3',hp:'42 / 49',ac:18,init:1,scores:[18,12,16,10,12,8],attacks:[['Battleaxe',7,'1d8 + 4 slashing'],['Javelin',7,'1d6 + 4 piercing']],conditions:[],traits:['Champion · Extra Attack','Second Wind'],spells:[],skills:['Athletics +7','Perception +4'],gear:['Battleaxe','Shield','Javelins']}
];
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
document.querySelectorAll('[data-open]').forEach(btn=>btn.addEventListener('click',()=>id(btn.dataset.open).showModal()));
id('show-character-spells').addEventListener('click',()=>{id('spell-nav').close();activate(id('tab-spells'),true);id('tab-spells').scrollIntoView({block:'nearest'});});
id('roll-initiative').addEventListener('click',()=>id('initiative-result').textContent=dice(samples[active].init,'Initiative'));
const narrow=matchMedia('(max-width:700px)');
function conditionLayout(){id('conditions').open=!narrow.matches;}
narrow.addEventListener('change',conditionLayout);
conditionLayout();
render();

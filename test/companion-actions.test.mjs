import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,existsSync} from 'node:fs';
const path=new URL('./10e-companion-actions.js',import.meta.url);
const source=readFileSync(existsSync(path)?path:new URL('../src/app/10e-companion-actions.js',import.meta.url),'utf8');
function fixture(key='primal',over={}){
 const pc={id:'pc',prof:3,mods:{int:4},used:{},hp:12};
 const stats={name:'Ally',current:12,hp:20,hit:7,damage:'1d8+4',type:'force',attacks:2,...over};
 const link={pc,key,stats};const m={id:'ally',hp:12,summoned:{companion:key,ownerId:'owner',duringOwner:['primal','primal14','steel24','beast14'].includes(key)}};
 const e={round:3,status:'Active',turn:m.summoned.duringOwner?'owner':'ally',enemies:[m]};const c={};
 const ctx=vm.createContext({legacyCompanionAttackContract:()=>null,encounterCompanionState:(m)=>{if(m.summoned.ended)return null;stats.current=pc.hp;m.hp=pc.hp;return link;},companionLevel:()=>15,encounterCreaturePresent:m=>!m.summoned.ended&&m.hp>0,COND_INCAP:['incapacitated','stunned'],rollDice:expr=>({expr,total:5,text:expr}),sgn:n=>n>=0?'+'+n:String(n),companionSetHP:(p,k,hp)=>{p.hp=Math.min(hp,20);return true;}});vm.runInContext(source,ctx);
 return {pc,stats,link,m,e,c,ctx,ops:()=>Array.from(ctx.companionActionOptions(m,e,c)),use:op=>ctx.companionActionApply(m,e,c,op)};
}
test('requires confirmed command, correct turn, and caps two attacks',()=>{
 const f=fixture();assert.equal(f.use('attackAction').ok,false);assert.equal(f.use('commandReplace').ok,true);assert.equal(f.use('attackAction').ok,true);assert.equal(f.use('attackRoll').result.expr,'1d20+7');assert.equal(f.use('attackRoll').ok,false);assert.equal(f.use('critical').result.expr,'2d8+4');assert.equal(f.use('attackManual').ok,true);assert.equal(f.use('finish').ok,true);assert.equal(f.use('attackManual').ok,false);assert.equal(f.use('dodge').ok,false);assert.equal(f.use('commandBonus').ok,false);
});
test('separate-turn companions cannot attack on owner turn and cannot replace owner attack',()=>{
 const f=fixture('steel',{attacks:1});f.e.turn='owner';assert.equal(f.use('commandBonus').ok,false);assert.equal(f.use('deflect').ok,true);f.e.turn='ally';assert.equal(f.use('commandReplace').ok,false);assert.equal(f.use('commandBonus').ok,true);assert.equal(f.use('attackAction').ok,true);assert.equal(f.use('attackRoll').ok,true);assert.equal(f.use('hit').result.expr,'1d8+4');assert.equal(f.use('attackManual').ok,false);
});
test('Repair consumes shared sheet counter and applies self HP only once',()=>{
 const f=fixture('steel',{attacks:1});f.pc.used.steelRepair=2;assert.equal(f.use('repairSelf').ok,false);f.use('commandBonus');const r=f.use('repairSelf');assert.equal(r.result.expr,'2d8+3');assert.equal(r.sheetChanged,true);assert.equal(f.pc.used.steelRepair,3);assert.equal(f.pc.hp,17);assert.equal(f.m.hp,17);assert.equal(f.use('repairSelf').ok,false);f.e.round++;f.use('commandBonus');assert.equal(f.use('repairOther').ok,false);
});
test('revised defender uses INT; replaced attack cannot pay for Repair; external target not auto-healed',()=>{
 const f=fixture('steel24',{attacks:1});f.use('commandReplace');assert.equal(f.use('repairOther').ok,false);f.e.round++;f.use('commandBonus');assert.equal(f.use('repairOther').result.expr,'2d8+4');assert.equal(f.pc.hp,12);assert.equal(f.pc.used.steelRepair,1);
});
test('reactions are exclusive until actual next own turn, not round boundary',()=>{
 const f=fixture('drake',{attacks:1});f.e.turn='enemy';assert.equal(f.use('infused').result.expr,'1d6');assert.equal(f.use('otherReaction').ok,false);f.e.round++;assert.equal(f.use('infused').ok,false);f.e.turn='owner';f.ctx.companionActionsOnTurn(f.e,'enemy');assert.equal(f.use('infused').ok,false);f.e.turn='ally';f.ctx.companionActionsOnTurn(f.e,'owner');assert.equal(f.use('infused').ok,true);f.ctx.companionActionsOnTurn(f.e,null);assert.equal(f.use('otherReaction').ok,false);
});
test('turn reset, persistence, reroll, and manual Dodge',()=>{
 const f=fixture('primal14');f.use('dodge');assert.equal(f.use('commandBonus').ok,false);f.use('otherReaction');f.m.summoned=JSON.parse(JSON.stringify(f.m.summoned));f.ctx.rebaseCompanionActions(f.e,1,f.c);f.e.round=1;assert.equal(f.use('commandBonus').ok,false);assert.equal(f.use('otherReaction').ok,false);f.e.round=2;f.ctx.companionActionsOnTurn(f.e,'enemy');assert.equal(f.use('commandBonus').ok,true);assert.equal(f.use('otherReaction').ok,true);
});
test('rejects downed, ended, incapacitated, lair-pending, and malformed state',()=>{
 const f=fixture();f.m.conds=[{k:'stunned'}];assert.deepEqual(f.ops(),[]);f.m.conds=[];f.e.bossKit={state:{pending:1}};assert.deepEqual(f.ops(),[]);delete f.e.bossKit;f.m.summoned.ended=true;assert.deepEqual(f.ops(),[]);f.m.summoned.ended=false;f.pc.hp=0;assert.deepEqual(f.ops(),[]);f.pc.hp=12;f.m.summoned.companionActions={round:4};assert.deepEqual(f.ops(),[]);
});
test('unsupported legacy beast variants excluded; failed HP mutation does not spend Repair',()=>{
 const old=fixture('beast14');assert.deepEqual(old.ops(),[]);const f=fixture('steel',{attacks:1});f.use('commandBonus');f.ctx.companionSetHP=()=>false;assert.equal(f.use('repairSelf').ok,false);assert.equal(f.pc.used.steelRepair,undefined);assert.equal(f.m.summoned.companionActions.action,null);
});
test('legacy uses owner action and selected attack index; two attempts at Bestial Fury',()=>{
 const f=fixture('beast14');
 f.ctx.legacyCompanionAttackContract=()=>({level:11,max:2,multiattack:true,attacks:[{name:'Bite',hit:6,damage:'2d4+4',type:'piercing'},{name:'Claw',hit:5,damage:'1d4+3',type:'slashing'}]});
 assert.equal(f.use('commandBonus').ok,false);assert.equal(f.use('commandOwnerAction').ok,true);assert.equal(f.use('attackAction').ok,true);
 assert.equal(f.use('legacyMultiattack').ok,false);assert.equal(f.use('attackRoll:5').ok,false);assert.equal(f.use('attackRoll:1').result.expr,'1d20+5');
 assert.equal(f.use('attackManual:0').ok,false);assert.equal(f.use('critical').result.expr,'2d4+3');
 assert.equal(f.use('attackManual:0').ok,true);assert.equal(f.use('hit').result.expr,'2d4+4');assert.equal(f.use('attackRoll:0').ok,false);
});
test('recorded printed Multiattack consumes the whole action without inferring the sequence',()=>{
 const f=fixture('beast14');f.ctx.legacyCompanionAttackContract=()=>({level:11,max:2,multiattack:true,attacks:[{name:'Bite',hit:6,damage:'2d4+4',type:'piercing'}]});
 assert.equal(f.use('legacyMultiattack').ok,false);f.use('commandOwnerAction');assert.equal(f.use('legacyMultiattack').ok,true);assert.equal(f.use('attackAction').ok,false);assert.equal(f.use('attackRoll:0').ok,false);
});
test('Wildfire teleport requires a command, spends the action, and refreshes next round',()=>{
 const f=fixture('wildfire',{attacks:1,dc:16});
 assert.equal(f.use('fieryTeleport').ok,false);
 assert.equal(f.use('commandBonus').ok,true);
 const teleport=f.use('fieryTeleport');
 assert.equal(teleport.result.expr,'1d6+3');
 assert.match(teleport.message,/Dexterity save \(DC 16\)/);
 assert.match(teleport.message,/15 ft/);
 assert.equal(f.m.summoned.companionActions.action,'other');
 assert.equal(f.use('fieryTeleport').ok,false);
 assert.equal(f.use('attackAction').ok,false);
 f.m.summoned=JSON.parse(JSON.stringify(f.m.summoned));
 assert.equal(f.use('fieryTeleport').ok,false);
 f.e.round++;
 assert.equal(f.use('fieryTeleport').ok,false);
 f.use('commandBonus');
 assert.equal(f.use('fieryTeleport').ok,true);
});
test('Wildfire teleport is unavailable out of turn or without a valid save DC',()=>{
 const f=fixture('wildfire',{attacks:1,dc:16});
 f.e.turn='owner';assert.equal(f.use('commandBonus').ok,false);
 f.e.turn='ally';f.stats.dc=NaN;f.use('commandBonus');
 assert.equal(f.use('fieryTeleport').ok,false);
 f.stats.dc=16;f.m.conds=[{k:'stunned'}];assert.equal(f.use('fieryTeleport').ok,false);
});

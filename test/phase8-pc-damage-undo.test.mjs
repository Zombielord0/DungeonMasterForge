import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const src=readFileSync(new URL("../src/app/05-tracker.js",import.meta.url),"utf8");
const code=src.slice(src.indexOf("const COMBAT_FIELDS ="),src.indexOf("const openCombatHistory"));
function setup(){
 const pc={id:"p",name:"Hero",hp:20,hpCur:10,hpTemp:3,arcaneWard:{hp:2},conc:{spell:"Bless"},concCheck:10,death:{s:0,f:0},conds:{},active:{"Starry Form":"dragon"},wowNoseReady:true};
 const c={party:[{pcId:"p"}],encounters:[]},e={status:"Active",enemies:[],pcInit:{},casts:{a:{spell:"Bless"}},prompts:[{type:"pcconc"}]};c.encounters.push(e);
 const messages=[];
 const ctx=vm.createContext({PCS:{roster:[pc]},CONDS:[["unconscious"]],COND_INCAP:["unconscious"],condOn:(p,k)=>!!p.conds?.[k],pcPersist:()=>{},encOrder:()=>[],curCamp:()=>c,rerenderEnc:()=>{},renderTracker:()=>{},toast:m=>messages.push(m),Store:{save:()=>{}},actApply:()=>{pc.hpCur=0;pc.hpTemp="";pc.arcaneWard.hp=0;pc.death={s:0,f:3,dead:true};pc.conds.unconscious=true;pc.condAuto=true;delete pc.conc;delete pc.concCheck;delete pc.active["Starry Form"];delete pc.wowNoseReady;return "damage";},fightSync:()=>{e.casts={};e.prompts=[];}});
 vm.runInContext(code,ctx);
 return {pc,c,e,messages,apply:vm.runInContext("combatApplyPCDamage",ctx),undo:vm.runInContext("combatUndo",ctx),manualBefore:vm.runInContext("combatManualPCBefore",ctx),manualRecord:vm.runInContext("combatManualPCRecord",ctx),recordNote:vm.runInContext("combatRecordNote",ctx),undoAvailable:vm.runInContext("combatUndoAvailable",ctx)};
}
test("DM damage undo restores HP, ward, death, linked concentration and active effects",()=>{
 const {pc,c,e,apply,undo}=setup(),original=JSON.parse(JSON.stringify(pc));
 apply(c,e,pc,15);assert.equal(pc.hpCur,0);assert.equal(e.combatHistory.length,1);
 undo(c,e);
 assert.deepEqual(JSON.parse(JSON.stringify(pc)),original);
 assert.equal(e.casts.a.spell,"Bless");assert.equal(e.prompts.length,1);assert.equal(e.combatHistory[0].undone,true);
});
test("undo rejects a subsequent edit and preserves current state",()=>{
 const {pc,c,e,apply,undo,messages}=setup();apply(c,e,pc,15);pc.hpCur=5;
 undo(c,e);assert.equal(pc.hpCur,5);assert.equal(e.combatHistory[0].undone,undefined);assert.match(messages.at(-1),/Undo is unavailable/);
});
test("manual sheet vitality edits are included in active encounter history and can be undone",()=>{
 const {pc,c,e,manualBefore,manualRecord,undo}=setup(),before=manualBefore(pc);
 pc.hpTemp=0;manualRecord(pc,before,"Hero: manual temporary HP adjustment 3 → 0");
 assert.equal(e.combatHistory[0].label,"Hero: manual temporary HP adjustment 3 → 0");
 undo(c,e);assert.equal(pc.hpTemp,3);assert.equal(e.combatHistory[0].undone,true);
});
test("critical damage notes appear in the log but cannot be undone as state changes",()=>{
 const {e,recordNote,undo,undoAvailable}=setup();recordNote(e,"Hero: Greatsword critical damage roll · 18 damage");
 assert.equal(e.combatHistory[0].label,"Hero: Greatsword critical damage roll · 18 damage");
 assert.equal(undoAvailable(e),false);undo({party:[],encounters:[e]},e);assert.equal(e.combatHistory[0].undone,undefined);
});


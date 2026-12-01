import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const s=readFileSync(new URL("../src/app/05b-fight.js",import.meta.url),"utf8");
const code=s.slice(s.indexOf("function fightSavePreview("),s.indexOf("\nfunction fightOnTurn("));
const ctx=vm.createContext({edOf:p=>p.ed,classFeatureLevel:(p,k)=>k==="Fighter"?p.level:0,revisedLuckyResource:p=>p.ed==="2024"?{key:"luckfeat",max:2}:null,pcResources:()=>[{key:"indom",max:2}],resLeft:(p,r)=>r.max-(p.used?.[r.key]||0),hasHalflingLuck:()=>false,tomeLineage:()=>false,starryForm:()=>null});
vm.runInContext(code,ctx);
const resource=vm.runInContext("fightResourceSave",ctx);
const fixture=ed=>({w:{pc:{ed,level:10,luckyNext:true}},state:{adv:[],dis:[],fail:"",pen:0},ab:"con",dc:15,bonus:2});
test("Indomitable rerolls failed saves once and adds fighter level only in 2024",()=>{
 for(const ed of ["2014","2024"]){
  const spec=fixture(ed),p={saveRoll:{ok:false,chosen:"normal"}};
  const r=resource(spec,p,"indom","normal",()=>5);
  assert.equal(r.ok,ed==="2024");assert.equal(spec.w.pc.used.indom,1);
  p.saveRoll=r;assert.equal(resource(spec,p,"indom","normal",()=>20),null);
 }
});
test("revised Lucky is used before roll and cancels disadvantage",()=>{
 const spec=fixture("2024");spec.state.dis.push("restrained");let n=0;
 const p={},r=resource(spec,p,"lucky","normal",()=>{n++;return 15});
 assert.equal(n,1);assert.equal(r.ok,true);assert.equal(spec.w.pc.used.luckfeat,1);
 assert.equal(spec.w.pc.luckyNext,undefined);p.saveRoll=r;
 assert.equal(resource(spec,p,"lucky","normal",()=>20),null);
 assert.equal(resource(fixture("2014"),{},"lucky","normal",()=>20),null);
});
test("automatic failures and exhausted resources do not spend uses",()=>{
 const s=fixture("2024");s.state.fail="stunned";assert.equal(resource(s,{},"lucky","normal",()=>20),null);
 s.state.fail="";s.w.pc.used={indom:2};assert.equal(resource(s,{saveRoll:{ok:false,chosen:"normal"}},"indom","normal",()=>20),null);
});

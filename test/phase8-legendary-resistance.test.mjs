import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const s=readFileSync(new URL("../src/app/05b-fight.js",import.meta.url),"utf8");
const code=s.slice(s.indexOf("function fightLegendaryResistance("),s.indexOf("// Previewing a save"));
const ctx=vm.createContext({fightMonster:m=>({mon:m.stat}),monsterReferenceOnly:m=>!!m.ref});
vm.runInContext(code,ctx);
const pool=vm.runInContext("fightLegendaryResistance",ctx),spend=vm.runInContext("fightSpendLegendaryResistance",ctx);
test("per-foe pool exhausts independently, defaults to non-lair cap",()=>{
 const stat={traits:[["Legendary Resistance (3/Day, or 4/Day in Lair)","If it fails a save, it can succeed instead."]]};
 const a={t:"foe",m:{id:"a",hp:20,stat}},b={t:"foe",m:{id:"b",hp:20,stat}};
 assert.equal(pool({}, {},a).left,3);
 for(let i=0;i<3;i++)assert.equal(spend({}, {},a),true);
 assert.equal(spend({}, {},a),false);assert.equal(pool({}, {},b).left,3);
});
test("configured boss uses same pool as boss panel and never creates second pool",()=>{
 const w={t:"foe",m:{id:"a",hp:20,stat:{traits:[["Legendary Resistance (3/Day)","fixture"]]}}};
 const e={bossKit:{config:{owner:"a",resistance:2},state:{resistance:1}}};
 assert.equal(spend({},e,w),true);assert.equal(e.bossKit.state.resistance,0);
 assert.equal(w.m.legendaryResistanceUsed,undefined);assert.equal(spend({},e,w),false);
 e.bossKit.config.resistance=0;assert.equal(pool({},e,w),null);
});
test("incomplete and malformed records are never assigned invented uses",()=>{
 const w={t:"foe",m:{hp:20,stat:{traits:[["Legendary Resistance","unknown"]]}}};
 assert.equal(pool({}, {},w),null);
 w.m.stat={ref:true,traits:[["Legendary Resistance (3/Day)","fixture"]]};assert.equal(pool({}, {},w),null);
 w.m.hp=0;assert.equal(spend({}, {},w),false);
});

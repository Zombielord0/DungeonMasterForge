import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const ctx=vm.createContext({document:{addEventListener(){}},esc:String});
vm.runInContext(readFileSync(new URL("../src/app/05c-boss-lair.js",import.meta.url),"utf8"),ctx);
const {bossResourceSeed:seed,bossConfig,bossFresh,bossLegendaryAvailable,bossTryRecharge,bossLegendaryWindow}=ctx;
const copy=x=>JSON.parse(JSON.stringify(x));
test("explicit monster resources seed distinct slots, daily pools, and named legendary costs",()=>{
 const m={legN:3,traits:[["Legendary Resistance (3/Day, or 4/Day in Lair)","Fixture resistance."],["Spellcasting","**1st level (4 slots):** fixture.\n**2nd level (2 slots):** fixture.\n**2/Day Each:** Alpha, Beta\n**1/Day:** Gamma, Delta\n**At Will:** Epsilon"]],actions:[["Breath (Recharge 5–6)","Fixture breath."],["Blink (Recharge 6)","Fixture blink."],["Enslave (3/Day)","Fixture ability."],["Fake (Recharge 5)","Nonstandard recharge."]],legend:[["Swipe","Fixture action."],["Sweep (Costs 2 Actions)","Fixture action."]]};
 const r=copy(seed(m,"2014"));
 assert.deepEqual(r.slots,[4,2,0,0,0,0,0,0,0]);assert.equal(r.resistance,3);assert.equal(r.legendary,3);
 assert.deepEqual(r.legendaryActions.map(p=>p.cost),[1,2]);
 assert.deepEqual(r.powers.map(p=>[p.name,p.max,p.recharge]),[["Alpha (2/day)",2,0],["Beta (2/day)",2,0],["Spellcasting (1/day pool)",1,0],["Breath (Recharge 5–6)",1,5],["Blink (Recharge 6)",1,6],["Enslave (3/Day)",3,0]]);
});
test("placeholder and ambiguous spell labels do not create counters",()=>{
 const r=copy(seed({traits:[["Spellcasting","1/day each: Alpha (self only), Beta"],["Missing (3/Day)","See the sourcebook for the complete rules."]],actions:[["Breath (Recharge 5–6)","Placeholder"]],legend:[["Sweep (Costs 2 Actions)","Rules text unavailable"]]},"2024"));
 assert.deepEqual(r.powers,[]);assert.deepEqual(r.legendaryActions,[]);assert.equal(r.legendary,0);
});
test("recharge only rolls on the owner's turn once per window and restores on a qualifying result",()=>{
 const cfg=bossConfig({owner:"boss",powers:[{id:"breath",name:"Breath",max:1,recharge:5}]});
 const e={round:1,turn:"other",enemies:[{id:"boss",hp:50}],bossKit:bossFresh(cfg)};
 const p=cfg.powers[0],s=e.bossKit.state;s.powers.breath=0;
 assert.equal(bossTryRecharge(e,p,6),false);
 e.turn="boss";assert.equal(bossTryRecharge(e,p,2),true);assert.equal(s.powers.breath,0);
 assert.equal(bossTryRecharge(e,p,6),false);
 e.round++;assert.equal(bossTryRecharge(e,p,5),true);assert.equal(s.powers.breath,1);
 assert.equal(bossTryRecharge(e,p,6),false);
});
test("named legendary actions require budget, a different turn and an unused turn window",()=>{
 const cfg=bossConfig({owner:"boss",legendary:3,legendaryActions:[{id:"sweep",name:"Sweep",cost:2}]});
 const e={round:1,turn:"boss",enemies:[{id:"boss",hp:50,conds:[]}],bossKit:bossFresh(cfg)};
 const p=cfg.legendaryActions[0],s=e.bossKit.state;
 assert.equal(bossLegendaryAvailable(e,p),false);
 e.turn="other";assert.equal(bossLegendaryAvailable(e,p),true);
 s.legendaryWindow=bossLegendaryWindow(e);assert.equal(bossLegendaryAvailable(e,p),false);
 e.turn="third";s.legendary=1;assert.equal(bossLegendaryAvailable(e,p),false);
 s.legendary=3;e.enemies[0].conds=[{k:"stunned"}];assert.equal(bossLegendaryAvailable(e,p),false);
});
test("legacy kits without named actions still normalize safely",()=>{
 const cfg=bossConfig({legendary:2,powers:[{id:"legacy",name:"Legacy",max:1}]});
 assert.equal(cfg.legendaryActions.length,0);assert.equal(cfg.powers[0].recharge,0);
 assert.equal(bossFresh(cfg).state.legendary,2);
});
test("IDEA-2 (2026-12-01): an empty lair says why, and nothing when the kit has lair actions",()=>{
 const {bossLairNote}=ctx;
 const empty=bossConfig({owner:"boss"}),full=bossConfig({owner:"boss",actions:[{name:"Tremor",text:"The ground shakes."}]});
 assert.match(bossLairNote(empty,{n:"Adult Red Dragon",legend:[["Tail","Attack."]]}),/aren't in the free rules/);
 assert.match(bossLairNote(empty,{n:"Aboleth",traits:[["Legendary Resistance (3/Day, or 4/Day in Lair)","x"]]}),/aren't in the free rules/);
 assert.match(bossLairNote(empty,{n:"Goblin"}),/No lair actions/);
 assert.match(bossLairNote(empty,null),/No lair actions/);
 assert.equal(bossLairNote(full,{n:"Adult Red Dragon",legend:[["Tail","Attack."]]}),"");
});

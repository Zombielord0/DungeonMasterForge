import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describeBookMonsters } from "../tools/book-monster-descriptions.mjs";
import { annotateMonsterContent } from "../tools/monster-content-metadata.mjs";
import { enrichSrdMonsters } from "../tools/srd-monster-descriptions.mjs";
const raw = JSON.parse(readFileSync(new URL("../data/monsters.json", import.meta.url), "utf8"));
const result = enrichSrdMonsters(raw);
const find = (ed, name) => result[ed].find(x => !x.src && x.n === name);
const action = (x, name) => x.actions.find(([n]) => n === name)[1];
test("both editions gain lore without changing identity or legacy mechanics", () => {
  for (const ed of ["2014","2024"]) {
    assert.equal(result[ed].filter((x,i) => x !== raw[ed][i]).length, 56);
    assert.deepEqual(result[ed].map(x => [x.n,x.src,x.page]),raw[ed].map(x => [x.n,x.src,x.page]));
  }
  for (const [i, x] of result["2014"].entries()) {
    const {desc, ...rest} = x;
    const {desc: old, ...original} = raw["2014"][i];
    assert.deepEqual(rest, original);
  }
  const legacy = find("2014", "Aboleth");
  const revised = find("2024", "Aboleth");
  assert.match(legacy.desc,/dark pool/);
  assert.match(action(legacy,"Enslave (3/Day)"),/can.t take reactions/);
  assert.match(action(revised,"Dominate Mind (2/Day)"),/within 60 feet/);
  assert.match(action(revised,"Tentacle"),/reach 15 ft\. Hit: 12/);
  assert.deepEqual([revised.legN,revised.legLair,revised.xpLair],[3,4,7200]);
});
test("corrected revised dragon spell levels and lair values are distinct", () => {
  const adult = find("2024","Adult Red Dragon"), ancient = find("2024","Ancient Red Dragon");
  assert.match(action(adult,"Spellcasting"),/Command \(level 2 version\), Detect Magic, Scorching Ray\n/);
  assert.match(action(adult,"Spellcasting"),/Fireball$/);
  assert.match(action(ancient,"Spellcasting"),/Scorching Ray \(level 3 version\)/);
  assert.match(action(ancient,"Spellcasting"),/Fireball \(level 6 version\), Scrying/);
  assert.deepEqual([adult.xpLair,ancient.xpLair],[20000,75000]);
  for (const name of ["Red Dragon Wyrmling","Young Red Dragon","Adult Red Dragon","Ancient Red Dragon","Owlbear"]) {
    assert.match(action(find("2024",name),"Rend"),/\. Hit: \d+/);
  }
  assert.deepEqual(enrichSrdMonsters(result),result);
});
test("same-name books, unapproved copies, and reviewed replacements are not overwritten", () => {
  const base = raw["2024"][0];
  const rows = [{...base,src:"mm-2025"},{...base,ref:true},{...base,recoveryId:"approved"}];
  assert.deepEqual(enrichSrdMonsters({"2024":rows})["2024"],rows);
});
test("shared stat block, export and search surface the description and printed lair values", () => {
  const ctx = vm.createContext({
    document:{addEventListener(){}}, $:()=>({addEventListener(){}}), cap1:s=>s[0].toUpperCase()+s.slice(1),
    esc:s=>String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),
    monsterReferenceOnly:()=>false, crLabel:String, monsterXP:()=>18000,
    AB:["str","dex","con","int","wis","cha"],AB_NAME:{},mod:n=>Math.floor((n-10)/2),sgn:String
  });
  const src = readFileSync(new URL("../src/app/10-monsters.js", import.meta.url),"utf8");
  vm.runInContext(src.slice(src.indexOf("const BS ="),src.indexOf("function addCampaignCreature")),ctx);
  const m = {...find("2024","Adult Red Dragon")};
  ctx.bsPrepareMonster(m,"2024",2);
  assert.match(m.blob,/high ledges/);
  const html=ctx.bsSbHTML(m,"2024"), copy=ctx.bsText(m,"2024");
  for(const x of [html,copy]) {
    assert.match(x,/high ledges/);
    assert.match(x,/20,000 XP in its lair/);
  }
  assert.match(html,/3 \(4 in its lair\)/);
  assert.match(copy,/SRD 5\.2\.1 \(2024\), p\. 318–319/);
  assert.doesNotMatch(ctx.bsSbHTML({...m,desc:"<script>unsafe</script>"},"2024"),/<script>/);
});

test("black, blue, green and white dragons retain distinct rules and verified lair figures", () => {
  for (const [color, adultXP, ancientXP] of [
    ["Black",13000,41000], ["Blue",18000,62000], ["Green",15000,50000], ["White",11500,33000]
  ]) {
    const names = [color+" Dragon Wyrmling","Young "+color+" Dragon","Adult "+color+" Dragon","Ancient "+color+" Dragon"];
    for (const name of names) {
      const legacy = find("2014",name), newer = find("2024",name);
      assert.ok(legacy.desc && newer.desc,name);
      assert.match(action(newer,"Rend"),/\. Hit: \d+/);
    }
    assert.equal(new Set(names.map(name => find("2024",name).desc)).size,4);
    assert.deepEqual(names.map(name => find("2024",name).xpLair),[undefined,undefined,adultXP,ancientXP]);
    assert.deepEqual(names.map(name => find("2024",name).legLair),[undefined,undefined,4,4]);
  }
  for (const [name, spell, level] of [
    ["Adult Black Dragon","Acid Arrow",3], ["Ancient Black Dragon","Acid Arrow",4],
    ["Adult Green Dragon","Mind Spike",3], ["Ancient Green Dragon","Mind Spike",5]
  ]) assert.ok(action(find("2024",name),"Spellcasting").includes(spell+" (level "+level+" version)"),name);
});

test("book summaries preserve the exact printing, existing rules and reference-only status", () => {
  const described = describeBookMonsters(result);
  const bookRows = described["2024"].filter((x,i) => x !== result["2024"][i]);
  assert.deepEqual(bookRows.map(x=>`${x.src}:${x.n}`).sort(),[
    ...["Barlgura", "Carrion Crawler", "Death Tyrant", "Displacer Beast", "Kuo-toa", "Nothic", "Umber Hulk",
      "Arch-hag", "Arcanaloth", "Banshee", "Beholder", "Blob of Annihilation", "Dracolich", "Larva"].map(n=>`mm-2025:${n}`),
    "rthw:Ebonbane", "rthw:Harkon Lukas", "wthc:Swarm of Corrupted Rats",
    ...Object.entries(JSON.parse(readFileSync(new URL("../data/reference-monster-lore.json", import.meta.url),"utf8"))).flatMap(([src, entries])=>Object.keys(entries).map(n=>src+":"+n)),
  ].sort());
  for(const {desc,...row} of bookRows) {
    assert.ok(desc);
    assert.deepEqual(row,result["2024"].find(x=>x.n===row.n&&x.src===row.src&&x.page===row.page));
  }
  const [unapproved] = annotateMonsterContent(bookRows.filter(x=>x.n==="Beholder"),"2024",{"mm-2025":{lic:"reference"}});
  assert.equal(unapproved.monsterContentStatus,"reference_only");
  const moved = {...bookRows[0],page:999,desc:undefined};
  assert.equal(describeBookMonsters({"2024":[moved]})["2024"][0],moved);
  assert.equal(described["2014"],result["2014"]);
});

test("all metallic age groups preserve both edition identities, attacks and revised spell limits", () => {
  for (const [color, adultXP, ancientXP] of [
    ["Brass",11500,33000],["Bronze",15000,50000],["Copper",13000,41000],["Gold",20000,75000],["Silver",18000,62000]
  ]) {
    const names = [color+" Dragon Wyrmling","Young "+color+" Dragon","Adult "+color+" Dragon","Ancient "+color+" Dragon"];
    for(const name of names) {
      assert.ok(find("2014",name).desc);
      assert.match(action(find("2024",name),"Rend"),/\. Hit: \d+/);
    }
    assert.deepEqual(names.map(name => find("2024",name).xpLair),[undefined,undefined,adultXP,ancientXP]);
    for(const name of names.slice(2)) assert.match(action(find("2024",name),"Spellcasting"),/Shapechange \(Beast or Humanoid only;.*neither Concentration nor Temporary Hit Points/);
  }
  assert.match(action(find("2024","Ancient Gold Dragon"),"Spellcasting"),/Guiding Bolt \(level 4 version\).*Flame Strike \(level 6 version\)/s);
  assert.match(action(find("2024","Ancient Silver Dragon"),"Spellcasting"),/Ice Knife \(level 2 version\).*Ice Storm \(level 7 version\)/s);
});

test("the underground and outsider set adds descriptions without changing mechanics",()=>{
  for(const n of ["Balor", "Black Pudding", "Chuul", "Cloaker", "Darkmantle", "Drider", "Gibbering Mouther", "Mimic", "Otyugh", "Phase Spider", "Purple Worm", "Roper", "Rust Monster", "Xorn"]) {
    assert.ok(find("2014",n).desc && find("2024",n).desc);
    assert.deepEqual(find("2024",n).actions,raw["2024"].find(m=>m.n===n&&!m.src).actions);
  }
});

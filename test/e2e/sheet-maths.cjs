// Character sheet maths checked against the rules, across both rule sets, all 12 classes and many levels. Run with:  npm run test:sheet
const http = require("http"), fs = require("fs"), path = require("path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png" };
let fails = 0;
const check = (name, bad) => { const ok = !bad.length; console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : `  -> ${bad.length} sheet(s), e.g. ${bad.slice(0, 3).join(" | ")}`)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const p = await browser.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  await p.goto(URL); await p.waitForFunction(() => typeof generateCharacter === "function");

  const R = await p.evaluate(() => {
    const bad = { prof: [], mods: [], range: [], saves: [], hp: [], skills: [], init: [], passive: [], spell: [], slots: [], level: [], errors: [] };
    // the rules, written out independently of the app
    const FULL = [null, [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1]];
    const HD = { Barbarian: 12, Bard: 8, Cleric: 8, Druid: 8, Fighter: 10, Monk: 8, Paladin: 10, Ranger: 10, Rogue: 8, Sorcerer: 6, Warlock: 8, Wizard: 6 };
    const SAVES = { Barbarian: "con,str", Bard: "cha,dex", Cleric: "cha,wis", Druid: "int,wis", Fighter: "con,str", Monk: "dex,str", Paladin: "cha,wis", Ranger: "dex,str", Rogue: "dex,int", Sorcerer: "cha,con", Warlock: "cha,wis", Wizard: "int,wis" };
    const FULLC = ["Bard", "Cleric", "Druid", "Sorcerer", "Wizard"], HALF = ["Paladin", "Ranger"];
    const has = (c, re) => re.test(JSON.stringify([c.feats, c.extras, c.traits, c.bonusFeats, c.asiPicks, c.subclass, c.race, c.sub]));
    let n = 0;
    for (const ed of ["2014", "2024"]) for (const cls of Object.keys(HD)) for (const lv of [1, 2, 3, 4, 5, 8, 11, 17, 20]) for (const seed of ["A", "B"]) {
      let c; const tag = `${ed} ${cls} L${lv} ${seed}`;
      try { c = generateCharacter({ seed: "MATH" + seed + cls + lv, name: "T", ed, cls, level: lv }); } catch (e) { bad.errors.push(tag + ": " + e.message); continue; }
      n++;
      const pb = 2 + Math.floor((lv - 1) / 4);
      if (c.prof !== pb) bad.prof.push(`${tag}: ${c.prof} not ${pb}`);
      for (const k of ["str", "dex", "con", "int", "wis", "cha"]) {
        if (c.mods[k] !== Math.floor((c.scores[k] - 10) / 2)) bad.mods.push(`${tag} ${k}`);
        if (c.scores[k] < 3 || (c.scores[k] > 20 && lv < 19)) bad.range.push(`${tag} ${k}=${c.scores[k]}`);
      }
      // extra save proficiencies that are allowed: Gloom Stalker's Iron Mind, Monk's Diamond Soul (14), Rogue's Slippery Mind (15), Resilient
      const extraOk = /Gloom Stalker/.test(c.subclass || "") || (cls === "Monk" && lv >= 14) || (cls === "Rogue" && lv >= 15) || has(c, /Resilient/);
      if (!SAVES[cls].split(",").every(k => c.saves.includes(k)) || (!extraOk && c.saves.slice().sort().join() !== SAVES[cls])) bad.saves.push(`${tag}: ${c.saves}`);
      // HP: max at level 1, then the fixed average; leave out anything that adds HP on purpose
      if (!has(c, /Tough|Fortitude|Draconic|Dwarf|Hill/)) { // these add HP on purpose
        const hd = HD[cls], con = c.mods.con, want = Math.max(1, hd + con) + (lv - 1) * Math.max(1, hd / 2 + 1 + con);
        if (c.hp !== want) bad.hp.push(`${tag}: ${c.hp} not ${want}`);
      }
      // skills: ability mod, + proficiency, + proficiency again for expertise; Jack of All Trades (bard 2+) adds half when not proficient
      const jack = cls === "Bard" && lv >= 2, ra = cls === "Fighter" && c.subclass === "Champion" && lv >= 7 && ed === "2014";
      c.skills.forEach(s => {
        let want = c.mods[s.ab] + (s.p ? c.prof : 0) + (s.x ? c.prof : 0);
        if (!s.p && jack) want += Math.floor(c.prof / 2);
        if (!s.p && ra && ["str", "dex", "con"].includes(s.ab)) want += Math.ceil(c.prof / 2);
        if (s.v !== want) bad.skills.push(`${tag} ${s.s}: ${s.v} not ${want}`);
      });
      // initiative: Dex, plus Alert (2014: +5, 2024: + proficiency), plus homebrew; Jack of All Trades also counts in 2024? no.
      if (!/Gloom Stalker/.test(c.subclass || "")) {
        let want = c.mods.dex + (c.initBonus || 0); // initBonus already holds Alert and homebrew
        if (c.feats.some(f => f.f === "Feat: Alert") && c.initBonus < (ed === "2014" ? 5 : c.prof)) bad.init.push(`${tag}: Alert missing from initiative`);
        if (jack && ed === "2014") want += Math.floor(c.prof / 2); // initiative is a Dexterity check in 2014
        if (ra) want += Math.ceil(c.prof / 2);
        if (c.init !== want) bad.init.push(`${tag}: ${c.init} not ${want}`);
      }
      const per = c.skills.find(s => s.s === "Perception");
      if (!has(c, /Observant/) && c.passive !== 10 + per.v) bad.passive.push(`${tag}: ${c.passive} not ${10 + per.v}`);
      if (c.spell && !c.spell.pact) {
        const m = c.mods[c.spell.ab], b = c.spell.bonus || 0;
        if (c.spell.dc !== 8 + c.prof + m + b || c.spell.atk !== c.prof + m + b) bad.spell.push(`${tag}: DC ${c.spell.dc} atk ${c.spell.atk}`);
      }
      // spell slots
      const slots = c.spell && c.spell.slots ? c.spell.slots.join() : "";
      if (FULLC.includes(cls) && slots !== FULL[lv].join()) bad.slots.push(`${tag}: [${slots}] not [${FULL[lv]}]`);
      if (HALF.includes(cls)) {
        const want = ed === "2024" ? FULL[Math.ceil(lv / 2)] : lv >= 2 ? FULL[Math.ceil(lv / 2)] : [];
        if (slots !== want.join()) bad.slots.push(`${tag}: [${slots}] not [${want}]`);
      }
      if (cls === "Warlock") {
        const k = lv >= 17 ? 4 : lv >= 11 ? 3 : lv >= 2 ? 2 : 1, sl = Math.min(5, Math.ceil(lv / 2));
        if (!new RegExp(`${k} pact slots? of level ${sl}`).test(c.spell.note || "")) bad.slots.push(`${tag}: "${c.spell.note}"`);
      }
      // levelling up keeps the character's own scores and skills
      if (lv < 20 && seed === "A") {
        const before = JSON.stringify(c.base), skills = c.skills.filter(s => s.p).map(s => s.s);
        const c2 = JSON.parse(JSON.stringify(c)); pcLevelTo(c2, lv + 1);
        if (JSON.stringify(c2.base) !== before) bad.level.push(`${tag}: base scores changed`);
        const lost = skills.filter(s => !c2.skills.find(x => x.s === s && x.p)); if (lost.length) bad.level.push(`${tag}: lost ${lost}`);
        if (c2.level !== lv + 1) bad.level.push(`${tag}: level ${c2.level}`);
      }
    }
    // Draconic sorcerers: +1 HP per sorcerer level from Draconic Resilience (2014 from level 1, 2024 from level 3), counted once
    for (const [ed, sub, lv] of [["2014", "Draconic Bloodline", 5], ["2024", "Draconic Sorcery", 5]]) {
      const c = generateCharacter({ seed: "DRAC" + ed, name: "T", ed, cls: "Sorcerer", level: lv, subclass: sub });
      const base = Math.max(1, 6 + c.mods.con) + (lv - 1) * Math.max(1, 4 + c.mods.con);
      if (c.subclass !== sub) bad.hp.push(`${ed} draconic: got subclass ${c.subclass}`);
      else if (!has(c, /Tough|Fortitude|Dwarf|Hill/) && c.hp !== base + lv) bad.hp.push(`${ed} ${sub}: ${c.hp} not ${base + lv}`);
    }
    return { n, bad };
  });
  console.log(`(checked ${R.n} generated sheets)`);
  check("the sheets build without errors", R.bad.errors);
  check("proficiency bonus matches the level", R.bad.prof);
  check("ability modifiers match the scores", R.bad.mods);
  check("ability scores stay between 3 and 20 (before epic boons)", R.bad.range);
  check("saving throws are the class's", R.bad.saves);
  check("hit points: max at level 1, then the fixed average", R.bad.hp);
  check("skill bonuses (proficiency, expertise, Jack of All Trades)", R.bad.skills);
  check("initiative (Dex, Alert)", R.bad.init);
  check("passive Perception is 10 + Perception", R.bad.passive);
  check("spell save DC and attack bonus", R.bad.spell);
  check("spell slots for full, half and pact casters", R.bad.slots);
  check("levelling up keeps scores and skills", R.bad.level);

  // Saved item copies can be on a player's sheet without the DM's catalog on that device.
  await p.goto(URL + "#roster");
  const characterId = await p.evaluate(() => {
    const c = pcEnsure(generateCharacter({ seed: "ITEM TEST", name: "Item tester", ed: "2024", race: "Human", cls: "Fighter", level: 1 }));
    Object.assign(c, { kitMoved: true, acManual: false, inv: [], fx: {} });
    Object.assign(c.scores, { str: 14, dex: 16 });
    c.inv = [
      { id: "legacy-cloak", ref: "old-cloak-rule", n: "Whisperweave Cloak-Dress", qty: 1, eq: false, itemRules: {
        kind: "custom", cat: "Wondrous Item", att: "Required",
        d: "Wondrous item, rare\n**Armor Class:** 13 + Dexterity modifier\n\n**Whisperstep.** You can muffle your steps."
      } },
      { id: "legacy-staff", ref: "old-staff-rule", n: "Spider Swarm Staff", qty: 1, eq: false, itemRules: {
        kind: "custom", cat: "Staff", att: "Required", d: "**Spider Swarm.** The staff summons a swarm of spiders."
      } }
    ];
    PCS.roster = [c]; RC.id = c.id; pcPersist(); renderRosterTab();
    return c.id;
  });
  const itemField = (id, key) => p.locator(`[data-iid="${id}"][data-rinv="${key}"]`);
  const itemAbilities = p.locator("#sec-magic-items");
  const armorClass = p.locator('#rosterMain [data-rf="ac"]');
  await itemField("legacy-cloak", "eq").check();
  assert.equal(await armorClass.inputValue(), "13");
  assert.match(await itemAbilities.innerText(), /Whisperweave Cloak-Dress.*Requires attunement/s);
  await itemField("legacy-cloak", "attuned").check();
  assert.equal(await armorClass.inputValue(), "16");
  assert.match(await p.locator("#rcACLine").innerText(), /Whisperweave Cloak-Dress/);
  await itemAbilities.getByText("Whisperweave Cloak-Dress", { exact: true }).click();
  assert.equal(await itemAbilities.getByText("Whisperstep.", { exact: true }).isVisible(), true);
  await itemField("legacy-staff", "eq").check();
  const attack = p.locator("#rcAtk .atk-row", { hasText: "Spider Swarm Staff" });
  assert.match(await attack.innerText(), /\+4 to hit, 1d6\+2 bludgeoning.*1d8\+2 two-handed/s);
  await itemAbilities.getByText("Spider Swarm Staff", { exact: true }).click();
  assert.equal(await itemAbilities.getByText("Spider Swarm.", { exact: true }).isVisible(), true);
  await itemField("legacy-staff", "eq").uncheck();
  assert.equal(await attack.count(), 0);
  await itemField("legacy-cloak", "eq").uncheck();
  assert.equal(await armorClass.inputValue(), "13");
  console.log("PASS saved cloak Armor Class, listed abilities, staff attacks, and unequipping");

  const mechanics = await p.evaluate(() => {
    const result = [];
    for (const ed of ["2014", "2024"]) {
      const c = pcEnsure(generateCharacter({ seed: ed, race: "Human", cls: "Fighter", ed, level: 1 }));
      c.mods.dex = 3; c.inv = [];
      const base = pcAC(c).ac;
      const add = (n, itemRules) => c.inv.push({ n, qty: 1, eq: true, attuned: true, itemRules: { kind: "custom", cat: "Wondrous Item", ...itemRules } });
      add("Another magic cloak", { d: "You gain a +2 bonus to Armor Class and saving throws while you wear this item." });
      result.push([pcAC(c).ac - base, itemSaveBonus(c)]);
      add("Companion Figurine", { d: "As an action, summon a creature.\nArmor Class: 19" });
      add("Reactive shroud", { d: "As a reaction, you gain a +3 bonus to AC until your next turn." });
      result.push([pcAC(c).ac - base, itemSaveBonus(c)]);
      c.inv = [];
      const elementRing=IT.data[ed].find(x=>x.n==="Ring of Elemental Command"&&!x.src);
      if(elementRing){c.inv=[{n:elementRing.n,ref:elementRing.id,qty:1,eq:true,attuned:true}];result.push([itemResistanceTypes(c),pcTypedDamageDefenses(c,"lightning")?.resistant]);}
      else result.push(null);
      c.inv=[];
      const luckBlade=IT.data[ed].find(x=>x.n==="Luck Blade"&&!x.src),sword={n:luckBlade.n,ref:luckBlade.id,qty:1,eq:true,att:true,attuned:true};
      c.inv=[sword];result.push([inventoryEnhancement(sword,luckBlade,"weapon"),itemSaveBonus(c)]);
      sword.eq=false;result.push(itemSaveBonus(c));
      sword.eq=true;sword.attuned=false;result.push(itemSaveBonus(c));
      sword.attuned=true;
      const boots=IT.data[ed].find(x=>x.n==="Boots of the Winterlands"&&!x.src),bootRow={n:boots.n,ref:boots.id,qty:1,eq:true,attuned:true};
      c.inv=[bootRow];
      result.push([itemResistanceTypes(c),pcTypedDamageDefenses(c,"cold")?.resistant,defList(c).find(x=>x[0]==="Resistant")?.[1]]);
      bootRow.eq=false;result.push([itemResistanceTypes(c),pcTypedDamageDefenses(c,"cold")?.resistant]);
      bootRow.eq=true;bootRow.attuned=false;result.push([itemResistanceTypes(c),pcTypedDamageDefenses(c,"cold")?.resistant]);
      c.inv=[];add("Homebrew Ember Coat",{d:"You have resistance to fire damage."});
      result.push([itemResistanceTypes(c),pcTypedDamageDefenses(c,"fire")?.resistant]);
      c.inv.at(-1).eq=false;result.push([itemResistanceTypes(c),pcTypedDamageDefenses(c,"fire")?.resistant]);
      c.inv=[];
      add("Woven Mail", { cat: "Armor", type: "Armor (Hide Armor)", combat: { baseAC: "13 + Dex modifier (max 2)", armorBonus: 1 } });
      result.push([pcAC(c).ac, pcAC(c).bodyKind]);
      add("Amber Staff", { cat: "Staff", d: "This staff cannot be wielded as a weapon." });
      result.push(eqWeaponOf(c.inv.at(-1), ed));
      add("Misclassified Staff", { cat: "Weapon", type: "Weapon (any weapon)" });
      result.push(eqWeaponOf(c.inv.at(-1), ed)?.n);
    }
    return result;
  });
  assert.deepEqual(mechanics, [[2, 2], [2, 2], null, [1, 1], 0, 0, [["cold"], true, ["cold"]], [[], false], [[], false], [["fire"], true], [[], false], [16, "medium"], null, "Quarterstaff", [2, 2], [2, 2], [[], false], [1, 1], 0, 0, [["cold"], true, ["cold"]], [[], false], [[], false], [["fire"], true], [[], false], [16, "medium"], null, "Quarterstaff"]);
  console.log("PASS item armor, saving throws, equipped magic bonuses, staff exceptions and temporary rules in both editions");

  // Legacy homebrew cards need not use the builder's canonical stat wording.
  const legacyArmor = await p.evaluate(() => {
    const result = [];
    for (const ed of ["2014", "2024"]) {
      const c = pcEnsure(generateCharacter({ seed: "LEGACY AC " + ed, race: "Human", cls: "Fighter", ed, level: 1 }));
      c.mods.dex = 3;
      for (const d of [
        "Wondrous item, rare\n**Armor Class (AC):** 13 + Dexterity modifier",
        "Wondrous item, rare\n**Armor Class.** 13 + Dexterity modifier",
        "While you are wearing this cloak, your Armor Class is equal to 13 + your Dexterity modifier.",
        "As an action, summon a creature.\nArmor Class (AC): 19",
        "As a reaction, your Armor Class is equal to 19 until your next turn."
      ]) {
        const i = { n: "Legacy cloak", qty: 1, eq: true, attuned: true, itemRules: { kind: "custom", cat: "Wondrous Item", att: "Required", d } };
        c.inv = [i];
        const active = pcAC(c).ac;
        i.attuned = false; const unattuned = pcAC(c).ac;
        i.attuned = true; i.eq = false; const unequipped = pcAC(c).ac;
        result.push([active, unattuned, unequipped]);
      }
    }
    return result;
  });
  assert.deepEqual(legacyArmor, [[16,13,13],[16,13,13],[16,13,13],[13,13,13],[13,13,13],[16,13,13],[16,13,13],[16,13,13],[13,13,13],[13,13,13]]);
  console.log("PASS legacy armor headings, passive wearer wording and conditional effect exclusions");

  // Reproduce the actual reported card layout: description, named armor heading, then AC.
  const whisperweave = await p.evaluate(() => {
    const result = [];
    const description = [
      "A rare studded-leather armor woven from phase spider silk.",
      "**Description.** Woven from phase spider silk harvested under a new moon, this armor appears as a long, hooded cloak-dress. It fits like studded leather — close, silent, made for someone who needs to disappear.",
      "**Whisperweave Cloak-Dress. Armor (studded leather), rare**",
      "**Armor Class:** 12 + Dexterity modifier",
      "**Stealth.** The wearer has advantage on Dexterity (Stealth) checks while wearing this armor.",
      "**Silken Gift 1/day.** As a bonus action, the wearer teleports to a visible destination within 60 feet. The property cannot be used again until the next dusk."
    ].join("\n\n");
    for (const ed of ["2014", "2024"]) for (const cat of ["Armor", "Wondrous Item"]) {
      const c = pcEnsure(generateCharacter({ seed: "WHISPERWEAVE " + ed, race: "Human", cls: "Fighter", ed, level: 1 }));
      c.mods.dex = 1;
      const i = { n: "Whisperweave Cloak-Dress", qty: 1, eq: true, itemRules: { kind: "custom", cat, type: cat, d: description } };
      c.inv = [i];
      const active = pcAC(c);
      const armor = eqArmorOf(i, ed);
      const formula = customItemCombat(inventoryCatalogItem(i, ed)).baseAC;
      i.eq = false;
      result.push([active.ac, active.bodyKind, armor?.n, formula?.base, pcAC(c).ac]);
    }
    return result;
  });
  for (const row of whisperweave) {
    assert.equal(row[0], 13);
    assert.equal(row[1], "light");
    assert.match(row[2], /^Studded Leather(?: Armor)?$/i);
    assert.equal(row[3], 12);
    assert.equal(row[4], 11);
  }
  console.log("PASS actual Whisperweave card layout, legacy category recovery and equipment AC");

  // Build, give, equip, then edit a linked custom item through the normal UI.
  await p.goto(URL + "#items");
  await p.click(".ru-item-tools summary");
  await p.locator("#itNew").click();
  await p.locator('[data-ci="n"]').fill("Builder's Cloak");
  await p.locator('[data-ci="baseAC"]').fill("15 + Dex modifier (max 2)");
  await p.locator('[data-cip="ac"]').selectOption("+1");
  await p.locator('[data-ci="att"]').selectOption("no");
  await p.locator('[data-ci-act="save"]').click();
  const cloakRef = await p.evaluate(() => IT.custom.find(x => x.n === "Builder's Cloak").id);
  await p.click("#view-items .ru-catalog-target summary");
  await p.locator("#itTarget").selectOption(characterId);
  await p.locator(`[data-it="give"][data-id="${cloakRef}"]`).click();

  await p.locator("#itNew").click();
  await p.locator('[data-ci="type"]').selectOption("Staff");
  await p.locator('[data-ci="n"]').fill("Builder's Staff");
  await p.locator('[data-cip="atk"]').selectOption("+2");
  await p.locator('[data-cip="dmg"]').selectOption("1d6");
  await p.locator('[data-cis="dmgType"]').selectOption("poison");
  await p.locator('[data-ci="att"]').selectOption("yes");
  await p.locator('[data-ci-act="save"]').click();
  const staffRef = await p.evaluate(() => IT.custom.find(x => x.n === "Builder's Staff").id);
  await p.locator(`[data-it="give"][data-id="${staffRef}"]`).click();

  await p.goto(URL + "#roster");
  const [cloakId, staffId] = await p.evaluate(refs => refs.map(ref => rosterCur().inv.find(i => i.ref === ref).id), [cloakRef, staffRef]);
  await itemField(cloakId, "eq").check();
  assert.equal(await armorClass.inputValue(), "18");
  await itemField(staffId, "eq").check();
  const magicAttack = p.locator("#rcAtk .atk-row", { hasText: "Builder's Staff" });
  assert.match(await magicAttack.innerText(), /\+4 to hit, 1d6\+2 bludgeoning/);
  assert.doesNotMatch(await magicAttack.innerText(), /poison/);
  await itemField(staffId, "attuned").check();
  assert.match(await magicAttack.innerText(), /\+6 to hit, 1d6\+4 bludgeoning damage \+ 1d6 poison/);
  await magicAttack.locator('[data-roll^="dmg:"]').click();
  assert.equal(await p.evaluate(() => rosterCur().rollLog.some(r => r.dmg && /Builder.s Staff/.test(r.label) && r.note.includes(" · "))), true);

  await p.goto(URL + "#items");
  await p.fill("#itQ", "Builder's Cloak");
  const cloakRow = p.locator(`[data-it="toggle"][data-id="${cloakRef}"]`);
  await cloakRow.waitFor({ state: "visible" });
  await cloakRow.click();
  const rules = p.locator("#characterReference[open]").getByRole("tab",{name:"Rules"});
  if(await rules.count()) await rules.click();
  await p.locator(`[data-it="edit"][data-id="${cloakRef}"]`).click();
  await p.locator('[data-ci="baseAC"]').fill("18");
  await p.locator('[data-ci-act="save"]').click();
  await p.goto(URL + "#roster");
  assert.equal(await armorClass.inputValue(), "19");
  assert.equal(await itemField(cloakId, "eq").isChecked(), true);
  await p.reload();
  assert.equal(await armorClass.inputValue(), "19");
  assert.match(await magicAttack.innerText(), /1d6 poison/);
  console.log("PASS new custom items, linked edits, damage rolls and persistence");

  check("no page errors", errs);
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll sheet maths checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

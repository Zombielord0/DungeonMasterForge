// Run after npm run build:app: node test/e2e/srd-monster-descriptions.cjs
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "../../public");
const types = {".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp"};
const server = http.createServer((req,res) => {
  const pathname = new URL(req.url,"http://localhost").pathname;
  const file = path.resolve(root,"."+(pathname === "/" ? "/index.html" : pathname));
  if (!file.startsWith(root+path.sep)) return res.writeHead(403).end();
  fs.readFile(file,(err, data) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"}).end(data);
  });
});
(async () => {
  await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
  let browser;
  try {
    browser = await chromium.launch();
    for (const width of [1280,390]) {
      const context = await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"});
      await context.addInitScript(() => localStorage.setItem("dmforge.offline","1"));
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const url = `http://127.0.0.1:${server.address().port}/`;
      await page.goto(url+"#monsters");
      await page.click('label:has(input[name="monMode"][value="srd"])');
      await page.check("#bsInText");
      await page.fill("#bsQ","high ledges");
      const row = page.locator("#bsList .sp-row").filter({hasText:"Adult Red Dragon"});
      await row.locator(".sp-head").click();
      let block = row.locator(".statblock");
      assert.match(await block.innerText(),/20,000 XP in its lair/);
      assert.match(await block.innerText(),/Command \(level 2 version\)/);
      await page.fill("#bsQ","Ancient Green Dragon");
      const green = page.locator("#bsList .sp-row").filter({hasText:"Ancient Green Dragon"}).filter({hasNotText:"Reference only"});
      await green.locator(".sp-head").click();
      assert.match(await green.locator(".statblock").innerText(),/Mind Spike \(level 5 version\)/);
      assert.match(await green.locator(".statblock").innerText(),/50,000 XP in its lair/);
      await page.fill("#bsQ","Ancient Gold Dragon");
      const gold = page.locator("#bsList .sp-row").filter({hasText:"Ancient Gold Dragon"}).filter({hasNotText:"Reference only"});
      await gold.locator(".sp-head").click();
      const goldText = await gold.locator(".statblock").innerText();
      assert.match(goldText,/Flame Strike \(level 6 version\)/);
      assert.match(goldText,/Shapechange \(Beast or Humanoid only/);
      assert.match(goldText,/75,000 XP in its lair/);
      await page.fill("#bsQ","high ledges");
      await page.click('label:has(input[name="bsEd"][value="2014"])');
      await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2014 monsters"));
      await row.locator(".sp-head").click();
      block = row.locator(".statblock");
      assert.match(await block.innerText(),/Frightful Presence/);
      assert.doesNotMatch(await block.innerText(),/20,000 XP in its lair/);
      await page.goto(url+"#compendium");
      await page.selectOption("#compendiumType","Monster");
      await page.fill("#compendiumQuery","Aboleth");
      const result = page.locator("#compendiumResults [data-compendium-result]").filter({hasText:"SRD 5.2"}).first();
      await result.click();
      const modalBlock = page.locator(".statblock:visible").filter({hasText:"Dominate Mind"});
      assert.match(await modalBlock.innerText(),/dark pool/);
      assert.match(await modalBlock.innerText(),/7,200 XP in its lair/);
      await page.keyboard.press("Escape");
      await page.locator("#characterReference").waitFor({state:"hidden"});
      await page.goto(url+"#monsters");
      await page.fill("#bsQ","Blob of Annihilation");
      await page.click('label:has(input[name="bsEd"][value="2024"])');
      await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2024 monsters"));
      const blob = page.locator("#bsList .sp-row").filter({hasText:"Blob of Annihilation"});
      await blob.locator(".sp-head").click();
      assert.match(await blob.locator(".statblock").innerText(),/rescue or evacuation/);
      assert.match(await blob.locator(".statblock").innerText(),/Reference only/);
      assert.equal(await blob.locator('[data-bs="addN"]').isDisabled(),true);
      await page.fill("#bsQ","Giant Rat");
      const rat = page.locator("#bsList .sp-row").filter({has:page.getByText("Giant Rat",{exact:true})}).filter({hasNotText:"Reference only"}).first();
      await rat.locator(".sp-head").click();
      assert.match(await rat.locator(".statblock").innerText(),/dog-sized rodent/);
      await page.click('label:has(input[name="bsEd"][value="2014"])');
      await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2014 monsters"));
      const diseased = page.locator("#bsList .sp-row").filter({hasText:"Giant Rat (Diseased)"});
      await diseased.locator(".sp-head").click();
      assert.match(await diseased.locator(".statblock").innerText(),/carries a disease/);
      await page.fill("#bsQ","bond at a distance");
      const legacyFiend = page.locator("#bsList .sp-row").filter({hasText:"Succubus/Incubus"});
      await legacyFiend.locator(".sp-head").click();
      const legacyFiendText=await legacyFiend.locator(".statblock").innerText();
      assert.match(legacyFiendText,/bond at a distance/);
      assert.match(legacyFiendText,/Telepathic Bond/);
      await page.click('label:has(input[name="bsEd"][value="2024"])');
      await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2024 monsters"));
      await page.fill("#bsQ","dream repeated");
      const revisedFiend = page.locator("#bsList .sp-row").filter({has:page.getByText("Incubus",{exact:true})});
      await revisedFiend.locator(".sp-head").click();
      const revisedFiendText=await revisedFiend.locator(".statblock").innerText();
      assert.match(revisedFiendText,/dream repeated/);
      assert.match(revisedFiendText,/Restless Touch/);
      assert.match(revisedFiendText,/Nightmare \(Recharge 6\)/);
      assert.doesNotMatch(revisedFiendText,/Telepathic Bond/);
      await page.fill("#bsQ","scratching from several points");
      const swarm = page.locator("#bsList .sp-row").filter({hasText:"Swarm of Crawling Claws"});
      await swarm.locator(".sp-head").click();
      assert.match(await swarm.locator(".statblock").innerText(),/Swarm of Grasping Hands/);
      await page.fill("#bsQ","worked iron");
      const golem = page.locator("#bsList .sp-row").filter({has:page.getByText("Iron Golem",{exact:true})});
      await golem.locator(".sp-head").click();
      assert.match(await golem.locator(".statblock").innerText(),/figure of worked iron/);
      await page.fill("#bsQ","rising current");
      const eagle=page.locator("#bsList .sp-row").filter({has:page.getByText("Giant Eagle",{exact:true})});
      await eagle.locator(".sp-head").click();
      assert.match(await eagle.locator(".statblock").innerText(),/Celestial/i);
      await page.fill("#bsQ","Dracolich");
      const dracolich = page.locator("#bsList .sp-row").filter({has:page.getByText("Dracolich",{exact:true})});
      await dracolich.locator(".sp-head").click();
      assert.match(await dracolich.locator(".statblock").innerText(),/soul gem remains undiscovered/);
      assert.match(await dracolich.locator(".statblock").innerText(),/Reference only/);
      assert.equal(await dracolich.locator('[data-bs="addN"]').isDisabled(),true);
      for(const [book,name,lore] of [
        ["deadfall","Abveku","movement begin like a dance"],
        ["wthc","Corrupted Rat","first successful strike"],
        ["rthw","Vampire Mind Flayer","goes after thought"],
        ["aif","Adult Spirit Dragon","distort time instead"],
        ["au","Living Thunderwave","continuing motion"],
        ["lfl","Lorwyn Giant","spoken name can carry sleep"],
        ["wow","Alleria Windrunner","different cues to her direction"],
        ["mm-2025","Swarm of Stirges","crowd on the wing"],
        ["efota","Dreaming Dark Mindkiller","quiet threat can reach directly"]
      ]) {
        await page.selectOption("#bsBook",book);
        await page.fill("#bsQ",lore);
        const ref=page.locator("#bsList .sp-row").filter({has:page.getByText(name,{exact:true})});
        await ref.locator(".sp-head").click();
        const detail=await ref.locator(".statblock").innerText();
        assert.ok(detail.includes(lore),name);
        assert.match(detail,/Reference only/);
        assert.equal(await ref.locator('[data-bs="addN"]').isDisabled(),true,name);
      }
      await page.selectOption("#bsBook","");
      await page.click('label:has(input[name="bsEd"][value="2014"])');
      await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2014 monsters"));
      await page.fill("#bsQ","Giant Eagle");
      await eagle.locator(".sp-head").click();
      assert.match(await eagle.locator(".statblock").innerText(),/Beast/i);
      assert.doesNotMatch(await eagle.locator(".statblock").innerText(),/rising current/);
      await page.fill("#bsQ","Awakened Tree");
      const tree=page.locator("#bsList .sp-row").filter({has:page.getByText("Awakened Tree",{exact:true})}).filter({hasNotText:"Reference only"});
      await tree.locator(".sp-head").click();
      assert.match(await tree.locator(".statblock").innerText(),/Melee Weapon Attack: \+6 to hit, reach 10 ft\., one target\. Hit: 14 \(3d6 \+ 4\)/);
      await page.click('label:has(input[name="bsEd"][value="2024"])');
      await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2024 monsters"));
      await tree.locator(".sp-head").click();
      assert.match(await tree.locator(".statblock").innerText(),/Melee Attack Roll: \+6, reach 10 ft\. Hit: 14 \(3d6 \+ 4\)/);
      await page.fill("#bsQ","Werewolf");
      const werewolf=page.locator("#bsList .sp-row").filter({has:page.getByText("Werewolf",{exact:true})}).filter({hasNotText:"Reference only"});
      await werewolf.locator(".sp-head").click();
      const revisedWolf=await werewolf.locator(".statblock").innerText();
      assert.match(revisedWolf,/Bite \(Wolf or Hybrid Form Only\)/);
      assert.match(revisedWolf,/Hit: 12 \(2d8 \+ 3\)/);
      await page.selectOption("#bsBook","bfrd");
      await page.fill("#bsQ","hide in marshy ground");
      const mire = page.locator("#bsList .sp-row").filter({has:page.getByText("Mire Fiend",{exact:true})});
      await mire.locator(".sp-head").click();
      const revisedMire=await mire.locator(".statblock").innerText();
      assert.match(revisedMire,/Printed ability modifiers/);
      assert.match(revisedMire,/hide in marshy ground/);
      assert.match(revisedMire,/Stunning Snap/);
      await page.click('label:has(input[name="bsEd"][value="2014"])');
      await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2014 monsters"));
      await page.selectOption("#bsBook","bfrd");
      await page.fill("#bsQ","hide in marshy ground");
      await mire.locator(".sp-head").click();
      const legacyMire=await mire.locator(".statblock").innerText();
      assert.match(legacyMire,/hide in marshy ground/);
      assert.match(legacyMire,/Stunning Snap/);
      await page.selectOption("#bsBook","tob");
      await page.fill("#bsQ","ice-burrowing elemental");
      const worm=page.locator("#bsList .sp-row").filter({has:page.getByText("Adult Rime Worm",{exact:true})});
      await worm.locator(".sp-head").click();
      assert.match(await worm.locator(".statblock").innerText(),/Black Ice Spray/);
      assert.match(await worm.locator(".statblock").innerText(),/ice-burrowing elemental/);
      await page.click('label:has(input[name="bsEd"][value="2024"])');
      await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2024 monsters"));
      await page.selectOption("#bsBook","tob");
      await page.fill("#bsQ","ice-burrowing elemental");
      await worm.locator(".sp-head").click();
      assert.match(await worm.locator(".statblock").innerText(),/Black Ice Spray/);
      assert.match(await worm.locator(".statblock").innerText(),/ice-burrowing elemental/);
      await page.click('label:has(input[name="bsEd"][value="2014"])');
      await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2014 monsters"));
      await page.selectOption("#bsBook","srd");
      await page.fill("#bsQ","Chain Devil");
      const chain=page.locator("#bsList .sp-row").filter({has:page.getByText("Chain Devil",{exact:true})});
      await chain.locator(".sp-head").click();
      const chainText=await chain.locator(".statblock").innerText();
      assert.match(chainText,/Challenge 8 \(3,900 XP\)/);
      assert.match(chainText,/Rules: SRD 5.1, p. 275/);
      await page.fill("#bsQ","Giant Elk");
      const elk=page.locator("#bsList .sp-row").filter({has:page.getByText("Giant Elk",{exact:true})});
      await elk.locator(".sp-head").click();
      assert.match(await elk.locator(".statblock").innerText(),/Armor Class 14/);
      await page.click('label:has(input[name="bsEd"][value="2024"])');
      await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2024 monsters"));
      await page.selectOption("#bsBook","tob-2023");
      await page.fill("#bsQ","tell when it has heard a lie");
      const fly=page.locator("#bsList .sp-row").filter({has:page.getByText("Suturefly",{exact:true})});
      await fly.locator(".sp-head").click();
      assert.match(await fly.locator(".statblock").innerText(),/Detect Lies/);
      assert.match(await fly.locator(".statblock").innerText(),/tell when it has heard a lie/);
      const laterTome = [
        ["Domovoi","unseen housekeeper","Protector's Step"],
        ["Ink Devil","scroll is a better warning","Corrupt Scroll"],
        ["City Watch Captain","stream of orders","Issue Orders"],
        ["Lich Hound","howl is a better warning","Ethereal Jaunt"]
      ];
      for(const edition of ["2024","2014"]) {
        if(edition==="2014") {
          await page.click('label:has(input[name="bsEd"][value="2014"])');
          await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2014 monsters"));
          await page.selectOption("#bsBook","tob-2023");
        }
        for(const [name,lore,feature] of laterTome) {
          await page.fill("#bsQ",lore);
          const entry=page.locator("#bsList .sp-row").filter({has:page.getByText(name,{exact:true})});
          await entry.locator(".sp-head").click();
          const printed=await entry.locator(".statblock").innerText();
          assert.ok(printed.includes(lore),name+" description "+edition);
          assert.ok(printed.includes(feature),name+" original action "+edition);
        }
      }
      for(const edition of ["2014","2024"]) {
        if(edition==="2024") {
          await page.click('label:has(input[name="bsEd"][value="2024"])');
          await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2024 monsters"));
        }
        await page.selectOption("#bsBook","tob2");
        await page.fill("#bsQ","spores are visible");
        const fungus=page.locator("#bsList .sp-row").filter({has:page.getByText("Ophio Fungus",{exact:true})});
        await fungus.locator(".sp-head").click();
        const printed=await fungus.locator(".statblock").innerText();
        assert.match(printed,/spores are visible/);
        assert.match(printed,/Hypnotic Secretion/);
        assert.match(printed,/Release Spores/);
        const rest = [
          ["Huli Jing","greeting in every shape","Curse of Luck"],
          ["Windy Wailer","unsteady light","Frightful Gale"],
          ["Chameleon Hydra","mouths the rest of the party","Sticky Tongue"],
          ["Crystalline Monolith","first intrusion","Mind Spear"]
        ];
        for (const [name,line,action] of rest) {
          await page.fill("#bsQ",line);
          const entry=page.locator("#bsList .sp-row").filter({has:page.getByText(name,{exact:true})});
          await entry.locator(".sp-head").click();
          const details=await entry.locator(".statblock").innerText();
          assert.ok(details.toLowerCase().includes(line),name+" description "+edition);
          assert.ok(details.includes(action),name+" action "+edition);
        }
      }
      for(const edition of ["2024","2014"]) {
        if(edition==="2014") {
          await page.click('label:has(input[name="bsEd"][value="2014"])');
          await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2014 monsters"));
        }
        await page.selectOption("#bsBook","ccdx");
        await page.fill("#bsQ","cocoon in a crypt");
        const crypt=page.locator("#bsList .sp-row").filter({has:page.getByText("Crypt Spider",{exact:true})});
        await crypt.locator(".sp-head").click();
        const printed=await crypt.locator(".statblock").innerText();
        assert.match(printed,/cocoon in a crypt/);
        assert.match(printed,/Cocoon Prey/);
        assert.match(printed,/Create Zombie/);
        for(const [name,lore,feature] of [
          ["Armory Golem","rack begins to move","Crossbow Barrage"],
          ["Kitsune","foxlike stranger","Shapechanger"],
          ["Hound of Tindalos","sharp corner","Entrance by Corners"],
          ["Crimson Mist","red patch of fog","Sanguine Feast"],
          ["Greater Rakshasa","ordinary spells","Harrowing Visions"],
          ["Centaur Chieftain","pike opens","Rearing Strike"],
          ["Ramag Portal Master","gate that closes","Gate Seal"]
        ]) {
          await page.fill("#bsQ",lore);
          const entry=page.locator("#bsList .sp-row").filter({has:page.getByText(name,{exact:true})});
          await entry.locator(".sp-head").click();
          const details=await entry.locator(".statblock").innerText();
          assert.ok(details.toLowerCase().includes(lore),name+" description "+edition);
          assert.ok(details.includes(feature),name+" feature "+edition);
        }
      }
      for(const edition of ["2014","2024"]) {
        if(edition==="2024") {
          await page.click('label:has(input[name="bsEd"][value="2024"])');
          await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2024 monsters"));
        }
        for(const [book,name,checks] of [
          ["ccdx","Manastorm Golem",[/Hit Points 91/,/14d8\+28/]],
          ["ccdx","Adult Wasteland Dragon",[/Perception \+7/,/Stealth \+6/,/\+14 to hit/,/DC 19/]],
          ["tob2","Shadow Giant",[/Hit Points 209/,/22d12\+66/]],
          ["tob2","Flayed Wraith",[/end of its next turn/,/10 \(3d6\) psychic damage/]],
          ["tob3","Doom Creeper",[/ominous appearance of the rose/,/Decaying Vine/]],
          ["tob3","Giant, Shire",[/pitchfork and held stones/i,/Grab/]],
          ["tob3","Npc: Merchant Captain",[/A quick word changes the room/,/Fast Talk/]],
          ["tob3","Wraith, Oathrot",[/A promise becoming hard to keep/,/Aura of Oathbreaking/]],
          ["tob3","Nullicorn",[/Spread Blight/,/DC 13 Constitution saving throw/]],
          ["tob3","Kobold, Ghost Hunter",[/Flame Jet/,/19 \(4d6 \+ 5\) fire damage/,/13 \(3d8\) radiant damage/]]
        ]) {
          await page.selectOption("#bsBook",book);
          await page.fill("#bsQ",name);
          const entry=page.locator("#bsList .sp-row").filter({has:page.getByText(name,{exact:true})});
          await entry.locator(".sp-head").click();
          const detail=await entry.locator(".statblock").innerText();
          for(const check of checks)assert.match(detail,check,name+" "+edition);
        }
      }
      for(const edition of ["2024","2014"]) {
        if(edition==="2014") {
          await page.click('label:has(input[name="bsEd"][value="2014"])');
          await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2014 monsters"));
        }
        await page.selectOption("#bsBook","bfrd");
        await page.fill("#bsQ","Hinn");
        const hinn=page.locator("#bsList .sp-row").filter({has:page.getByText("Hinn",{exact:true})});
        await hinn.locator(".sp-head").click();
        assert.equal(await hinn.locator(".statblock .ab").nth(2).locator(".m").innerText(),"+11");
        assert.equal(await hinn.locator(".statblock .ab .s").count(),0);
        assert.match(await hinn.locator(".statblock").innerText(),/Black Flag Reference Document 1.2, p. 319/);
        assert.match(await hinn.locator(".statblock").innerText(),/Hit Points 199/);
        const copied=await page.evaluate(ed=>bsText(BS.data[ed].find(r=>r.src==="bfrd"&&r.n==="Hinn"),ed),edition);
        assert.match(copied,/Printed ability modifiers:.*CON \+11/);
        assert.doesNotMatch(copied,/CON 32/);
        assert.match(copied,/Black Flag Reference Document 1.2, p. 319/);
      }
      await page.click('label:has(input[name="bsEd"][value="2024"])');
      await page.waitForFunction(() => document.querySelector("#bsCount").textContent.includes("2024 monsters"));
      await page.selectOption("#bsBook","srd");
      for (const [name,field,printedPage] of [
        ["Mastiff",/Saving Throws Wis \+3/,357],
        ["Octopus",/CON \+0 11/,357],
        ["Swarm of Rats",/Saving Throws Dex \+2/,362]
      ]) {
        await page.fill("#bsQ",name);
        const row=page.locator("#bsList .sp-row").filter({has:page.getByText(name,{exact:true})});
        await row.locator(".sp-head").click();
        const details=(await row.locator(".statblock").innerText()).replace(/\s+/g," ");
        assert.match(details,field,name);
        assert.ok(details.includes("SRD 5.2.1, p. "+printedPage),name);
      }
      await page.goto(url+"#tracker");
      const bossIds=await page.evaluate(()=>{
        const c=blankCampaign("Printed boss rules");
        const rows=[["Lich","2024"],["Lich","2014"],["Vampire","2024"]].map(([name,ed])=>{
          const stat=dmData("monsterData")[ed].find(row=>row.n===name&&!row.src);
          return {name:name+" "+ed,stat:name,cr:stat.cr,count:1,row:stat,ed};
        });
        const enc=newEncounter(null,"Boss rule references",17,rows);
        enc.enemies.forEach((e,i)=>{
          const {row,ed}=rows[i]; e.statEdition=ed; e.statRef=bsPrintingRef(row,ed); e.init=15-i;
        });
        c.encounters=[enc]; Store.save(c); activeId=c.id; subTab="encounters"; renderTracker();
        return {id:enc.id,enemies:enc.enemies.map(e=>e.id)};
      });
      await page.click(`[data-fopen="${bossIds.id}"]`);
      const fightBlock=page.locator("#fightDetails .statblock");
      await page.click(`#fightWin [data-fsel="foe:${bossIds.enemies[0]}"]`);
      const lichText=await fightBlock.innerText();
      assert.match(lichText,/41,000 XP in its lair/);
      assert.match(lichText,/3 \(4 in its lair\)/);
      assert.match(lichText,/Fireball \(level 5 version\)/);
      assert.match(lichText,/Gear Component Pouch/);
      await page.click(`#fightWin [data-fsel="foe:${bossIds.enemies[1]}"]`);
      const legacyLichText=await fightBlock.innerText();
      assert.match(legacyLichText,/Rejuvenation/);
      assert.doesNotMatch(legacyLichText,/41,000 XP in its lair/);
      assert.doesNotMatch(legacyLichText,/Gear Component Pouch/);
      const exportText=await page.evaluate(()=>bsText(dmData("monsterData")["2024"].find(m=>m.n==="Warrior Veteran"&&!m.src),"2024"));
      assert.match(exportText,/Gear Greatsword, Heavy Crossbow, Splint Armor/);
      await page.click(`#fightWin [data-fsel="foe:${bossIds.enemies[2]}"]`);
      const vampireText=await fightBlock.innerText();
      assert.match(vampireText,/Charm \(Recharge 5–6\)/);
      assert.match(vampireText,/Bite \(Bat or Vampire Form Only\)/);
      assert.match(vampireText,/11,500 XP in its lair/);
      assert.deepEqual(errors,[]);
      await context.close();
      console.log(`PASS ${width}px: lore search, both editions, revised casting, and Compendium detail`);
    }
  } finally { await browser?.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });

// Standalone focused check: build the app, then node test/e2e/c1-generated-progression.cjs.
const assert = require("node:assert/strict");
const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

// Explicit published roster. Spell slots and Hit Dice expectations do not call the app's
// slot tables or its class-data resolver. Warcraft rows are revised chassis adaptations.
const core = [
  ["Barbarian",12], ["Bard",8,"full","cha"], ["Cleric",8,"full","wis"], ["Druid",8,"full","wis"],
  ["Fighter",10], ["Monk",8], ["Paladin",10,"half","cha"], ["Ranger",10,"half","wis"],
  ["Rogue",8], ["Sorcerer",6,"full","cha"], ["Warlock",8,"pact","cha"], ["Wizard",6,"full","int"],
];
const art = ["Artificer",8,"artificer","int"];
const warcraft = [
  ["Death Knight",10,"half","cha","deathknight"], ["Demon Hunter",10,"half","wis","demonhunter"],
  ["Evoker",6,"full","cha","evoker"], ["Hunter",10,"half","wis","hunter"],
  ["Mage",6,"full","int","mage"], ["Priest",8,"full","wis","priest"], ["Shaman",12,null,null,"shaman"],
  ["Warrior",10,null,null,"warrior"],
];
const roster = { "2014": [...core, art], "2024": [...core, art, ...warcraft] };
const profiles = {
  // Indexed by class level from level 1. Use separate Artificer and half-caster unlocks.
  full: "2 3 42 43 432 433 4331 4332 43331 43332 433321 433321 4333211 4333211 43332111 43332111 433321111 433331111 433332111 433332211".split(" "),
  half: "2 2 3 3 42 42 43 43 432 432 433 433 4331 4331 4332 4332 43331 43331 43332 43332".split(" "),
};
const expectedSlots = (edition, level, track) => {
  if (!track || track === "pact" || (track === "half" && edition === "2014" && level === 1)) return [];
  return [...profiles[track === "artificer" ? "half" : track][level - 1]].map(Number);
};
const starter = (ed, cls, level) => ({ seed: "C1-CENSUS-" + ed + "-" + cls, name: "C1 Census", ed, cls,
  level, race: "Human", sub: "none", bg: "Sage", subclass: "none", method: "array", bonus: "fixed" });
const mime = { ".css": "text/css", ".js": "text/javascript", ".html": "text/html", ".json": "application/json" };

(async () => {
  const root = path.resolve(__dirname, "../../public");
  const server = http.createServer(async (req, res) => {
    const link = new URL(req.url, "http://localhost");
    const file = path.resolve(root, "." + (link.pathname === "/" ? "/index.html" : link.pathname));
    if (!file.startsWith(root + path.sep)) return res.writeHead(404).end();
    try {
      const body = await readFile(file);
      if (mime[path.extname(file)]) res.setHeader("Content-Type", mime[path.extname(file)]);
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const executablePath = process.env.DMFORGE_CENSUS_CHROMIUM;
    browser = await chromium.launch(executablePath ? { executablePath, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] } : {});
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`);
    const forge = page.locator("#forgeBox");
    const dialog = page.locator("#characterReference");
    const findings = [], visible = [], formBuilds = [];
    page.setDefaultTimeout(10000);
    const check = (success, scope, message) => { if (!success) findings.push({ scope, message }); };
    for (const edition of ["2014", "2024"]) {
      if (await forge.getAttribute("open")===null) await forge.locator("summary").click();
      await page.locator(`input[name="pcEd"][value="${edition}"]`).evaluate(el => el.click());
      const options = await page.locator("#pcClass option").evaluateAll(nodes => nodes.map(x => x.value).filter(Boolean).sort());
      assert.deepEqual(options, roster[edition].map(([name]) => name).sort(), `${edition} Forge selection roster`);
      for (const [cls, hd, track, stat, wow] of roster[edition]) {
        const source = wow ? ["wow", "book-wow-class-" + wow] : cls === "Artificer"
          ? edition === "2014" ? ["tce", "reference-tce-artificer"] : ["efota", "reference-efota-artificer"] : [null, null];
        await page.selectOption("#pcClass", cls); // The Forge opens the class overview for direct selections.
        if (!(await dialog.isVisible())) await page.locator('#pcForm [data-progression="class"]').click();
        assert.match(await dialog.locator("h2").innerText(), new RegExp("^" + cls + " progression$"));
        const tab = dialog.getByRole("tab", { name: "Progression" });
        if (await tab.count()) await tab.click();
        const data = await page.evaluate(({ edition, cls, inputs }) => {
          const node = document.querySelector("#characterReference");
          const C = classData(edition, cls), gate = subclassLevel(edition, cls);
          const rows = Array.from(node.querySelectorAll("tbody tr"), row => ({
            level: +row.querySelector("th")?.textContent,
            features: Array.from(row.querySelectorAll("td > div"), d => [d.querySelector("strong").textContent, d.querySelector("span")?.textContent || ""]),
          }));
          const contract = c => ({ cls:c.cls, edition:c.ed, level:c.level, total:c.totalLevel,
            subclass:c.subclass, prof:c.prof, hp:c.hp, hitDie:c.hd, speed:c.speed, saves:c.saves,
            mods:c.mods, scores:c.scores, base:c.base, attacks:c.attacks, spell:c.spell, classFeatures:c.feats.filter(f=>!f.bgFeat&&!f.bgInfo&&!f.bgFeature&&!f.species), extra:c.extras });
          const builds = inputs.map(input => {
            const generated = generateCharacter(input);
            const saved = pcEnsure(JSON.parse(JSON.stringify(generated)));
            pcLevelTo(saved,input.level);
            const rebuilt = contract(saved);
            pcLevelTo(saved,input.level);
            return { fresh:contract(generated), rebuilt, rebuiltAgain:contract(saved) };
          });
          const print = C.hbx?.book ? [C.hbx.src, C.hbx.id] : [null, null];
          return { print, gate, rows, hasChoices: subclassList(edition,cls).length > 0,
            features: Object.entries(C.f), hpBonus:C.hpBonus||0, builds,
            ruleNote:node.querySelector(".character-reference-body")?.textContent || "" };
        }, { edition, cls, inputs: Array.from({length:20}, (_,i)=>starter(edition,cls,i+1)) });
        assert.deepEqual(data.print, source, `${edition} ${cls} source printing`);
        assert.deepEqual(data.rows.map(row=>row.level), Array.from({length:20},(_,i)=>i+1), `${edition} ${cls} displayed levels`);
        assert.match(data.ruleNote, new RegExp(edition+" rules · Levels 1–20"));
        if (source[0]) assert.match(data.ruleNote, /Xanathar|Tasha|Eberron|Warcraft/);
        const publishedGate = edition === "2024" ? 3 : ["Cleric","Sorcerer","Warlock"].includes(cls) ? 1
          : ["Druid","Wizard"].includes(cls) ? 2 : 3;
        check(data.gate === publishedGate, edition+" "+cls,`class archetype gate ${data.gate} != ${publishedGate}`);
        let reviewedRows = 0;
        const rowLabels = new Set(["Spell slots by spell level", "Pact Magic slots", "Choose a subclass"]);
        const featureItems = data.rows.flatMap(row => row.features.filter(([label])=>!rowLabels.has(label)));
        const withoutDescription = featureItems.filter(([, text])=>!text.trim()).length;
        const possibleSourceOnly = featureItems.filter(([, text])=>/^\s*(see|refer to)\s+.{0,100}(p\.|pp\.|page)\s*\d+[^.]*\.?\s*$/i.test(text)).length;
        data.builds.forEach(({fresh,rebuilt,rebuiltAgain}, i) => {
          const level = i + 1, tag = `${edition} ${cls} level ${level}`;
          const hasSubclassMarker = fresh.classFeatures.some(f=>f.f==="Subclass: not chosen yet");
          const expectedProf = 2+Math.floor(i/4), modifier=fresh.mods.con+data.hpBonus;
          const expectedHP=Math.max(1,hd+modifier)+i*Math.max(1,hd/2+1+modifier);
          check(fresh.cls===cls&&fresh.edition===edition&&fresh.level===level&&fresh.total===level&&fresh.hitDie===hd,tag,"generated exact class, edition, level or HD mismatch");
          check(fresh.prof===expectedProf&&fresh.hp===expectedHP,tag,`HP/PB mismatch: ${fresh.hp}/${fresh.prof} != ${expectedHP}/${expectedProf}`);
          check(hasSubclassMarker===(level>=publishedGate),tag,"generated subclass choice appears at the wrong level");
          const expected = expectedSlots(edition,level,track);
          check(JSON.stringify(fresh.spell?.slots||[])===JSON.stringify(expected),tag,`generated slots ${JSON.stringify(fresh.spell?.slots||[])} != ${expected}`);
          if (track) {
            check(fresh.spell?.ab===stat&&fresh.spell.dc===8+fresh.prof+fresh.mods[stat]&&fresh.spell.atk===fresh.prof+fresh.mods[stat],tag,"spellcasting ability, DC or attack mismatch");
          } else check(!fresh.spell,tag,"unexpected base-class spellcasting");
          const rowSlots = data.rows[i].features.find(([label])=>label==="Spell slots by spell level")?.[1];
          check(rowSlots===(expected.length ? expected.join(" / ") : undefined),tag,"Progression dialog has wrong spell slot row");
          if (track==="pact") {
            const pactLevel=Math.min(5,Math.ceil(level/2)), count=level>=17?4:level>=11?3:level>=2?2:1;
            check(fresh.spell.note.includes(`${count} pact slot`)&&fresh.spell.note.includes("of level "+pactLevel)&&fresh.spell.note.includes("short rest"),tag,"wrong generated Pact Magic");
            check(data.rows[i].features.some(([label,text])=>label==="Pact Magic slots"&&text===count+" × level "+pactLevel),tag,"wrong rendered Pact Magic");
          }
          for (const [at,names] of data.features) if (+at<=level) for (const name of names) {
            check(fresh.classFeatures.some(f=>f.l===+at&&f.f===name),tag,"generator lost feature "+name+" at "+at);
          }
          const actualChoice = data.rows[i].features.some(([x])=>x==="Choose a subclass");
          check(actualChoice===(data.hasChoices&&level===publishedGate),tag,"missing or early Progression dialog subclass prompt");
          check(fresh.classFeatures.every(f=>f.l>0&&f.l<=level),tag,"future/invalid feature in generator output");
          const signature = pc => JSON.stringify([pc.scores,pc.mods,pc.prof,pc.hp,pc.level,pc.saves,pc.spell,pc.classFeatures.filter(f=>!f.bgFeat),pc.extra]);
          check(signature(rebuilt)===signature(rebuiltAgain),tag,"same-level rebuild is not idempotent");
          check(JSON.stringify([fresh.scores,fresh.mods,fresh.prof,fresh.hp])===JSON.stringify([rebuilt.scores,rebuilt.mods,rebuilt.prof,rebuilt.hp]),tag,"first rebuild double-applied or removed a score/HP modifier");
          if (cls==="Monk") {
            const other = edition==="2014";
            const die = level>=17 ? (other?"1d10":"1d12") : level>=11 ? (other?"1d8":"1d10")
              : level>=5 ? (other?"1d6":"1d8") : (other?"1d4":"1d6");
            check(fresh.attacks.some(x=>x.name==="Unarmed strike"&&x.dmg.startsWith(die)),tag,"Martial Arts die transition");
            check(JSON.stringify([...fresh.saves].sort())===JSON.stringify(level>=14?["cha","con","dex","int","str","wis"]:["dex","str"]),tag,"Monk level 14 save proficiencies");
          }
          if (cls==="Rogue") check(JSON.stringify([...fresh.saves].sort())===JSON.stringify(
            level<15?["dex","int"]:edition==="2014"?["dex","int","wis"]:["cha","dex","int","wis"]),tag,"Slippery Mind save transition");
          if (level===20 && (cls==="Barbarian" || cls==="Monk")) {
            const before = data.builds[18].fresh;
            const boost = cls==="Barbarian" ? ["str","con"] : edition==="2024" ? ["dex","wis"] : [];
            for (const ability of Object.keys(fresh.scores)) {
              const expectedScore = boost.includes(ability) ? Math.min(edition==="2024"?25:24, before.scores[ability]+4) : before.scores[ability];
              check(fresh.scores[ability]===expectedScore,tag,"capstone score transition for "+ability);
            }
          }
          reviewedRows += data.rows[i].features.length;
        });
        visible.push({edition, cls, source:source[0], levels:data.builds.length, rows:reviewedRows, featureItems:featureItems.length, withoutDescription, possibleSourceOnly});
        await dialog.getByRole("button", { name: "Close" }).click();
      }
      // Confirm the actual Forge submit path, separately from the exhaustive generator calls.
      await page.selectOption("#pcClass", "Fighter");
      await dialog.getByRole("button", { name: "Close" }).click();
      await page.locator("#pcLevel").fill("20");
      await page.locator("#pcForgeBtn").click();
      const formBuild = await page.evaluate(() => [currentPC?.ed, currentPC?.cls, currentPC?.level, currentPC?.prof]);
      assert.deepEqual(formBuild, [edition,"Fighter",20,6], "actual Forge form submit");
      formBuilds.push(formBuild);
    }
    assert.equal(visible.length,34);
    console.log(JSON.stringify({ classPrintings:visible.length, coreAndArtificerBuilds:520, azerothBuilds:160,
      classLevelBuilds:visible.reduce((n,x)=>n+x.levels,0), emittedFeatureRows:visible.reduce((n,x)=>n+x.rows,0),
      inspectableFeatureItems:visible.reduce((n,x)=>n+x.featureItems,0), blankFeatureDescriptions:visible.reduce((n,x)=>n+x.withoutDescription,0),
      possibleSourceOnlyDescriptions:visible.reduce((n,x)=>n+x.possibleSourceOnly,0), formBuilds,
      excluded:["Reference-only Eberron: Rising from the Last War Artificer printing", "Homebrew imports", "Subclass builds and optional rules", "Multiclass/Gestalt", "Interactive feature mechanics beyond tested transitions"], visible, findings },null,2));
    assert.deepEqual(errors,[], "browser page errors");
    assert.deepEqual(findings,[], "generated / rendered progression contract failures");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode=1; });

// Gestalt Phase 7: the character sheet (header, features by source, resources, printable sheet, spell cards and windows, phones).
// Run with:  npm run test:gestalt-sheet
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
const AB = ["str", "dex", "con", "int", "wis", "cha"];
function rec({ id, A, B, level, subA, subB, race = "Dwarf", bg = "Soldier", base, bonus, saves, skills, feats, variant = "balanced", fightStyles, expertise, hp }) {
  const track = (tid, cls, s) => ({ id: tid, classes: [{ classId: cls, level, ...(level >= 3 ? { subclassId: `2024|phb-2024|${cls}|${s}` } : {}) }] });
  return {
    id, name: id, ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: variant, characterLevel: level, race, bg, align: "True neutral",
    classTracks: [track("A", A, subA), track("B", B, subB)],
    gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
    gestaltBuild: { abilities: { method: "point-buy-32", base, bonus: { ...Object.fromEntries(AB.map(a => [a, 0])), ...bonus } }, saves, skills, hp: hp || { method: "fixed" }, ...(feats ? { feats } : {}), ...(expertise ? { expertise } : {}) },
    ...(fightStyles ? { fightStyles } : {}),
  };
}

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const errs = [];
  const openPage = async viewport => {
    const ctx = await browser.newContext({ viewport, serviceWorkers: "block" });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto(URL + "#character");
    await p.waitForFunction(() => typeof renderRosterTab === "function" && document.querySelector("#view-roster.active"), null, { timeout: 15000 });
    return p;
  };
  const p = await openPage({ width: 1300, height: 900 });
  const save = (p, r) => p.evaluate(r => { const err = CharacterProgression.gestaltRecordError(r); if (err) return err; PCS.roster = PCS.roster.filter(x => x.id !== r.id); PCS.roster.unshift(r); currentPC = null; RC.id = r.id; forgeOpen(false); pcShow("sheet"); pcPersist(); renderRosterTab(); return ""; }, r);
  const txt = (sel, pg = p) => pg.evaluate(sel => document.querySelector(`#rosterMain ${sel}`)?.textContent.replace(/\s+/g, " ").trim() || "", sel);

  async function checkAbilityPanel(page, label) {
    const panel = page.locator("#rosterMain #sec-gbscores");
    check(`Gestalt ${label}: the Ability Scores panel is visible with the saved values`, await panel.isVisible() && await panel.evaluate(el => {
      const c = rosterCur(), values = gestaltView(c).scores, cells = [...el.querySelectorAll(".ru-gb-ability-grid > div")];
      return el.querySelector("#gbScoresHeading").textContent === "Ability Scores"
        && cells.length === 6 && cells.every((cell, i) => cell.querySelector("dt").textContent === AB_NAME[AB[i]]
          && +cell.querySelector("strong").textContent === values[AB[i]]
          && cell.querySelector("dd span").textContent === "(" + sgn(mod(values[AB[i]])) + ")")
        && el.querySelector(".ru-gb-ability-meta b").textContent === sgn(CharacterProgression.proficiencyBonus(c.characterLevel))
        && el.querySelector(".ru-gb-ability-meta").textContent.includes(c.align || "");
    }));
    check(`Gestalt ${label}: all scores fit their panel, each tile with its own save button`, await panel.evaluate(el => {
      const grid = el.querySelector("dl"), cells = [...grid.querySelectorAll(":scope > div")];
      return grid.scrollWidth <= grid.clientWidth + 1 && cells.every(cell => cell.querySelectorAll("button[data-gbsaveroll]").length === 1
        && cell.querySelector("button").dataset.gbsaveroll === cell.dataset.gbsave);
    }));
  }

  async function checkSetupGroup(page, label) {
    const setup = page.locator("#rosterMain [data-ru-gestalt-setup]");
    check(`Gestalt ${label}: one Character setup frame contains all pictured controls`, await setup.isVisible()
      && await setup.evaluate(el=>{
        const group=el.querySelector(".gb-setup-body");
        const every=selectors=>selectors.every(sel=>el.querySelector(sel)&&!el.querySelector(sel).closest(".sec:not(#sec-gbscores)"));
        return [...group.children].map(card=>card.querySelector("h4").textContent).join("|")
          === "Ability Scores|Vitals|Level and experience|Build & character files"
          && every([".ru-gb-ability-grid","[data-gbsave]","[data-gbhpcur]","[data-gbhptemp]","[data-gbxp]","[data-gblvup]","[data-gblvdown]","[data-gbedit]","[data-pcfile]","[data-gbprogressions]",'[data-gbact="cards"]','[data-gbact="sheet"]'])
          && el.querySelectorAll("[data-gbsave]").length===6 && el.querySelectorAll("[data-gbtrack]").length===2
          && group.scrollWidth<=group.clientWidth+1;
      }));
  }

  async function checkSkillRoll(page, label) {
    const button = page.getByRole("button", {name:"Roll Medicine", exact:true});
    const dock = page.locator("#rollDock");
    check(`Gestalt ${label}: all 18 Skills have a roll button`, await page.locator("[data-gbskillroll]").count() === 18 && await button.isVisible());
    const old = await page.evaluate(() => {
      const c = rosterCur(); c.exh = 1;
      return {bonus: gestaltView(c).S.skills.find(s=>s.s==="Medicine").v - 2};
    });
    const advantage = dock.locator('label:has(input[value="adv"])');
    if (!await advantage.isVisible()) await dock.getByRole("button",{name:/Rolls/}).click();
    await advantage.click();
    // Stub the dice only during the synchronous roll, not during browser/UI events.
    await page.evaluate(() => {
      const original = rollD20;
      window.restoreSkillRoll = original;
      rollD20 = (...args) => {
        const random = Math.random;
        let i = 0;
        Math.random = () => [.15, .70][i++ % 2];
        try { return original(...args); } finally { Math.random = random; }
      };
    });
    await button.click();
    const receipt = await page.evaluate(() => ({ last: rosterCur().rollLog?.[0], next: ROLL.mode }));
    const {last, next} = receipt;
    check(`Gestalt ${label}: skill uses its computed modifier, exhaustion, advantage and log`,
      last?.label === "Medicine" && last.d?.join() === "4,15" && last.keep === 15
        && last.mode === "adv" && last.bonus === old.bonus && last.total === 15 + old.bonus && next === "normal",
      JSON.stringify({receipt, expectedBonus:old.bonus}));
    if (await dock.getByRole("button",{name:/Rolls/}).getAttribute("aria-expanded") === "false") await dock.getByRole("button",{name:/Rolls/}).click();
    check(`Gestalt ${label}: the visible Rolls history shows the result`, /Medicine/.test(await dock.locator(".rd-list").textContent()));
    await dock.getByRole("button",{name:/Rolls/}).click();
    await page.evaluate(() => { rollD20 = window.restoreSkillRoll; delete window.restoreSkillRoll; delete rosterCur().exh; pcPersist(); });
  }

  async function checkSaveRolls(page, label) {
    const dock=page.locator("#rollDock"), panel=page.locator("#sec-gbscores");
    const b=page.locator("[data-gbsaveroll]");
    check(`Gestalt ${label}: six saves are accessible buttons`,await panel.locator("[data-gbsaveroll]").count()===6 && await b.first().isVisible());
    const pin=async()=>dock.evaluate(d=>({position:getComputedStyle(d).position,x:d.getBoundingClientRect().x,y:d.getBoundingClientRect().y}));
    const before=await pin();
    await page.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:"instant"}));
    await page.waitForFunction(()=>scrollY>0);
    const after=await pin();
    check(`Gestalt ${label}: one floating dock stays in place when scrolling`,
      await dock.count()===1&&before.position==="fixed"&&after.position==="fixed"&&Math.abs(before.x-after.x)<1&&Math.abs(before.y-after.y)<1,
      JSON.stringify({before,after}));
    const expected=await page.evaluate(()=>Object.fromEntries(gestaltView(rosterCur()).S.saves.map(s=>[s.a,s.v])));
    const original=await page.evaluate(()=>{ const c=rosterCur(); c.exh=1; return c.rollLog?.length||0; });
    await page.evaluate(()=>{
      const original=rollD20;window.restoreSaveRoll=original;
      rollD20=(...args)=>{
        const random=Math.random;let i=0;
        Math.random=()=>[.15,.70][i++%2];
        try{return original(...args);}finally{Math.random=random;}
      };
    });
    try {
      const cases=[["str","Strength","normal"],["dex","Dexterity","normal"],["con","Constitution","adv"],["int","Intelligence","dis"],["wis","Wisdom","normal"],["cha","Charisma","normal"]];
      for(const [ab,ability,mode] of cases){
        if(mode!=="normal"){
          const option=dock.locator(`label:has(input[value="${mode}"])`);
          if(!await option.isVisible()) await dock.getByRole("button",{name:/Rolls/}).click();
          await option.click();
        }
        await page.getByRole("button",{name:`Roll ${ability} save`,exact:true}).click();
        const result=await page.evaluate(()=>({last:rosterCur().rollLog[0], next:ROLL.mode}));
        const keep=mode==="adv"?15:4;
        check(`Gestalt ${label}: ${ability} save uses its modifier, exhaustion and ${mode}`,
          result.last.label===ability+" save" && result.last.mode===mode && result.last.bonus===expected[ab]-2
          && result.last.keep===keep && result.last.total===keep+expected[ab]-2 && result.next==="normal",JSON.stringify(result));
      }
      check("saving throws write one log entry per click",await page.evaluate(n=>rosterCur().rollLog.length===n+6,original));
      if(await dock.getByRole("button",{name:/Rolls/}).getAttribute("aria-expanded")==="false") await dock.getByRole("button",{name:/Rolls/}).click();
      check("the floating history shows the latest save", /Charisma save/.test(await dock.locator(".rd-list").textContent()));
      await dock.getByRole("button",{name:/Rolls/}).click();
    } finally {
      await page.evaluate(()=>{rollD20=window.restoreSaveRoll;delete window.restoreSaveRoll;delete rosterCur().exh;pcPersist();});
    }
  }

  async function checkPortrait(page, label) {
    /* Phones now join the strip and the header card into one piece with a single portrait (the strip's); laptops use the header card's. */
    const button=page.getByRole("button",{name:"Import character portrait",exact:true}).locator("visible=true").first();
    await button.click();
    const dialog=page.getByRole("dialog",{name:"Character portrait"});
    const png=await page.evaluate(()=>{
      const canvas=document.createElement("canvas");canvas.width=600;canvas.height=1000;
      const ctx=canvas.getContext("2d");ctx.fillStyle="#5e1c16";ctx.fillRect(0,0,600,1000);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await dialog.getByLabel("Choose portrait image").setInputFiles({name:"gestalt.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await dialog.waitFor({state:"detached"});
    const img=page.locator(".ru-character-portrait-img").locator("visible=true").first();
    await page.waitForFunction(()=>[...document.querySelectorAll(".ru-character-portrait-img")].some(i=>i.getClientRects().length&&i.naturalHeight===512));
    check("Gestalt "+label+" portrait renders proportionately",await img.evaluate(e=>e.naturalWidth===307&&getComputedStyle(e).objectFit==="contain"));
    await page.getByRole("button",{name:"View character portrait",exact:true}).locator("visible=true").first().click();
    await page.getByRole("button",{name:"Remove portrait",exact:true}).click();
    await button.waitFor();
  }

  async function checkProgressions(page, label) {
    const group = page.locator("#rosterMain [data-gbprogressions]");
    const controls = group.locator("button[data-progression=class]");
    const count = await controls.count();
    check(`Gestalt ${label}: shows one progression button per class`, count === 2, String(count));
    if (count !== 2) return;
    check(`Gestalt ${label}: progression buttons use thin rounded borders`, await controls.evaluateAll(buttons=>buttons.every(b=>{
      const css=getComputedStyle(b);
      return css.borderImageSource==="none" && css.borderTopWidth==="1px" && parseFloat(css.borderTopLeftRadius)>=12;
    })));
    for (const [cls, selected, feature] of [["Cleric", "Life Domain", "Disciple of Life"], ["Paladin", "Oath of Devotion", "Sacred Weapon"]]) {
      const button = controls.filter({ hasText: cls + " progression" });
      await button.click();
      const dialog = page.locator("#characterReference[open]");
      await dialog.waitFor();
      const rows = dialog.locator(".progression-table tbody tr");
      const heading = await dialog.locator("h2").textContent();
      check(`Gestalt ${label}: ${cls} progression shows levels 1–20 and the saved subclass`, heading === cls + " progression"
        && await rows.count() === 20 && (await rows.last().locator("th").textContent()) === "20"
        && await dialog.locator("[data-progression-compare]").inputValue() === selected
        && (await rows.nth(2).textContent()).includes(feature));
      await dialog.getByRole("button", {name: "Close", exact: true}).click();
      check(`Gestalt ${label}: closing ${cls} progression restores focus`, await button.evaluate(el => document.activeElement === el));
    }
  }

  // Cleric/Paladin 6, Balanced: one spell slot pool, one Channel Divinity pool, the Paladin's own Lay on Hands
  const cp = rec({ id: "Brann", A: "Cleric", B: "Paladin", level: 6, subA: "Life Domain", subB: "Oath of Devotion", bg: "Acolyte",
    base: { str: 15, dex: 10, con: 14, int: 8, wis: 15, cha: 13 }, bonus: { wis: 2, cha: 1 }, saves: ["wis", "cha"], skills: ["Medicine", "Persuasion", "Athletics"] });
  check("Cleric/Paladin 6 is valid", (await save(p, cp)) === "");
  await checkAbilityPanel(p, "desktop");
  await checkSetupGroup(p, "desktop");
  await checkSkillRoll(p, "desktop");
  await checkSaveRolls(p, "desktop");
  const head = await txt("[data-gbhead]"), tags = await txt("[data-gbtags]");
  check("7.1 the header shows both classes and subclasses", /Level 6 Cleric \/ Paladin • Life Domain \/ Oath of Devotion/.test(head) && /Cleric 6 · Life Domain/.test(tags) && /Paladin 6 · Oath of Devotion/.test(tags), head + " | " + tags);
  check("7.2 the variant and the rules version show", /Gestalt · Balanced/.test(tags) && /Gestalt rules v1/.test(tags) && /^Balanced: Two starting saves/.test(await txt("[data-gbvarianttext]")), tags);
  check("7.3 features grouped by class, then by subclass", /Class A: Cleric 6/.test(await txt("[data-gbfeatures=A] h4")) && /Life Domain \(Cleric subclass, from level 3\)/.test(await txt("[data-gbsubfeatures=A]")) && /Oath of Devotion \(Paladin subclass/.test(await txt("[data-gbsubfeatures=B]")));
  const lists = await p.evaluate(() => ["A", "B"].map(id => { const box = document.querySelector(`#rosterMain [data-gbfeatures=${id}]`), sub = box.querySelector("[data-gbsubfeatures]");
    const before = [], after = []; let seen = false; for (const el of box.children) { if (el === sub) seen = true; else if (el.matches("ul")) (seen ? after : before).push(...[...el.querySelectorAll(":scope > li")].map(li => li.textContent.replace(/\s+/g, " ").trim())); } return { before, after }; }));
  check("…class features above, subclass features below", lists[0].before.some(t => /^Divine Order/.test(t)) && !lists[0].before.some(t => /Disciple of Life/.test(t)) && lists[0].after.some(t => /^Disciple of Life/.test(t)) && lists[1].after.some(t => /^Sacred Weapon/.test(t)), JSON.stringify(lists).slice(0, 400));
  // Ordinary feature rows now wrap the heading in .ft-body to keep the shared sheet layout readable.
  // Expandable rows still put the feature name and source in the summary.
  const tagsOK = await p.evaluate(() => [...document.querySelectorAll("#rosterMain [data-gbfeatures] ul > li")].map(li =>
    li.querySelector(":scope > .ft-body > b, :scope > details > summary > b")?.nextElementSibling?.textContent || ""));
  check("7.4 every class and subclass feature has its source label", tagsOK.length > 20 && tagsOK.every(t => /^\((Cleric|Paladin|Life Domain, Cleric|Oath of Devotion, Paladin) lv \d+\)$/.test(t)), tagsOK.filter(t => !/lv \d/.test(t)).join(" | "));
  check("…and so do species and background features", /\(Dwarf/.test(await txt("#sec-features")) && /Background: Acolyte/.test(await txt("#sec-features")));
  const noDesc = await p.evaluate(() => [...document.querySelectorAll("#rosterMain #sec-features ul > li")].filter(li => !li.querySelector(".ft-desc")).map(li => li.textContent.trim().slice(0, 40)));
  check("7.5 every feature has its description", !noDesc.length, noDesc.join(" | "));
  const full = await p.evaluate(() => { const d = document.querySelector("#rosterMain #sec-features details"); if (!d) return ""; d.open = true; return d.querySelector(".ft-full")?.textContent || ""; });
  check("…with the full text a tap away", full.length > 100, full.slice(0, 80));
  const overview=p.locator("#ruSheetSummary[data-ru-gestalt]:not([hidden])");
  await overview.waitFor();
  check("Gestalt desktop uses the shared portrait / HP / AC / Initiative overview", await overview.evaluate(el=>{
    const main=document.querySelector("#rosterMain");
    const hp=el.querySelector('[data-kind=hp] strong');
    const stat=k=>main.querySelector(`[data-gbstat="${k}"]`).dataset.value;
    return el.querySelector('h2').textContent==="Brann" && /Cleric \/ Paladin/.test(el.querySelector('.ru-sheet-identity-meta').textContent)
      && hp.textContent===main.querySelector('[data-gbhpcur]').value+" / "+stat("hp")
      && el.querySelector('[data-kind=ac] strong').textContent===stat("ac")
      && el.querySelector('[data-kind=init] strong').textContent===stat("init")
      && el.parentElement.matches("#sec-gbscores [data-ru-head-top]") && getComputedStyle(el).boxShadow==="none"
      && [...el.querySelectorAll(".ru-sheet-vital")].every(t=>getComputedStyle(t).borderTopLeftRadius==="4px")
      && !main.querySelector('[data-ru-native-gestalt-nav]').getClientRects().length && !main.querySelector('[data-gbidentity]').getClientRects().length;
  }));
  check("Gestalt keeps its header card (setup) above Attacks, Turn and Combat, as on a Standard sheet",await p.evaluate(()=>{
    const q=s=>document.querySelector(s), setup=q("[data-ru-gestalt-setup]");
    return ["#sec-gbatk","#sec-gbturn","#sec-gbcombat"].every(s=>q(s).compareDocumentPosition(setup)&Node.DOCUMENT_POSITION_PRECEDING)
      && setup.querySelectorAll("[data-gbtrack]").length===2;
  }));
  const toolbar=p.locator("#sec-gbscores [data-ru-head-foot] .ru-sheet-play-toolbar");
  check("Gestalt header: the jumps and both rests sit at the foot of the header card",await toolbar.isVisible()
    && await toolbar.getByRole("button",{name:"Short rest",exact:true}).isVisible() && await toolbar.getByRole("button",{name:"Long rest",exact:true}).isVisible());
  await overview.locator('button[data-ru-edit="hp"]').click();
  check("Gestalt header: the HP plate is a square button that goes to Current HP",await p.evaluate(()=>document.activeElement?.matches("#sec-gbscores [data-gbhpcur]")));
  await overview.locator('button[data-ru-edit="ac"]').click();
  check("Gestalt header: the AC plate goes to the base AC choice",await p.evaluate(()=>document.activeElement?.matches("[data-gbac]")));
  await toolbar.getByRole("button",{name:"Character",exact:true}).click();
  check("Character opens native Gestalt setup and both progressions",await p.evaluate(()=>!!document.activeElement.closest("[data-ru-gestalt-setup]") && document.querySelectorAll("[data-gbprogressions] [data-progression=class]").length===2));
  await toolbar.getByRole("button",{name:"Play",exact:true}).click();
  check("new Gestalt overview opens the existing Combat section",await p.evaluate(()=>document.activeElement.closest('#sec-gbcombat')!==null));
  await toolbar.getByRole("button",{name:"Gear",exact:true}).click();
  check("new Gestalt overview opens existing equipment",await p.evaluate(()=>document.activeElement.closest('#sec-gbgear')!==null));
  const hpField=p.locator("#rosterMain [data-gbhpcur]");
  const originalHP=await hpField.inputValue();
  await hpField.fill(String(Number(originalHP)-1));
  await hpField.press("Tab");
  await p.waitForFunction(hp=>document.querySelector('#ruSheetSummary [data-kind=hp] strong')?.textContent.startsWith(`${hp} /`),Number(originalHP)-1);
  await hpField.fill(originalHP);await hpField.press("Tab");
  check("Gestalt overview updates after the native HP input changes", true);
  await checkProgressions(p, "desktop");
  await checkPortrait(p, "desktop");
  const shared = await txt("[data-gbresgroup=shared]"), pal = await txt("[data-gbresgroup=Paladin]"), cler = await txt("[data-gbresgroup=Cleric]");
  check("7.7 shared resources: one Hit Dice pool, one Channel Divinity pool, one spell slot pool, one Concentration", /Hit Dice \(d10\): 6/.test(shared) && /Channel Divinity: 3/.test(shared) && /Spell slots: 1st 4 · 2nd 3 · 3rd 3/.test(shared) && /from Cleric's progression/.test(shared) && /Concentration: one effect/.test(shared), shared);
  check("…independent resources under each class: the Paladin's Lay on Hands 30", /Lay on Hands pool: 30/.test(pal) && !/Channel Divinity|Spell slots/.test(pal) && !/Channel Divinity|Spell slots/.test(cler), pal + " | " + cler);
  check("…species resources: Stonecunning", /Stonecunning: 3/.test(await txt("[data-gbresgroup=other]")));
  check("7.8 AC shows its source", /AC 15 = Chain Shirt 13 \+ Shield 2/i.test(await txt("[data-gbacsrc]")) && /Shield 2/.test(await p.getAttribute("#rosterMain [data-gbstat=ac]", "title")), await txt("[data-gbacsrc]"));
  check("7.9 non-stacking explained: Channel Divinity shared from both classes", /one pool of the greater number of uses \(§4\.6\)/.test(await txt("[data-gbstack=cd]")));
  check("7.10 combined proficiencies with sources, and languages", /Heavy \(Paladin\)/.test(await txt("")) && /Common, Dwarvish/.test(await txt("[data-gblangs]")));

  await p.click("#rosterMain [data-gbgranted=Cleric] [data-gbspellref='Bless']");
  await p.waitForSelector("#characterReference[open]");
  const gref = await p.evaluate(() => document.querySelector("#characterReference").textContent.replace(/\s+/g, " "));
  check("7.14 a granted spell opens its rules with its source", /Bless/.test(gref) && /As Cleric: save DC 14/.test(gref) && /Life Domain/.test(gref), gref.slice(0, 300));
  await p.evaluate(() => document.querySelector("#characterReference").close());

  // Fighter/Wizard 5, Heroic: separate pools; prepared, granted and spellbook spells; the rules window; cards; the printable sheet
  const fw = { ...rec({ id: "Aldric", A: "Fighter", B: "Wizard", level: 5, subA: "Champion", subB: "Evoker", bg: "Sage", variant: "heroic",
    base: { str: 15, dex: 14, con: 13, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["str", "con", "int", "wis"], skills: ["Athletics", "Perception", "Investigation", "Medicine"] }),
    spellbook: [{ n: "Magic Missile", l: 1 }, { n: "Shield", l: 1 }, { n: "Fireball", l: 3 }],
    prepared: [{ n: "Fire Bolt", ed: "2024", l: 0, cls: "Wizard" }, { n: "Fireball", ed: "2024", l: 3, cls: "Wizard" }, { n: "Shield", ed: "2024", l: 1, cls: "Wizard" }] };
  const fwErr = await save(p, fw);
  check("Fighter/Wizard 5 (Heroic) is valid", fwErr === "", fwErr);
  check("7.6 spellcasting by source: the Wizard's own block with its DC", /Save DC 14/.test(await txt("[data-gbcaster=Wizard]")));
  const wiz = await txt("[data-gbresgroup=Wizard]"), fig = await txt("[data-gbresgroup=Fighter]");
  check("7.7 Heroic: the Wizard's own slot pool and Arcane Recovery; the Fighter's Second Wind and Action Surge", /Spell slots: 1st 4 · 2nd 3 · 3rd 2/.test(wiz) && /Arcane Recovery: 1/.test(wiz) && /Second Wind: 3/.test(fig) && /Action Surge: 1/.test(fig) && !/Spell slots/.test(await txt("[data-gbresgroup=shared]")), wiz + " | " + fig);
  await p.click("#rosterMain [data-gbspellref='Fireball']");
  await p.waitForSelector("#characterReference[open]");
  const ref = await p.evaluate(() => document.querySelector("#characterReference").textContent.replace(/\s+/g, " "));
  check("7.14 a prepared spell opens its rules, cast as the Wizard", /Fireball/.test(ref) && /As Wizard: save DC 14, spell attack \+6/.test(ref) && /20-foot-radius/i.test(ref), ref.slice(0, 300));
  await p.evaluate(() => document.querySelector("#characterReference").close());
  await p.click("#rosterMain [data-gbact=cards]");
  await p.waitForSelector("#sheetOverlay .icards");
  const cards = await p.evaluate(() => [...document.querySelectorAll("#sheetOverlay .icard")].map(x => x.textContent));
  check("7.14 spell cards: one per spell on the sheet", cards.length >= 3 && ["Fire Bolt", "Fireball", "Shield"].every(n => cards.some(t => t.includes(n))), cards.length + "");
  await p.keyboard.press("Escape"); await p.evaluate(() => { const o = document.querySelector("#sheetOverlay"); if (o) o.remove(); });
  await p.click("#rosterMain [data-gbact=sheet]");
  await p.waitForSelector("#sheetOverlay .dsheet");
  const doc = await p.evaluate(() => document.querySelector("#sheetOverlay .dsheet").textContent.replace(/\s+/g, " "));
  check("7.13 the printable sheet: both classes, subclasses, variant and rules version", /Fighter 5 \/ Wizard 5/.test(doc) && /Champion \/ Evoker/.test(doc) && /Gestalt · Heroic · level 5/.test(doc) && /rules v1/.test(doc), doc.slice(0, 300));
  check("…with features by class and subclass, resources and each class's spellcasting", /Class A: Fighter 5/.test(doc) && /Evoker \(Wizard\)/.test(doc) && /Second Wind: 3/.test(doc) && /Wizard spellcasting/.test(doc) && /Fireball/.test(doc) && /Save DC|Spell save DC/i.test(doc), "");
  await p.evaluate(() => document.querySelector("#sheetOverlay")?.remove());

  // Warlock/Sorcerer 5, Restrained: Pact Magic stays the Warlock's own, halved
  const ws = rec({ id: "Vex", A: "Warlock", B: "Sorcerer", level: 5, subA: "Fiend Patron", subB: "Draconic Sorcery", race: "Human", bg: "Noble", variant: "restrained",
    base: { str: 8, dex: 14, con: 14, int: 10, wis: 10, cha: 15 }, bonus: { cha: 2, int: 1 }, saves: ["con", "cha"], skills: ["Arcana", "Deception", "Intimidation"] });
  const wsErr = await save(p, ws);
  check("Warlock/Sorcerer 5 (Restrained) is valid", wsErr === "", wsErr);
  const lock = await txt("[data-gbresgroup=Warlock]"), sorc = await txt("[data-gbresgroup=Sorcerer]");
  check("7.7 Pact Magic is the Warlock's own, halved; Sorcery Points the Sorcerer's", /Pact Magic slots: 1 of 3rd level/.test(lock) && /halved/.test(lock) && /Sorcery points: 5/.test(sorc) && /Spell slots/.test(sorc), lock + " | " + sorc);

  // a species resource (Draconic Flight) is listed once, under Species and feats, not again under each class
  const db = rec({ id: "Kesh", A: "Fighter", B: "Barbarian", level: 6, subA: "Champion", subB: "Path of the Berserker", race: "Dragonborn", bg: "Soldier",
    base: { str: 15, dex: 14, con: 13, int: 8, wis: 10, cha: 10 }, bonus: { str: 2, con: 1 }, saves: ["con", "str"], skills: ["Perception", "Survival", "Animal Handling"] });
  db.sub = "Red";
  const dbErr = await save(p, db);
  check("Dragonborn Fighter/Barbarian 6 is valid", dbErr === "", dbErr);
  const flights = await p.evaluate(() => [...document.querySelectorAll("#rosterMain [data-gbres]")].filter(li => /Draconic Flight|Breath Weapon/.test(li.textContent)).map(li => li.closest("[data-gbresgroup]").dataset.gbresgroup + ":" + li.dataset.gbres));
  check("…Draconic Flight and Breath Weapon once each, under Species and feats", flights.length === 2 && flights.every(x => x.startsWith("other:")), flights.join(", "));

  // the Artificer (owner, 2026-12-01): an Artificer/Wizard 5 with its own spellcasting and resources
  const aw = rec({ id: "Tink", A: "Artificer", B: "Wizard", level: 5, subA: "Artillerist", subB: "Evoker", race: "Human", bg: "Sage",
    base: { str: 8, dex: 14, con: 14, int: 15, wis: 12, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["con", "int"], skills: ["Investigation", "Perception", "Medicine"] });
  aw.classTracks[0].classes[0].subclassId = "2024|efota|Artificer|Artillerist";
  const awErr = await save(p, aw);
  check("Artificer/Wizard 5 is valid", awErr === "", awErr);
  const art = await txt("[data-gbcaster=Artificer]");
  check("…the Artificer casts with INT: DC 14, cantrips 2, prepared 6, up to 2nd level", /Save DC 14/.test(art) && /Cantrips 0 \/ 2/.test(art) && /Prepared 0 \/ 6/.test(art) && /Up to 2nd level/.test(art), art);
  check("…both classes share the Wizard's better slot pool", /Spell slots: 1st 4 · 2nd 3 · 3rd 2/.test(await txt("[data-gbresgroup=shared]")));
  check("…and the Artificer keeps its own Tinker's Magic", /Tinker's Magic/.test(await txt("[data-gbresgroup=Artificer]")), await txt("[data-gbresgroup=Artificer]"));

  // a save neither class normally gives (allowed since 2026-12-01) says it was chosen, not "()"
  const dc = rec({ id: "Odd", A: "Fighter", B: "Wizard", level: 5, subA: "Champion", subB: "Evoker", bg: "Sage",
    base: { str: 15, dex: 14, con: 13, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["dex", "cha"], skills: ["Athletics", "Perception", "Investigation"] });
  const dcErr = await save(p, dc);
  check("Fighter/Wizard can't take DEX and CHA saves: neither class gives them (owner, 2026-12-01)", /saves your classes give/.test(dcErr), dcErr);

  // security: a track id or a prepared spell's level from another player's record never becomes markup
  const evil = { ...rec({ id: "Evil", A: "Fighter", B: "Wizard", level: 5, subA: "Champion", subB: "Evoker", bg: "Sage", variant: "heroic",
    base: { str: 15, dex: 14, con: 13, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["str", "con", "int", "wis"], skills: ["Athletics", "Perception", "Investigation", "Medicine"] }),
    prepared: [{ n: "Fire Bolt", ed: "2024", l: '<i class="pwn-l">x</i>', cls: "Wizard" }] };
  evil.classTracks[0].classes[0].id = '"><i class="pwn-id">x</i>';
  check("the tampered record still passes the record check (the sheet must cope)", (await save(p, evil)) === "");
  check("…a tampered track id doesn't become markup on the sheet", await p.evaluate(() => !document.querySelector("#rosterMain .pwn-id") && !!document.querySelector("#rosterMain [data-gbfeatures=A]")));
  await p.click("#rosterMain [data-gbact=sheet]");
  await p.waitForSelector("#sheetOverlay .dsheet");
  check("…nor a tampered spell level on the printable sheet", await p.evaluate(() => !document.querySelector("#sheetOverlay .pwn-l, #sheetOverlay .pwn-id")));
  await p.evaluate(() => document.querySelector("#sheetOverlay")?.remove());

  // Phones use the new Table View; tablets keep the original Gestalt sheet and its jump bar.
  for (const [name, vp] of [["phone", { width: 390, height: 844 }], ["tablet", { width: 820, height: 1180 }]]) {
    const q = await openPage(vp);
    await save(q, cp);
    await q.waitForTimeout(200);
    const checkWidth = async panel => {
      const wide = await q.evaluate(() => { const W = document.documentElement.clientWidth; return [document.documentElement.scrollWidth > W, [...document.querySelectorAll("#rosterMain *")].filter(el => { const r = el.getBoundingClientRect(); return r.width && r.right > W + 1 && !el.closest(".sheet-jump"); }).map(el => el.tagName + "." + el.className).slice(0, 5)]; });
      check(`7.15 ${name} ${panel}: nothing wider than the screen`, !wide[0] && !wide[1].length, JSON.stringify(wide));
    };
    if (name === "phone") {
      for (const tab of ["Play", "Spells", "Skills", "More", "Gear"]) {
        await q.getByRole("tab", {name:tab,exact:true}).click();
        await checkWidth(tab);
        if (tab === "Play") await checkAbilityPanel(q, "phone Play");
        if (tab === "Skills") await checkSkillRoll(q, "phone Skills");
      }
      const labels = await q.evaluate(() => { const td = document.querySelector("#rosterMain .rc-inv tbody td:nth-child(2)"); return td ? getComputedStyle(td, "::before").content : ""; });
      check("…the inventory's phone cards say Item, not the party table's AC", labels === '"Item"', labels);
      check("…the old Gestalt jump bar is absent in phone Table View", await q.locator("#rosterMain .sheet-jump").count() === 0);
      await q.getByRole("tab", {name:"More", exact:true}).click();
      check("Gestalt phone still uses one compact header and no desktop overview",await q.locator("#ruSheetSummary").isHidden() && await q.locator(".mobile-sheet-quick .table-strip-heading").count()===1);
      await q.getByRole("button",{name:"Character setup on Play"}).click();
      check("More shortcut reveals and focuses the one setup panel on Play",
        await q.getByRole("tab",{name:"Play",selected:true}).count()===1
        && await q.locator("#gbSetupHeading").evaluate(el=>el===document.activeElement));
      await checkSetupGroup(q, "phone");
      await checkSaveRolls(q, "phone");
      await checkProgressions(q, "phone");
      await checkPortrait(q, "phone");
      await q.click("#rosterMain .mobile-sheet-quick [data-jump=gbres]");
      check("…the concentration shortcut opens Play and reveals Resources", await q.getByRole("tab", {name:"Play",selected:true}).count() === 1 && await q.isVisible("#sec-gbres"));
    } else {
      await checkWidth("full sheet");
      await checkAbilityPanel(q, "tablet");
      await q.locator("#ruSheetSummary[data-ru-gestalt]:not([hidden])").waitFor();
      check("…tablets use the shared overview over the native Gestalt sections", /* since c1d1065 the jumps sit at the foot of the Gestalt header card */ await q.locator("#sec-gbscores [data-ru-head-foot] .ru-sheet-play-toolbar").getByRole("button",{name:"Resources",exact:true}).isVisible() && await q.locator("#rosterMain #sheetTablePanels").count() === 0);
    }
    await q.context().close();
  }

  // Screenshot regression: a new 2024 Aasimar Barbarian/Bard with neither class preparing Light.
  const elriard = rec({id:"Elriard", A:"Barbarian", B:"Bard", level:1, race:"Aasimar", bg:"Acolyte",
    base:{str:14,dex:12,con:13,int:10,wis:8,cha:15}, bonus:{wis:1,cha:2},
    saves:["dex","cha"],skills:["Acrobatics","Animal Handling","Nature","Perception"]});
  for (const width of [2048, 874, 320]) {
    const q = await openPage({width,height:width===320?700:900});
    const err = await save(q,elriard);
    check(`Screenshot build is valid at ${width}px`, !err, err);
    if (err) { await q.context().close(); continue; }
    if (width===320) await q.getByRole("tab",{name:"Skills",exact:true}).click();
    const normal = q.locator('#rollDock label:has([value="normal"]) > span');
    if (!await normal.isVisible()) await q.locator("#rollDock [data-rdtoggle]").click();
    check(`Normal stays inside a single pill at ${width}px`, await normal.isVisible() && await normal.evaluate(node=>{
      const rect=node.getBoundingClientRect(),r=document.createRange(),dock=node.closest("#rollDock").getBoundingClientRect();
      r.selectNodeContents(node); const lines=[...r.getClientRects()];
      return lines.length===1 && lines[0].right<=rect.right && lines[0].bottom<=rect.bottom
        && rect.left>=dock.left && rect.right<=dock.right && node.previousElementSibling.checked;
    }));
    const mode=q.locator('#rollDock input[value="normal"]');
    await mode.focus();
    await mode.press("ArrowRight");
    check(`Roll mode remains keyboard selectable at ${width}px`, await q.evaluate(()=>ROLL.mode==="adv"));
    if (width===320) await q.getByRole("tab",{name:"Spells",exact:true}).click();
    const light = q.locator('[data-gbgranted="other"] [data-gbspellref="Light"]');
    check(`Light Bearer is a framed species cantrip at ${width}px`, await light.isVisible()
      && /Species · Aasimar \(Light Bearer\)/.test(await light.locator("..").textContent())
      && await light.evaluate(b=>getComputedStyle(b).display==="inline-flex" && (innerWidth>600 || b.getBoundingClientRect().height>=44)));
    await light.click();
    const reader=q.locator("#characterReference[open]");
    const cast=reader.getByRole("button",{name:"Cast Light (no slot)",exact:true});
    await cast.waitFor();
    const checkGates=await q.evaluate(()=>{
      const c=rosterCur(), before=JSON.stringify(c.gestaltUsed||{});
      const nonAasimar={...c,race:"Dwarf"};
      const denied=gbCast(nonAasimar,"Light","light-bearer","cantrip");
      c.gestaltTurn=GP.newTurn();
      const rage=gbCast({...c,gestaltRage:true},"Light","light-bearer","cantrip");
      return {denied,rage,before};
    });
    check("Light Bearer casting gates are enforced", /can't cast/.test(checkGates.denied)&&/rag/i.test(checkGates.rage), JSON.stringify(checkGates));
    await cast.click();
    await reader.waitFor({state:"hidden"});
    check(`Light casts using its species source and spends no slots at ${width}px`,
      /Cast Light with Light Bearer \(Charisma, no slot\)/.test(await q.locator("#toast").textContent())
      && await q.evaluate(before=>{
        const c=rosterCur();
        return JSON.stringify(c.gestaltUsed||{})===before && c.gestaltTurn.action && !c.gestaltTurn.slot
          && /used your action/.test(gbCast(c,"Light","light-bearer","cantrip"));
      },checkGates.before));
    await q.context().close();
  }

  await save(p, cp);
  await p.click(".ru-brand");
  await p.click('#view-home .ru-feature[href="#roster"]');
  await p.locator('[data-ru-card-action="edit"][data-ru-character="Brann"]').click();
  await p.waitForFunction(()=>CB.on&&CB.editId==="Brann");
  check("Gestalt gallery Edit opens the native Change build for that character",true);
  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Gestalt sheet checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

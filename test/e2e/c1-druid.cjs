/* Focused C1 standard-character Artificer checks, using the built Forge. Run after npm run build.
   Legacy/revised app contract: docs/features/recovered-content.md.
   Revised publisher overview: https://www.dndbeyond.com/posts/2106-whats-new-with-the-artificer-in-eberron-forge-of
   Logical item ownership is checked below. Cross-sheet transfer and holder Concentration are tabletop, not automated here. */
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");

(async () => {
  const root = path.resolve(__dirname, "../../public");
  const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    try {
      const body = await readFile(file);
      if (types[path.extname(file)]) res.setHeader("Content-Type", types[path.extname(file)]);
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport:{width:1440,height:1000} });
    // Keep the real confirmation and save assertions; allow a loaded browser time to act on them.
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, {waitUntil:"domcontentloaded"});
    await page.waitForFunction(() => typeof rosterCur === "function");

    const r = await page.evaluate(() => {
      const mk=(ed,lv,sub)=>pcEnsure(generateCharacter({seed:"DRUID-QA"+ed+sub+lv,ed,cls:"Druid",level:lv,race:"Human",bg:"Sage",subclass:sub}));
      const ws=c=>pcAbilities(c).find(a=>a.name==="Wild Shape");
      const moon14=mk("2014",5,"Circle of the Moon"), land14=mk("2014",5,"Circle of the Land"), moon24=mk("2024",5,"Circle of the Moon");
      const dragon=(ed,sub,lv)=>{const c=mk(ed,lv,sub);c.active={};c.used={};actRun(c,"Starry Form","dragon");return pcFx(c).notes.join(" | ");};
      return {moon14:ws(moon14).when||ws(moon14).act, land14:ws(land14).when||ws(land14).act, moon24:ws(moon24).when||ws(moon24).act,
        dragon14:dragon("2014","Circle of Stars",10), dragon24:dragon("2024","Circle of the Stars",14)};
    });
    assert.match(r.moon14, /Bonus/i);
    assert.match(r.land14, /^Action$/i);
    assert.match(r.moon24, /Bonus/i);
    for (const k of ["dragon14","dragon24"]) { assert.match(r[k], /use 10 on the d20/); assert.match(r[k], /fly 20 ft/); }
    console.log("PASS Druid: Combat Wild Shape bonus action (Moon 2014 only); Dragon keeps its 10 floor at level 10+");

    const f = await page.evaluate(() => {
      const mk=(ed,lv,sub,extra)=>{const c=pcEnsure(generateCharacter({seed:"DRUIDF"+ed+sub+lv,ed,cls:"Druid",level:lv,race:"Human",bg:"Sage",subclass:sub}));c.used={};c.active={};return c;};
      const names=c=>pcAbilities(c).map(a=>a.name);
      const out={};
      const ef=mk("2024",15,"Circle of the Land");ef.choices={...(ef.choices||{}),"Elemental Fury":["Primal Strike"]};
      out.efNames=names(ef);out.efRoll=JSON.stringify(actRun(ef,"Primal Strike","Fire"));
      const land14=mk("2014",10,"Circle of the Land");out.land14=defList(land14).map(x=>x[0]+": "+x[1].join(","));
      const spores=mk("2014",14,"Circle of Spores");out.spores=defList(spores).map(x=>x[0]+": "+x[1].join(","));
      const moon=mk("2014",14,"Circle of the Moon");out.moon=names(moon);
      const many=mk("2014",14,"Circle of the Many");out.many=names(many);out.manyLimit=wildShapeLimit(many);
      const wind=mk("2014",6,"Circle of Wind");out.wind=names(wind);out.windLimit=wildShapeLimit(wind);
      const ash=mk("2014",10,"Circle of Ash");out.ash=names(ash);out.ashRes=pcResources(ash).filter(r=>/^dr/.test(r.key)).map(r=>r.key+":"+r.max);
      const dreams=mk("2014",10,"Circle of Dreams");out.dreams=names(dreams);
      const m10=mk("2014",10,"Circle of the Moon");out.elementals=wildBeasts(m10).filter(m=>m.type==="elemental").map(m=>m.n);
      const w=mk("2014",5,"Circle of the Moon");w.active["Wild Shape"]='["2014","SRD","Brown Bear",null]';out.warn=druidBeastCastWarning(w);
      const d18=mk("2014",18,"Circle of the Land");d18.active["Wild Shape"]="x";out.warn18=druidBeastCastWarning(d18);
      return out;
    });
    assert.ok(f.efNames.includes("Primal Strike")&&f.efNames.includes("Potent Spellcasting")===false, "Primal Strike only when chosen");
    assert.match(f.efRoll, /2d8/);
    assert.ok(f.land14.some(x=>/Condition immunities: .*disease/.test(x)&&/poisoned/.test(x)), "2014 Land Nature's Ward tags");
    assert.ok(f.land14.some(x=>/^Immune: poison/.test(x)));
    assert.ok(f.spores.some(x=>/Condition immunities: .*blinded.*deafened.*frightened.*poisoned/.test(x)), "Fungal Body tags");
    assert.ok(f.moon.includes("Thousand Forms")&&f.moon.includes("Elemental Wild Shape")&&f.moon.includes("Combat Wild Shape: heal"));
    assert.ok(f.many.includes("Multitude of Faces")&&f.many.includes("Resilient Transformation"));
    assert.equal(f.manyLimit.cr, 4);
    assert.equal(f.windLimit.noFly, false);
    assert.ok(f.wind.includes("Comforting Breezes")&&f.wind.includes("Updraft"));
    assert.ok(f.ash.includes("Ash Cloud")&&f.ash.includes("Feed the Earth")&&f.ashRes.some(x=>/drFeedEarth:1/.test(x)));
    assert.ok(f.dreams.includes("Balm of the Summer Court"));
    assert.deepEqual(f.elementals.sort(), ["Air Elemental","Earth Elemental","Fire Elemental","Water Elemental"]);
    assert.match(f.warn, /can't cast spells/);
    assert.equal(f.warn18, "");
    console.log("PASS Druid: Elemental Fury, passive defences, Moon/Many/Wind/Ash/Dreams features, elemental forms, beast-form casting warning");

    const g = await page.evaluate(() => {
      const out={errs:[],ran:0};
      const subs=["Circle of the Moon","Circle of the Many","Circle of Wind","Circle of Dreams","Circle of the Shepherd","Circle of Ash","Circle of Bees","Circle of Crystals","Circle of Sand","Circle of the Green","Circle of the Shapeless","Circle of the Land"];
      for(const ed of ["2014","2024"])for(const sub of subs){
        const c=pcEnsure(generateCharacter({seed:"DRUIDG"+ed+sub,ed,cls:"Druid",level:20,race:"Human",bg:"Sage",subclass:sub}));c.used={};c.active={};
        for(const a of pcAbilities(c)){ if(!actSpec(a)||actSpec(a).dialog)continue; if(a.name==="Wild Shape")continue;
          try{const r=actRun(c,a.name);out.ran++;if(r===undefined||/NaN|undefined/.test(JSON.stringify(r)))out.errs.push(ed+sub+":"+a.name+":"+JSON.stringify(r));c.active={};}catch(e){out.errs.push(ed+sub+":"+a.name+":"+e.message);}}
      }
      out.dups=[];
      for(const ed of ["2014","2024"])for(const sub of subs)for(const lv of [6,14,20]){const c=pcEnsure(generateCharacter({seed:"DRUIDD"+ed+sub+lv,ed,cls:"Druid",level:lv,race:"Human",bg:"Sage",subclass:sub}));
        const n=pcAbilities(c).map(a=>a.name);const d=n.filter((x,i)=>n.indexOf(x)!==i);if(d.length)out.dups.push(ed+sub+lv+":"+d.join(","));
        const k=pcResources(c).map(r=>r.key);const kd=k.filter((x,i)=>k.indexOf(x)!==i);if(kd.length)out.dups.push("res "+ed+sub+lv+":"+kd.join(","));}
      const cr=pcEnsure(generateCharacter({seed:"DRUIDC",ed:"2014",cls:"Druid",level:14,race:"Human",bg:"Sage",subclass:"Circle of Crystals"}));cr.used={};cr.active={};
      out.crBefore=defList(cr).map(x=>x[0]).join();actRun(cr,"Crystalline Form");out.crAfter=JSON.stringify(pcFx(cr).res&&[...pcFx(cr).res]);
      const m=pcEnsure(generateCharacter({seed:"DRUIDH",ed:"2014",cls:"Druid",level:10,race:"Human",bg:"Sage",subclass:"Circle of the Moon"}));m.used={};m.active={};
      const el=wildBeasts(m).find(x=>x.n==="Fire Elemental");
      out.el=actRun(m,"Wild Shape",bsPrintingRef(el,"2014"));out.wildUsed=m.used.wild;out.formHp=m.formHp;
      const slotKey=pcResources(m).find(r=>/^slot\d$/.test(r.key)&&resLeft(m,r)>0);
      out.heal=actRun(m,"Combat Wild Shape: heal",slotKey.key.slice(4));out.formHp2=m.formHp;
      return out;
    });
    assert.deepEqual(g.errs, [], g.errs.join("\n"));
    assert.ok(g.ran>20);
    assert.deepEqual(g.dups, [], "no duplicated ability or resource rows");
    assert.ok(!/Resistant/.test(g.crBefore), "Crystalline Form resistances only while active");
    assert.match(g.crAfter, /radiant/);
    assert.equal(g.wildUsed, 2, "an elemental costs two Wild Shape uses");
    assert.match(g.heal, /regains/);
    console.log("PASS Druid: every new button runs; elemental form spends 2 uses");
    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });

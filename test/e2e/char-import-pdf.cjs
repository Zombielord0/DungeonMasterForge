// Fillable PDF character sheets (run from char-import.cjs)
const fs = require("fs"), path = require("path");
module.exports = async (p, { URL, check, FIX }) => {
  const pdfPath = path.join(FIX, "sheet-wizard.pdf"), b64 = fs.readFileSync(pdfPath).toString("base64");
  await p.goto(URL + "#roster"); await p.waitForTimeout(300);
  await p.evaluate(() => { PCS.roster = []; pcPersist(); renderRosterTab(); });
  const r = await p.evaluate(async b64 => {
    const bytes = Uint8Array.from(atob(b64), ch => ch.charCodeAt(0));
    const F = await pdfFields(bytes.buffer), D = pdfImport(F, "2014"); if (D.error) return { error: D.error };
    const { c, report } = importBuild(D);
    const meteorField = Object.keys(F.fields).find(key => /Melf/.test(F.fields[key]));
    const thirdLevel = meteorField && pdfImport({
      ...F, fields: { ...F.fields, [meteorField]: "Emberglass Cascade" }
    }, "2014").homebrew.find(spell => spell.name === "Emberglass Cascade");
    /* Melf's Minute Meteors has full rules since C5 (2026-12-07); a third-level spell that still has only a summary takes its place for the review check.
       C5 keeps promoting spells, so pick whichever one is left (and keep the check from passing empty-handed) */
    spLoad();
    /* since C5 batch 5 (2026-12-08) no uniquely named summary spell is left, so a stand-in copy of Eberron's Gust summary row takes the place */
    if (!SP.data["2014"].some(s => s.n === "Forge Test Breeze")) { const L = SP.data["2014"], g = L.find(s => s.n === "Gust" && s.src === "erlw"); const x = { ...g, n: "Forge Test Breeze" }; for (const k of ["id", "hay", "hayD", "aliases", "catalogKey"]) delete x[k]; spPrep(x, "2014", L.length); L.push(x); }
    const left = SP.data["2014"].filter(s => s.ref && !s.referenceOnly && spellRulesIncomplete(s)).map(s => s.n).filter(n => SP.data["2014"].filter(s => s.n === n).length === 1)[0];
    const summaryOnly = meteorField && left && (() => { const S = pdfImport({ ...F, fields: { ...F.fields, [meteorField]: left } }, "2014"), b = importBuild(S);
      return { name: left, prep: b.c.prepared.map(s => s.n), dropped: b.report.dropped, notes: b.c.notes, hb: S.homebrew.filter(x => x.kind === "spell" && x.name === left).length }; })();
    return { report, thirdLevel, summaryOnly, homebrew: D.homebrew, c: { name: c.name, cls: c.cls, level: c.level, race: c.race, sub: c.sub, bg: c.bg, align: c.align, scores: c.scores, saves: c.saves, skills: c.skills.filter(s => s.p).map(s => s.s), prepared: c.prepared, hp: c.hp, hpCur: c.hpCur, ac: c.ac, coins: c.coins, inv: c.inv.map(i => [i.n, i.qty]), langs: c.langs, toolsChosen: c.toolsChosen, look: c.look, notes: c.notes, trait: c.trait } };
  }, b64);
  check("a fillable PDF reads without error", !r.error, r.error);
  if (r.error) return;
  const c = r.c;
  check("PDF: class, level, species with its subrace, background and alignment", c.cls === "Wizard" && c.level === 6 && c.race === "Halfling" && c.sub === "Lightfoot Halfling" && c.bg === "Charlatan" && c.align === "Chaotic Good", JSON.stringify([c.cls, c.level, c.race, c.sub, c.bg, c.align]));
  check("PDF: final scores equal the sheet's", JSON.stringify(c.scores) === JSON.stringify({ str: 8, dex: 20, con: 16, int: 18, wis: 13, cha: 15 }), JSON.stringify(c.scores));
  check("PDF: saves and skills from the check boxes", c.saves.includes("int") && c.saves.includes("wis") && ["Arcana", "Deception", "Investigation", "Sleight of Hand"].every(s => c.skills.includes(s)), JSON.stringify([c.saves, c.skills]));
  const prep = c.prepared.map(s => s.n);
  check("PDF: hand-typed spell names match the built-ins", ["Fire Bolt", "Mage Hand", "Detect Magic", "Magic Missile", "Protection from Evil and Good", "Mirror Image", "Haste"].every(n => prep.includes(n)), prep.join(", "));
  check("PDF: a spell named after its wizard matches the free rules' name", prep.includes("Floating Disk") && !r.homebrew.some(x => /Tenser/.test(x.name)), prep.join(", "));
  check("PDF: an imported spell alias saves the canonical printing key",
    c.prepared.find(s => s.n === "Floating Disk")?.catalogKey === JSON.stringify(["srd", "Floating Disk", null, 1]),
    JSON.stringify(c.prepared.find(s => s.n === "Floating Disk")));
  check("PDF: fuzzy matches are listed", r.report.matched.some(t => /Firebolt → Fire Bolt/.test(t)) && r.report.matched.some(t => /Magic Missle → Magic Missile/.test(t)), JSON.stringify(r.report.matched));
  const bs = r.homebrew.find(x => x.kind === "spell" && x.name === "Bone Shard"), mm = r.homebrew.find(x => x.kind === "spell" && /Melf/.test(x.name));
  check("PDF: an unknown spell becomes a name-only homebrew spell at its line's level", bs && bs.l === 2 && bs.desc === "" && prep.includes("Bone Shard"), JSON.stringify(bs));
  check("PDF: a book spell with full rules (Melf's Minute Meteors, C5) is prepared, not homebrew", !mm && prep.includes("Melf's Minute Meteors"), JSON.stringify({ mm, prep }));
  const so = r.summaryOnly || {};
  check("PDF: an incomplete book spell is flagged for review without preparing it or creating homebrew",
    !!so.name && !so.hb && so.prep && !so.prep.includes(so.name) && so.dropped.some(line => line.includes(so.name) && /complete rules required.*saved in notes/i.test(line)) &&
    so.notes.includes("Spell to review: " + so.name) && /\(2014 rules, (?:level \d|cantrip)\)/.test(so.notes),
    JSON.stringify(so));
  check("PDF: a custom spell in the same third-level column retains level 3", r.thirdLevel?.l === 3, JSON.stringify(r.thirdLevel));
  check("PDF: the first line under level 2 is a level 2 spell", c.prepared.find(s => s.n === "Mirror Image").l === 2);
  check("PDF: a missing subclass is pointed out", r.report.differ.some(t => /Wizard subclass/.test(t)), JSON.stringify(r.report.differ));
  check("PDF: the portrait isn't imported, and says so", r.report.dropped.some(t => /Portrait not imported/.test(t)));
  check("PDF: HP and AC agree with the sheet", !r.report.differ.some(t => /HP|Armor class/i.test(t)) && c.hp === 44 && c.ac === 15, JSON.stringify([c.hp, c.ac, r.report.differ]));
  check("PDF: current HP, coins and gear come across", c.hpCur === 40 && c.coins.gp === 120 && c.coins.sp === 7 && c.inv.some(([n, q]) => /^Dagger$/i.test(n) && q === 2) && c.inv.some(([n]) => /Spellbook/i.test(n)), JSON.stringify([c.hpCur, c.coins, c.inv]));
  check("PDF: languages and tools", /Common/.test(c.langs) && /Halfling/.test(c.langs) && /Disguise Kit/.test(c.toolsChosen) && /Forgery Kit/.test(c.toolsChosen), JSON.stringify([c.langs, c.toolsChosen]));
  check("PDF: appearance, story and notes", /23/.test(c.look) && /3' 1/.test(c.look) && /lie about almost everything/.test(c.trait) && /Copper Kettle/.test(c.notes) && /Free healing potion/.test(c.notes), JSON.stringify([c.look, c.notes]));
  // feats from the Features and Traits boxes, magic items from the equipment (owner, 2026-11-27)
  const fm = await p.evaluate(() => {
    const fields = { CharacterName: "Tess", ClassLevel: "Fighter 4", Race: "Human", Background: "Soldier", STR: "16", DEX: "14", CON: "14", INT: "10", WIS: "12", CHA: "8",
      "Features and Traits": "• Alert: can't be surprised\nFeat: War Caster (PHB)\nFighting Style: Archery\nSecond Wind\nDarkvision 60 ft",
      "Feat+Traits": "Rapid Drinker - quaff potions fast\nAction Surge",
      Equipment: "Bag of Holding\nWand of Magic Missiles\nAberrant Agreement\nDagger\nLongsword +1" };
    const D = pdfImport({ fields, pos: {} }, "2014"); if (D.error) return { error: D.error };
    const { c, report } = importBuild(D);
    pcLevelTo(c, 5);
    return { feats: (c.bonusFeats || []).map(b => b.n), sheet: c.feats.map(f => f.f), inv: c.inv.map(i => ({ n: i.n, ref: i.ref || "" })), report, homebrew: D.homebrew.map(x => x.name) };
  });
  check("PDF: feats in Features and Traits are read (built-in and book)", !fm.error && ["Alert", "War Caster", "Rapid Drinker"].every(n => fm.feats.includes(n)), JSON.stringify(fm));
  check("PDF: class features and a fighting style aren't taken for feats", !fm.error && !fm.feats.some(n => /Archery|Second Wind|Action Surge|Darkvision/.test(n)) && fm.feats.length === 3, JSON.stringify(fm.feats));
  check("PDF: the feats stay on the sheet after a level-up", !fm.error && ["Alert", "War Caster", "Rapid Drinker"].every(n => fm.sheet.some(f => f.startsWith("Feat: " + n))), JSON.stringify(fm.sheet));
  // lines that are also feat names: a Halfling's Lucky, Ability Score Improvement, a bare fighting style (code review, 2026-11-27)
  const clash = await p.evaluate(() => {
    const run = (ed, race, text) => { const D = pdfImport({ fields: { CharacterName: "Bo", ClassLevel: "Fighter 4", Race: race, Background: "Soldier", STR: "16", DEX: "14", CON: "14", INT: "10", WIS: "12", CHA: "8", "Features and Traits": text }, pos: {} }, ed); return { feats: (D.opts.bonusFeats || []).map(b => b.n), differ: D.report.differ }; };
    return { a: run("2014", "Lightfoot Halfling", "Lucky\nBrave\nArchery\nDefense"), b: run("2024", "Human", "Ability Score Improvement\nArchery"), c: run("2014", "Lightfoot Halfling", "Feat: Lucky"), d: run("2014", "Human", "Feats\nLucky\nAlert\n\nSecond Wind") };
  });
  check("PDF: a Halfling's Lucky trait and bare fighting styles aren't taken for feats", !clash.a.feats.length && clash.a.differ.some(t => /Lucky/.test(t)), JSON.stringify(clash.a));
  check("PDF: Ability Score Improvement and Archery (2024) aren't taken for feats", !clash.b.feats.length, JSON.stringify(clash.b));
  check("PDF: “Feat: Lucky” or a Feats heading still adds the feat", clash.c.feats.join() === "Lucky" && clash.d.feats.join() === "Lucky,Alert", JSON.stringify([clash.c, clash.d]));
  // QA (2026-11-28): a feature the character already has isn't added again as a feat; "x3" counts
  const qa = await p.evaluate(() => {
    const run = (ed, cl, race, text, gear) => { const D = pdfImport({ fields: { CharacterName: "Q", ClassLevel: cl, Race: race, Background: "Soldier", STR: "16", DEX: "14", CON: "14", INT: "10", WIS: "12", CHA: "8", "Features and Traits": text, Equipment: gear || "" }, pos: {} }, ed); const { c, report } = importBuild(D); return { feats: (c.bonusFeats || []).map(b => b.n), differ: report.differ, inv: c.inv.map(i => [i.n, i.qty, i.ref || ""]) }; };
    return { surv: run("2024", "Fighter (Champion) 18", "Human", "Survivor\nAlert"), skilled: run("2024", "Fighter 1", "Human", "Skilled"), pot: run("2014", "Fighter 1", "Human", "", "Potion of Healing x3\n2x Bag of Holding\nPotion of Healing ×2") };
  });
  check("PDF: a class feature with a feat's name (Survivor) isn't added as a feat", !qa.surv.feats.includes("Survivor") && qa.surv.feats.includes("Alert") && qa.surv.differ.some(t => /Survivor/.test(t)), JSON.stringify(qa.surv));
  /* a 2024 Human's trait is Skillful; their Versatile origin feat isn't picked by the Forge, so "Skilled" on the sheet is that feat */
  check("PDF: Skilled on a 2024 Human (their Versatile feat) is added", qa.skilled.feats.includes("Skilled"), JSON.stringify(qa.skilled));
  const potion = qa.pot.inv.find(i => /Potion of Healing/.test(i[0])), bag = qa.pot.inv.find(i => /Bag of Holding/.test(i[0]));
  check("PDF: a magic item with a count (x3, 2x, ×2) is matched with that count", potion && potion[1] === 5 && potion[2] && bag && bag[1] === 2 && /-m/.test(bag[2]), JSON.stringify(qa.pot.inv));
  check("PDF: feats found are listed in the report", !fm.error && fm.report.matched.some(t => /Feat: Rapid Drinker/.test(t)), JSON.stringify(fm.report && fm.report.matched));
  const mi = n => !fm.error && fm.inv.find(i => i.n === n);
  check("PDF: magic items are matched to the item list with their rules", ["Bag of Holding", "Wand of Magic Missiles", "Aberrant Agreement"].every(n => mi(n) && mi(n).ref && !/-g\d/.test(mi(n).ref)), JSON.stringify(fm.inv));
  check("PDF: plain gear and +1 weapons still work as before", mi("Dagger") && mi("Dagger").ref && mi("Longsword +1") && mi("Longsword +1").ref, JSON.stringify(fm.inv));
  check("PDF: matched feats and items make no homebrew", !fm.error && !fm.homebrew.length, JSON.stringify(fm.homebrew));
  // a PDF without fillable boxes
  const blank = await p.evaluate(async () => {
    const txt = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF";
    const F = await pdfFields(new TextEncoder().encode(txt).buffer); return pdfImport(F, "2014");
  });
  check("a PDF with no fillable boxes is refused with a clear reason", /no fillable fields/.test(blank.error || ""), JSON.stringify(blank));
  // through the window
  await p.click("#impCharBtn"); await p.waitForSelector("#impCharModal.open");
  await p.setInputFiles("#impCharFile", pdfPath);
  await p.waitForFunction(() => /Matched|isn't|can't/.test(document.querySelector("#impCharOut").textContent), null, { timeout: 20000 }).catch(() => { });
  const out = await p.textContent("#impCharOut");
  check("the window reads a PDF", /Pip Underbough/.test(out) && /Wizard 6/.test(out), out.slice(0, 200));
  check("the window says a PDF has names only", /names only/.test(out));
  await p.click("#impCharGo"); await p.waitForTimeout(700);
  check("the PDF character is imported", await p.evaluate(() => PCS.roster.some(c => c.name === "Pip Underbough" && c.cls === "Wizard")));
  await p.evaluate(() => { PCS.roster = []; pcPersist(); });
};

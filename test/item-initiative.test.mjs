import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const root = resolve(fileURLToPath(new URL("../public/", import.meta.url)));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

test("initiative advantage follows active item rules without trusting the 2014 DMG extraction", async () => {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const file = resolve(root, `.${decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname)}`);
    if (file !== root && !file.startsWith(root + "/")) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" }).end(body);
    } catch { res.writeHead(404).end("Not found"); }
  });
  await new Promise(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => typeof pcEnsure === "function" && typeof rollState === "function");
    const result = await page.evaluate(() => {
      const make = ed => pcEnsure(generateCharacter({ seed: "ITEM-INIT", ed, cls: "Fighter", bg: "Soldier", level: 1 }));
      const prepare = c => { PCS.roster = [c]; RC.id = c.id; pcInvUpgrade(c); itLoad(); };
      const active = make("2024"); prepare(active);
      const warning = IT.data["2024"].find(x => x.n === "Weapon of Warning");
      const saved = { id: "warning", ref: warning.id, n: warning.n, qty: 1, eq: true, attuned: true };
      active.inv.push(saved);
      const equippedAndAttuned = rollState(active, "init", "dex").adv.some(x => x.includes("Weapon of Warning"));
      saved.eq = false;
      const unequipped = !rollState(active, "init", "dex").adv.some(x => x.includes("Weapon of Warning"));
      saved.eq = true; saved.attuned = false;
      const unattuned = !rollState(active, "init", "dex").adv.some(x => x.includes("Weapon of Warning"));

      const rod = IT.data["2024"].find(x => x.n === "Rod of Alertness");
      active.inv.push({ id: "alertness", ref: rod.id, n: rod.n, qty: 1, eq: true, attuned: true });
      const combinedWording = rollState(active, "init", "dex").adv.some(x => x.includes("Rod of Alertness"));
      const rodPerception = rollState(active, "check", "wis", { skill: "Perception" }).adv.some(x => x.includes("Rod of Alertness"));
      const ioun = IT.data["2024"].find(x => x.n === "Ioun Stone");
      const stone = { id: "ioun", ref: ioun.id, n: "Ioun Stone", qty: 1, eq: true, attuned: true };
      active.inv.push(stone);
      const unselectedVariantIgnored = !rollState(active, "init", "dex").adv.some(x => x.startsWith("Ioun Stone")) &&
        !rollState(active, "check", "wis", { skill: "Perception" }).adv.some(x => x.startsWith("Ioun Stone"));
      stone.n = "Ioun Stone of Awareness";
      const selectedVariantApplied = rollState(active, "init", "dex").adv.some(x => x.includes("Ioun Stone of Awareness"));
      const selectedVariantPerception = rollState(active, "check", "wis", { skill: "Perception" }).adv.some(x => x.includes("Ioun Stone of Awareness"));
      const boots = IT.data["2024"].find(x => x.n === "Boots of Elvenkind");
      const bootCopy = { id: "elven-boots", ref: boots.id, n: boots.n, qty: 1, eq: true };
      active.inv.push(bootCopy);
      const passiveStealth = rollState(active, "check", "dex", { skill: "Stealth" }).adv.some(x => x.includes("Boots of Elvenkind"));
      bootCopy.eq = false;
      const stealthRemoved = !rollState(active, "check", "dex", { skill: "Stealth" }).adv.some(x => x.includes("Boots of Elvenkind"));
      const eyes = IT.data["2024"].find(x => x.n === "Eyes of the Eagle");
      active.inv.push({ id: "eagle-eyes", ref: eyes.id, n: eyes.n, qty: 1, eq: true });
      const conditionalSightNotAssumed = !rollState(active, "check", "wis", { skill: "Perception" }).adv.some(x => x.includes("Eyes of the Eagle"));
      const mantle = IT.data["2024"].find(x => x.n === "Mantle of Spell Resistance");
      const mantleCopy = { id: "spell-mantle", ref: mantle.id, n: mantle.n, qty: 1, eq: true, attuned: true };
      active.inv.push(mantleCopy);
      const spellSaveAdvantage = rollState(active, "save", "wis", { spellSave: true }).adv.some(x => x.includes("Mantle of Spell Resistance"));
      const spellContextRequired = !rollState(active, "save", "wis").adv.some(x => x.includes("Mantle of Spell Resistance"));
      mantleCopy.attuned = false;
      const attunementRequired = !rollState(active, "save", "wis", { spellSave: true }).adv.some(x => x.includes("Mantle of Spell Resistance"));
      const belt = IT.data["2024"].find(x => x.n === "Belt of Dwarvenkind");
      active.inv.push({ id: "dwarven-belt", ref: belt.id, n: belt.n, qty: 1, eq: true, attuned: true });
      const conditionalTargetNotAssumed = !rollState(active, "check", "cha", { skill: "Persuasion" }).adv.some(x => x.includes("Belt of Dwarvenkind"));
      const acrobatStaff = IT.data["2024"].find(x => x.n === "Quarterstaff of the Acrobat");
      const acrobatCopy = { id: "acrobat-staff", ref: acrobatStaff.id, n: acrobatStaff.n, qty: 1, eq: true, attuned: true };
      active.inv.push(acrobatCopy);
      const formScopedSkillNotAssumed = !rollState(active, "check", "dex", { skill: "Acrobatics" }).adv.some(x => x.includes("Quarterstaff of the Acrobat"));
      const acrobatRulesRemainVisible = inventoryActiveRuleText(acrobatCopy, acrobatStaff, "2024").includes("forms grant Advantage on Dexterity (Acrobatics) checks");

      const legacy = make("2014"); prepare(legacy);
      const legacyWarning = IT.data["2014"].find(x => x.n === "Weapon of Warning");
      legacy.inv.push({ id: "legacy-warning", ref: legacyWarning.id, n: legacyWarning.n, qty: 1, eq: true, attuned: true });
      const uncertifiedLegacyBookTextIgnored = !rollState(legacy, "init", "dex").adv.some(x => x.includes("Weapon of Warning"));
      /* Mantle of Spell Resistance is SRD 5.1-certified since the 2026-12-08 item QA; the Scarab's rules still cite the DMG */
      const legacyScarab = IT.data["2014"].find(x => x.n === "Scarab of Protection");
      legacy.inv.push({ id: "legacy-scarab", ref: legacyScarab.id, n: legacyScarab.n, qty: 1, eq: true, attuned: true });
      const uncertifiedLegacySpellSaveIgnored = !rollState(legacy, "save", "wis", { spellSave: true }).adv.some(x => x.includes("Scarab of Protection"));
      legacy.inv.push({ id: "homebrew-warning", n: "Homebrew Warning", qty: 1, eq: true,
        itemRules: { kind: "custom", n: "Homebrew Warning", d: "You have Advantage on your Initiative rolls." } });
      const explicitHomebrewWorks = rollState(legacy, "init", "dex").adv.some(x => x.includes("Homebrew Warning"));
      const customBoots = { id: "homebrew-boots", n: "Homebrew Boots", qty: 1, eq: true,
        itemRules: { kind: "custom", n: "Homebrew Boots", d: "You have advantage on Dexterity (Stealth) checks." } };
      legacy.inv.push(customBoots);
      const explicitHomebrewSkillWorks = rollState(legacy, "check", "dex", { skill: "Stealth" }).adv.some(x => x.includes("Homebrew Boots"));
      customBoots.eq = false;
      const customSkillRemoved = !rollState(legacy, "check", "dex", { skill: "Stealth" }).adv.some(x => x.includes("Homebrew Boots"));
      legacy.inv.push({ id: "homebrew-mantle", n: "Homebrew Mantle", qty: 1, eq: true,
        itemRules: { kind: "custom", n: "Homebrew Mantle", d: "You have advantage on saving throws against spells." } });
      const homebrewSpellSaveWorks = rollState(legacy, "save", "wis", { spellSave: true }).adv.some(x => x.includes("Homebrew Mantle"));
      const periapt = IT.data["2024"].find(x => x.n === "Periapt of Proof against Poison");
      const periaptCopy = { id: "poison-periapt", ref: periapt.id, n: periapt.n, qty: 1, eq: true, attuned: true };
      active.inv.push(periaptCopy);
      const passiveImmunities = itemDamageImmunities(active).includes("poison") && itemConditionImmunities(active).includes("poisoned") &&
        pcTypedDamageDefenses(active, "poison")?.immune === true && defList(active).find(x => x[0] === "Immune")?.[1].includes("poison") &&
        defList(active).find(x => x[0] === "Condition immunities")?.[1].includes("poisoned");
      const elementalRing = IT.data["2024"].find(x => x.n === "Ring of Elemental Command");
      const ringCopy = { id: "elemental-ring", ref: elementalRing.id, n: elementalRing.n, qty: 1, eq: true, attuned: true };
      active.inv.push(ringCopy);
      const unselectedPlaneIgnored = !itemDamageImmunities(active).includes("fire") &&
        !itemResistanceTypes(active).some(x => ["acid", "lightning"].includes(x));
      ringCopy.n = "Ring of Elemental Command (Fire)";
      const selectedFirePlaneApplied = itemDamageImmunities(active).includes("fire") &&
        defList(active).find(x => x[0] === "Immune")?.[1].includes("fire");
      const fireHasNoOtherPlaneResistance = !itemResistanceTypes(active).some(x => ["acid", "lightning"].includes(x));
      const selectedFireSectionOnly = /Fire:/i.test(inventoryActiveRuleText(ringCopy, inventoryCatalogItem(ringCopy, "2024"), "2024")) &&
        !/Water:|Earth:|Air:/i.test(inventoryActiveRuleText(ringCopy, inventoryCatalogItem(ringCopy, "2024"), "2024"));
      ringCopy.n = "Ring of Elemental Command (Air)";
      const airPlaneResistance = itemResistanceTypes(active).includes("lightning") &&
        pcTypedDamageDefenses(active, "lightning")?.resistant === true &&
        defList(active).find(x => x[0] === "Resistant")?.[1].includes("lightning") && !itemDamageImmunities(active).includes("fire");
      ringCopy.n = "Ring of Elemental Command (Earth)";
      const earthPlaneResistance = itemResistanceTypes(active).includes("acid") &&
        pcTypedDamageDefenses(active, "acid")?.resistant === true && !itemDamageImmunities(active).includes("fire");
      ringCopy.n = "Ring of Elemental Command (Water)";
      const mismatchedPlaneIgnored = !itemDamageImmunities(active).includes("fire") &&
        !itemResistanceTypes(active).some(x => ["acid", "lightning"].includes(x));
      active.inv.pop();
      const conditionEncounter = { enemies: [] }, pcActor = { t: "pc", id: active.id, pc: active, name: active.name };
      const poisonedConditionBlocked = fightAddCond({}, conditionEncounter, pcActor, { k: "poisoned", ends: "removed" }) === null && !conditionEncounter.pcConds;
      periaptCopy.eq = false;
      const unequipRemovesImmunities = !itemDamageImmunities(active).includes("poison") && !itemConditionImmunities(active).includes("poisoned");
      periaptCopy.eq = true; periaptCopy.attuned = false;
      const attunementRemovesImmunities = !itemDamageImmunities(active).includes("poison") && !itemConditionImmunities(active).includes("poisoned");
      const legacyPeriapt = IT.data["2014"].find(x => x.n === "Periapt of Proof against Poison");
      legacy.inv.push({ id: "legacy-periapt", ref: legacyPeriapt.id, n: legacyPeriapt.n, qty: 1, eq: true, attuned: true });
      const uncertifiedLegacyImmunityIgnored = !itemDamageImmunities(legacy).includes("poison") && !itemConditionImmunities(legacy).includes("poisoned");
      legacy.inv.push({ id: "homebrew-periapt", n: "Homebrew Periapt", qty: 1, eq: true,
        itemRules: { kind: "custom", n: "Homebrew Periapt", d: "You have immunity to the Poisoned condition and Poison damage." } });
      const explicitHomebrewImmunityWorks = itemDamageImmunities(legacy).includes("poison") && itemConditionImmunities(legacy).includes("poisoned");
      const vulnItem = { id: "homebrew-vulnerability", n: "Homebrew Hex", qty: 1, eq: true,
        itemRules: { kind: "custom", n: "Homebrew Hex", d: "While you wear this item, you have vulnerability to fire damage." } };
      legacy.inv.push(vulnItem);
      const homebrewVulnerabilityWorks = itemDamageVulnerabilities(legacy).includes("fire") &&
        pcTypedDamageDefenses(legacy, "fire")?.vulnerable === true &&
        defList(legacy).find(x => x[0] === "Vulnerable")?.[1].includes("fire");
      vulnItem.eq = false;
      const vulnerabilityRemovedOnUnequip = !itemDamageVulnerabilities(legacy).includes("fire") &&
        pcTypedDamageDefenses(legacy, "fire")?.vulnerable !== true;
      const armorOfVulnerability = IT.data["2024"].find(x => x.n === "Armor of Vulnerability");
      const choiceDependentVulnerabilityIgnored = armorOfVulnerability && !itemDamageVulnerabilities({
        ...active, inv: [{ id: "armor-vuln", ref: armorOfVulnerability.id, n: armorOfVulnerability.n, qty: 1, eq: true, attuned: true }]
      }).length;
      const objectVulnerabilityIgnored = !itemDamageVulnerabilities({
        ...legacy, inv: [{ id: "mirror", n: "Mirror", qty: 1, eq: true,
          itemRules: { kind: "custom", n: "Mirror", d: "The object has vulnerability to fire damage." } }]
      }).length;
      const invulnerableArmor = IT.data["2024"].find(x => x.n === "Armor of Invulnerability");
      const armorWearer = make("2024"); prepare(armorWearer);
      const armorCopy = { id: "invulnerable-armor", ref: invulnerableArmor.id, n: invulnerableArmor.n, qty: 1, eq: true, attuned: true };
      armorWearer.inv.push(armorCopy);
      const multiTypeResistanceWorks = ["bludgeoning", "piercing", "slashing"].every(type =>
        itemResistanceTypes(armorWearer).includes(type) && pcTypedDamageDefenses(armorWearer, type)?.resistant === true) &&
        defList(armorWearer).find(x => x[0] === "Resistant")?.[1].includes("slashing");
      const activatedImmunityRemainsManual = !itemDamageImmunities(armorWearer).some(type => ["bludgeoning", "piercing", "slashing"].includes(type));
      armorCopy.eq = false;
      const multiTypeResistanceRemovedOnUnequip = !["bludgeoning", "piercing", "slashing"].some(type => itemResistanceTypes(armorWearer).includes(type));
      armorCopy.eq = true; armorCopy.attuned = false;
      const multiTypeResistanceRequiresAttunement = !["bludgeoning", "piercing", "slashing"].some(type => itemResistanceTypes(armorWearer).includes(type));
      const conditionalMulti = { ...legacy, inv: [{ id: "conditional-multi", n: "Conditional Wrap", qty: 1, eq: true,
        itemRules: { kind: "custom", n: "Conditional Wrap", d: "While the wrap is submerged, you have resistance to bludgeoning, piercing, and slashing damage." } }] };
      const conditionalMultiResistanceTypes = itemResistanceTypes(conditionalMulti);
      const conditionalMultiTypeResistanceIgnored = !conditionalMultiResistanceTypes.length;
      const temporaryMultiTypeResistanceIgnored = !itemResistanceTypes({ ...legacy, inv: [{ id: "temporary-multi", n: "Temporary Wrap", qty: 1, eq: true,
        itemRules: { kind: "custom", n: "Temporary Wrap", d: "You have resistance to bludgeoning, piercing, and slashing damage until the start of your next turn." } }] }).length;
      const legacyFireRing = IT.data["2014"].find(x => x.n === "Ring of Fire Resistance");
      const legacySingleTypeSourceIgnored = !itemResistanceTypes({ ...legacy, inv: [{ id: "legacy-fire-ring", ref: legacyFireRing.id, n: legacyFireRing.n, qty: 1, eq: true }] }).includes("fire");
      const legacySrdResistancesWork = [
        ["Boots of the Winterlands", "cold", 212], ["Brooch of Shielding", "force", 212],
        ["Cloak of Arachnida", "poison", 214], ["Ring of Warmth", "cold", 238],
        ["Staff of Fire", "fire", 243], ["Staff of Frost", "cold", 243],
      ].every(([name, damageType, page]) => {
        const item = IT.data["2014"].find(x => x.n === name);
        return item?.rulesSource === "SRD 5.1" && item.rulesSourcePage === page && itemResistanceTypes({ ...legacy, inv: [{ id: `srd-${name}`, ref: item.id, n: item.n, qty: 1, eq: true, attuned: true }] }).includes(damageType);
      });
      const legacySrdFrostBrandWorks = (() => {
        const item = IT.data["2014"].find(x => x.n === "Frost Brand");
        return item?.rulesSource === "SRD 5.1" && item.rulesSourcePage === 223 &&
          itemResistanceTypes({ ...legacy, inv: [{ id: "srd-frost-brand", ref: item.id, n: item.n, qty: 1, eq: true, attuned: true }] }).includes("fire");
      })();
      const legacySrdDragonScaleMailWorks = [
        ["Black", "acid"], ["Blue", "lightning"], ["Brass", "fire"], ["Bronze", "lightning"], ["Copper", "acid"],
        ["Gold", "fire"], ["Green", "poison"], ["Red", "fire"], ["Silver", "cold"], ["White", "cold"],
      ].every(([dragon, damageType]) => {
        const item = IT.data["2014"].find(x => x.n === `${dragon} Dragon Scale Mail`);
        return item?.rulesSource === "SRD 5.1" && item.rulesSourcePage === 219 &&
          itemResistanceTypes({ ...legacy, inv: [{ id: `srd-${dragon}-scale-mail`, ref: item.id, n: item.n, qty: 1, eq: true, attuned: true }] }).includes(damageType);
      });
      const homebrewSingleTypeResistanceWorks = itemResistanceTypes({ ...legacy, inv: [{ id: "homebrew-fire-ring", n: "Homebrew Fire Ring", qty: 1, eq: true,
        itemRules: { kind: "custom", n: "Homebrew Fire Ring", d: "You have resistance to fire damage while wearing this amethyst ring." } }] }).includes("fire");
      const conditionalSingleTypeResistanceIgnored = !itemResistanceTypes({ ...legacy, inv: [{ id: "conditional-fire-ring", n: "Conditional Fire Ring", qty: 1, eq: true,
        itemRules: { kind: "custom", n: "Conditional Fire Ring", d: "While the ring is submerged, you have resistance to fire damage." } }] }).length;
      const temporarySingleTypeResistanceIgnored = !itemResistanceTypes({ ...legacy, inv: [{ id: "temporary-fire-ring", n: "Temporary Fire Ring", qty: 1, eq: true,
        itemRules: { kind: "custom", n: "Temporary Fire Ring", d: "You have resistance to fire damage until the start of your next turn." } }] }).length;
      const uncertifiedDmgArmor = IT.data["2024"].find(x => x.n === "Armor of Fire Resistance");
      const uncertified2024BookRulesIgnored = !inventoryActiveRuleText({ id: "dmg-fire-armor", ref: uncertifiedDmgArmor.id, n: uncertifiedDmgArmor.n, qty: 1, eq: true, attuned: true }, uncertifiedDmgArmor, "2024") &&
        !itemResistanceTypes({ ...active, inv: [{ id: "dmg-fire-armor", ref: uncertifiedDmgArmor.id, n: uncertifiedDmgArmor.n, qty: 1, eq: true, attuned: true }] }).includes("fire");
      return { equippedAndAttuned, unequipped, unattuned, combinedWording, rodPerception, unselectedVariantIgnored,
        selectedVariantApplied, selectedVariantPerception, passiveStealth, stealthRemoved, conditionalSightNotAssumed,
        spellSaveAdvantage, spellContextRequired, attunementRequired, conditionalTargetNotAssumed, formScopedSkillNotAssumed, acrobatRulesRemainVisible,
        uncertifiedLegacyBookTextIgnored, uncertifiedLegacySpellSaveIgnored, explicitHomebrewWorks,
        explicitHomebrewSkillWorks, customSkillRemoved, homebrewSpellSaveWorks, passiveImmunities,
        unequipRemovesImmunities, attunementRemovesImmunities, uncertifiedLegacyImmunityIgnored, explicitHomebrewImmunityWorks,
        poisonedConditionBlocked, unselectedPlaneIgnored, selectedFirePlaneApplied, mismatchedPlaneIgnored, selectedFireSectionOnly,
        fireHasNoOtherPlaneResistance, airPlaneResistance, earthPlaneResistance, homebrewVulnerabilityWorks,
        vulnerabilityRemovedOnUnequip, choiceDependentVulnerabilityIgnored, objectVulnerabilityIgnored,
        multiTypeResistanceWorks, activatedImmunityRemainsManual, multiTypeResistanceRemovedOnUnequip,
        multiTypeResistanceRequiresAttunement, conditionalMultiTypeResistanceIgnored, temporaryMultiTypeResistanceIgnored,
        legacySingleTypeSourceIgnored, legacySrdResistancesWork, legacySrdFrostBrandWorks, legacySrdDragonScaleMailWorks, homebrewSingleTypeResistanceWorks, conditionalSingleTypeResistanceIgnored, temporarySingleTypeResistanceIgnored,
        uncertified2024BookRulesIgnored };
    });
    assert.deepEqual(result, {
      equippedAndAttuned: true,
      unequipped: true,
      unattuned: true,
      combinedWording: true,
      rodPerception: true,
      unselectedVariantIgnored: true,
      selectedVariantApplied: true,
      selectedVariantPerception: true,
      passiveStealth: true,
      stealthRemoved: true,
      conditionalSightNotAssumed: true,
      spellSaveAdvantage: true,
      spellContextRequired: true,
      attunementRequired: true,
      conditionalTargetNotAssumed: true,
      formScopedSkillNotAssumed: true,
      acrobatRulesRemainVisible: true,
      uncertifiedLegacyBookTextIgnored: true,
      uncertifiedLegacySpellSaveIgnored: true,
      explicitHomebrewWorks: true,
      explicitHomebrewSkillWorks: true,
      customSkillRemoved: true,
      homebrewSpellSaveWorks: true,
      passiveImmunities: true,
      unequipRemovesImmunities: true,
      attunementRemovesImmunities: true,
      uncertifiedLegacyImmunityIgnored: true,
      explicitHomebrewImmunityWorks: true,
      poisonedConditionBlocked: true,
      unselectedPlaneIgnored: true,
      selectedFirePlaneApplied: true,
      mismatchedPlaneIgnored: true,
      selectedFireSectionOnly: true,
      fireHasNoOtherPlaneResistance: true,
      airPlaneResistance: true,
      earthPlaneResistance: true,
      homebrewVulnerabilityWorks: true,
      vulnerabilityRemovedOnUnequip: true,
      choiceDependentVulnerabilityIgnored: true,
      objectVulnerabilityIgnored: true,
      multiTypeResistanceWorks: true,
      activatedImmunityRemainsManual: true,
      multiTypeResistanceRemovedOnUnequip: true,
      multiTypeResistanceRequiresAttunement: true,
      conditionalMultiTypeResistanceIgnored: true,
      temporaryMultiTypeResistanceIgnored: true,
      legacySingleTypeSourceIgnored: true,
      legacySrdResistancesWork: true,
      legacySrdFrostBrandWorks: true,
      legacySrdDragonScaleMailWorks: true,
      homebrewSingleTypeResistanceWorks: true,
      conditionalSingleTypeResistanceIgnored: true,
      temporarySingleTypeResistanceIgnored: true,
      uncertified2024BookRulesIgnored: true,
    });
  } finally {
    await browser.close();
    await new Promise(resolveClose => server.close(resolveClose));
  }
});

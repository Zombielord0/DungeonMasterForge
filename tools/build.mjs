// Builds the app's page from src/ into public/:  npm run build:app   (npm run build does this and bundles the portal too)
//
//   src/index.html     the page: header, tabs and windows      -> public/index.html
//   src/app.css        the styling                              -> public/assets/app.<fingerprint>.css
//   src/app/*.js       the app's code, joined in file order     -> public/assets/app.<fingerprint>.js
//   src/map-preview.mjs  imported when the 3D dialog opens      -> public/assets/map-preview.<fingerprint>.js
//   data/*.json        built-in spells, monsters and items      -> public/assets/<name>.<fingerprint>.js
//                      (extra-*.json: the open-licensed extra books, joined to the lists by dmData in src/app/01-core.js)
//   data/extra-books.json  the extra books' credits             -> public/credits.html (the Open Game License asks for it)
//   src/backdrop/corridor-<name>.webp  the background pictures  -> public/assets/backdrop-<name>.<fingerprint>.webp,
//   src/backdrop/room-<name>.webp      each tab's room         -> public/assets/backdrop-room-<name>.<fingerprint>.webp,
//                      named in the styling as /assets/backdrop-<name>.webp (left out of the offline install list, so a
//                      phone only downloads the picture it shows; the service worker keeps it once it's been seen)
//   src/sw.js          the offline helper (service worker)      -> public/sw.js, with the list of files above
//
// Why: the page is always fetched fresh so updates show at once, but the code and the rules data are large and change far
// less often. With a fingerprint (a short code made from the contents) in each file name, browsers keep those files for a
// year and only download one again when it really changed. public/index.html, public/sw.js and public/assets/ are build
// output (not in git); edit the files in src/ and data/.
//
// The joined code is checked for syntax errors before anything is written, so a typo can't blank the page.
// The app/*.js files are plain scripts that share one global scope, as when they were one <script>: functions and
// top-level consts in one file can be used from any other. Order matters only for code that runs at start-up.
import { integrateArchiveItems, mergeArchiveItemBooks } from "./archive-items.mjs";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync, unlinkSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { buildSync, transformSync } from "esbuild";
import { joinSummaries, joinSrdItems } from "./ref-summaries.mjs";
import { joinStandIns, standInPool } from "./ref-standins.mjs";
import { joinMonsterNotes } from "./ref-monster-notes.mjs";
import { appendExactSpellReferences, appendReferenceSpells, validateRecoveryManifest, applyRecoveredContent, validateRecoveredBackgroundDependencies, applyRecoveredCoreItems, applyRecoveredCoreSpells, applyRecoveredCoreMonsters, validateRecoveredCatalogDependencies } from "./recovered-content.mjs";
import { validateSrdSpellLinks, fillSrdSpellReferences, joinSrdSpellReferences, correctLegacySpellMetadata } from "./ref-srd-spells.mjs";
import { recoveryCoverage } from "./recovery-coverage.mjs";
import { describeSrdBeasts } from "./srd-beast-descriptions.mjs";
import { describeSrdFiendsAndUndead } from "./srd-fiend-undead-descriptions.mjs";
import { describeSrdWorldCreatures } from "./srd-world-descriptions.mjs";
import { describeSrdHumanoids } from "./srd-humanoid-descriptions.mjs";
import { describeSrdFeyGiantDragonMonstrosities } from "./srd-fey-giant-dragon-descriptions.mjs";
import { describeBookMonsters } from "./book-monster-descriptions.mjs";
import { enrichSrdMonsters } from "./srd-monster-descriptions.mjs";
import { restoreRevisedSrdAttacks } from "./srd-attack-recovery.mjs";
import { restoreRevisedSrdBossRules } from "./srd-boss-rule-recovery.mjs";
import { restoreRevisedSrdCastingQualifiers } from "./srd-spellcasting-qualifiers.mjs";
import { restoreRevisedSrdResourceHeadings } from "./srd-resource-headings.mjs";
import { addRevisedSrdMonsterGear } from "./srd-monster-gear.mjs";
import {anchorRevisedSrdMonsterNumericTables} from "./srd-revised-monster-numeric-anchors.mjs";
import { anchorLegacySrdMonsters } from "./srd-legacy-monster-anchors.mjs";
import {applySupplementalMonsterErrata} from "./supplemental-monster-errata.mjs";
import { describeSupplementalMonsters, addBlackFlagPrintedStats } from "./supplemental-monster-descriptions.mjs";
import { monsterContentAudit } from "./monster-content-audit.mjs";
import { annotateMonsterContent } from "./monster-content-metadata.mjs";
import { spellContentAudit } from "./spell-content-audit.mjs";
import { itemContentAudit } from "./item-content-audit.mjs";
import {recoverOpenSubclasses} from "./ref-open-subclasses.mjs";
import { joinOptionPages, joinSpellPages, joinCorePages } from "./extra-pages.mjs";
import { appendSupplementalOptionReferences, registerSupplementalOptionBooks } from "./supplemental-option-references.mjs";
import { appendSupplementalSpellBatch } from "./supplemental-spell-batch.mjs";
import { appendSupplementalMonsterBatch, readSupplementalMonsterBatch } from "./supplemental-monster-batch.mjs";
import {verifyLegacyItemArchive,correctLegacyItemMetadata,addLegacySrdShields,verifyAndAnnotateLegacyItemLinks} from "./ref-srd-items.mjs";
import {addSrdWandChargeContracts,addSrdWandFearChargeContracts,addSrdAccessoryChargeContracts,addSrdLuckBladeChargeContracts,addSrdStaffRodChargeContracts,addSrdWearableChargeContracts,addSrdSimpleChargeContracts,addSrdBindingWandContracts,addSrdFiniteChargeContracts,addSrdCubicGateChargeContracts,addSrdCubeForceChargeContracts,addSrdScarabProtectionChargeContracts,addSrdRingOfShootingStarsChargeContracts,addSrdGemOfBrightnessChargeContracts,addSrdTrackedPoolContracts} from "./ref-srd-item-charges.mjs";
import {buildRevisedGlossary} from "./ref-srd-2024-glossary.mjs";
import { buildLegacyConditions, buildLegacyRules, conditionRules } from "./srd-conditions.mjs";
import {correctRevisedItemVariants} from "./ref-srd-2024-item-variants.mjs";
import {correctRevisedItemTables} from "./ref-srd-2024-item-tables.mjs";
import {correctRevisedItemFamilies} from "./ref-srd-2024-item-families.mjs";
import {correctRevisedItemEquipment} from "./ref-srd-2024-item-equipment.mjs";

if (process.env.DMFORGE_BUILT === "1") process.exit(0); // npm run test:all builds once, then skips this in each check

const root = new URL("../", import.meta.url);
const at = p => new URL(p, root);
const read = p => readFileSync(at(p), "utf8");
const fp = text => createHash("sha256").update(text).digest("hex").slice(0, 10);
const quiet = process.argv.includes("--quiet");

// 1. the code: join src/app/*.js in order and check it parses
const parts = readdirSync(at("src/app/")).filter(f => f.endsWith(".js")).sort();
const progression = "src/character-progression.mjs";
const progressionScript = transformSync(read(progression), {
  format: "iife", globalName: "CharacterProgression", sourcefile: progression, target: "es2020",
}).code;
/* the conditions' full rules for both rule sets, for the character sheet (C5, 2026-12-08); also in the Compendium below */
const legacyConditions = buildLegacyConditions(JSON.parse(read("data/srd-5.1-conditions.json")));
const legacyRules = buildLegacyRules(JSON.parse(read("data/srd-5.1-rules.json")), legacyConditions);
const revisedGlossary = buildRevisedGlossary(JSON.parse(read("data/srd-2024-glossary.json")));
const conditionScript = `const SRD_CONDITION_RULES = ${JSON.stringify(conditionRules(legacyConditions, revisedGlossary)).replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029")};`;
const portraitDefaultFiles = readdirSync(at("src/theme/")).filter(f => /^portrait-[a-z0-9-]+-(?:male|female)\.webp$/.test(f)).sort();
const portraitDefaultIds = portraitDefaultFiles.map(f => f.slice("portrait-".length, -".webp".length));
for (const id of portraitDefaultIds) {
  const peer = id.endsWith("-female") ? id.replace(/-female$/, "-male") : id.replace(/-male$/, "-female");
  if (!portraitDefaultIds.includes(peer)) throw Error("Default portrait missing its pair: " + id);
}
const portraitDefaults = `const RU_DEFAULT_PORTRAITS = new Set(${JSON.stringify(portraitDefaultIds)});`;
let code = '"use strict";\n' + progressionScript + "\n" + conditionScript + "\n" + portraitDefaults, where = [];
/* The bell's older entries (2026-12-21). src/app/18-news.js holds every What's new entry, about 270 KB of text that only
   matters when someone opens the bell. The newest NEWS_RECENT stay in the app's code (the bell's count of new updates
   needs them at start-up); the rest go to /assets/news-archive.<fingerprint>.js, which the bell loads on first opening.
   The source's line count is kept, so a syntax error elsewhere in that file is still reported on the right line. */
const NEWS_RECENT = 30;
let newsArchive = [];
function splitNews(text) {
  const open = "const NEWS = [\n", from = text.indexOf(open), to = text.indexOf("\n];", from);
  if (from < 0 || to < 0) throw new Error("src/app/18-news.js: couldn't find the NEWS list (const NEWS = [ … ];)");
  const body = text.slice(from + open.length, to);
  let all;
  try { all = vm.runInNewContext("[" + body + "\n]"); } catch (e) { return text; /* the syntax check below names the file and line */ }
  const ids = new Set();
  for (const x of all) {
    const ok = x && typeof x.id === "string" && typeof x.date === "string" && typeof x.title === "string" && Array.isArray(x.items) && x.items.every(i => typeof i === "string") && (x.go === undefined || typeof x.go === "string");
    if (!ok) throw new Error(`src/app/18-news.js: a What's new entry needs id, date, title and items as plain text (near "${x && x.id}")`);
    const extra = Object.keys(x).filter(k => !["id", "date", "title", "items", "go"].includes(k));
    if (extra.length) throw new Error(`src/app/18-news.js: entry "${x.id}" has a field the build doesn't know: ${extra.join(", ")}`);
    if (ids.has(x.id)) throw new Error(`src/app/18-news.js: two What's new entries share the id "${x.id}"`);
    ids.add(x.id);
  }
  newsArchive = all.slice(NEWS_RECENT);
  const safe = t => t.replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029").replaceAll("<", "\\u003c");
  const recent = all.slice(0, NEWS_RECENT).map(x => "  " + safe(JSON.stringify(x)) + ",").join("\n");
  const pad = "\n".repeat(Math.max(0, body.split("\n").length - recent.split("\n").length));
  return text.slice(0, from + open.length) + recent + pad + text.slice(to);
}
for (const f of parts) {
  const text = f === "18-news.js" ? splitNews(read(`src/app/${f}`)) : read(`src/app/${f}`), start = code.split("\n").length;
  where.push([start, f]);
  code += `\n/*! ======== src/app/${f} ======== */\n` + text;
}
try { new vm.Script(code, { filename: "app.js" }); } catch (e) {
  const line = +((e.stack || "").match(/app\.js:(\d+)/) || [])[1];
  const [start, f] = where.filter(([s]) => s <= line).pop() || [0, "?"];
  console.error(`\nThe app's code has a syntax error, so nothing was built:\n  ${e.message}\n  in src/app/${f}, near line ${line - start - 1}\n`);
  process.exit(1);
}

// 2. the files with fingerprints
const out = {}; // source name in src/index.html -> built name
function emit(name, ext, text) { // text: a string, or a Buffer for pictures
  const file = `${name}.${fp(text)}.${ext}`;
  out[`/assets/${name}.${ext}`] = `/assets/${file}`;
  for (const f of readdirSync(at("public/assets/"))) if (f.startsWith(name + ".") && f.endsWith("." + ext) && f !== file) unlinkSync(at(`public/assets/${f}`));
  writeFileSync(at(`public/assets/${file}`), text);
  if (!quiet) console.log(`public/assets/${file}  ${(Buffer.byteLength(text) / 1024).toFixed(0)} KB`);
}
function emitCatalog(name, key, data, source = name) {
  const text = JSON.stringify(data);
  const literal = JSON.stringify(text).replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
  emit(name, "js", `/* Built from data/${source}.json by tools/build.mjs. */\n(window.DMDATA = window.DMDATA || {}).${key} = ${literal};\n`);
}
mkdirSync(at("public/assets/"), { recursive: true });
const spellGrants = JSON.parse(read("data/spell-grants.json"));
const bookReferences = JSON.parse(read("data/book-references.json"));
const optionArchive = JSON.parse(read("data/supplemental-option-references.json"));
const baseExtraBooks = JSON.parse(read("data/extra-books.json"));
const optionBooks = registerSupplementalOptionBooks(baseExtraBooks.books, optionArchive.books);
const sourceBooks = mergeArchiveItemBooks(optionBooks, JSON.parse(read("data/archive-item-books.json")));
const approvedRecovery = validateRecoveryManifest(JSON.parse(read("data/recovered-content.json")), sourceBooks);
const srdSpellLinks = validateSrdSpellLinks(JSON.parse(read("data/reference-srd-spells.json")), bookReferences, JSON.parse(read("data/spells.json")));
const rawItems = JSON.parse(read("data/items.json"));
verifyLegacyItemArchive(rawItems);
const legacyCorrectedItems = addLegacySrdShields(correctLegacyItemMetadata(rawItems));
const variantCorrectedItems = correctRevisedItemVariants(legacyCorrectedItems);
const tableCorrectedItems = correctRevisedItemTables(variantCorrectedItems);
const familyCorrectedItems = correctRevisedItemFamilies(tableCorrectedItems);
const equipmentCorrectedItems = correctRevisedItemEquipment(familyCorrectedItems);
const wandCorrectedItems = addSrdWandChargeContracts(equipmentCorrectedItems);
const fearWandItems = addSrdWandFearChargeContracts(wandCorrectedItems);
const accessoryCorrectedItems = addSrdAccessoryChargeContracts(fearWandItems);
const luckBladeItems = addSrdLuckBladeChargeContracts(accessoryCorrectedItems);
const staffCorrectedItems = addSrdStaffRodChargeContracts(luckBladeItems);
const wearableCorrectedItems = addSrdWearableChargeContracts(staffCorrectedItems);
const simpleChargeItems = addSrdSimpleChargeContracts(wearableCorrectedItems);
const bindingWandItems = addSrdBindingWandContracts(simpleChargeItems);
const finiteChargeItems = addSrdFiniteChargeContracts(bindingWandItems);
const cubicGateItems = addSrdCubicGateChargeContracts(finiteChargeItems);
const cubeForceItems = addSrdCubeForceChargeContracts(cubicGateItems);
const scarabChargeItems = addSrdScarabProtectionChargeContracts(cubeForceItems);
const shootingStarRingItems = addSrdRingOfShootingStarsChargeContracts(scarabChargeItems);
const gemChargeItems = addSrdGemOfBrightnessChargeContracts(shootingStarRingItems);
const trackedPoolItems = addSrdTrackedPoolContracts(gemChargeItems);
const correctedItems = applyRecoveredCoreItems(trackedPoolItems, approvedRecovery);
const emittedCatalogs = {};
let archiveMagic = [];
for (const [name, key] of [["spells", "spellData"], ["monsters", "monsterData"], ["items", "itemData"],
  ["extra-spells", "spellExtra"], ["extra-monsters", "monsterExtra"], ["extra-items", "itemExtra"], ["extra-options", "optionExtra"], ["extra-books", "bookData"], ["book-references", "bookReferences"],
  /* the book's full text of the playable classes and subclasses with no full book reference (2026-12-07), loaded when a
     progression window first needs it */
  ["subclass-text", "subclassText"]]) {
  // stored as text, so the app turns it into objects only when a tab needs it (dmData in src/app/01-core.js)
  let data = JSON.parse(read(`data/${name}.json`));
  if (name === "items") {
    const index = JSON.parse(read("data/archive-item-index.json"));
    if (!Array.isArray(index) || !index.length || index.some(name => !/^archive-items-\d{2}\.json$/.test(name)))
      throw new Error("Invalid archive item index");
    const archiveRows = index.flatMap(member => JSON.parse(read("data/" + member)));
    const existingExtras = applyRecoveredContent("extra-items", JSON.parse(read("data/extra-items.json")), approvedRecovery, bookReferences);
    const itemAliasReview = JSON.parse(read("data/archive-item-known-aliases.json"));
    const legacyItemAliases = JSON.parse(read("data/reference-srd-items.json"));
    const archive = integrateArchiveItems(correctedItems, existingExtras, bookReferences, archiveRows, sourceBooks,
      { "2014": { ...legacyItemAliases["dmg-2014"], ...legacyItemAliases["phb-2014"], ...itemAliasReview["2014"] },
        "2024": itemAliasReview["2024"] });
    data = archive.core;
    archiveMagic = archive.magic;
  }
  if (name === "extra-books") data = { ...baseExtraBooks, books: sourceBooks };
  if (name === "monsters") {
    data=describeBookMonsters(describeSrdHumanoids(describeSrdFeyGiantDragonMonstrosities(describeSrdWorldCreatures(describeSrdFiendsAndUndead(describeSrdBeasts(enrichSrdMonsters(applyRecoveredCoreMonsters(data,approvedRecovery))))))));
    data=restoreRevisedSrdAttacks(data);
    data=restoreRevisedSrdBossRules(data);
    data=restoreRevisedSrdCastingQualifiers(data);
    data=restoreRevisedSrdResourceHeadings(data);
    data=addRevisedSrdMonsterGear(data);
    data=anchorRevisedSrdMonsterNumericTables(anchorLegacySrdMonsters(data));
    for(const ed of ["2014","2024"])data[ed]=annotateMonsterContent(data[ed],ed,sourceBooks);
  }
  if (name === "spells") {
    data = correctLegacySpellMetadata(data);
    data["2014"].push(...spellGrants.legacySpells);
    data=applyRecoveredCoreSpells(data,approvedRecovery);
  }
  /* pages for the Forge's own book spells, magic items and monsters that recorded none (data/extra-pages.json "core", 2026-12-17) */
  if (["spells", "items", "monsters"].includes(name)) data = joinCorePages(data, JSON.parse(read("data/extra-pages.json")), name);
  /* Book reference spells (owner, 2026-11-23): spells from other books join the list with their stats and book page only
     (data/book-references.json has no rules text). A spell the Forge already has is not added again. */
  if (name === "extra-spells") {
    const core = JSON.parse(read("data/spells.json"));
    const told = JSON.parse(read("data/reference-spell-text.json")).spells;
    /* a "Name|book" summary must name a real book spell, so a typo can't hide (2026-12-01) */
    for (const k of Object.keys(told)) if (k.includes("|")) { const [n, src] = k.split("|"); if (!bookReferences.some(r => r.kind === "Spell" && r.name === n && r.src === src)) throw new Error(`data/reference-spell-text.json: no book spell "${n}" in ${src}`); }
    data = appendReferenceSpells(data, core, spellGrants.legacySpells, bookReferences, told, sourceBooks).data;
    data = fillSrdSpellReferences(data, srdSpellLinks);
  }
  if (["extra-spells", "extra-items", "extra-monsters", "extra-options"].includes(name)) {
    data = applyRecoveredContent(name, data, approvedRecovery, bookReferences);
    if(name==="extra-monsters")data=annotateMonsterContent(addBlackFlagPrintedStats(applySupplementalMonsterErrata(describeSupplementalMonsters(data))),null,sourceBooks);
    if (name === "extra-monsters") data = appendSupplementalMonsterBatch(data, emittedCatalogs.monsters, readSupplementalMonsterBatch(read), sourceBooks, bookReferences, JSON.parse(read("data/reference-monster-notes.json")));
  }
  if (name === "extra-items") data = [...data, ...archiveMagic];
  if (name === "extra-spells") data = appendExactSpellReferences(data, emittedCatalogs.spells, [], bookReferences, srdSpellLinks, sourceBooks, JSON.parse(read("data/reference-spell-text.json")).spells).data;
  /* pages for extra-book entries their source records none of (data/extra-pages.json, 2026-12-07) */
  if (name === "extra-spells") data = joinSpellPages(data, JSON.parse(read("data/extra-pages.json")));
  if (name === "extra-spells") data = appendSupplementalSpellBatch(data, emittedCatalogs.spells, JSON.parse(read("data/supplemental-spell-batch.json")), sourceBooks);
  if (name === "extra-options") {
    data=recoverOpenSubclasses(data);
    validateRecoveredBackgroundDependencies(approvedRecovery, {...emittedCatalogs,"extra-options":data});
    const ids = new Set(data.map(option => option.id));
    for (const id of Object.keys(spellGrants.options)) {
      if (!ids.has(id)) throw new Error(`Unknown spell-grant option: ${id}`);
    }
    data = data.map(option => {
      const grants = spellGrants.options[option.id];
      if (!grants) return option;
      const { lineages, ...fields } = grants;
      const entry = { ...option, ...fields };
      if (lineages) {
        entry.subs = entry.subs.map(lineage => ({ ...lineage, ...lineages[lineage.n] }));
      }
      return entry;
    });
    /* after the subclass checksums above, which cover the records as Open5e gives them */
    data = joinOptionPages(data, JSON.parse(read("data/extra-pages.json")));
  }
  if (name === "book-references") {
    /* Short summaries in our own words for references with nothing else to show (owner, 2026-11-26).
       Keyed by kind, then "Name|book" or plain "Name". A key that matches no reference stops the build, so typos can't hide. */
    data = joinSummaries(data, JSON.parse(read("data/reference-summaries.json")));
    data = joinMonsterNotes(data, JSON.parse(read("data/reference-monster-notes.json")));
    data = joinSrdSpellReferences(data, srdSpellLinks);
    /* the closest free stat block for each legacy monster reference (owner, 2026-12-08): the book's own can't be published */
    data = joinStandIns(data, standInPool(emittedCatalogs.monsters["2014"], emittedCatalogs["extra-monsters"]));
    /* book items the free rules also have point at their free-rules name, so the Compendium shows the full text */
    const srdItems = new Set(JSON.parse(read("data/items.json"))["2014"].mi.filter(m => !m.src).map(m => m.n));
    data = joinSrdItems(data, JSON.parse(read("data/reference-srd-items.json")), srdItems);
    data = verifyAndAnnotateLegacyItemLinks(data, correctedItems);
    data = [...data, ...revisedGlossary, ...legacyConditions, ...legacyRules];
    data = appendSupplementalOptionReferences(data, optionArchive.references, sourceBooks, emittedCatalogs["extra-options"]);
    for (const ed of ["2014", "2024"]) {
      emitCatalog(`book-references-${ed}`, `bookReferences${ed}`, data.filter(row => (row.ed || "2014") === ed), name);
    }
  } else {
    emitCatalog(name, key, data);
  }
  emittedCatalogs[name] = data;
  if (name === "extra-monsters") {
    emitCatalog("monster-index", "monsterIndex", data.map(({ n, src, ed, page }) => [n, src, ed || null, page ?? null]), name);
  }
}
validateRecoveredCatalogDependencies(approvedRecovery,emittedCatalogs);
// Maintainers' reports go to .dev/reports/ (not in git, not published): players never need them, and together they were
// 9.6 MB on the live site with every build. The older public copies are removed so a local public/ folder doesn't keep them.
mkdirSync(at(".dev/reports/"), { recursive: true });
for (const [file, report] of [
  ["compendium-coverage.json", recoveryCoverage(emittedCatalogs["book-references"], emittedCatalogs)],
  ["monster-content-audit.json", monsterContentAudit(emittedCatalogs)],
  ["spell-content-audit.json", spellContentAudit(emittedCatalogs)],
  ["item-content-audit.json", itemContentAudit(emittedCatalogs)],
]) {
  writeFileSync(at(`.dev/reports/${file}`), JSON.stringify(report, null, 2));
  try { unlinkSync(at(`public/${file}`)); } catch { /* not there */ }
}
// the credits page for the extra books (each book's notice and licence, and the Open Game License text)
{
  const { ogl } = baseExtraBooks;
  const books = sourceBooks;
  const h = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const refs = [...new Map(Object.values(books).filter(b => b.lic === "reference")
    .map(b => [JSON.stringify([b.name,b.by]),b])).values()];
  // Some source IDs are edition aliases for an identical attribution. Keep the IDs
  // for catalogue entries, but print only one copy of each exact source notice.
  const noticeKey = b => JSON.stringify([b.name, b.authors, b.by, b.year, b.lic, b.url]);
  const L = [...new Map(Object.values(books).filter(b => b.lic !== "reference")
    .map(b => [noticeKey(b), b])).values()], ogls = L.filter(b => b.lic === "ogl-10a"), ccs = L.filter(b => b.lic === "cc-by-40");
  for (const b of L) if (b.url && !/^https:\/\//.test(b.url)) throw new Error(`data/extra-books.json: ${b.name}'s link isn't https: ${b.url}`);
  const link = b => b.url ? ` <a href="${h(b.url)}" rel="noopener">${h(b.url)}</a>` : "";
  const page = `<!DOCTYPE html>
<!-- Built by tools/build.mjs from data/extra-books.json. -->
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Credits and licences · Realms Unbound</title>
<link rel="icon" type="image/png" sizes="192x192" href="/icons/ru-app-192.png">
<style>
html{background:#17100b;color-scheme:dark}
body{font:16px/1.55 Georgia,serif;max-width:760px;margin:0 auto;padding:clamp(12px,4vw,28px);color:#f3ddae;overflow-wrap:anywhere}
main{color:#2a2118;background:#f6efe2;border:3px double #996935;padding:clamp(12px,4vw,30px);margin-top:16px;color-scheme:light}
h1,h2{font-family:Cinzel,Georgia,serif}li{margin:6px 0}pre{white-space:pre-wrap;font:15px/1.55 Georgia,serif;background:#fffaf0;border:1px solid #d9c9a8;padding:14px}a{color:#7a2e12}.credits-brand{display:inline-block;background:#21140d;padding:6px 12px;border:1px solid #996935;border-radius:5px}.credits-brand img{display:block;width:min(160px,65vw);height:auto}</style></head><body>
<a class="credits-brand" href="/" aria-label="Realms Unbound home"><img src="/assets/realms-unbound-wordmark-v1.webp" width="477" height="205" alt="Realms Unbound"></a>
<main>
<h1>Credits and licences</h1>
<p>The character sheet uses Libre Baskerville. <a href="/licenses/libre-baskerville-ofl.txt">Copyright and SIL Open Font License</a>.</p>
<p>Character-sheet numerals use Literata. <a href="/licenses/literata-ofl.txt">Copyright and SIL Open Font License</a>.</p>
<h2>Official rules</h2>
<p>This work includes material from the System Reference Document 5.1 (“SRD 5.1”) and System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at <a href="https://dnd.wizards.com/resources/systems-reference-document">dnd.wizards.com/resources/systems-reference-document</a>, licensed under the <a href="https://creativecommons.org/licenses/by/4.0/legalcode">Creative Commons Attribution 4.0 International License</a>.</p>
<h2>Extra books</h2>
<p>The extra monsters, spells and magic items (marked with their book's name in the lists) come from these books, through the open-source <a href="https://github.com/open5e/open5e-api">Open5e</a> project. They were converted into Realms Unbound’s format. None of these publishers endorse Realms Unbound.</p>
<ul>${L.map(b => `<li><b>${h(b.name)}</b> ${b.authors ? "by " + h(b.authors) + " · " : ""}${h(b.by)}${b.year ? ", " + h(b.year) : ""}. ${b.lic === "cc-by-40" ? `Licensed under the <a href="https://creativecommons.org/licenses/by/4.0/legalcode">Creative Commons Attribution 4.0 International License</a>.` : "Open Game Content under the Open Game License 1.0a (below)."}${link(b)}</li>`).join("\n")}</ul>
${refs.length ? `<h2>Original book sources</h2><ul>${refs.map(b => `<li><cite>${h(b.name)}</cite> by ${h(b.by)}. Entry details include printed page references where available.</li>`).join("")}</ul>` : ""}
<h2>Open Game License</h2>
<p><b>Designation of Open Game Content:</b> the rules text of the monsters, spells and magic items from ${ogls.map(b => h(b.name)).join(", ")} shown in Realms Unbound is Open Game Content. The Open Game Content from <cite>Tome of Heroes</cite> also includes the displayed open-licensed subclass rules and the Green Spirit and Spirit Usher companion reference summaries. Publisher-reserved material, including the book’s excluded options, protected setting and character references, and artwork, is outside this designation. <b>Outside this designation:</b> Product Identity and Realms Unbound’s own name, code, pictures and other text are not Open Game Content.</p>
<pre>${h(ogl.trim())}

15. COPYRIGHT NOTICE
Open Game License v 1.0a Copyright 2000, Wizards of the Coast, LLC.
System Reference Document 5.1 Copyright 2016, Wizards of the Coast, Inc.; Authors Mike Mearls, Jeremy Crawford, Chris Perkins, Rodney Thompson, Peter Lee, James Wyatt, Robert J. Schwalb, Bruce R. Cordell, Chris Sims, and Steve Townshend, based on original material by E. Gary Gygax and Dave Arneson.
${ogls.map(b => `${h(b.name)}. Copyright ${h(b.year)} ${h(b.by)}${b.authors ? "; Authors " + h(b.authors).replace(/\.$/, "") : ""}.`).join("\n")}</pre>
${ccs.length ? `<p>${ccs.map(b => h(b.name)).join(" and ")}: Creative Commons Attribution 4.0, credited above.</p>` : ""}
</main></body></html>
`;
  writeFileSync(at("public/credits.html"), page);
}
// the background pictures first, so the styling can name them
const pics = {};
for (const f of readdirSync(at("src/backdrop/")).filter(f => /^(corridor|room)-[\w-]+\.webp$/.test(f)).sort()) {
  const name = "backdrop-" + f.replace(/^corridor-/, "").slice(0, -".webp".length); /* room-library-wide.webp -> backdrop-room-library-wide */
  emit(name, "webp", readFileSync(at(`src/backdrop/${f}`)));
  pics[`/assets/${name}.webp`] = out[`/assets/${name}.webp`];
}
// the Realms Unbound visual assets (src/theme/), named in the styling and the page as /assets/ru-<name>.<ext>
for (const f of readdirSync(at("src/theme/")).filter(f => /^[\w-]+\.(webp|svg|woff2)$/.test(f)).sort()) {
  const ext = f.slice(f.lastIndexOf(".") + 1), name = "ru-" + f.slice(0, -ext.length - 1);
  emit(name, ext, readFileSync(at(`src/theme/${f}`)));
  pics[`/assets/${name}.${ext}`] = out[`/assets/${name}.${ext}`];
}
// Standalone pages share a stable path to the same approved artwork as the app shell.
writeFileSync(at("public/assets/realms-unbound-wordmark-v1.webp"), readFileSync(at("src/theme/wordmark.webp")));
writeFileSync(at("public/assets/realms-unbound-maproom.webp"), readFileSync(at("src/backdrop/room-maproom-wide.webp")));
let css = read("src/app.css") + "\n" + read("src/theme-ru.css");
css += portraitDefaultIds.map(id => `.ru-painted-portrait[data-species-portrait="${id}"]{--ru-portrait-art:url("/assets/ru-portrait-${id}.webp")}`).join("\n");
for (const [src, built] of Object.entries(pics)) css = css.split(src).join(built);
const unknown = css.match(/\/assets\/backdrop-[\w-]+\.webp/);
if (unknown) throw new Error(`src/app.css names ${unknown[0]}, but there's no src/backdrop/${unknown[0].slice(8).replace("backdrop-", "corridor-")}`);
/* Whitespace and syntax shrinking only (no renaming: the app's files share one global scope). Set RU_NO_MINIFY=1 to read the built code. */
const shrink = !process.env.RU_NO_MINIFY;
emit("app", "css", shrink ? transformSync(css, { loader: "css", minify: true }).code : css);
emit("app", "js", shrink ? transformSync(code, { minifyWhitespace: true, minifySyntax: true, target: "es2020" }).code : code);
const mapPreviewBundle = buildSync({
  absWorkingDir: fileURLToPath(root), entryPoints: ["src/map-preview.mjs"], bundle: true,
  format: "esm", target: "es2020", minify: true, write: false,
});
emit("map-preview", "js", `/*!\n${read("node_modules/three/LICENSE")}*/\n${mapPreviewBundle.outputFiles[0].text}`);

emit("entry", "js", read("src/entry.js"));
{
  const literal = JSON.stringify(JSON.stringify(newsArchive)).replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
  emit("news-archive", "js", `/* Built from the older entries of src/app/18-news.js by tools/build.mjs. */\n(window.DMDATA = window.DMDATA || {}).newsArchive = ${literal};\n`);
}

// 3. the page and the service worker point at them
let html = read("src/index.html");
for (const [src, built] of Object.entries(out)) {
  if (src in pics) continue; // named in the styling, not the page
  if (!html.includes(`"${src}"`)) throw new Error(`src/index.html doesn't load ${src}`);
  html = html.split(`"${src}"`).join(`"${built}"`);
}
// the note goes after <!DOCTYPE html>: anything before it puts browsers in quirks mode, which changes the layout
html = html.replace(/^(<!DOCTYPE html>\n?)/i, "$1<!-- Built by tools/build.mjs from src/index.html. Edit the files in src/, then run npm run build:app. -->\n");
if (!/^<!DOCTYPE html>/i.test(html)) throw new Error("src/index.html must start with <!DOCTYPE html>");
for (const [src, built] of Object.entries(pics)) html = html.split(src).join(built);
const swSource = read("src/sw.js");
const versionInputs = ["src/portal.js", "package-lock.json", "public/player.html", "public/manifest.webmanifest"];
const build = fp(JSON.stringify([html, out, swSource, ...versionInputs.map(read)]));
writeFileSync(at("public/index.html"), html.replace("__FORGE_BUILD__", build));
writeFileSync(at("public/forge-version.json"), JSON.stringify({ build }) + "\n");
const files = Object.values(out).filter(f => !f.endsWith(".webp") || f === pics["/assets/ru-wordmark.webp"]);
const coreFiles = files.filter(f => !/^\/assets\/(extra-monsters|monster-index|book-references-(2014|2024)|subclass-text)\./.test(f));
const sw = swSource.replace(/^const ASSETS = .*$/m, `const ASSETS = ${JSON.stringify(coreFiles)};`)
  .replace(/^const CACHE = "([\w-]+?)";/m, (_, name) => `const CACHE = "${name}-${fp(files.join())}";`);
writeFileSync(at("public/sw.js"), "/* Built by tools/build.mjs from src/sw.js. */\n" + sw);
if (!quiet) console.log("public/index.html and public/sw.js updated");

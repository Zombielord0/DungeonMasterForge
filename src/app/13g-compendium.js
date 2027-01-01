/* Cross-catalog search and read-only references. */
const COMPENDIUM_PAGE_SIZE = 60;
const COMPENDIUM_PHONE_PAGE_SIZE = 20;
const compendiumPhoneLayout = matchMedia("(max-width:600px), (pointer:coarse) and (max-width:950px)");
const compendium = { rows: [], page: 0, pageSize: COMPENDIUM_PAGE_SIZE, request: 0, readerIntent: 0, notice: "" };
const compendiumReaderDesktop = matchMedia("(min-width:1100px) and (pointer:fine)");
const compendiumReaderHost = () => $("#compendiumFieldReader");
const compendiumReaderCopy = {
  "": ["Compendium reader", "Select any entry to read its details beside your search results."],
  Class: ["Class reference", "Select a class for its overview and level-by-level progression."],
  Subclass: ["Subclass reference", "Select a subclass to read the matching printing and its features."],
  Species: ["Species reference", "Select a species or lineage to read its overview, traits, and progression."],
  Background: ["Background reference", "Select a background to read its proficiencies, benefits, and source."],
  "Other rules": ["Rules reference", "Select a glossary or rules entry to read its definition and source."],
  Monster: ["Monster field guide", "Select a monster to read its stat block or overview without losing your place in the list."],
  Spell: ["Spell reference", "Select a spell to read its rules, casting details, or available overview without losing your place in the list."],
  Feat: ["Feat reference", "Compare categories and prerequisites, then select a feat for its overview and rules."],
  Item: ["Item reference", "Compare item types, rarity, and attunement, then open the available rules without losing your place."]
};
const fromCompendiumList = trigger => !!trigger?.closest("#compendiumResults");
const compendiumReaderButton = () => $$('.compendium-results [aria-current="true"]')
  .find(button => button.closest('.view.active'));
const clearReaderSelections = () => $$('.compendium-results [aria-current="true"]')
  .forEach(button => button.removeAttribute("aria-current"));
function compendiumClearReader() {
  ++compendium.readerIntent;
  const dialog = $("#characterReference[data-compendium-reader][open]");
  if (dialog) dialog.close();
  clearReaderSelections();
}
function compendiumReaderMode() {
  const host = compendiumReaderHost(), kind = $("#compendiumType").value, split = compendiumReaderDesktop.matches;
  if (split) {
    const [title, prompt] = compendiumReaderCopy[kind] || compendiumReaderCopy[""];
    $(".compendium-reader-empty h3", host).textContent = title;
    $(".compendium-reader-empty p", host).textContent = prompt;
  }
  host.hidden = !split;
  host.closest(".compendium-browser").classList.toggle("compendium-browser-split", split);
  const dialog = $("#characterReference[data-compendium-reader][open]");
  if (!dialog || !fromCompendiumList(compendiumReaderButton())) return;
  dialog.dataset.compendiumReader = split ? "inline" : "modal";
  mountCharacterReference(dialog, split ? host : null);
}
compendiumReaderDesktop.addEventListener("change", compendiumReaderMode);
compendiumReaderDesktop.addEventListener("change", ftReaderMode);
document.addEventListener("close", event => {
  if (event.target.matches("#characterReference[data-compendium-reader]") && !event.target.open) {
    clearReaderSelections();
  }
}, true);
window.addEventListener("hashchange", () => {
  const target = "view-" + location.hash.slice(1);
  if (!["view-compendium", "view-feats", "view-spells", "view-items"].includes(target) ||
    $$(".compendium-results [aria-current]").some(button => button.closest(".view")?.id !== target)) compendiumClearReader();
});
function compendiumReferenceOptions(trigger) {
  const inlineCandidate = fromCompendiumList(trigger);
  if (inlineCandidate) {
    compendiumReaderButton()?.removeAttribute("aria-current");
    trigger.setAttribute("aria-current", "true");
  }
  const host = inlineCandidate && compendiumReaderDesktop.matches ? compendiumReaderHost() : null;
  return { host, compendiumReader: inlineCandidate };
}
function openCompendiumReader(name, html, trigger, monsterIdentity) {
  const options = compendiumReferenceOptions(trigger);
  return monsterIdentity ? showCompendiumMonster(name, html, trigger, monsterIdentity, options)
    : characterReference(name, html, trigger, undefined, options);
}
/* Standalone action catalogs share the reference reader, pagination and result
   styling. Their own filters and acquisition actions stay in their modules. */
function catalogBrowser(prefix, noun, rowHTML, detailHTML, emptyHTML, mountDetail) {
  const list = $("#" + prefix + "List"), host = $("#" + prefix + "Reader"), count = $("#" + prefix + "Count");
  const browser = list.closest(".compendium-browser");
  let rows = [], page = 0, size = COMPENDIUM_PAGE_SIZE;
  const selected = () => $("[aria-current]", list);
  function mode() {
    const split = compendiumReaderDesktop.matches;
    host.hidden = !split;
    browser.classList.toggle("compendium-browser-split", split);
    const dialog = $("#characterReference[data-compendium-reader][open]");
    if (!dialog || !selected()) return;
    dialog.dataset.compendiumReader = split ? "inline" : "modal";
    mountCharacterReference(dialog, split ? host : null);
  }
  function draw(scroll = true) {
    const start = page * size, end = Math.min(start + size, rows.length);
    count.textContent = rows.length ? `Showing ${start + 1}–${end} of ${rows.length} ${noun}${rows.length === 1 ? "" : "s"}` : "0 matches";
    for (const b of $$("[data-catalog-page]", browser)) {
      b.parentElement.hidden = rows.length <= size;
      b.disabled = +b.dataset.catalogPage < 0 ? !start : end >= rows.length;
    }
    list.innerHTML = rows.slice(start, end).map(rowHTML).join("") || emptyHTML();
    if (scroll) list.scrollTop = 0;
  }
  function open(entry, trigger) {
    clearReaderSelections();
    trigger.setAttribute("aria-current", "true");
    const dialog = characterReference(entry.n, detailHTML(entry), trigger, undefined, {
      compendiumReader: true, host: compendiumReaderDesktop.matches ? host : null
    });
    return mountDetail ? mountDetail(dialog,entry) : dialog;
  }
  compendiumReaderDesktop.addEventListener("change", mode);
  browser.addEventListener("click", e => {
    const b = e.target.closest("[data-catalog-page]");
    if (!b) return;
    if (selected()) compendiumClearReader();
    page += +b.dataset.catalogPage;
    draw();
    count.focus({ preventScroll: true });
    if (compendiumPhoneLayout.matches) count.scrollIntoView({ block: "start" });
  });
  return {
    open,
    set(next, reveal) {
      if (selected()) compendiumClearReader();
      rows = next;
      size = compendiumPhoneLayout.matches ? COMPENDIUM_PHONE_PAGE_SIZE : COMPENDIUM_PAGE_SIZE;
      const i = reveal ? rows.findIndex(row => row.id === reveal) : -1;
      page = i < 0 ? 0 : Math.floor(i / size);
      mode(); draw();
      const card = i >= 0 ? list.children[i % size] : null;
      card?.scrollIntoView({ block: "nearest" });
      return card?.querySelector("button");
    }
  };
}
/* The 2014 SRD prints one background (Acolyte) and one feat (Grappler); the Forge's other built-in 2014 backgrounds and
   feats are the Player's Handbook's, so they're labelled (and allowed) as that book. */
const COMPENDIUM_SRD51 = { Background: ["Acolyte"], Feat: ["Grappler"] };
function compendiumCoreSrc(ed, kind, name, src, homebrew) {
  if (src || homebrew || ed !== "2014" || !COMPENDIUM_SRD51[kind]) return src;
  return COMPENDIUM_SRD51[kind].includes(name) ? src : "phb-2014";
}
const catalogSource = (ed, x, homebrew = false) => homebrew ? "Homebrew" : x.src ? dmBook(x.src).name : ed === "2024" ? "SRD 5.2" : "SRD 5.1";
const catalogCard = (x, kind, ed, source, meta, action) =>
  `<div class="compendium-entry catalog-entry"><button type="button" class="camp-item" data-${action}="toggle" data-id="${esc(x.id)}">
    <b class="catalog-name">${esc(x.n)}</b><small>${esc([kind,ed,source].join(" · "))}</small>
    ${meta ? `<span class="compendium-result-meta">${esc(meta)}</span>` : ""}</button></div>`;
const spellReaderOverview = (ed,s) => revisedCoreBookOverview(ed, "Spell", s.n, !s.src && !s.hb) || c5SpellBookOverview(ed,s);
const compendiumTypes = ["Class", "Subclass", "Species", "Background", "Feat", "Spell", "Item", "Monster", "Other rules"];
const compendiumCatalogs = new Map();
function compendiumCatalog(meta, key) {
  if (!compendiumCatalogs.has(key)) {
    const request = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = $(`meta[name="${meta}"]`).content;
      script.onload = () => { script.remove(); resolve(); };
      script.onerror = () => { script.remove(); reject(new Error("Catalog unavailable")); };
      document.head.append(script);
    }).then(() => {
      const rows = JSON.parse(window.DMDATA[key]);
      delete window.DMDATA[key];
      return rows;
    }).catch(() => { compendiumCatalogs.delete(key); return null; });
    compendiumCatalogs.set(key, request);
  }
  return compendiumCatalogs.get(key);
}
function compendiumBookDetail(entry) {
  if (entry.srdGlossary) {
    const page=entry.page===entry.pageEnd?String(entry.page):entry.page+"–"+entry.pageEnd;
    /* the 2014 glossary (conditions and the rules chapters) comes from SRD 5.1 (C5, 2026-12-08); the 2024 glossary is SRD 5.2.1 */
    const legacy = entry.srdGlossary.source === "SRD 5.1";
    const [srd, rules, what, url] = legacy ? ["SRD 5.1", "2014 rules", "Full rules (" + (entry.srdGlossary.section || "Appendix PH-A: Conditions") + ")", "https://dnd.wizards.com/resources/systems-reference-document"] : ["SRD 5.2.1", "2024 rules", "Full glossary definition; cross-references retained", "https://www.dndbeyond.com/srd"];
    return `<p class="hint">${srd} · ${rules} · ${page.includes("–") ? "pp." : "p."} ${esc(page)} · ${esc(what)}.</p>
      <div class="srd-glossary-text" style="line-height:1.55">${srdTextHTML(entry.srdGlossary.text)}</div>
      <p class="hint">From the <a href="${url}" target="_blank" rel="noopener noreferrer">System Reference Document ${legacy ? "5.1" : "5.2.1"}</a> by Wizards of the Coast LLC, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Source line and table reading order retained; this is a rules reference, not automatic enforcement.</p>`;
  }
  const details = entry.details.map(([label, value]) =>
    `<p class="ref-row"><b>${esc(label)}</b> · ${esc(value)}</p>`).join(""); /* a value's line breaks are the book's table rows */
  /* entry.sum: a short summary in our own words (data/reference-summaries.json), for references with no details */
  const summary = entry.sum && !entry.full ? `<p>${esc(entry.sum)}</p>` : ""; /* full rules make the short summary redundant */
  /* entry.srd: the item's name in the free rules (data/reference-srd-items.json), whose full text the app already has */
  if (entry.srdVariants?.length && (entry.ed || "2014") === "2014") {
    itLoad();
    const variants = entry.srdVariants.map(name => IT.data["2014"].find(x => x.kind === "magic" && !x.src && x.n === name));
    if (variants.every(Boolean)) return `${bookLine(entry)}<p class="hint">Full SRD 5.1 rules for all four healing-potion variants.</p>${details}${variants.map(item => `<h4>${esc(item.n)}</h4>${itDetail(item, false)}`).join("")}`;
  }
  const free = entry.srd ? (itLoad(), IT.data["2014"].find(x => x.kind === "magic" && !x.src && x.n === entry.srd)) : null;
  if (free) {
    const called = free.n === entry.name ? "" : ` (called ${esc(free.n)} there)`;
    return `${bookLine(entry)}<p class="hint">Full rules from the free rules (SRD 5.1)${called}.</p>${details}${itDetail(free, false)}`;
  }
  if (entry.kind === "Spell") {
    const ed = entry.ed || "2014";
    spLoad();
    if (entry.srdSpell && ed === "2014") {
      const canonical = SP.data[ed].find(s => s.n === entry.srdSpell && !s.src && !s.hb && !s.ref && !s.pend);
      if (canonical) return `${bookLine(entry)}<p class="hint">Full rules from SRD 5.1 (called ${esc(canonical.n)} there).</p>${spDetail(canonical, { edition: ed, actions: false })}`;
    }
    const spell = SP.data[ed].find(s => s.src === entry.src && s.n === entry.name && !s.pend && (!s.ref || s.referenceSummary || s.srdSpell));
    if (spell) return `${spell.ref && !spell.srdSpell ? '<p class="hint">A short summary. See the sourcebook for the full rules.</p>' : ""}${spDetail(spell, { edition: ed, actions: false })}`;
  }
  /* entry.full: the book's own rules text for every trait (species, 2026-12-07) */
  const hint = entry.archiveReference && entry.full
    ? "Reference only: source-checked rules. Explanatory text may be paraphrased. This is not a choice in the character builder."
    : entry.kind === "Feat" && entry.archiveReference
    ? "Reference only: benefits and prerequisites from the supplied source extract. This is not a choice in the character builder."
    : entry.full ? "Reference only: the book's full rules for this entry. It isn't a choice in the character builder."
    : entry.sum ? "A short summary. See the sourcebook for the full rules." : "Reference only. See the sourcebook for the full rules.";
  return `${bookLine(entry)}<p class="hint">${hint}</p>${summary}${details}${dynamicMonsterReferenceHTML(entry)}${compendiumStandInHTML(entry)}`;
}
/* A legacy monster reference's free stand-in (entry.standIn, tools/ref-standins.mjs; owner, 2026-12-08): the closest
   SRD or open-licensed stat block, for running a fight. Extra-book stand-ins wait for the extra monsters to load. */
function compendiumStandInFind(s) {
  bsLoad();
  return BS.data["2014"].find(m => m.n === s.n && (s.src ? m.src === s.src : !m.src)) || null;
}
function compendiumStandInBody(s, failed = false) {
  const m = compendiumStandInFind(s);
  return m ? bsSbHTML(m, "2014") : `<p class="hint">${failed ? "The stand-in couldn't load. Check your connection and open this entry again."
    : s.src && !extraMonstersReady ? "Loading the stand-in…" : "This stand-in isn't available right now."}</p>`;
}
function compendiumStandInHTML(entry) {
  const s = entry.kind === "Monster" && entry.standIn;
  if (!s || typeof s.n !== "string") return "";
  const book = s.src ? dmBook(s.src).short : "SRD 5.1";
  if (s.src && !extraMonstersReady) dmLoadExtraMonsters().then(ok => { /* resolves false when the file can't load */
    for (const box of document.querySelectorAll("[data-standin]")) {
      let want; try { want = JSON.parse(box.dataset.standin); } catch { continue; }
      const body = box.querySelector("[data-standin-body]"); if (want.src && body) body.innerHTML = compendiumStandInBody(want, ok === false);
    }
  });
  return `<section class="card ref-standin" data-standin="${esc(JSON.stringify({ n: s.n, src: s.src || null }))}">
    <h3>Free stand-in: ${esc(s.n)} <small>(${esc(book)})</small></h3>
    <p class="hint">Not the book's monster. The closest free stat block by creature type, challenge rating and size, to use in a fight. Find it under this name in the Monster Manual.</p>
    <div data-standin-body>${compendiumStandInBody(s)}</div></section>`;
}
/* A fraction or version like 1/4 or 5.1 stays one word, so "cr 1/4" can't match CR 14 and "1" can't match "SRD 5.1" (QA, 2026-12-20). */
const compendiumText = value => value.normalize("NFKD").toLowerCase()
  .replace(/(\d)[\/.](\d)/g, "$1\u2044$2")
  .replace(/[\p{M}'’]/gu, "").replace(/[^\p{L}\p{N}\u2044]+/gu, " ").trim();
/* Does a search word match the label? Words made only of digits must match a whole word ("1" is not in "14");
   other words match anywhere in a word, so "fire ball" still finds Fireball. */
const compendiumWordHit = (label, word) => /^[\d\u2044]+$/.test(word) ? (" " + label + " ").includes(" " + word + " ") : label.includes(word);

// Exact source-bound alternate index labels, not separate printings.
function compendiumSpeciesReferenceName(src, name) {
  if (src === "mpmm") {
    const type = /^Genasi \((Air|Earth|Fire|Water)\)$/.exec(name)?.[1];
    return type ? type + " Genasi" : name;
  }
  if (src === "vgm") {
    const type = /^Aasimar \((Fallen|Protector|Scourge)\)$/.exec(name)?.[1];
    return type ? type + " Aasimar" : name;
  }
  if(src==="scag"&&name==="Halfling (Ghostwise)")return "Ghostwise Halfling";
  if(src==="mtf"){
    const aliases={"Elf (Eladrin)":"Eladrin","Elf (Sea)":"Sea Elf","Elf (Shadar-kai)":"Shadar-kai","Gith (Githyanki)":"Githyanki","Gith (Githzerai)":"Githzerai"};
    return Object.hasOwn(aliases,name)?aliases[name]:name;
  }
  return name;
}

function renderCompendiumPage() {
  const { rows, page, pageSize, notice } = compendium;
  const start = page * pageSize;
  const end = Math.min(start + pageSize, rows.length);
  const active = document.activeElement;
  const phone = compendiumPhoneLayout.matches;
  for (const [group, previous, nextPage] of [
    ["#compendiumPages", "#compendiumPrevious", "#compendiumNext"],
    ["#compendiumPhonePages", "#compendiumPhonePrevious", "#compendiumPhoneNext"]
  ]) {
    const prev = $(previous), next = $(nextPage);
    $(group).hidden = rows.length <= pageSize;
    prev.disabled = page === 0;
    next.disabled = end >= rows.length;
    // Keep the existing desktop pager focus behavior. Phones jump to the new results.
    if (!phone && active === prev && prev.disabled && !next.disabled) next.focus();
    if (!phone && active === next && next.disabled && !prev.disabled) prev.focus();
  }
  const count = rows.length ? `Showing ${(start + 1).toLocaleString()}–${end.toLocaleString()} of ${rows.length.toLocaleString()} entries` : "0 matches";
  $("#compendiumCount").textContent = count + notice;
  const canQueue = (!window.Portal?.views || Portal.views.includes("tracker")) && Store.list().length;
  $("#compendiumResults").scrollTop = 0;
  $("#compendiumResults").innerHTML = rows.slice(start, end).map(({ kind, name, source, group, ed, detail }, i) =>
    `<div class="compendium-entry" data-ru-entry-kind="${esc(kind)}"><button class="camp-item" type="button" data-compendium-result="${start + i}">
      <b>${esc(name)}</b><small>${esc([kind, group, ed, source].filter(Boolean).join(" · "))}</small>${detail ? `<span class="compendium-result-meta">${esc(detail)}</span>` : ""}</button>${canQueue ? `<button class="btn sm" type="button" data-compendium-queue="${start + i}" aria-label="Queue ${esc(name)} for next session">+ Next Session</button>` : ""}</div>`).join("");
}

/* The matching rows for a search, without drawing anything: the Compendium tab and the side menu's search
   (21-sidebar.js) both use it. The source rules of the open campaign and the player's tabs still apply. */
async function compendiumMatches({ query = "", ed, type = "" }) {
  const rules = currentSourceRules();
  if (rules) ed = rules.edition;
  query = compendiumText(query);
  const canBrowseMonsters = !window.Portal?.views || Portal.views.includes("monsters");
  const showMonsters = (!type || type === "Monster") && canBrowseMonsters;
  const getReferences = compendiumCatalog(`forge-book-references-${ed}`, `bookReferences${ed}`);
  const getMonsterIndex = showMonsters && !extraMonstersReady
    ? compendiumCatalog("forge-monster-index", "monsterIndex") : null;
  const [references, monsterIndex] = await Promise.all([getReferences, getMonsterIndex]);
  const words = query ? query.split(" ") : [], matches = [], playable = new Set();
  const wants = kind => !type || type === kind;
  const add = (kind, name, src, homebrew, open, group = "", sourceName = "", speciesEntry = null, detail = "") => {
    src = compendiumCoreSrc(ed, kind, name, src, homebrew); /* the Handbook's own entries follow its sourcebook box */
    if (!(speciesEntry ? campaignSpeciesAllowed(rules, speciesEntry) : sourceAllowed(rules, src, homebrew))) return;
    const entryKey = JSON.stringify([kind, name.toLowerCase(), src]);
    if (group === "Book reference" && playable.has(entryKey)) return;
    if (group !== "Book reference") playable.add(entryKey);
    const source = sourceName || (src ? dmBook(src).name : homebrew ? "Homebrew" : ed === "2024" ? "SRD 5.2" : "SRD 5.1");
    if (query) {
      /* the book's short code too: "phb", "dmg", "xge" (QA, 2026-12-20) */
      const label = compendiumText([name, group, kind, source, src ? dmBook(src).short : ""].join(" "));
      if (!words.every(word => compendiumWordHit(label, word))) return;
    }
    const normalizedName = query ? compendiumText(name) : "";
    const squashed = normalizedName.replace(/ /g, "");
    const rank = !query ? 0 : normalizedName === query || squashed === query.replace(/ /g, "") ? 2 : Number(normalizedName.startsWith(query));
    matches.push({ kind, name, source, group, open, ed, rank, detail });
  };
  const reference = (name, body, trigger, overview = null, rulesFirst = false, monsterIdentity = null, itemIdentity = null) => {
    const html = bookOverviewTabs(overview, body, { first: true, rulesFirst });
    const dialog = openCompendiumReader(name, html, trigger, monsterIdentity);
    return itemIdentity ? mountEntityArt(dialog,name,itemIdentity,"item",itemSiteArtName(itemIdentity,name)) : dialog;
  };
  if (wants("Spell")) {
    spLoad();
    for (const s of SP.data[ed].filter(spell => !spell.pend && !spell.ref)) {
      const incomplete = spellRulesIncomplete(s);
      const labels = [incomplete ? "Reference only" : "", ...(s.aliases || [])].filter(Boolean).join(" · ");
      const detail = type === "Spell" && !incomplete ? [
        s.l ? "Level " + s.l : "Cantrip", s.t, s.co ? "Concentration" : "", s.ri ? "Ritual" : ""
      ].filter(Boolean).join(" · ") : "";
      // Rules first, preserving the exact printing and existing Overview where available.
      add("Spell", s.n, s.src, s.hb, b => reference(s.n, spDetail(s, { edition: ed, actions: false }), b,
        spellReaderOverview(ed, s), true),
        labels, "", null, detail);
    }
  }
  if (wants("Item")) {
    itLoad();
    /* incomplete book items say so in the list, as monsters do (issue #34, item 5, 2026-12-02) */
    for (const item of [...IT.data[ed], ...itCustomList()]) {
      const detail = type === "Item" ? [item.cat, item.kind !== "gear" ? rarName(item) : item.magicRarity, item.att ? "Requires attunement" : ""].filter(Boolean).join(" · ") : "";
      add("Item", item.n, item.src, item.kind === "custom", b => reference(item.n, itDetail(item, false) + (item.src || item.kind === "custom" ? "" : `<p class="hint">Source: ${ed === "2024" ? "SRD 5.2" : "SRD 5.1"}</p>`), b, /* free-rules items name their source, as spells do (QA, 2026-12-20) */
        revisedEquipmentBookOverview(ed, item), false, null, itemArtIdentity(ed,item)), itemRulesIncomplete(item) ? "Reference only" : "", "", null, detail);
    }
  }
  if (showMonsters) {
    bsLoad();
    const monsterDetail = (m, button, custom = false) => openCompendiumReader(m.n, bsReadingHTML(m, ed, { fieldGuide: true }), button,
      custom ? m.key && ["custom", m.key] : ["printing", bsPrintingRef(m, ed)]);
    const pageGroup = page => page == null ? "" : "Page " + page;
    const loaded = new Set();
    for (const m of BS.data[ed]) {
      loaded.add(bsPrintingRef(m, ed));
      add("Monster", m.n, m.src, false, button => monsterDetail(m, button), [monsterReferenceOnly(m)?"Reference only":"",pageGroup(m.page), ...(type === "Monster" && !monsterReferenceOnly(m) ? [bsSub(m).split(",")[0], "CR " + crLabel(m.cr)] : [])].filter(Boolean).join(" · "));
    }
    for (const m of BS.data.custom || []) {
      add("Monster", m.n, null, true, button => monsterDetail(m, button, true));
    }
    if (!extraMonstersReady) {
      for (const [name, src, monsterEdition, page] of monsterIndex || []) {
        if (monsterEdition && monsterEdition !== ed) continue;
        if (loaded.has(bsPrintingRef({ n: name, src, page }, ed))) continue;
        add("Monster", name, src, false, async button => {
          const intent = compendium.readerIntent;
          if (!(await dmLoadExtraMonsters())) { toast("Monster details are unavailable. Try again when online."); return; }
          if (!button.isConnected || fromCompendiumList(button, "Monster") && intent !== compendium.readerIntent) return; /* the Compendium list or the side menu's results */
          const active = currentSourceRules();
          if (active && (active.edition !== ed || !sourceAllowed(active, src, false))) return;
          const rows = BS.data[ed].filter(row => row.n === name && (row.src || "") === (src || "") &&
            (page === undefined || (row.page ?? null) === page));
          if (rows.length === 1) monsterDetail(rows[0], button);
          else toast("Monster printing unavailable or ambiguous. Check its source in the Monster Manual.");
        }, pageGroup(page));
      }
    }
  }
  if (wants("Class") || wants("Subclass")) {
    for (const name of campaignClassChoices(ed)) {
      const entry = classData(ed, name).hbx;
      if (wants("Class")) add("Class", name, entry?.book ? entry.src : null, classData(ed, name).hb, b => openProgression(ed, "class", name, "", b, { campaign: true, overviewFirst: true, referenceOptions: compendiumReferenceOptions(b) }));
      if (wants("Subclass")) for (const [sub, , hb, src] of campaignSubclassChoices(ed, name, { includeLegacyReferences: true })) {
        const printings = new Map();
        for (const entry of namedSubclassPrints(ed, name, sub)) {
          if (!entry.src || !sourceAllowed(rules, entry.src, false) || printings.has(entry.src)) continue;
          printings.set(entry.src, entry.id);
        }
        const open = (button, printing) => openProgression(ed, "subclass", name, sub, button, { campaign: true, printing, overviewFirst: true, referenceOptions: compendiumReferenceOptions(button) });
        // Handbook-only built-ins use their true source so campaign book filters apply.
        const key = name + "|" + sub;
        const handbookSource = !src && !hb && (ed === "2014" && LEGACY_CORE_SUBCLASS_OVERVIEWS[key]?.phbOnly
          ? "phb-2014" : ed === "2024" && Object.hasOwn(REVISED_PHB_SUBCLASS_OVERVIEWS, key) ? "phb-2024" : "");
        const printingSource = handbookSource || src;
        // Preserve separate sourcebook index summaries alongside the full progression.
        if (!handbookSource || sourceAllowed(rules, handbookSource, hb))
          add("Subclass", sub, src, hb, b => open(b, printings.get(printingSource)), name,
            handbookSource ? dmBook(handbookSource).name : "");
        // The character chooser deduplicates by name. Reference search must keep distinct source editions visible.
        for (const [otherSrc, printing] of printings) if (otherSrc !== printingSource) {
          add("Subclass", sub, otherSrc, false, b => open(b, printing), name);
        }
      }
    }
  }
  if (wants("Species")) for (const key of campaignRaceChoices(ed)) {
    const species = PC_RACES[ed][key], name = species.catalogEntry?.name || species.name || key;
    add("Species", name, species.src, species.hb, b => openProgression(ed, "species", key, "", b, { campaign: true, overviewFirst: true, referenceOptions: compendiumReferenceOptions(b) }), "", "", species);
    for (const lineage of campaignLineageChoices(ed, key)) {
      const entry = species.subs[lineage];
      if (!entry.src) continue;
      const label = entry.label || lineage;
      add("Species", label, entry.src, species.hb,
        b => openProgression(ed, "species", key, lineage, b, {
          campaign: true, referenceOptions: compendiumReferenceOptions(b), overviewFirst: !!(playableSpeciesBookOverview(ed, key, lineage, species) ?? playableSpeciesLook(ed, key, lineage))
        }), name);
    }
  }
  if (wants("Background")) for (const name of bgList(ed)) {
    add("Background", name, HB_BG[name]?.src, HB_BG[name], b => openBackgroundReference(ed, name, b, { referenceOptions: compendiumReferenceOptions(b) }));
  }
  if (wants("Feat")) {
    const featRefs = featRefIndex(references, ed); /* 07i: the book's page and full text for each feat */
    for (const feat of featList(ed)) {
      const ref = featRefFor(featRefs, ed, feat), curated = revisedCoreBookOverview(ed, "Feat", feat[0], !feat[5] && !feat[6] && feat[4] === "o");
      add("Feat", feat[0], feat[6], feat[5], b => reference(feat[0], featRulesHTML(ed, feat, ref), b,
        curated ? withBackgroundPage(curated, ref) : featOverview(ed, feat, ref), false),
        "", "", null, type === "Feat" ? [FEAT_CATEGORY[feat[4]] || ref?.cat, featReqText(feat)].filter(Boolean).join(" · ") : "");
    }
  }
  /* 12.15: the Gestalt rules (07dd), with the 2024 rules */
  if (wants("Other rules") && ed === "2024") for (const g of gbCompendiumEntries()) add("Other rules", g.name, null, false, b => reference(g.name, g.html, b), "Gestalt rules", "Gestalt Campaign Rules");
  if (type !== "Monster" || canBrowseMonsters) {
    for (const entry of references || []) {
      if ((entry.ed || "2014") !== ed || !wants(entry.kind) || (entry.kind === "Monster" && !canBrowseMonsters)) continue;
      if (entry.kind === "Species") {
        const label = compendiumSpeciesReferenceName(entry.src, entry.name);
        if (label !== entry.name && playable.has(JSON.stringify(["Species", label.toLowerCase(), entry.src]))) continue;
      }
      let detail = "";
      if (type === "Feat" && entry.kind === "Feat") {
        detail = [entry.cat, entry.details.find(([label]) => /^Prerequisite/i.test(label))?.[1]].filter(Boolean).join(" · ");
      } else if (type === "Item" && entry.kind === "Item") {
        const fields = new Map(entry.details);
        const rarity = fields.get("Rarity");
        const attunement = fields.get("Attunement");
        detail = [fields.get("Type"), rarity && !/^(none|unknown|—)$/i.test(rarity) ? cap1(rarity) : "",
          attunement && !/^(no|none|not required|—)$/i.test(attunement) ? "Requires attunement" : ""].filter(Boolean).join(" · ");
      }
      add(entry.kind, entry.name, entry.src, false,
        button => reference(entry.name, compendiumBookDetail(entry), button, revisedGlossaryBookOverview(ed, entry) ?? archiveSpeciesBookOverview(ed, entry) ?? supplementalSpeciesBookOverview(ed, entry) ?? speciesReferenceLook(ed, entry)
          ?? (entry.kind === "Background" ? backgroundOverview(ed, entry.name, entry, entry.details) : entry.kind === "Feat" ? featReferenceOverview(entry)
            : entry.kind === "Subclass" ? subclassReferenceOverview(ed, entry) : entry.kind === "Class" ? classReferenceOverview(ed, entry) : null), false,
        entry.kind === "Monster" ? ["printing", bsPrintingRef({ n: entry.name, src: entry.src, page: entry.page }, ed)] : null, entry.kind === "Item" ? itemArtIdentity(ed,entry) : null), entry.srdGlossary ? "Rules glossary" : "Book reference", "", null, detail);
    }
  }
  matches.sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name));
  return { rows: matches, notice: (!references ? " · Book references unavailable" : "")
    + (getMonsterIndex && !monsterIndex && !extraMonstersReady ? " · Extra monster search unavailable" : "") };
}

async function compendiumSearch() {
  const request = ++compendium.request;
  const rules = currentSourceRules(), edition = $("#compendiumEdition");
  edition.disabled = !!rules;
  if (rules) edition.value = rules.edition;
  const typeSelect = $("#compendiumType");
  const canBrowseMonsters = !window.Portal?.views || Portal.views.includes("monsters");
  typeSelect.querySelector('option[value="Monster"]').hidden = !canBrowseMonsters;
  if (!canBrowseMonsters && typeSelect.value === "Monster") typeSelect.value = "";
  compendiumClearReader();
  compendiumReaderMode();
  const results = $("#compendiumResults"), query = $("#compendiumQuery").value;
  compendium.rows = [];
  compendium.page = 0;
  // Keep page boundaries stable during the search, including if a phone rotates.
  compendium.pageSize = compendiumPhoneLayout.matches ? COMPENDIUM_PHONE_PAGE_SIZE : COMPENDIUM_PAGE_SIZE;
  $("#compendiumPages").hidden = $("#compendiumPhonePages").hidden = true;
  results.innerHTML = "";
  $("#compendiumCount").textContent = compendiumText(query) ? "Searching…" : "Loading catalog…";
  const { rows: matches, notice } = await compendiumMatches({ query, ed: edition.value, type: typeSelect.value });
  if (request !== compendium.request) return;
  compendium.rows = matches;
  compendium.notice = notice;
  const queued = compendium.sessionEntry;
  compendium.sessionEntry = null;
  const queuedSpeciesSource = queued?.kind === "Species"
    ? ["mpmm","vgm","mtf"].find(src=>queued.source===dmBook(src).name) : null;
  const queuedName = queuedSpeciesSource ? compendiumSpeciesReferenceName(queuedSpeciesSource,queued.name) : queued?.name;
  const queuedIdentity = row => row.kind === queued.kind && row.ed === queued.ed && row.source === queued.source;
  let index = queued ? matches.findIndex(row => queuedIdentity(row) && row.name === queued.name) : -1;
  if (queued && index < 0 && queuedName !== queued.name)
    index = matches.findIndex(row => queuedIdentity(row) && row.name === queuedName);
  if (index >= 0) compendium.page = Math.floor(index / compendium.pageSize);
  renderCompendiumPage();
  if (index >= 0 && location.hash === "#compendium") matches[index].open($(`[data-compendium-result="${index}"]`));
  else if (queued) toast("The queued reference is unavailable in this campaign.");
}
$("#compendiumType").insertAdjacentHTML("beforeend", compendiumTypes.map(type => `<option value="${type}">${type}</option>`).join(""));
$("#compendiumForm").addEventListener("submit", e => { e.preventDefault(); compendiumSearch(); });
$("#compendiumForm").addEventListener("input", compendiumSearch);
function changeCompendiumPage(delta) {
  const page = compendium.page + delta;
  if (page < 0 || page * compendium.pageSize >= compendium.rows.length) return;
  compendiumClearReader();
  compendium.page = page;
  renderCompendiumPage();
  if (compendiumPhoneLayout.matches) {
    const count = $("#compendiumCount");
    count.focus({ preventScroll: true });
    count.scrollIntoView({ block: "start", behavior: "instant" });
  }
}
for (const id of ["#compendiumPrevious", "#compendiumPhonePrevious"])
  $(id).addEventListener("click", () => changeCompendiumPage(-1));
for (const id of ["#compendiumNext", "#compendiumPhoneNext"])
  $(id).addEventListener("click", () => changeCompendiumPage(1));
$("#compendiumResults").addEventListener("click", async e => {
  const queue = e.target.closest("[data-compendium-queue]");
  if (queue) {
    const row = compendium.rows[queue.dataset.compendiumQueue], campaigns = Store.list();
    if (!row || (window.Portal?.views && !Portal.views.includes("tracker"))) return;
    const id = campaigns.length === 1 ? campaigns[0].id
      : await choiceBox("Add to Next Session", row.name, campaigns.map(c => [c.id, c.name]), "Queue entry");
    const campaign = Store.get(id);
    if (campaign) {
      const { kind, name, ed, source } = row;
      enqueueSession(campaign, { type: "compendium", ref: JSON.stringify([kind, name, ed, source]), kind, name, ed, source });
    }
    return;
  }
  const button = e.target.closest("[data-compendium-result]");
  if (button) { ++compendium.readerIntent; compendium.rows[button.dataset.compendiumResult]?.open(button); }
});

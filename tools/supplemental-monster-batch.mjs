// Compile only independently matched archive printings. This is not the production recovery ledger.
import {createHash} from "node:crypto";

const EDS = ["2014", "2024"];
const CR = new Set([0, 1/8, 1/4, 1/2, ...Array.from({length:30}, (_,i)=>i+1)]);
const AB = ["STR","DEX","CON","INT","WIS","CHA"];
const SIZES = "Tiny|Small|Medium|Large|Huge|Gargantuan";
const TYPES = "aberration|beast|celestial|construct|dragon|elemental|fey|fiend|giant|humanoid|monstrosity|ooze|plant|undead";
const SHAPE = new RegExp(`^(${SIZES}) (${TYPES})(?: \\(([^()]+)\\))?, (.+)$`, "i");
const BLOCKS = new Map([["Actions","actions"],["Bonus Actions","bonus"],["Reactions","reacts"]]);
const DEFENSES = new Map([["Senses","senses"],["Languages","lang"],["Damage Resistances","res"],["Damage Immunities","imm"],["Damage Vulnerabilities","vul"],["Condition Immunities","ci"]]);
const N = /^[-+−]\d+$/u;
const EXCLUDED = new Set(["mm-2014"]); // Keep the owner’s exact legacy Monster Manual reference-only policy.
const CANON = s => String(s ?? "").normalize("NFKC").replace(/[‘’]/g,"'").replace(/[–—]/g,"-").replace(/\s+/g," ").trim().toLowerCase();
const TITLE = s => CANON(s).replace(/[^\p{L}\p{N}]/gu,"");
const normName = CANON;
const K = (ed,src,n) => JSON.stringify([ed,src,normName(n)]);
const numeric = s=>Number(s.replace("−","-"));
const CANDIDATE_META = ["ed","src","page","n","sourceDigest","statBlock"];
const normalizedArchiveName = row => {
  const suffix = " (" + row.source_code + ")";
  return row.name.toLowerCase().endsWith(suffix.toLowerCase()) ? row.name.slice(0,-suffix.length) : row.name;
};
const bookEdition = (row, ed) => String(row.ed ?? ed);
const blockedReference = row => row.monsterContentStatus === "reference_only" || !!(row.ref || row.referenceOnly || row.referenceSummary || row.rulesSummary || row.pend);
const validPage = page => Number.isSafeInteger(page) && page > 0;
const simpleBonus = /^[\p{L} ]+ [−+-]\d+$/u;

function readStats(raw, source, page, ed) {
  if (typeof raw !== "string" || raw.length < 80 || raw.length > 24000 || /[\x00-\x08\uFFFD]/u.test(raw) || /\{@|<!--|<\/?[a-z]/i.test(raw)) throw Error("block-text");
  const lines = raw.replace(/\r\n/g,"\n").split("\n").map(x=>x.trim()).filter(Boolean);
  const shape = SHAPE.exec(lines.shift() || "");
  if (!shape) throw Error("creature-type-or-alignment");
  const ac = /^Armor Class (\d+)(?: \(([^()]+)\))?$/.exec(lines.shift() || "");
  const hp = /^Hit Points (\d+) \((\d+d(?:4|6|8|10|12|20)(?: [−+-] \d+)?)\)$/.exec(lines.shift() || "");
  const move = /^Speed (.+)$/.exec(lines.shift() || "");
  if (!ac || !hp || !move ||
    !/^(?:\d+ ft\.|(?:burrow|climb|fly|swim) \d+ ft\.)(?: \(hover\))?(?:, (?:burrow|climb|fly|swim) \d+ ft\.(?: \(hover\))?)*$/.test(move[1])) throw Error("nonstatic-defenses-hp-or-speed");

  const scoresLine = lines.shift() || "";
  const scoreRE = new RegExp(`^\s*${AB.map(n=>n+" (\\d+) \\(([−+-]\\d+)\\)").join(" ")}$`, "u");
  const score = scoreRE.exec(scoresLine);
  if (!score) throw Error("ability-score-format");
  const scores = AB.map((_,i)=>Number(score[1+i*2]));
  const modifiers = AB.map((_,i)=>numeric(score[2+i*2]));
  if (scores.some((n,i)=>n < 1 || n > 30 || modifiers[i] !== Math.floor((n-10)/2))) throw Error("ability-score-values");

  let section = "header", sourceSeen = false, explicitInit = false, init = modifiers[1], cr, xp;
  const fields = {}, lists = {traits:[], actions:[], bonus:[], reacts:[]}, seen = new Set();
  for (const line of lines) {
    const sourceLine = /^Source\. (.+), page (\d+)\.$/.exec(line);
    if (sourceLine) {
      if (section !== "traits" || sourceSeen || TITLE(sourceLine[1]) !== TITLE(source) || Number(sourceLine[2]) !== page) throw Error("embedded-source-mismatch");
      sourceSeen = true; continue;
    }
    if (BLOCKS.has(line)) {
      const block = BLOCKS.get(line);
      if (!sourceSeen || seen.has(block) || block !== "actions" && !seen.has("actions")) throw Error("section-order");
      if ([...BLOCKS.values()].includes(section) && !lists[section].length) throw Error("empty-section");
      section = block; seen.add(block); continue;
    }
    if (/^(?:Legendary Actions|Lair Actions|Mythic Actions|Regional Effects)\b/i.test(line)) throw Error("boss-or-regional-rules");

    if (section === "header") {
      const change = /^Initiative ([−+-]\d+) \((\d+)\)$/.exec(line);
      if (change) {
        if (explicitInit || !N.test(change[1]) || numeric(change[1])+10 !== Number(change[2])) throw Error("initiative-format");
        explicitInit = true; init = numeric(change[1]); continue;
      }
      const challenge = /^Challenge (\d+\/\d+|\d+)(?: \(([\d,]+) XP\))?$/.exec(line);
      if (challenge) {
        const [a,b] = challenge[1].split("/").map(Number);
        cr = a/(b??1); xp = challenge[2] === undefined ? undefined : Number(challenge[2].replace(/,/g,""));
        if (!CR.has(cr) || cr === 0 && xp === undefined || ed === "2024" && !explicitInit || xp !== undefined && !Number.isSafeInteger(xp)) throw Error("challenge-or-initiative");
        section = "traits"; continue;
      }
      if (/^Challenge\b/.test(line)) throw Error("challenge-or-initiative");
      const fixed = /^(Saving Throws|Skills|Damage Resistances|Damage Immunities|Damage Vulnerabilities|Condition Immunities|Senses|Languages) (.+)$/.exec(line);
      if (!fixed || seen.has(fixed[1])) throw Error("unsupported-stat-field");
      const [_,k,v] = fixed; seen.add(k);
      if (k === "Saving Throws" || k === "Skills") {
        const list = v.split(", ");
        if (!list.every(x=>simpleBonus.test(x))) throw Error("variable-save-or-skill");
        /* the archive writes "Sleight Of Hand"; the Forge uses the book's spelling (test:monsterqa) */
        fields[k === "Skills" ? "skills" : "saves"] = list.map(x => x.replace(/^Sleight Of Hand\b/, "Sleight of Hand"));
      } else fields[DEFENSES.get(k)] = v;
      continue;
    }

    if (section === "traits" && sourceSeen) throw Error("text-after-source");
    const text = /^(.+?)\. +(.+)$/u.exec(line);
    if (!text || text[1].length > 120 || /^[–—*|]|\s[–—*|]$/.test(text[1]) || /\.(?:\s|$)/.test(text[1])) throw Error("unsupported-feature-format");
    const [,title,detail] = text;
    if (/\b(?:spellcasting|summon(?:ing|s)?|conjure(?:s)?|shape-?shift(?:ing)?|change shape|alternate form|legendary resistance|lair action|regional effect|mythic trait)\b/i.test(title) ||
       /\b(?:see (?:the )?stat block|using the statistics|your (?:spellcasting ability|spell attack modifier|proficiency bonus|spell save DC)|\d+ \+ (?:the spell(?:'s|’s) level|your)|proficiency bonus \(PB\))\b/i.test(detail)) throw Error("external-dependency-or-dynamic");
    if (lists[section].some(([n])=>normName(n)===normName(title))) throw Error("duplicate-feature-label");
    lists[section].push([title,detail]);
  }
  if (!sourceSeen || !lists.actions.length || !fields.senses || !fields.lang || [...BLOCKS.values()].some(k=>seen.has(k) && !lists[k].length)) throw Error("incomplete-stat-block");
  return {
    size:shape[1].toLowerCase(), type:shape[2].toLowerCase(), ...(shape[3] ? {sub:shape[3]} : {}), al:shape[4],
    ac:Number(ac[1]), acd:ac[2] ?? "", hp:Number(hp[1]), hd:hp[2].replace(/\s+/g,"").replace("−","-"),
    speed:move[1], scores, ...fields, init, cr, ...(xp===undefined ? {} : {xp}), ...lists,
    env:[]
  };
}

function anchorsFor(core, extras, refs) {
  const out = new Map();
  const set = (ed, x, n, location, index=undefined) => {
    if (!x.src) return;
    const key=K(ed,x.src,n);
    if (!out.has(key)) out.set(key,[]);
    out.get(key).push({row:x, location, index});
  };
  for (const ed of EDS) core[ed].forEach((x,i)=>set(ed,x,x.n,"core",i));
  extras.forEach((x,i)=>EDS.filter(ed=>!x.ed || x.ed==="both" || x.ed===ed).forEach(ed=>set(ed,x,x.n,"extra",i)));
  refs.filter(x=>x.kind==="Monster").forEach(x=>set(bookEdition(x,"2014"),x,x.name,"reference"));
  return out;
}
function targetFor(index, ed, src, n, page) {
  if (EXCLUDED.has(src)) throw Error("source-reference-only");
  const entries = index.get(K(ed,src,n)) ?? [];
  const materialized = entries.filter(x=>x.location!=="reference");
  if (materialized.some(x=>!blockedReference(x.row))) throw Error("existing-playable");
  if (materialized.some(x=>x.location==="core" || x.row.ed!==ed || x.row.recoveryId)) throw Error("existing-core-shared-or-recovered");
  if (materialized.length > 1) throw Error("ambiguous-catalog-printing");
  if (entries.some(x=>x.row.page !== page)) throw Error("catalog-page-conflict");
  if (!entries.length || entries.filter(x=>x.location==="reference").length > 1) throw Error(entries.length ? "ambiguous-reference-printing" : "no-exact-catalog-anchor");
  return materialized[0] ?? entries[0];
}
function verifyAnchor(anchor, stats) {
  if (anchor.location === "extra") {
    for (const k of ["cr","ac","hp","scores"]) if (JSON.stringify(anchor.row[k]) !== JSON.stringify(stats[k])) throw Error("existing-stat-conflict");
    return;
  }
  const d = Object.fromEntries(anchor.row.details ?? []);
  if (!["Size","Creature type","Challenge rating","Armor class","Hit points","Speed","Ability scores","Actions"].every(k=>typeof d[k]==="string" && d[k].trim()))
    throw Error("insufficient-stored-stat-evidence");
  const canonNum = x => CANON(x).replace(/\s/g,"").replace(/−/g,"-");
  const same = (k,v,key=CANON) => {
    if (d[k] != null && key(d[k]) !== key(v)) throw Error("catalog-conflict-" + k.toLowerCase().replace(/\s/g,"-"));
  };
  const crKey=x=>{
    const t=canonNum(x);
    if (/^\d+\/\d+$/.test(t)) {
      const [a,b]=t.split("/").map(Number); return String(a/b);
    }
    return t;
  };
  same("Challenge rating",stats.cr,crKey);
  same("Armor class",stats.ac,canonNum); same("Hit points",stats.hp,canonNum);
  same("Hit dice",stats.hd,canonNum);
  same("Size",stats.size); same("Creature type",stats.type);
  const speedKey=s=>CANON(s).replace(/^walk /,"").split(/,\s*/).sort().join(", ");
  // The original reference writer serializes movement numbers but did not record hover.
  same("Speed",stats.speed,s=>speedKey(d.Speed?.includes("(hover)")?s:s?.replace(/ \(hover\)/g,"")));
  same("Passive Perception",/passive perception (\d+)/i.exec(stats.senses)?.[1],canonNum);
  if (d["Ability scores"] != null) {
    const keys=Array.from(d["Ability scores"].matchAll(/\b(STR|DEX|CON|INT|WIS|CHA) (\d+)\b/g),m=>[m[1],Number(m[2])]);
    if (keys.length!==AB.length || keys.some(([k,v],i)=>AB[i]!==k || stats.scores[i]!==v)) throw Error("catalog-stat-or-section-conflict");
  }
  for (const [k,section] of [["Traits","traits"],["Actions","actions"],["Bonus actions","bonus"],["Reactions","reacts"],["Legendary actions","legend"]]) {
    // Older references stripped ranged recharge notation to the lower number,
    // and left a source tag for the single-outcome Recharge 6.
    const headingKey=s=>CANON(s)
      .replace(/ \(recharge ([2-5])-6\)/g," $1")
      .replace(/ \(recharge 6\)/g," {@recharge}");
    same(k,(stats[section] ?? []).map(([name])=>name).join(", "),headingKey);
  }
}
function exactBooks(books) {
  const out = new Map();
  for (const [src,{name}] of Object.entries(books)) {
    const nameKey = TITLE(name);
    out.set(nameKey,[...(out.get(nameKey) ?? []),src]);
  }
  return out;
}

export function screenSupplementalMonsters(rows, core, extras, refs, books) {
  const index=anchorsFor(core, extras, refs), byTitle=exactBooks(books),
    accepted=[], held={}, frequencies=new Map(), counts={added:0, replaced:0};
  const candidateKey = row => {
    if (!row || typeof row!=="object") return null;
    const sources = byTitle.get(TITLE(row.source)) ?? [];
    return sources.length===1 && typeof row.name==="string" && typeof row.source_code==="string"
      ? K(row.rules,sources[0],normalizedArchiveName(row)) : null;
  };
  for (const row of rows) {
    const key=candidateKey(row);
    if (key!==null) frequencies.set(key,(frequencies.get(key) ?? 0)+1);
  }
  for (const row of rows) {
    try {
      if (!row || row.kind!=="monster" || typeof row.name!=="string" || typeof row.source_code!=="string" || !EDS.includes(row.rules)) throw Error("invalid-identity");
      if (!validPage(row.page)) throw Error("missing-page");
      const bookIds=byTitle.get(TITLE(row.source)) ?? [];
      if (bookIds.length !== 1) throw Error(bookIds.length ? "ambiguous-book-title" : "unknown-book");
      const src=bookIds[0], ed=row.rules, short=normalizedArchiveName(row), key=K(ed,src,short);
      if (books[src].ed && books[src].ed !== ed) throw Error("book-edition-mismatch");
      if (frequencies.get(key)!==1) throw Error("duplicate-archive-printing");
      const ref=targetFor(index,ed,src,short,row.page);
      verifyAnchor(ref,readStats(row.stat_block,books[src].name,row.page,ed));
      const n=ref.row.n ?? ref.row.name;
      accepted.push({n,src,ed,page:row.page,sourceDigest:sha(row.stat_block),statBlock:row.stat_block});
      counts[ref.location==="extra"?"replaced":"added"]++;
    } catch (e) { held[e.message]=(held[e.message]??0)+1; }
  }
  accepted.sort((a,b)=>(a.ed>b.ed)-(a.ed<b.ed)||(a.src>b.src)-(a.src<b.src)||(a.page-b.page)||(a.n>b.n)-(a.n<b.n));
  return {accepted,held,counts};
}
const sha = text => createHash("sha256").update(text).digest("hex");

export function readSupplementalMonsterBatch(read) {
  const base = "data/supplemental-monsters/";
  const {version,count,shards} = JSON.parse(read(base+"index.json"));
  if (version!==1 || !Number.isSafeInteger(count) || count<1 || !Array.isArray(shards) ||
    !shards.length || shards.length>99 || shards.some((p,i)=>p!==String(i+1).padStart(2,"0")+".json"))
    throw Error("Supplemental monsters: invalid shard index");
  const out = shards.flatMap(file=>{
    const text = read(base+file);
    const rows = JSON.parse(text);
    if (Buffer.byteLength(text)>64_000 || !Array.isArray(rows) || !rows.length) throw Error("Supplemental monsters: invalid shard");
    return rows;
  });
  if (out.length!==count) throw Error("Supplemental monsters: shard count mismatch");
  return out;
}
export function appendSupplementalMonsterBatch(extras, core, batch, books, refs, notes = {}) {
  const index = anchorsFor(core, extras, refs), next = extras.slice(), seen = new Set();
  if (!Array.isArray(batch)) throw Error("Supplemental monsters: invalid batch");
  for (const candidate of batch) {
    const {n,src,ed,page,sourceDigest,statBlock}=candidate;
    const fail = why => { throw new Error(`Supplemental monster ${n ?? "(unknown)"}: ${why}`); };
    if (Object.keys(candidate).some(k=>!CANDIDATE_META.includes(k)) || typeof n !== "string" || !n.trim() ||
      !EDS.includes(ed) || !Object.hasOwn(books,src) || books[src].ed && books[src].ed!==ed ||
      !validPage(page) || typeof statBlock!=="string" || sourceDigest!==sha(statBlock)) fail("invalid provenance");
    const key=K(ed,src,n);
    if (seen.has(key)) fail("duplicate printing");
    seen.add(key);
    try {
      const t=targetFor(index,ed,src,n,page);
      if ((t.row.n ?? t.row.name)!==n) throw Error("noncanonical name");
      const stats=readStats(statBlock,books[src].name,page,ed);
      verifyAnchor(t,stats);
      const desc = [t.row.desc,t.row.look,notes[src]?.[n]].find(x=>typeof x==="string" && x.trim()) ?? "";
      const row={n,src,ed,page,...stats,desc,full:true,archiveMonster:true,manualEffects:true};
      if (t.location==="extra") {
        // Position is part of the old UI ID; preserve existing explicit keys as well.
        for (const k of ["id","key"]) if (Object.hasOwn(t.row,k)) row[k]=t.row[k];
        next[t.index]=row;
      } else next.push(row);
    } catch (e) { fail(e.message); }
  }
  return next;
}

/* 07da-gestalt-fight.js: Gestalt characters in a Campaign Tracker party, its Party glance and the fight window (Run It;
   handoff 8.20). The Tracker and fight code read a party character's hp, hpCur, ac, passive, init, spell.dc, conds, exh,
   death and conc; gbFightPC gives them a Gestalt record through a Proxy: worked-out numbers are read from gestaltStats,
   everything else (and every write: conditions, Concentration, XP) goes to the record itself, so pcPersist saves it.
   Damage and healing go through gbActApply (temporary hit points first, the Concentration save, 0 hit points). */
const GB_FIGHT = new WeakMap();
function gbFightPC(rec) {
  if (GB_FIGHT.has(rec)) return GB_FIGHT.get(rec);
  const p = new Proxy(rec, { get(t, k) {
    /* a homebrew class this device doesn't have: no worked-out numbers, nothing that fails */
    if (gbMissingClass(t) && ["hp", "ac", "passive", "init", "spell"].includes(k)) return k === "spell" ? null : k === "hp" ? Math.max(1, +t.hpCur || 1) : k === "init" ? 0 : 10;
    /* main's fight window rolls saves from scores, modifiers, proficiency and save proficiencies (2026-12-01) */
    if (k === "mods" || k === "scores" || k === "prof" || k === "saves") {
      if (gbMissingClass(t)) return k === "saves" ? [] : k === "prof" ? 2 : Object.fromEntries(AB.map(a => [a, k === "mods" ? 0 : 10]));
      return gestaltView(t)[k];
    }
    if (k === "hp") return gestaltStats(t).hp.max;
    if (k === "ac") return gestaltStats(t).ac.value;
    if (k === "passive") return gestaltStats(t).passive;
    if (k === "init") return gestaltStats(t).init.value;
    if (k === "hpCur") return gbHpCur(t);
    if (k === "level") return t.characterLevel;
    /* the fight window fills spell DCs in as a number: the higher of the two classes' */
    if (k === "spell") { const cs = gestaltCasting(t).classes; return cs.length ? { dc: Math.max(...cs.map(x => x.dc)), atk: Math.max(...cs.map(x => x.atk)) } : null; }
    return Reflect.get(t, k);
  } });
  GB_FIGHT.set(rec, p); return p;
}
/* a party character by id: a Standard sheet, or a playable Gestalt one seen through gbFightPC */
function partyPCById(id) {
  const s = standardPCById(id); if (s) return s;
  const r = PCS.roster.find(c => c.id === id && CharacterProgression.isGestalt(c) && c.gestaltBuild && !GP.gestaltRecordError(c));
  return r ? gbFightPC(r) : null;
}
/* damage, healing and temporary hit points from the Tracker and the fight window */
function gbActApply(c, amount, kind) {
  const max = gbHpMax(c), cur = gbHpCur(c), n = Math.max(0, Math.trunc(+amount || 0)), temp = Number.isInteger(c.hpTemp) ? c.hpTemp : 0;
  if (kind === "heal") {
    if (gbDeath(c).dead) return `${c.name} is dead.`;
    const v = Math.min(max, cur + n); c.hpCur = v; const notes = gbHpChanged(c, cur, v); pcPersist();
    return `${c.name} regains ${v - cur} hit points (${v}/${max}).${notes.length ? " " + notes.join(". ") + "." : ""}`;
  }
  if (kind === "temp") { if (n > temp) { c.hpTemp = Math.min(9999, n); pcPersist(); return `${c.name} has ${n} temporary hit points.`; } return `${c.name} keeps their ${temp} temporary hit points (they don't stack).`; }
  let left = n; const use = Math.min(temp, left); if (use) { c.hpTemp = temp - use || ""; left -= use; }
  const notes = [];
  if (cur === 0 && left > 0) {
    const d = gbDeath(c);
    if (left >= max) { c.death = { ...d, dead: true, f: 3 }; notes.push("Damage at 0 hit points at least the maximum: dies"); }
    else if (!d.dead) { d.f = Math.min(3, d.f + 1); d.stable = false; if (d.f >= 3) d.dead = true; c.death = d; notes.push(d.dead ? "Third failed death save: dies" : `A failed death save (${d.f}/3; two for a critical hit)`); }
  } else {
    const v = Math.max(0, cur - left); c.hpCur = v;
    if (v === 0 && left - cur >= max) { c.death = { s: 0, f: 3, dead: true }; notes.push("Massive damage: dies outright"); }
    else {
      /* the fight window prompts for the save from concCheck, as for any character; temporary hit points still count as damage taken */
      if (v > 0 && c.conc && n > 0) { c.concCheck = Math.min(30, Math.max(10, Math.floor(n / 2))); notes.push(`Concentration save for ${c.conc.spell}: Constitution DC ${c.concCheck}`); }
      notes.push(...gbHpChanged(c, cur, v));
    }
  }
  pcPersist();
  return `${c.name} takes ${n} damage (${gbHpCur(c)}/${max}${Number.isInteger(c.hpTemp) && c.hpTemp ? `, ${c.hpTemp} temp left` : ""}).${notes.length ? " " + notes.join(". ") + "." : ""}`;
}
/* joining a Campaign Tracker party (this device's campaigns; campaign play on the server comes with Phase 10) */
/* "Fighter / Wizard", or with several classes on a track (§16.1) "Fighter + Rogue / Warlock" */
const gbTrackNames = c => ["A", "B"].map(id => gbTracks(c).filter(t => t.id === id).map(t => t.classId).join(" + ")).join(" / ");
function gbPartyFields(c) { const t = gbTracks(c); return { name: c.name, cls: `${c.race} ${gbTrackNames(c)} (Gestalt)`, level: c.characterLevel, notes: `Gestalt (${gbVariantName(c.gestaltVariant)}): ${t.map(x => `${x.classId} ${x.level}${gbSubclassName(x.subclassId) ? ` · ${gbSubclassName(x.subclassId)}` : ""}`).join(" / ")}` }; }
function gestaltPartyHTML(c) {
  if (window.Portal?.privateMode?.()) return Portal.privateActions(c);
  /* signed in to a shared campaign: join or leave the campaign's party, as a Standard sheet does (main, 2026-12-01) */
  if (window.Portal?.cloud) {
    if (pcIsDraft(c) || typeof Portal.changeParty !== "function") return "";
    const joined = Portal.inParty(c.id), name = Portal.campName();
    return `<div class="pc-actions" data-gbparty><span class="muted">${joined ? `In the ${esc(name)} party` : `Private sheet · ${esc(name)}`}</span><button class="btn ${joined ? "" : "primary "}sm" type="button" data-gbact="${joined ? "leaveParty" : "joinParty"}">${joined ? "Remove from campaign party" : "+ Add to campaign party"}</button></div>${Portal.privateActions?.(c) || ""}`;
  }
  const list = Store.list(); if (!list.length) return window.Portal?.privateActions?.(c) || "";
  const inParty = list.filter(k => (k.party || []).some(p => p.pcId === c.id)).map(k => k.name);
  return `<div class="pc-actions" data-gbparty><select class="campSelect" data-gbcamp aria-label="Campaign">${list.map(k => `<option value="${esc(k.id)}" ${k.id === activeId ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select><button class="btn primary sm" type="button" data-gbact="camp">+ Add to campaign party</button>${inParty.length ? `<small class="muted">In: ${esc(inParty.join(", "))}</small>` : ""}</div>${window.Portal?.privateActions?.(c) || ""}`;
}

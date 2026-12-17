/* 12-level-homebrew-feats.js: Level up and subclass choice, the Homebrew tab, and the Feats tab. */

/* ======================= Level up & subclass choice ======================= */
/* plain: no orange button (the Characters tab's sheet keeps one main action, Save to My characters) */
function lvBarHTML(c, plain, noSub) {
  const id = esc(c.id), max = c.level >= 20, sl = subclassLevel(edOf(c), c.cls);
  return `<div class="lv-bar">
    <button class="btn ${plain ? "" : "primary "}sm" type="button" data-lvup="${id}" ${max || totalLv(c) >= 20 ? "disabled" : ""}>${max || totalLv(c) >= 20 ? "Level 20 (max)" : (c.multi || []).length ? `Level up ${esc(c.cls)} to ${c.level + 1}` : `Level up to ${c.level + 1}`}</button>
    ${totalLv(c) < 20 ? `<button class="btn sm" type="button" data-mcup="${id}" title="Take a level in another class (multiclassing)">＋ Another class</button>` : ""}
    ${(() => { const nx = xpNext(c), xp = +c.xp || 0; return nx === null ? "" : xp >= nx ? `<span class="tag gold lv-ready">✨ Enough XP for level ${totalLv(c) + 1}</span>` : xp ? `<span class="muted" style="font-size:13px">XP ${xp.toLocaleString()} / ${nx.toLocaleString()}</span>` : ""; })()}
    ${(c.multi || []).filter(x => +x.lv > 0).map(x => `<span class="tag">${esc(x.cls)} ${x.lv}${x.subclass ? ` · ${esc(x.subclass)}` : ""}<button type="button" class="icon-btn" data-mcdown="${id}|${esc(x.cls)}" title="Remove a ${esc(x.cls)} level" aria-label="Remove a ${esc(x.cls)} level">−</button></span>`).join("")}
    ${noSub ? "" : needsSubclass(c) ? `<span class="lv-need">⚠ ${esc(c.cls)} subclass not chosen</span><button class="btn sm" type="button" data-subpick="${id}">Choose subclass</button>`
      : c.subclass ? `<span class="tag gold" title="${esc(subclassDesc(c.subclass))}">${esc(c.subclass)}</span><button class="btn sm" type="button" data-subchange="${id}" title="Pick a different ${esc(c.cls)} subclass, for example the book version instead of a homebrew copy">Change</button>`
      : `<span class="muted" style="font-size:14px">Subclass at level ${sl}</span>`}
  </div>`;
}
// True when the homebrew effects this character would get now differ from the ones on its sheet.
function hbStale(c) {
  if (!HB.list.length && !c.hbSig) return false;
  try { return lvBuild(c, c.level, c.asiPicks || undefined).hbSig !== (c.hbSig || ""); } catch { return false; }
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-hbupdate]"); if (!b) return;
  const c = pcById(b.dataset.hbupdate); if (!c) return;
  const cur = c.hpCur; pcLevelTo(c, c.level); if (cur !== undefined && cur !== "") c.hpCur = Math.min(+cur, c.hp);
  pcRefresh(c); toast(`${c.name}'s sheet now matches the homebrew`);
});
const pcById = id => (pcUsesStandardRules(currentPC) && currentPC.id === id ? currentPC : standardPCById(id)) || null;
function pcRefresh(c) {
  if (currentPC && currentPC.id === c.id) renderPC();
  pcPersist(); renderRoster();
  if (location.hash === "#roster" && RC.id === c.id) renderRosterMain();
}
const LV = { c: null, to: 0, pick: "", onlySub: false, change: false, back: null, asi: null };
const lvBuild = (c, to, picks) => {
  const n=generateCharacter({ seed: c.seed || c.id, name: c.name, race: c.race, ed: edOf(c), sub: c.sub || (c.race === "Dragonborn" && c.ancestry) || "none", ancestry: c.ancestry || undefined, cls: c.cls, bg: c.bg, level: to, subclass: c.subclass || "none", asiPicks: picks, bonusFeats: c.bonusFeats || undefined, bgAsiLegacy: c.bgAsiLegacy || undefined, ...pcKeep(c), method: c.method || "array", bonus: c.bonus || "flex", custom: c.customData || undefined });
  if(c.choices&&edOf(n)==="2024"&&clsLv(n,"Warlock")>=2){
    const preview={...n,choices:c.choices};
    syncWarlockLessonFeats(preview);
    n.hp=preview.hp;
    n.init+=warlockLessonAlertBonus(preview);
  }
  return n;
};
const lvHasAsi = (c, to) => (classData(edOf(c), c.cls).asi || [4, 8, 12, 16, 19]).includes(to);
// The choice as stored on the character: { str: 2 }, { str: 1, con: 1 } or { feat: "Alert" }; null while incomplete.
function featAbilityOptions(c,F,scores,max,saves=c.saves||[]){
  return featAbs(F).filter(a=>(+scores[a]||0)+1<=max&&!(edOf(c)==="2024"&&F?.[0]==="Resilient"&&saves.includes(a)));
}
function lvAsiPick() {
  const A = LV.asi; if (!A) return null;
  if (A.mode === "feat") {
    const name = A.feat.trim().slice(0, 80); if (!name) return null;
    const F = featInfo(edOf(LV.c), name), max = F && F[4] === "b" ? 30 : 20, open = featAbilityOptions(LV.c,F,LV.cur,max,LV.preFeatSaves||LV.c.saves||[]);
    if (!open.length) {
      if(edOf(LV.c)==="2024"&&name==="Resilient")return null;
      const prior=LV.c.asiPicks?.[LV.to];
      if(edOf(LV.c)==="2024"&&["Magic Initiate","Skilled"].includes(name)){
        if(prior?.feat===name&&!prior.repeatId)return {feat:name};
        return {feat:name,repeatId:prior?.feat===name&&prior.repeatId?prior.repeatId:uid("feat")};
      }
      return { feat: name };
    }
    const ab = open.length === 1 ? open[0] : open.includes(A.featAb) ? A.featAb : ""; if (!ab) return null;
    const pk=max===30?{feat:name,[ab]:1,max}:{feat:name,[ab]:1};
    if(edOf(LV.c)==="2024"&&name==="Elemental Adept"){
      const prior=LV.c.asiPicks?.[LV.to];
      if(prior?.feat!==name||prior.repeatId)pk.repeatId=prior?.repeatId&&prior.feat===name?prior.repeatId:(A.elementalRepeatId||(A.elementalRepeatId=uid("feat")));
    }
    return pk;
  }
  if (A.mode === "one") return A.a ? { [A.a]: 2 } : null;
  return A.a && A.b && A.a !== A.b ? { [A.a]: 1, [A.b]: 1 } : null;
}
function lvPicks(c, to, pick) { const P = {}; Object.entries(c.asiPicks || {}).forEach(([k, v]) => { if (+k < to) P[k] = v; }); if (pick) P[to] = pick; return P; }
function lvGains(c, to) {
  const sub = !c.subclass && LV.c === c && LV.pick ? LV.pick : null; /* the subclass being chosen in this window */
  const n = lvBuild(sub ? { ...c, subclass: sub } : c, to, lvPicks(c, to, lvAsiPick() || (lvHasAsi(c, to) ? { feat: "-" } : null)));
  const g = [`Hit points ${c.hp} → <b>${n.hp}</b> (+${n.hp - c.hp})`];
  if (n.prof !== c.prof) g.push(`Proficiency bonus ${sgn(c.prof)} → <b>${sgn(n.prof)}</b>`);
  const C = classData(edOf(c), c.cls);
  n.feats.filter(f => f.l === to && !f.f.startsWith("Subclass: ") && !f.f.startsWith("Ability Score") && !f.f.startsWith("Feat: ")).forEach(f => { const d = featDesc(f.f, n); g.push(`<b>${esc(f.f)}</b>${d ? ` — ${esc(d)}` : ""}`); });
  if (n.spell && c.spell) {
    if (n.spell.note && n.spell.note !== c.spell.note) g.push(esc(cap1(n.spell.note)));
    else if (!n.spell.note && n.spell.slots.join() !== c.spell.slots.join()) g.push(`Spell slots: ${n.spell.slots.map((x, i) => `L${i + 1}×${x}`).join(" ") || "none"}`);
    if (n.spell.max > c.spell.max) g.push(`You can now cast level ${n.spell.max} spells`);
  }
  if (n.spell && !c.spell) { /* spellcasting starts now (e.g. Eldritch Knight, Arcane Trickster) */
    const b = spellLimits({ ...c, level: to, subclass: sub || c.subclass, spell: n.spell, mods: n.mods });
    g.push(`<b>Spellcasting</b> (${AB_NAME[n.spell.ab] || "INT"}): ${n.spell.note ? esc(n.spell.note) : `spell slots ${n.spell.slots.map((x, i) => `L${i + 1}×${x}`).join(" ")}`}${b ? `, ${b.n} spells ${b.word}${b.cantrips ? ` and ${b.cantrips} cantrips` : ""}` : ""}`);
  }
  if (c.spell && castOf(c.cls, c.subclass)) { const a = spellLimits(c), b = spellLimits({ ...c, level: to, spell: n.spell, mods: n.mods }); if (b && a && (b.n > a.n || b.cantrips > a.cantrips)) g.push(`Spells ${b.word}: ${a.n} → <b>${b.n}</b>${b.cantrips > a.cantrips ? `, cantrips ${a.cantrips} → <b>${b.cantrips}</b>` : ""}`); }
  return g;
}
function lvAsiHTML(c, to) {
  const A = LV.asi, cur = LV.cur; // scores before this level's points
  const room = n => a => cur[a] + n <= 20;
  const opt = (sel, ok, skip) => `<option value="">Choose…</option>${AB.filter(a => a !== skip).map(a => `<option value="${a}" ${sel === a ? "selected" : ""} ${ok(a) ? "" : "disabled"}>${AB_FULL[a]} ${cur[a]} → ${Math.min(20, cur[a] + (A.mode === "one" ? 2 : 1))}${ok(a) ? "" : " (max 20)"}</option>`).join("")}`;
  const modes = [["one", "+2 to one score"], ["two", "+1 to two scores"], ["feat", "Take a feat instead"]];
  return `<div class="sec-h" style="margin-top:6px"><h3>Ability Score Improvement</h3></div>
    <p class="hint" style="margin:4px 0 8px">Spend 2 points: +2 to one score or +1 to two. No score can go above 20.${edOf(c) === "2024" ? " In the 2024 rules this is the Ability Score Improvement feat, or you can pick another feat." : " With your DM's OK you can take a feat instead."}</p>
    <div class="seg" role="radiogroup" aria-label="Ability Score Improvement">${modes.map(([v, l]) => `<label class="opt"><input type="radio" name="lvAsiMode" value="${v}" ${A.mode === v ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>
    <div class="row" style="margin-top:10px;flex-wrap:wrap">${A.mode === "feat"
      ? lvFeatHTML(c)
      : A.mode === "one" ? `<label class="lbl" style="margin:0;flex:1 1 220px">+2 to<select data-lvasi="a">${opt(A.a, room(2))}</select></label>`
      : `<label class="lbl" style="margin:0;flex:1 1 200px">+1 to<select data-lvasi="a">${opt(A.a, room(1), A.b)}</select></label><label class="lbl" style="margin:0;flex:1 1 200px">and +1 to<select data-lvasi="b">${opt(A.b, room(1), A.a)}</select></label>`}</div>`;
}
function lvFeatHTML(c) {
  const A = LV.asi;
  if (!A.feat) return `<button class="btn primary" type="button" data-featopen>✦ Choose a feat…</button>`;
  const F = featInfo(edOf(c), A.feat), max = F && F[4] === "b" ? 30 : 20, abs = featAbs(F), open = featAbilityOptions(c,F,LV.cur,max,LV.preFeatSaves||c.saves||[]);
  return `<div class="pick on feat-chosen"><b>${esc(A.feat)}</b>${F && F[5] ? ` <span class="tag gold">Homebrew</span>` : F && F[6] ? ` <span class="tag">${esc(dmBook(F[6]).short)}</span>` : F && F[4] ? ` <span class="tag">${FEAT_GROUPS[F[4]]}</span>` : ""}<small>${esc(F ? F[3] : "Your own feat — note its details under Features after levelling up.")}</small></div>
    ${open.length > 1 ? `<label class="lbl" style="margin:0;flex:1 1 220px">+1 from the feat to<select data-lvfeatab><option value="">Choose…</option>${abs.map(a => `<option value="${a}" ${A.featAb === a ? "selected" : ""} ${open.includes(a) ? "" : "disabled"}>${AB_FULL[a]} ${LV.cur[a]} → ${Math.min(max, LV.cur[a] + 1)}${open.includes(a) ? "" : ` (max ${max})`}</option>`).join("")}</select></label>`
      : open.length === 1 ? `<p class="hint" style="margin:0;flex:1 1 220px">Also +1 ${AB_FULL[open[0]]} (${LV.cur[open[0]]} → ${LV.cur[open[0]] + 1}).</p>` : ""}
    <button class="btn sm" type="button" data-featopen style="flex:0 0 auto;align-self:flex-end">Change feat</button>`;
}
/* ---- feat picker: pops out over the level-up window ---- */
const FP = { q: "", grp: "" };
function featOpen() {
  let m = $("#featModal");
  if (!m) {
    document.body.insertAdjacentHTML("beforeend", `<div id="featModal" role="dialog" aria-modal="true" aria-labelledby="featTitle"><div class="box">
      <div class="row" style="align-items:center"><h3 id="featTitle" style="flex:1;margin:0">Choose a feat</h3><button class="btn sm" type="button" data-featclose style="flex:0 0 auto">✕ Close</button></div>
      <div class="row" style="margin-top:10px;flex-wrap:wrap"><input type="search" id="featQ" autocomplete="off" placeholder="Search feats, e.g. armor, spell, speed" aria-label="Search feats" style="flex:2 1 240px"><div id="featGrp" class="row" style="flex:1 1 auto;gap:6px;flex-wrap:wrap"></div></div>
      <div id="featList"></div>
      <div class="row" style="margin-top:10px;flex-wrap:wrap;align-items:flex-end"><label class="lbl" style="margin:0;flex:1 1 240px">Not listed? Type your own feat<input type="text" id="featOwn" maxlength="80" placeholder="Feat name"></label><button class="btn" type="button" data-featown style="flex:0 0 auto">Use this feat</button></div>
    </div></div>`);
    m = $("#featModal");
    m.addEventListener("click", e => {
      const t = e.target, b = t.closest("[data-feat]"), g = t.closest("[data-featgrp]");
      if (t === m || t.closest("[data-featclose]")) { featClose(); return; }
      if (g) { FP.grp = g.dataset.featgrp; featRender(); g.focus(); return; }
      if (b && !b.disabled) { featPick(b.dataset.feat); return; }
      if (t.closest("[data-featown]")) { const v = $("#featOwn").value.trim(); if (v) featPick(v); else { toast("Type a feat name first"); $("#featOwn").focus(); } }
    });
    m.addEventListener("input", e => { if (e.target.id === "featQ") { FP.q = e.target.value; featRender(); } });
    m.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.stopPropagation(); featClose(); }
      else if (e.key === "Enter" && e.target.id === "featOwn") { e.preventDefault(); m.querySelector("[data-featown]").click(); }
    });
  }
  FP.q = ""; $("#featQ").value = ""; $("#featOwn").value = "";
  const ed = edOf(LV.c); FP.grp = ed === "2024" ? (LV.to >= 19 ? "b" : "g") : "";
  featRender(); m.classList.add("open"); $("#featQ").focus();
}
/* the feats a character already has before this level-up: earlier picks, bonus feats and the background's feat */
function featTakenNames(c, to) {
  return new Set([...Object.entries(c.asiPicks || {}).filter(([k, v]) => +k < to && v && v.feat).map(([, v]) => v.feat), ...(c.bonusFeats || []).map(b => b.n),
    ...(c.feats || []).filter(f => f.bgFeat).map(f => f.f.slice(6)), ...warlockLessonFeats(c)].map(n => featList(edOf(c)).find(F => featNameKey(F[0]) === featNameKey(n))?.[0] || n));
}
/* the feats a picker offers: the 2024 "Ability Score Improvement" feat is the level-up's own Ability Score choice */
const featPickerList = ed => featList(ed).filter(F => !(ed === "2024" && !F[5] && F[0] === "Ability Score Improvement"));
function featRender() {
  const { c, to, cur } = LV, ed = edOf(c);
  const taken = featTakenNames(c, to);
  const tabs = (ed === "2024" ? [["", "All"], ["g", "General"], ["o", "Origin"], ["d","Dragonmark"], ["b", "Epic boon"]] : [["", "All"]]).concat(featList(ed).some(F => F[5]) ? [["h", "Homebrew"]] : []);
  $("#featGrp").innerHTML = tabs.length > 1 ? tabs.map(([k, l]) => `<button type="button" class="btn sm ${FP.grp === k ? "primary" : ""}" data-featgrp="${k}" aria-pressed="${FP.grp === k}" style="flex:0 0 auto">${l}</button>`).join("") : "";
  const words = FP.q.toLowerCase().split(/\s+/).filter(Boolean);
  const rules = currentSourceRules();
  const list = featPickerList(ed).filter(F => sourceAllowed(rules, F[6], F[5]) && (!FP.grp || (FP.grp === "h" ? F[5] : F[4] === FP.grp)) && words.every(w => (F[0] + " " + F[3] + " " + featReqText(F)).toLowerCase().includes(w)));
  $("#featList").innerHTML = list.length ? `<div class="pick-grid">${list.map(F => {
    const why = taken.has(F[0]) && !featRepeatable(F[0], ed) ? "Already taken" : featBlock(F, c, cur, to), abs = featAbs(F), req = featReqText(F);
    return `<button type="button" class="pick ${LV.asi.feat === F[0] ? "on" : ""}" data-feat="${esc(F[0])}" ${why ? `disabled aria-disabled="true"` : ""}>
      <b>${esc(F[0])}</b>${F[5] ? ` <span class="tag gold">Homebrew</span>` : F[6] ? ` <span class="tag">${esc(dmBook(F[6]).short)}</span>` : F[4] && !FP.grp ? ` <span class="tag">${FEAT_GROUPS[F[4]]}</span>` : ""}
      ${req ? `<small class="req">Prerequisite: ${esc(req)}</small>` : ""}
      ${abs.length ? `<small>+1 ${abs.length === 6 ? "to any score" : abs.map(a => AB_NAME[a]).join(" or ")}${F[4] === "b" ? " (up to 30)" : ""}</small>` : ""}
      <small>${esc(F[3])}</small>${why ? `<small class="why">${esc(why)}</small>` : ""}</button>`;
  }).join("")}</div>` : `<p class="muted">No feats match “${esc(FP.q)}”.</p>`;
}
function featPick(name) { LV.asi.feat = name; LV.asi.featAb = ""; featClose(); lvRender("[data-lvfeatab], [data-featopen]"); }
function featClose() { const m = $("#featModal"); if (m) m.classList.remove("open"); const f = $("#lvModal [data-featopen]"); if (f) f.focus(); }
// An earned plan swap is staged in the advancement dialog, never in the saved sheet.
const ADV_PLAN_KEY = "Replicate Magic Item";
const advBlankPlan = () => ({from:"",to:"",ack:null});
function advArtificerEligible(c,k,to){
  return k==="Artificer" && edOf(c)==="2024" && !CharacterProgression.isGestalt(c) &&
    +to===clsLv(c,k)+1 && +to>2 && artificerKnownPlans(c).length>0;
}
function advPlanChoices(c,k,to,draft){
  if(!advArtificerEligible(c,k,to))return null;
  const old=artificerKnownPlans(c), known=new Set(choiceOf(c,ADV_PLAN_KEY));
  // Build a throwaway advancement shape, never a rebuilt or persisted sheet.
  const target=c.cls===k ? {...c,level:to} : {...c,multi:(c.multi||[]).map(m=>m.cls===k?{...m,lv:to}:m)};
  const out=artificerPlanOptions(target).filter(row=>!known.has(row[0]));
  const active=artificerReplicas(c).filter(i=>i.ref===draft.from);
  const signature=JSON.stringify(active.map(i=>i.id).sort());
  return {old,out,active,signature};
}
function advPlanProblem(c,k,lv,draft){
  if(!draft?.from && !draft?.to)return "";
  const q=advPlanChoices(c,k,lv,draft);
  if(!q || !q.old.includes(draft.from) || choiceOf(c,ADV_PLAN_KEY).filter(id=>id===draft.from).length!==1 || !q.out.some(row=>row[0]===draft.to))
    return "choose both an eligible old and new magic item plan, or keep existing plans";
  if(q.active.length && q.signature!==draft.ack) return "confirm which active replicas will disappear";
  return "";
}
function advPlanApply(c,k,lv,draft){
  if(advPlanProblem(c,k,lv,draft))return false;
  if(!draft?.from)return true;
  c.choices={...(c.choices||{}),[ADV_PLAN_KEY]:choiceOf(c,ADV_PLAN_KEY).map(id=>id===draft.from?draft.to:id)};
  artificerForgetPlan(c,draft.from);
  return true;
}
function advPlanHTML(c,k,lv,draft){
  const q=advPlanChoices(c,k,lv,draft);
  if(!q || !q.out.length)return "";
  const op=(id,label,selected)=>`<option value="${esc(id)}"${selected===id?" selected":""}>${esc(label)}</option>`;
  return `<fieldset class="mc-set" data-advplan><legend>Replace one magic item plan (optional)</legend>
    <label>Plan to replace <select data-advplan-from><option value="">Keep existing plans</option>${q.old.map(id=>op(id,itFind(id)?.n||id,draft.from)).join("")}</select></label>
    ${draft.from?`<label>New magic item plan <select data-advplan-to><option value="">Choose…</option>${q.out.map(([id,label,detail])=>op(id,label+" · "+detail,draft.to)).join("")}</select></label>`:""}
    ${q.active.length?`<label style="display:block;margin-top:8px"><input type="checkbox" data-advplan-ack ${draft.ack===q.signature?"checked":""}> I understand these active replicas will disappear: ${esc(q.active.map(i=>i.n).join(", "))}.</label>`:""}
  </fieldset>`;
}
document.addEventListener("change",e=>{
  const t=e.target;if(!t.closest("[data-advplan]"))return;
  const multi=Boolean(t.closest("#mcSub")), model=multi?ACTX.mc:LV;
  const c=multi?ACTX.c:LV.c, k=multi?model?.pick:c?.cls, lv=multi?+clsLv(c,k)+1:LV.to;
  const d=model?.planSwap;
  if(!c || !d)return;
  if(t.matches("[data-advplan-from]")){d.from=t.value;d.to="";d.ack=null;}
  else if(t.matches("[data-advplan-to]")){d.to=t.value;d.ack=null;}
  else if(t.matches("[data-advplan-ack]"))d.ack=t.checked?advPlanChoices(c,k,lv,d)?.signature:null;
  else return;
  const sel=t.matches("[data-advplan-from]")?"[data-advplan-from]":t.matches("[data-advplan-to]")?"[data-advplan-to]":"[data-advplan-ack]";
  if(multi){mcRefresh();$(sel,$("#mcSub"))?.focus();}else lvRender(sel);
});

function mcDialog(c) {
  pcEnsure(c); ACTX.c = c; ACTX.mc = { pick: "", sub: "", ok: false, planSwap: advBlankPlan(), planClass: "" };
  const ed = edOf(c), have = (c.multi || []).filter(x => +x.lv > 0), fresh = campaignClassChoices(ed).filter(k => k !== c.cls && !have.some(x => x.cls === k));
  const needAll = [c.cls, ...have.map(x => x.cls)].filter(k => !mcMeets(c, k));
  const opt = (k, label) => { const ok = mcMeets(c, k); return `<label class="mc-opt"><input type="radio" name="mcPick" value="${esc(k)}"> <b>${esc(label)}</b> <span class="${ok ? "muted" : "warn"}">${ok ? "✓" : "✗"} needs ${esc(mcPrereqText(k))}</span></label>`; };
  actDialog(`<h3 id="actTitle">Level up in another class</h3>
    <p class="muted" style="margin:4px 0 10px">${esc(c.name)} is ${esc(classLine(c))} (level ${totalLv(c)}). Pick the class that gains level ${totalLv(c) + 1}.</p>
    ${have.length ? `<fieldset class="mc-set"><legend>Classes you already have</legend>${have.map(x => opt(x.cls, `${x.cls} ${x.lv} → ${x.lv + 1}`)).join("")}</fieldset>` : ""}
    <fieldset class="mc-set"><legend>A new class</legend>${fresh.map(k => opt(k, `${k} 1`)).join("")}</fieldset>
    ${needAll.length ? `<p class="warn" style="margin:8px 0 0">To multiclass you also need the prerequisites of the classes you already have: ${needAll.map(k => `${esc(k)} (${esc(mcPrereqText(k))})`).join(", ")}.</p>` : ""}
    <div id="mcSub"></div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:14px"><input type="checkbox" id="mcOverride"> My DM lets me ignore the prerequisites</label>
    <p class="hint" id="mcMiss" aria-live="polite"></p>
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" type="button" data-actclose style="flex:0 0 auto">Cancel</button><button class="btn primary" type="button" data-mcgo style="flex:0 0 auto" disabled>⬆ Level up</button></div>`);
}
// Carry the campaign-allowed printing of a new secondary subclass into the sheet rebuild.
function mcSubclassChoicesFor(ed, cls) {
  return campaignSubclassChoices(ed, cls).flatMap(([name, , , source]) => {
    const exact = source && namedSubclassPrints(ed, cls, name).find(entry => entry.src === source);
    // Older compatibility options can lack a pinnable ID. Keep only a matching default.
    if (source && !exact && subclassEntry(ed, cls, name)?.src !== source) return [];
    return [{ name, source: source || "", printing: exact?.id || "" }];
  });
}
function mcSubclassOptionMatches(option, choice) {
  return choice && option?.value === choice.name &&
    option.dataset.mcSource === choice.source && option.dataset.mcPrinting === choice.printing;
}
function mcRefresh() {
  const c = ACTX.c, M = ACTX.mc, ed = edOf(c), k = M.pick; if (!k) return;
  const cur = ((c.multi || []).find(x => x.cls === k) || { lv: 0, subclass: null }), to = cur.lv + 1, sl = subclassLevel(ed, k), needSub = to >= sl && !cur.subclass;
  const choices = needSub ? mcSubclassChoicesFor(ed, k) : [];
  const before = $("#mcSubSel")?.selectedOptions[0], selected = choices.find(choice => choice.name === M.sub);
  if (M.sub && (!selected || (before?.value === M.sub && !mcSubclassOptionMatches(before, selected)))) M.sub = "";
  const options = choices.map(({ name, source, printing }) =>
    `<option value="${esc(name)}" data-mc-source="${esc(source)}" data-mc-printing="${esc(printing)}"${M.sub === name ? " selected" : ""}>${esc(name + (source ? " · " + dmBook(source).name : ""))}</option>`).join("");
  $("#mcSub").innerHTML = needSub ? `<div class="field" style="margin:10px 0 0"><label for="mcSubSel">${esc(k)} subclass (chosen at ${esc(k)} level ${sl})</label><select id="mcSubSel"><option value="">Choose…</option>${options}</select></div>` : "";
  if(M.planClass!==k){M.planClass=k;M.planSwap=advBlankPlan();}
  const pre = [k, c.cls, ...(c.multi || []).filter(x => +x.lv > 0).map(x => x.cls)].every(x => mcMeets(c, x)), over = $("#mcOverride").checked;
  const miss = [!pre && !over ? "meet the prerequisites (or tick the DM option)" : "", needSub && !M.sub ? "choose a subclass" : "", advPlanProblem(c,k,to,M.planSwap)].filter(Boolean);
  $("#mcSub").insertAdjacentHTML("beforeend", progressionButton(ed, "class", k, M.sub || cur.subclass || "")+advPlanHTML(c,k,to,M.planSwap));
  $("#mcMiss").textContent = miss.length ? cap1(miss.join(" and ")) + " to continue." : `${k} ${to} adds d${CLASS_DATA[k].hd} hit points and its level ${to} features.`;
  $("[data-mcgo]").disabled = miss.length > 0;
}
function mcGo() {
  const c = ACTX.c, M = ACTX.mc, k = M.pick; if (!k) return;
  const ed = edOf(c), multi = (c.multi || []).map(x => ({ ...x })), ex = multi.find(x => x.cls === k);
  if (!ex && !campaignClassChoices(ed).includes(k)) {
    mcDialog(c); toast("The campaign sources changed. Choose an available class."); return;
  }
  const next = (ex?.lv || 0) + 1, needSub = next >= subclassLevel(ed, k) && !ex?.subclass;
  const chosen = needSub ? mcSubclassChoicesFor(ed, k).find(choice => choice.name === M.sub) : null;
  if (needSub && !mcSubclassOptionMatches($("#mcSubSel")?.selectedOptions[0], chosen)) {
    M.sub = ""; mcRefresh(); return;
  }
  if ($("#actModal [data-mcgo]")?.disabled || !advPlanApply(c,k,+clsLv(c,k)+1,M.planSwap)){mcRefresh();return;}
  if (ex) { ex.lv = next; if (chosen) ex.subclass = chosen.name; } else multi.push({ cls: k, lv: 1, subclass: chosen?.name || null });
  if (chosen) {
    const prints = { ...c.subclassPrints };
    if (chosen.printing) prints[k] = chosen.printing; else delete prints[k];
    c.subclassPrints = prints;
  }
  const cur = +c.hpCur, before = +c.hp, previousChannelPools = revisedChannelPools(c); c.multi = multi;
  pcLevelTo(c, c.level, previousChannelPools); c.hpCur = isNaN(cur) ? c.hp : Math.min(c.hp, cur + (c.hp - before));
  actClose(); pcRefresh(c); toast(`${c.name} is now ${classLine(c)} (level ${totalLv(c)})`);
}
function mcDown(c, k) {
  const multi = (c.multi || []).map(x => ({ ...x })), ex = multi.find(x => x.cls === k); if (!ex) return;
  ex.lv -= 1; if (ex.lv < subclassLevel(edOf(c), k)) ex.subclass = null;
  const previousChannelPools = revisedChannelPools(c); c.multi = multi.filter(x => x.lv > 0);
  const cur = +c.hpCur; pcLevelTo(c, c.level, previousChannelPools); c.hpCur = isNaN(cur) ? c.hp : Math.min(c.hp, cur);
  pcRefresh(c); toast(`${c.name} is now ${classLine(c)}`);
}
document.addEventListener("click", e => {
  const up = e.target.closest("[data-mcup]"); if (up) { const c = pcById(up.dataset.mcup); if (c) mcDialog(c); return; }
  const dn = e.target.closest("[data-mcdown]"); if (dn) { const [id, ...k] = dn.dataset.mcdown.split("|"), c = pcById(id); if (c) mcDown(c, k.join("|")); }
});
function lvMissing() {
  const { c, to } = LV, out = [];
  if (LV.asi && !lvAsiPick()) out.push(LV.asi.mode === "feat" ? (LV.asi.feat ? "pick the score your feat raises" : "choose a feat") : LV.asi.mode === "two" ? "pick two different scores" : "pick a score");
  if (!c.subclass && to >= subclassLevel(edOf(c), c.cls) && !LV.pick) out.push("pick a subclass");
  const swap=advPlanProblem(c,c.cls,to,LV.planSwap); if(swap)out.push(swap);
  return out;
}
function lvFoot() {
  const miss = lvMissing(), y = $("[data-lvyes]", $("#lvModal")), h = $("#lvMiss");
  if (y) y.disabled = miss.length > 0;
  if (h) h.textContent = miss.length ? cap1(miss.join(" and ")) + " to continue." : "";
}
/* change: swap the subclass the character already has (2026-11-23), e.g. from a homebrew copy to the book version */
function lvOpen(c, onlySub, change) {
  pcEnsure(c);
  const to = onlySub ? c.level : c.level + 1;
  Object.assign(LV, { c, to, pick: change ? c.subclass || "" : "", onlySub: !!onlySub, change: !!change, back: LV.chain ? LV.chain.back : document.activeElement, planSwap: advBlankPlan(), asi: !onlySub && lvHasAsi(c, to) ? { mode: "one", a: "", b: "", feat: "", featAb: "" } : null });
  const preFeat=lvBuild(c,to,lvPicks(c,to,{feat:"-"}));LV.cur=preFeat.scores;LV.preFeatSaves=preFeat.saves;
  let m = $("#lvModal");
  if (!m) {
    document.body.insertAdjacentHTML("beforeend", `<div id="lvModal" role="dialog" aria-modal="true" aria-labelledby="lvTitle"><div class="box" id="lvBox"></div></div>`);
    m = $("#lvModal");
    m.addEventListener("click", e => {
      const t = e.target, p = t.closest("[data-lvsub]");
      if (t === m || t.closest("[data-lvno]")) { lvClose(); return; }
      if (p) { LV.pick = p.dataset.lvsub; lvRender(`[data-lvsub="${CSS.escape(LV.pick)}"]`); return; }
      if (t.closest("[data-featopen]")) { featOpen(); return; }
      if (t.closest("[data-lvyes]")) lvConfirm();
    });
    m.addEventListener("change", e => {
      const t = e.target; if (!LV.asi) return;
      if (t.name === "lvAsiMode") { LV.asi.mode = t.value; LV.asi.a = LV.asi.b = ""; lvRender(`input[name="lvAsiMode"][value="${t.value}"]`); if (t.value === "feat" && !LV.asi.feat) featOpen(); }
      else if (t.dataset.lvfeatab !== undefined) { LV.asi.featAb = t.value; lvRender("[data-lvfeatab]"); }
      else if (t.dataset.lvasi) { LV.asi[t.dataset.lvasi] = t.value; lvRender(`[data-lvasi="${t.dataset.lvasi}"]`); }
    });
    m.addEventListener("keydown", e => { if (e.key === "Escape") lvClose(); });
  }
  lvRender(); m.classList.add("open");
  const f = $('input[name="lvAsiMode"]:checked, [data-lvsub], [data-lvyes]', m); if (f) f.focus();
}
function lvRender(focusSel) {
  const { c, to, onlySub } = LV, ed = edOf(c), sl = subclassLevel(ed, c.cls);
  const ask = (!c.subclass || LV.change) && to >= sl, list = campaignSubclassChoices(ed, c.cls);
  const gains = onlySub ? [] : lvGains(c, to), ch = LV.chain;
  const step = ch ? ch.steps.indexOf(to) + 1 : 0, more = ch && step < ch.steps.length;
  const asiPicks = lvPicks(c, to, lvAsiPick());
  const preview = !more && !lvMissing().length
    ? { ...c, ...lvBuild({ ...c, subclass: LV.pick || c.subclass }, to, asiPicks), asiPicks }
    : null;
  const yes = more ? "Next →" : ch && ch.target > ch.start ? `Level up to ${ch.target}` : LV.change ? "Change subclass" : onlySub ? "Choose subclass" : `Level up to ${to}`;
  $("#lvBox").innerHTML = `<h3 id="lvTitle">${ch && ch.target > ch.start ? `Level ${esc(c.name)} up to ${ch.target}` : LV.change ? `Change the subclass for ${esc(c.name)}` : onlySub ? `Choose a subclass for ${esc(c.name)}` : `Level up ${esc(c.name)}`}</h3>
    ${ch && ch.steps.length > 1 ? `<p class="hint" style="margin:4px 0 0">Choice ${step} of ${ch.steps.length}. Levels with nothing to choose are applied automatically.</p>` : ""}
    ${onlySub ? "" : `<p style="margin:6px 0 4px"><span class="tag gold">Level ${c.level} → ${to} ${esc(c.cls)}</span></p><ul class="plain lv-gains">${gains.map(x => `<li>${x}</li>`).join("")}</ul>`}
    ${LV.asi ? lvAsiHTML(c, to) : ""}
    ${onlySub?"":advPlanHTML(c,c.cls,to,LV.planSwap)}
    ${preview ? readinessFollowUp(preview) : ""}
    ${ask ? `<div class="sec-h" style="margin-top:14px"><h3>Choose your subclass</h3></div>
      <p class="hint" style="margin:4px 0 0">${esc(c.cls)}s choose a subclass at level ${sl} (${ed} rules). ${LV.change ? `Now: <b>${esc(c.subclass)}</b>. The sheet keeps its level, scores and choices, and swaps in the new subclass's features.` : `This is required to ${onlySub ? "finish the sheet" : "level up"}.`}</p>
      ${searchableChoices("Search subclasses", list.map(([n, d, hb, src]) => `<div class="progression-choice"><button type="button" class="pick ${LV.pick === n ? "on" : ""}" data-lvsub="${esc(n)}" aria-pressed="${LV.pick === n}"><b>${esc(n)}</b><small>${esc(d)}</small>${src || hb ? `<small class="req">${esc(src ? dmBook(src).name : "Homebrew")}</small>` : ""}</button>${progressionButton(ed, "subclass", c.cls, n)}</div>`).join(""))}` : ""}
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" type="button" data-lvno style="flex:0 1 auto">Cancel</button>
      <button class="btn primary" type="button" data-lvyes style="flex:0 1 auto">${yes}</button></div>
    <p class="hint" id="lvMiss" style="text-align:right;margin:6px 0 0" aria-live="polite"></p>`;
  lvFoot();
  if (focusSel) { const f = $(focusSel, $("#lvModal")); if (f) f.focus(); }
}
function lvClose(cancel = true) {
  featClose(); const m = $("#lvModal"); if (m) m.classList.remove("open");
  const c = LV.c, ch = LV.chain, b = LV.back; LV.c = null; LV.chain = null;
  if (cancel && ch && c) { // a typed level jump was cancelled part-way: put the character back as it was
    Object.keys(c).forEach(k => delete c[k]); Object.assign(c, ch.snap);
    pcRefresh(c); toast(`Cancelled — ${c.name} stays at level ${c.level}`);
  }
  if (b && document.contains(b)) b.focus();
}
// Levels between now and target that ask the player something: an ASI, or reaching the subclass level without one.
function lvChainSteps(c, target) {
  const out = [], sl = subclassLevel(edOf(c), c.cls); let sub = !!c.subclass;
  if (!sub && c.level >= sl) { out.push(c.level); sub = true; }
  for (let L = c.level + 1; L <= target; L++) if (lvHasAsi(c, L) || (!sub && L >= sl) || (c.cls==="Artificer" && edOf(c)==="2024" && L>2 && artificerKnownPlans(c).length>0)) { out.push(L); if (L >= sl) sub = true; }
  return out;
}
// Go from the current level to target, stopping at each level that needs a choice.
function lvChain(c, target, done) {
  pcEnsure(c);
  LV.chain = { target, start: c.level, snap: JSON.parse(JSON.stringify(c)), steps: lvChainSteps(c, target), back: document.activeElement, done };
  lvNext(c);
}
function lvNext(c) {
  const ch = LV.chain;
  if (needsSubclass(c)) { lvOpen(c, true); return; }
  while (c.level < ch.target) {
    const to = c.level + 1;
    if (lvHasAsi(c, to) || (!c.subclass && to >= subclassLevel(edOf(c), c.cls)) || advArtificerEligible(c,c.cls,to)) { lvOpen(c, false); return; }
    pcLevelTo(c, to);
  }
  LV.c = c; lvClose(false); pcRefresh(c);
  toast(ch.done ? ch.done(c) : `${c.name} is now level ${c.level}${c.subclass && ch.steps.length ? ` — ${c.subclass}` : ""}`);
}
function lvAdvanceSubclass(name) {
  const { c } = LV;
  if (!c || !campaignSubclassChoices(edOf(c), c.cls).some(([option]) => option === name)) return;
  LV.pick = name;
  if (lvMissing().length || advArtificerEligible(c,c.cls,LV.to)) lvRender('input[name="lvAsiMode"]:checked, [data-advplan-from]');
  else lvConfirm();
}
function lvConfirm() {
  const { c, to } = LV; if (!c) return; if(lvMissing().length){lvRender();return;}
  if (LV.change) {
    /* changing the subclass: the same one just closes; a new one rebuilds at this level without healing the character */
    if (!LV.pick || LV.pick === c.subclass) { lvClose(false); return; }
    const cur = c.hpCur; c.subclass = LV.pick; pcLevelTo(c, to);
    if (cur !== undefined && cur !== "") c.hpCur = Math.min(+cur, c.hp);
    lvClose(false); LV.back = null; pcRefresh(c); toast(`${c.name} follows the ${LV.pick}`);
    return;
  }
  if (!advPlanApply(c,c.cls,to,LV.planSwap)) { lvRender(); return; }
  if (LV.pick) c.subclass = LV.pick;
  const pk = lvAsiPick(); if (pk) c.asiPicks = lvPicks(c, to, pk);
  if (LV.chain) { pcLevelTo(c, to); lvNext(c); return; }
  const up = to !== c.level; pcLevelTo(c, to); lvClose(false); LV.back = null; pcRefresh(c);
  toast(up ? `${c.name} is now level ${to}${LV.pick ? ` — ${LV.pick}` : ""}` : `${c.name} follows the ${LV.pick}`);
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-lvup], [data-subpick], [data-subchange]"); if (!b) return;
  const c = pcById(b.dataset.lvup || b.dataset.subpick || b.dataset.subchange); if (!c) return;
  lvOpen(c, !!(b.dataset.subpick || b.dataset.subchange), !!b.dataset.subchange);
});

/* ======================= Homebrew editor (the DM; players send requests) ======================= */
const HBE = { id: null, draft: null, saved: "" };
const hbBuiltIn = (kind, name, cls, edition) => {
  const editions = edition === "2014" || edition === "2024" ? [edition] : ["2014", "2024"];
  const n = name.toLowerCase(), has = l => l.some(x => x.toLowerCase() === n);
  if (kind === "background") return has(Object.keys(BACKGROUNDS).filter(x => !HB_BG[x]));
  if (kind === "spell") { spLoad(); return has(editions.flatMap(ed => SP.data[ed]).filter(x => !x.hb && !x.ref).map(x => x.n)); } /* a book reference spell has no rules text: a DM may write their own */
  if (kind === "species") return ["2014", "2024"].some(ed => has(Object.keys(PC_RACES[ed]).filter(x => !PC_RACES[ed][x].hb)));
  if (kind === "class") return has(builtInClasses());
  if (kind === "feat") return has(editions.flatMap(ed => FEATS[ed]).map(F => F[0]));
  return editions.some(ed => has(((SUBCLASSES[ed] || {})[cls] || []).map(x => x[0])));
};
function hbNew(kind) {
  const d = { id: uid("hb"), kind, name: "", ed: "both", desc: "" };
  if (kind === "subclass") Object.assign(d, { cls: Object.keys(CLASS_DATA)[0], features: [{ l: 3, n: "", d: "" }] });
  if (kind === "class") Object.assign(d, { hd: 8, pri: ["str", ""], saves: ["str", "con"], skN: 2, skFrom: [], skAny: false, armor: [], weapons: "Simple weapons", tools: "", kit: "",
    wpnN: "Club", wpnD: "1d4", wpnAb: "str", cast: "none", castAb: "int", spellsFrom: "", subName: "Subclass", subLv: 3, features: [{ l: 1, n: "", d: "" }] });
  if (kind === "background") Object.assign(d, { skills: ["", ""], feat: "", gear: "" });
  if (kind === "feat") Object.assign(d, { group: "g", reqType: "none", reqAb: "str", reqMin: 13, reqText: "", abType: "none", abs: [] });
  if (kind === "species") Object.assign(d, { speed: 30, skills: [""], asi: {}, traits: [{ l: 1, n: "", d: "" }], subs: [], term: "" });
  if (kind === "spell") Object.assign(d, { l: 1, s: "Evocation", c: [], t: "1 action", r: "60 feet", cp: "VS", m: "", du: "Instantaneous", co: false, ri: false, h: "" });
  return d;
}
function hbDraftOf(x) { // a saved entry -> editable form state
  const d = JSON.parse(JSON.stringify(x));
  if (d.kind === "feat") {
    const r = d.req || "";
    Object.assign(d, { reqType: !r ? "none" : r === "cast" ? "cast" : r[0] === "@" ? "other" : "ability", reqAb: /^[a-z]{3}\d/.test(r) ? r.slice(0, 3) : "str", reqMin: /^[a-z]{3}\d/.test(r) ? +r.slice(3).split("|")[0] || 13 : 13, reqText: r[0] === "@" ? r.slice(1) : "",
      abType: !d.ab ? "none" : d.ab === "any" ? "any" : "some", abs: d.ab && d.ab !== "any" ? d.ab.split(" ") : [] });
  }
  if (d.kind === "species") { d.skills = d.skills && d.skills.length ? d.skills : [""]; d.asi = d.asi || {}; d.traits = d.traits || []; d.subs = d.subs || []; }
  if (d.kind === "background") d.skills = [...(d.skills || []), "", ""].slice(0, 2);
  if (d.kind === "class") {
    const sk = d.skills || {}, w = d.wpn || {};
    Object.assign(d, { pri: [...(d.pri || []), "", ""].slice(0, 2), saves: [...(d.saves || []), "", ""].slice(0, 2), skN: sk.n ?? 2, skFrom: sk.from || [], skAny: !!sk.any, armor: d.armor || [],
      wpnN: w.n || "", wpnD: w.d || "1d4", wpnAb: w.ab || "str", cast: d.cast || "none", castAb: d.castAb || "int", spellsFrom: d.spellsFrom || "", features: d.features || [] });
    delete d.skills; delete d.wpn;
  }
  return d;
}
function hbItemOf(d) { // form state -> the entry that is saved and shared
  const t = (v, n) => String(v ?? "").trim().slice(0, n);
  const rows = (l, lv) => (l || []).map(r => ({ ...(lv ? { l: clamp(parseInt(r.l) || 1, 1, 20) } : {}), n: t(r.n, 60), d: t(r.d, 4000), fx: fxClean(r.fx) })).filter(r => r.n);
  const x = { id: d.id, kind: d.kind, name: t(d.name, 60), ed: d.ed || "both", desc: t(d.desc, 4000) };
  if (d.kind === "spell") Object.assign(x, { l: clamp(parseInt(d.l) || 0, 0, 9), s: SP_SCHOOLS.includes(d.s) ? d.s : "Evocation", c: (d.c || []).filter(k => CLASS_DATA[k]), t: t(d.t, 120), r: t(d.r, 80), cp: ["V", "S", "M"].filter(k => String(d.cp || "").includes(k)).join(""), m: t(d.m, 200), du: t(d.du, 80), co: !!d.co, ri: !!d.ri, h: t(d.h, 2000) });
  if (d.kind === "subclass") Object.assign(x, { cls: d.cls, features: rows(d.features, true).sort((a, b) => a.l - b.l) });
  if (d.kind === "class") {
    const ab = a => AB.includes(a) ? a : null, cast = ["full", "half", "pact"].includes(d.cast) ? d.cast : "none";
    Object.assign(x, { hd: [6, 8, 10, 12].includes(+d.hd) ? +d.hd : 8, pri: [...new Set(d.pri.map(ab).filter(Boolean))], saves: [...new Set(d.saves.map(ab).filter(Boolean))],
      skills: { n: clamp(parseInt(d.skN) || 0, 0, 8), any: !!d.skAny, from: d.skAny ? [] : (d.skFrom || []).filter(k => SKILLS[k]) },
      armor: ["light", "medium", "heavy", "shield"].filter(k => (d.armor || []).includes(k)), weapons: t(d.weapons, 300), tools: t(d.tools, 300), kit: t(d.kit, 300),
      wpn: { n: t(d.wpnN, 40) || "Club", d: /^\d+d\d+$/.test(String(d.wpnD).trim()) ? String(d.wpnD).trim() : "1d4", ab: ab(d.wpnAb) || "str" },
      cast, ...(cast !== "none" ? { castAb: ab(d.castAb) || "int", spellsFrom: CLASS_DATA[d.spellsFrom] && !CLASS_DATA[d.spellsFrom].hb ? d.spellsFrom : "" } : {}),
      subName: t(d.subName, 60) || "Subclass", subLv: clamp(parseInt(d.subLv) || 3, 1, 20), features: rows(d.features, true).sort((a, b) => a.l - b.l) });
    if (d.src) x.src = d.src;
  }
  if (d.kind === "background") Object.assign(x, { skills: d.skills.filter(k => SKILLS[k]), feat: t(d.feat, 60), gear: t(d.gear, 300), fx: fxClean(d.fx) });
  if (d.kind === "feat") Object.assign(x, {
    fx: fxClean(d.fx), group: d.group === "o" ? "o" : "g",
    req: d.reqType === "cast" ? "cast" : d.reqType === "ability" ? `${d.reqAb}${clamp(parseInt(d.reqMin) || 13, 1, 30)}` : d.reqType === "other" && t(d.reqText, 80) ? "@" + t(d.reqText, 80) : "",
    ab: d.abType === "any" ? "any" : d.abType === "some" ? AB.filter(a => d.abs.includes(a)).join(" ") : "" });
  if (d.kind === "species") Object.assign(x, { speed: clamp(parseInt(d.speed) || 30, 0, 120), skills: d.skills.filter(k => SKILLS[k]).slice(0, 1),
    asi: Object.fromEntries(AB.filter(a => +d.asi[a]).map(a => [a, clamp(+d.asi[a], -2, 3)])), traits: rows(d.traits, true), subs: rows(d.subs).map(r => { const o = (d.subs || []).find(y => String(y.n ?? "").trim().slice(0, 60) === r.n), a = o && o.asi && Object.fromEntries(AB.filter(k => +o.asi[k]).map(k => [k, clamp(+o.asi[k], -2, 3)])); return a && Object.keys(a).length ? { ...r, asi: a } : r; }), term: t(d.term, 30) });
  return x;
}
const hbDirty = () => !!HBE.draft && JSON.stringify(hbItemOf(HBE.draft)) !== HBE.saved;
function hbProblem(x) {
  if (!x.name) return "Give it a name";
  if (hbBuiltIn(x.kind, x.name, x.cls, x.ed)) return `“${x.name}” is already a built-in ${x.kind === "species" ? "species" : x.kind}. Pick another name.`;
  if (HB.list.some(y => y.id !== x.id && y.kind === x.kind && (!["spell", "feat", "subclass"].includes(x.kind) || x.ed === "both" || hbEdOk(y, x.ed)) && y.name.toLowerCase() === x.name.toLowerCase() && (x.kind !== "subclass" || y.cls === x.cls))) return `You already have a homebrew ${x.kind} called “${x.name}”`;
  if (x.kind === "background" && (x.skills.length !== 2 || x.skills[0] === x.skills[1])) return "Pick two different skills";
  if (x.kind === "class" && !x.pri.length) return "Pick the class's main ability";
  if (x.kind === "class" && x.saves.length !== 2) return "Pick two different saving throws";
  if (x.kind === "class" && !x.skills.any && x.skills.n > x.skills.from.length) return `Tick at least ${x.skills.n} skills to choose from, or tick Any skill`;
  if (x.kind === "feat" && HBE.draft.abType === "some" && !x.ab) return "Tick at least one ability the feat can raise, or choose None";
  return "";
}
/* Homebrew requests (2026-11-26): signed-in players use this tab too. What they save goes to their DM as a request
   (Portal.hbReqPut) and only joins the campaign's homebrew when the DM approves it; the server enforces that. */
const hbPlayer = () => hbCloud() && !Portal.isDM();
const hbReqs = () => hbCloud() && Portal.hbReqs ? Portal.hbReqs() : [];
const hbMyReq = id => hbPlayer() && hbReqs().find(q => q.id === id);
async function hbOpen(id, kind) {
  if (hbDirty() && !(await confirmBox("Discard changes?", `Your changes to “${HBE.draft.name || "this entry"}” aren't saved.`, "Discard"))) return;
  const q = id && hbMyReq(id), x = q ? { ...q.data, id } : id && HB.list.find(y => y.id === id);
  HBE.draft = x ? hbDraftOf(x) : hbNew(kind); HBE.id = HBE.draft.id; HBE.saved = JSON.stringify(hbItemOf(HBE.draft)); /* an untouched new entry has nothing to discard */
  renderHomebrew(); const n = $('#hbMain [data-hbf="name"]'); if (n) n.focus();
}
function renderHomebrew() {
  const side = $("#hbSide"), main = $("#hbMain"); if (!side) return;
  const pl = hbPlayer();
  const where = pl ? `Make your own and send it to your DM. Once they approve it, everyone in ${esc(Portal.campName())} can pick it.` : hbCloud() ? `Shared with everyone in ${esc(Portal.campName())}. Players pick these when building and levelling characters.` : "Saved in this browser. Sign in and join a campaign to share homebrew with your players.";
  side.innerHTML = `<p class="hint" style="margin:0 0 4px">${where}</p>${pl ? hbMyReqsHTML() : `<button class="btn wide" type="button" id="hbBulk" style="margin:4px 0 8px">📥 Bulk import from a file <small class="muted">(CSV or JSON)</small></button>${hbReqBoxHTML()}${hbPendHTML()}`}
    ${Object.entries(HB_KINDS).map(([k, l]) => `<div class="hb-kind"><h2>${l}</h2><button class="btn sm" type="button" data-hbnew="${k}" style="flex:0 0 auto" aria-label="New ${l.toLowerCase()}">+ New</button></div>
      <div class="ru-hb-entries">${hbOf(k).map(x => `<button class="camp-item ${HBE.id === x.id ? "on" : ""}" type="button" data-hbsel="${esc(x.id)}"><b>${esc(x.name)}</b><small>${esc([x.kind === "subclass" ? x.cls : x.kind === "class" ? `d${x.hd}${x.cast && x.cast !== "none" ? ", spellcaster" : ""}` : "", x.ed === "both" || !x.ed ? "2014 & 2024" : x.ed + " rules"].filter(Boolean).join(" · "))}</small></button>`).join("") || `<p class="muted" style="font-size:14px;margin:0">None yet.</p>`}</div>`).join("")}`;
  window.revealApprovalRequest?.();
  const d = HBE.draft;
  if (!d) { main.innerHTML = pl ? `<div class="card empty"><h2>Make your own rules content</h2><p>Create classes, subclasses, backgrounds, feats, species and spells, or open one of the campaign's to suggest a change. Your DM checks each one first: nobody can use it until they approve it.</p><p>Choose “+ New” beside a category to start.</p></div>`
    : `<div class="card empty"><h2>Make your own rules content</h2><p>Create classes, subclasses, backgrounds, feats, species and spells. They show up next to the built-in options in the character creator, the Level up window, the feat list and the Spells tab${hbCloud() ? " for every player in your campaign" : ""}.</p><p>Choose “+ New” beside a category to start.</p></div>`; return; }
  main.innerHTML = hbFormHTML(d); $$("textarea", main).forEach(autoGrow);
}
window.revealApprovalRequest = () => {
  if (location.hash !== "#homebrew") return;
  const target=window.Portal?.approvalSelection?.();
  if (!target) return;
  const row=$$("#hbReqBox [data-reqrow]").find(el=>el.dataset.reqrow===target.submitterId+"|"+target.id);
  if (!row) return;
  const details=$("details",row); details.open=true;
  row.classList.add("approval-focus");
  queueMicrotask(()=>{
    if (!row.isConnected) return;
    row.scrollIntoView({block:"center"}); $("summary",row)?.focus({preventScroll:true});
    Portal.consumeApproval();
  });
};
const HB_KIND_NAME = { class: "class", subclass: "subclass", background: "background", feat: "feat", species: "species", spell: "spell" };
const hbSummaryText = x => [x.desc, ...(x.features || []).map(f => `Level ${f.l} · ${f.n}: ${f.d}`), ...(x.traits || []).map(f => `${f.n}: ${f.d}`)].filter(Boolean).join("\n\n");
/* a player's own requests, waiting for the DM */
function hbMyReqsHTML() {
  const L = hbReqs(); if (!L.length) return "";
  return `<div id="hbMyReqs" class="hb-pend-box"><h4>Waiting for your DM</h4>${L.map(q => `<button class="camp-item ${HBE.id === q.id ? "on" : ""}" type="button" data-hbsel="${esc(q.id)}"><b>${esc(q.data.name)}</b><small>${esc(HB_KIND_NAME[q.data.kind] || "")}${HB.list.some(x => x.id === q.id) ? " · a change" : ""}</small></button>`).join("")}</div>`;
}
/* the DM's list of what players sent */
function hbReqBoxHTML() {
  const L = hbReqs(); if (!hbCloud() || !L.length) return "";
  return `<div id="hbReqBox" class="hb-pend-box"><h4>Sent by players</h4><p class="hint" style="margin:0 0 6px">Nobody can use these until you approve them. Approving a change replaces the campaign's entry.</p>
    ${L.map(q => { const x = q.data, was = HB.list.find(y => y.id === q.id), a = `data-reqid="${esc(q.id)}" data-requser="${esc(q.userId)}"`;
      return `<div class="hb-pend" data-reqrow="${esc(q.userId + "|" + q.id)}"><details><summary><b>${esc(x.name)}</b> <small class="muted">${esc(HB_KIND_NAME[x.kind] || "")}${x.kind === "subclass" ? ` (${esc(x.cls)})` : ""} · from ${esc(q.userName)}${was ? ` · a change to “${esc(was.name)}”` : ""}</small></summary><div class="hb-pend-text">${esc(hbSummaryText(x) || "No description.")}</div></details>
      <div class="row" style="gap:6px;margin-top:4px"><button class="btn sm primary" type="button" data-reqact="ok" ${a}>✓ Approve</button><button class="btn sm" type="button" data-reqact="no" ${a}>✕ Don't approve</button></div></div>`; }).join("")}</div>`;
}
async function hbReqDecide(ok, id, userId) {
  const q = hbReqs().find(r => r.id === id && r.userId === userId); if (!q) return;
  if (!ok) {
    if (!(await confirmBox(`Don't approve ${q.data.name}?`, `It is taken off ${q.userName}'s list of homebrew waiting for you.`, "Don't approve"))) return;
    if (await Portal.hbReqDel(id, userId)) toast(`${q.data.name} not approved`);
    return;
  }
  if (await Portal.hbReqApprove(id, userId)) toast(`${q.data.name} added to your homebrew`);
}
function fxHTML(path, list) {
  const o = (v, opts) => opts.map(([k, l]) => `<option value="${esc(k)}" ${v === k ? "selected" : ""}>${esc(l)}</option>`).join("");
  const at = (j, k) => `data-fx="${path}" data-j="${j}" data-k="${k}"`;
  return `<div class="hb-fx"><span class="fx-lbl">Changes to the sheet</span>${(list || []).map((e, j) => `<div class="hb-fxrow">
      <select ${at(j, "t")} aria-label="What it changes">${o(e.t, Object.entries(HB_FX))}</select>
      ${fxNum(e.t) ? `<input type="number" ${at(j, "v")} value="${esc(e.v)}" aria-label="Amount" title="Amount (negative to reduce)">` : ""}
      ${fxAb(e.t) ? `<select ${at(j, "a")} aria-label="Ability">${o(e.a, AB.map(a => [a, AB_FULL[a]]))}</select>` : fxSkill(e.t) ? `<select ${at(j, "a")} aria-label="Skill">${o(e.a, ALL_SKILLS.map(k => [k, k]))}</select>` : fxDmg(e.t) ? `<select ${at(j, "a")} aria-label="Damage type">${o(e.a, FX_DMG.map(k => [k, cap1(k)]))}</select>` : fxCond(e.t) ? `<select ${at(j, "a")} aria-label="Condition">${o(e.a, FX_COND.map(k => [k, cap1(k)]))}</select>` : fxSadv(e.t) ? `<select ${at(j, "a")} aria-label="Against">${o(e.a, SADV_OPTS.map(k => [k, / saves$/.test(k) ? `All ${k}` : cap1(k)]))}</select>` : ""}
      ${e.t === "ab" ? `<label class="hint" style="margin:0">up to <input type="number" min="1" max="30" ${at(j, "max")} value="${esc(e.max ?? 20)}" aria-label="Maximum score"></label>` : ""}
      <button class="icon-btn" type="button" data-fxdel="${path}" data-j="${j}" title="Remove effect" aria-label="Remove effect">✕</button></div>`).join("")}
    <button class="btn sm" type="button" data-fxadd="${path}">+ Add an effect</button></div>`;
}
const fxList = (d, path) => { if (path === "fx") return d.fx = d.fx || []; const [k, i] = path.split("."); const r = d[k][+i]; return r.fx = r.fx || []; };
function hbFormHTML(d) {
  const pl = hbPlayer(), req = pl && hbMyReq(d.id), isNew = !HB.list.some(x => x.id === d.id) && !req, kindName = HB_KIND_NAME[d.kind];
  const sel = (f, opts, v) => `<select data-hbf="${f}">${opts.map(([k, l]) => `<option value="${esc(k)}" ${String(v) === String(k) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const skillOpts = [["", "Choose…"], ...ALL_SKILLS.map(k => [k, k])];
  const rowsHTML = (key, lv, nameLbl) => `<div class="hb-rows">${(d[key] || []).map((r, i) => `<div class="hb-row ${lv ? "" : "nolv"}">
      ${lv ? `<label class="lbl" style="margin:0">Level<input type="number" min="1" max="20" data-hbrow="${key}" data-i="${i}" data-k="l" value="${esc(r.l)}"></label>` : ""}
      <label class="lbl" style="margin:0">${nameLbl}<input type="text" maxlength="60" data-hbrow="${key}" data-i="${i}" data-k="n" value="${esc(r.n)}"></label>
      <label class="lbl" style="margin:0">What it does<textarea maxlength="4000" data-hbrow="${key}" data-i="${i}" data-k="d">${esc(r.d)}</textarea></label>
      <button class="icon-btn" type="button" data-hbdel="${key}" data-i="${i}" title="Remove" aria-label="Remove ${esc(r.n || "row")}" style="margin-top:22px">✕</button>
      ${fxHTML(`${key}.${i}`, r.fx)}</div>`).join("")}</div>`;
  let body = "";
  if (d.kind === "subclass") {
    const sl = d.ed === "2024" ? 3 : d.ed === "2014" ? CLASS_DATA[d.cls].sub[1] : null;
    body = `<div class="field"><label>Class</label>${sel("cls", Object.keys(CLASS_DATA).map(k => [k, k]), d.cls)}
      <p class="hint" style="margin:6px 0 0">${esc(d.cls)}s choose a subclass at level ${sl || `${CLASS_DATA[d.cls].sub[1]} (2014) or 3 (2024)`}. Features appear on the sheet once the character reaches their level.</p></div>
      <div class="sec-h" style="margin-top:6px"><h3>Features</h3><span class="sp"></span><button class="btn sm" type="button" data-hbadd="features">+ Add feature</button></div>${rowsHTML("features", true, "Feature name")}`;
  }
  if (d.kind === "class") {
    const abOpts = (none) => [...(none ? [["", none]] : []), ...AB.map(a => [a, AB_FULL[a]])];
    const tick = (attr, on, label) => `<label class="check" style="flex:0 0 auto;margin:0"><input type="checkbox" ${attr} ${on ? "checked" : ""}><span>${label}</span></label>`;
    body = `<div class="field row"><div><label>Hit die</label>${sel("hd", [6, 8, 10, 12].map(n => [n, "d" + n]), d.hd)}</div>
        <div><label>Main ability</label>${sel("pri.0", abOpts(), d.pri[0])}</div><div><label>Second ability (optional)</label>${sel("pri.1", abOpts("None"), d.pri[1])}</div></div>
      <div class="field row"><div><label>Saving throw</label>${sel("saves.0", abOpts(), d.saves[0])}</div><div><label>Second saving throw</label>${sel("saves.1", abOpts(), d.saves[1])}</div></div>
      <div class="field"><label>Skills: choose <input type="number" min="0" max="8" data-hbf="skN" value="${esc(d.skN)}" style="width:64px;display:inline-block" aria-label="How many skills"> from</label>
        <div class="row" style="flex-wrap:wrap">${tick("data-hbskany", d.skAny, "Any skill")}${d.skAny ? "" : ALL_SKILLS.map(k => tick(`data-hbsk="${esc(k)}"`, d.skFrom.includes(k), k)).join("")}</div></div>
      <div class="field"><label>Armor training</label><div class="row" style="flex-wrap:wrap">${[["light", "Light armor"], ["medium", "Medium armor"], ["heavy", "Heavy armor"], ["shield", "Shields"]].map(([k, l]) => tick(`data-hbarm="${k}"`, d.armor.includes(k), l)).join("")}</div></div>
      <div class="field row"><div><label>Weapons</label><input type="text" maxlength="300" data-hbf="weapons" value="${esc(d.weapons)}" placeholder="e.g. Simple and martial weapons"></div><div><label>Tools (optional)</label><input type="text" maxlength="300" data-hbf="tools" value="${esc(d.tools)}" placeholder="e.g. Alchemist's supplies"></div></div>
      <div class="field"><label>Starting equipment (commas between items)</label><input type="text" maxlength="300" data-hbf="kit" value="${esc(d.kit)}" placeholder="e.g. Longsword, Studded leather armor, Explorer's pack"></div>
      <div class="field row"><div style="flex:2"><label>Main weapon (for the sheet's attack)</label><input type="text" maxlength="40" data-hbf="wpnN" value="${esc(d.wpnN)}"></div><div><label>Damage</label><input type="text" maxlength="8" data-hbf="wpnD" value="${esc(d.wpnD)}" placeholder="1d8"></div><div><label>Uses</label>${sel("wpnAb", abOpts(), d.wpnAb)}</div></div>
      <div class="field row"><div><label>Spellcasting</label>${sel("cast", [["none", "None"], ["full", "Full caster (like a Wizard)"], ["half", "Half caster (like a Paladin)"], ["pact", "Pact magic (like a Warlock)"]], d.cast)}</div>
        ${d.cast !== "none" ? `<div><label>Spellcasting ability</label>${sel("castAb", abOpts(), d.castAb)}</div><div><label>Spell list</label>${sel("spellsFrom", [["", "Only spells marked for this class"], ...builtInClasses().filter(k => CLASS_DATA[k].cast).map(k => [k, `The ${k} list`])], d.spellsFrom)}</div>` : ""}</div>
      <div class="field row"><div style="flex:2"><label>Subclasses are called</label><input type="text" maxlength="60" data-hbf="subName" value="${esc(d.subName)}" placeholder="e.g. Blood Hunter Order"></div><div><label>Chosen at level</label><input type="number" min="1" max="20" data-hbf="subLv" value="${esc(d.subLv)}"></div></div>
      <p class="hint" style="margin:0 0 6px">Make its subclasses as homebrew subclasses for this class. Ability Score Improvements come at levels 4, 8, 12, 16 and 19.</p>
      <div class="sec-h" style="margin-top:6px"><h3>Features</h3><span class="sp"></span><button class="btn sm" type="button" data-hbadd="features">+ Add feature</button></div>${rowsHTML("features", true, "Feature name")}`;
  }
  if (d.kind === "background") body = `<div class="field row"><div><label>Skill proficiency</label>${sel("skills.0", skillOpts, d.skills[0])}</div><div><label>Second skill</label>${sel("skills.1", skillOpts, d.skills[1])}</div></div>
      <div class="field row"><div><label>Origin feat (optional)</label><input type="text" maxlength="60" data-hbf="feat" value="${esc(d.feat)}" placeholder="e.g. Alert"></div><div><label>Equipment (optional)</label><input type="text" maxlength="300" data-hbf="gear" value="${esc(d.gear)}" placeholder="e.g. a lantern, a map case, 10 gp"></div></div>
      <div class="field">${fxHTML("fx", d.fx)}</div>`;
  if (d.kind === "feat") body = `${d.ed !== "2014" ? `<div class="field"><label>Feat type (2024 rules)</label>${sel("group", [["g", "General — taken at level 4 and later"], ["o", "Origin — also fits a background"]], d.group)}</div>` : ""}
      <div class="field"><label>Prerequisite</label><div class="row" style="flex-wrap:wrap">${sel("reqType", [["none", "None"], ["ability", "An ability score"], ["cast", "Can cast spells"], ["other", "Something else (shown, not checked)"]], d.reqType)}
        ${d.reqType === "ability" ? `${sel("reqAb", AB.map(a => [a, AB_FULL[a]]), d.reqAb)}<label class="lbl" style="margin:0;flex:0 0 110px">At least<input type="number" min="1" max="30" data-hbf="reqMin" value="${esc(d.reqMin)}"></label>` : d.reqType === "other" ? `<input type="text" maxlength="80" data-hbf="reqText" value="${esc(d.reqText)}" placeholder="e.g. Proficiency with shields">` : ""}</div></div>
      <div class="field"><label>Raises an ability score by 1</label>${sel("abType", [["none", "No"], ["any", "Yes, any score the player picks"], ["some", "Yes, one of these…"]], d.abType)}
        ${d.abType === "some" ? `<div class="row" style="flex-wrap:wrap;margin-top:8px">${AB.map(a => `<label class="check" style="flex:0 0 auto;margin:0"><input type="checkbox" data-hbab="${a}" ${d.abs.includes(a) ? "checked" : ""}><span>${AB_FULL[a]}</span></label>`).join("")}</div>` : ""}</div>
      <div class="field">${fxHTML("fx", d.fx)}<p class="hint" style="margin:6px 0 0">The +1 the player picks is handled above; add effects here for anything else the feat changes.</p></div>`;
  if (d.kind === "species") body = `<div class="field row"><div><label>Speed (ft)</label><input type="number" min="0" max="120" data-hbf="speed" value="${esc(d.speed)}"></div><div><label>Skill proficiency (optional)</label>${sel("skills.0", [["", "None"], ...ALL_SKILLS.map(k => [k, k])], d.skills[0])}</div></div>
      ${d.ed !== "2024" ? `<div class="field"><label>Ability score increases (2014 rules)</label><div class="hb-asi">${AB.map(a => `<label class="lbl" style="margin:0">${AB_NAME[a]}<input type="number" min="-2" max="3" data-hbasi="${a}" value="${esc(d.asi[a] || 0)}"></label>`).join("")}</div>
        <p class="hint" style="margin:6px 0 0">In the 2024 rules ability increases come from the background, so these only apply to 2014 characters.</p></div>` : ""}
      <div class="sec-h" style="margin-top:6px"><h3>Traits</h3><span class="sp"></span><button class="btn sm" type="button" data-hbadd="traits">+ Add trait</button></div>
      <p class="hint" style="margin:4px 0 0">Level 1 traits apply from the start. Give a trait a higher level and it is added to the sheet when the character reaches it.</p>${rowsHTML("traits", true, "Trait name")}
      <div class="sec-h" style="margin-top:14px"><h3>Subraces / lineages (optional)</h3><span class="sp"></span><button class="btn sm" type="button" data-hbadd="subs">+ Add</button></div>
      ${d.subs.length ? `<div class="field" style="margin-top:6px"><label>Called</label><input type="text" maxlength="30" data-hbf="term" value="${esc(d.term)}" placeholder="Subrace"></div>` : ""}${rowsHTML("subs", false, "Name")}`;
  if (d.kind === "spell") {
    const tick = (attr, on, label) => `<label class="check" style="flex:0 0 auto;margin:0"><input type="checkbox" ${attr} ${on ? "checked" : ""}><span>${label}</span></label>`;
    body = `<div class="field row"><div><label>Level</label>${sel("l", Array.from({ length: 10 }, (_, i) => [i, i ? `Level ${i}` : "Cantrip"]), d.l)}</div><div><label>School</label>${sel("s", SP_SCHOOLS.map(k => [k, k]), d.s)}</div></div>
      <div class="field"><label>Classes that can learn it</label><div class="row" style="flex-wrap:wrap">${Object.keys(CLASS_DATA).map(k => tick(`data-hbcls="${k}"`, (d.c || []).includes(k), k)).join("")}</div></div>
      <div class="field row"><div><label>Casting time</label><input type="text" maxlength="120" data-hbf="t" value="${esc(d.t)}"></div><div><label>Range</label><input type="text" maxlength="80" data-hbf="r" value="${esc(d.r)}"></div><div><label>Duration</label><input type="text" maxlength="80" data-hbf="du" value="${esc(d.du)}"></div></div>
      <div class="field"><label>Components</label><div class="row" style="flex-wrap:wrap;align-items:center">${["V", "S", "M"].map(k => tick(`data-hbcp="${k}"`, String(d.cp || "").includes(k), { V: "Verbal", S: "Somatic", M: "Material" }[k])).join("")}
        ${String(d.cp || "").includes("M") ? `<input type="text" maxlength="200" data-hbf="m" value="${esc(d.m)}" placeholder="Material, e.g. a pinch of salt" style="flex:1;min-width:200px">` : ""}</div></div>
      <div class="field"><div class="row" style="flex-wrap:wrap">${tick('data-hbflag="co"', d.co, "Concentration")}${tick('data-hbflag="ri"', d.ri, "Ritual")}</div></div>
      <div class="field"><label>At higher levels (optional)</label><textarea maxlength="2000" data-hbf="h">${esc(d.h)}</textarea></div>`;
  }
  return `<div class="card">
    <div class="row" style="align-items:flex-start;flex-wrap:wrap"><div class="sheet-h" style="font-size:22px;flex:1">${isNew ? `New ${kindName}` : esc(d.name || kindName)}</div>
      ${req ? `<button class="btn sm danger" type="button" data-hbact="withdraw" style="flex:0 0 auto">✕ Withdraw</button>` : isNew || pl ? "" : `<button class="btn sm danger" type="button" data-hbact="del" style="flex:0 0 auto">✕ Delete</button>`}</div>
    ${pl ? `<p class="hint" style="margin:6px 0 0">${req ? "Waiting for your DM. You can still change it; they see the newest version." : isNew ? "Your DM checks this before anyone can use it." : "This is the campaign's entry. Changes you make are sent to your DM, who decides whether to use them."}</p>` : ""}
    <div class="field row" style="margin-top:10px"><div style="flex:2"><label>Name</label><input type="text" maxlength="60" data-hbf="name" value="${esc(d.name)}"></div>
      <div><label>Rules edition</label>${sel("ed", [["both", "2014 & 2024"], ["2014", "2014 only"], ["2024", "2024 only"]], d.ed)}</div></div>
    <div class="field"><label>Description</label><textarea maxlength="4000" data-hbf="desc" placeholder="${d.kind === "spell" ? "What the spell does" : "What players should know when choosing it"}">${esc(d.desc)}</textarea></div>
    ${body}
    <div class="row" style="justify-content:flex-end;margin-top:16px;flex-wrap:wrap;gap:8px"><span class="hint" id="hbMsg" style="flex:1;margin:0" aria-live="polite"></span>
      <button class="btn" type="button" data-hbact="close" style="flex:0 0 auto">Close</button><button class="btn primary" type="button" data-hbact="save" style="flex:0 0 auto">${pl ? (req ? "Send the new version" : isNew ? "Send to your DM" : "Suggest these changes") : isNew ? "Create" : "Save changes"}</button></div>
  </div>`;
}
(function initHomebrew() {
  const side = $("#hbSide"), main = $("#hbMain");
  side.addEventListener("click", e => {
    const ra = e.target.closest("[data-reqact]");
    if (ra) { hbReqDecide(ra.dataset.reqact === "ok", ra.dataset.reqid, ra.dataset.requser); return; }
    const pa = e.target.closest("[data-pendact]");
    if (pa) { if (pa.dataset.pendact === "ok") hbApprove(pa.dataset.pendkey); else hbReject(pa.dataset.pendkey); return; }
    const n = e.target.closest("[data-hbnew]"), s = e.target.closest("[data-hbsel]");
    if (n) hbOpen(null, n.dataset.hbnew); else if (s && s.dataset.hbsel !== HBE.id) hbOpen(s.dataset.hbsel);
  });
  const set = (d, f, v) => { if (f.includes(".")) { const [k, i] = f.split("."); d[k][+i] = v; } else d[f] = v; };
  main.addEventListener("input", e => {
    const d = HBE.draft, t = e.target; if (!d) return;
    if (t.dataset.hbf && t.tagName !== "SELECT") set(d, t.dataset.hbf, t.value);
    else if (t.dataset.hbrow) d[t.dataset.hbrow][+t.dataset.i][t.dataset.k] = t.value;
    else if (t.dataset.hbasi) d.asi[t.dataset.hbasi] = +t.value || 0;
    else if (t.dataset.fx && t.tagName === "INPUT") fxList(d, t.dataset.fx)[+t.dataset.j][t.dataset.k] = t.value;
    if (t.tagName === "TEXTAREA") autoGrow(t);
  });
  main.addEventListener("change", e => {
    const d = HBE.draft, t = e.target; if (!d) return;
    if (t.tagName === "SELECT" && t.dataset.hbf) { set(d, t.dataset.hbf, t.value); if (["ed", "cls", "reqType", "abType", "cast"].includes(t.dataset.hbf)) { renderHomebrew(); const f = $(`#hbMain [data-hbf="${t.dataset.hbf}"]`); if (f) f.focus(); } }
    else if (t.dataset.hbab) { d.abs = AB.filter(a => a === t.dataset.hbab ? t.checked : d.abs.includes(a)); }
    else if (t.dataset.hbsk) { const k = t.dataset.hbsk; d.skFrom = ALL_SKILLS.filter(x => x === k ? t.checked : d.skFrom.includes(x)); }
    else if (t.dataset.hbskany !== undefined) { d.skAny = t.checked; renderHomebrew(); }
    else if (t.dataset.hbarm) { const k = t.dataset.hbarm; d.armor = ["light", "medium", "heavy", "shield"].filter(x => x === k ? t.checked : d.armor.includes(x)); }
    else if (t.dataset.hbcls) { const k = t.dataset.hbcls; d.c = Object.keys(CLASS_DATA).filter(x => x === k ? t.checked : (d.c || []).includes(x)); }
    else if (t.dataset.hbcp) { const k = t.dataset.hbcp; d.cp = ["V", "S", "M"].filter(x => x === k ? t.checked : String(d.cp || "").includes(x)).join(""); if (k === "M") renderHomebrew(); }
    else if (t.dataset.hbflag) d[t.dataset.hbflag] = t.checked;
    else if (t.dataset.fx && t.tagName === "SELECT") {
      const e = fxList(d, t.dataset.fx)[+t.dataset.j]; e[t.dataset.k] = t.value;
      if (t.dataset.k === "t") { e.a = fxAb(e.t) ? "str" : fxSkill(e.t) ? ALL_SKILLS[0] : fxDmg(e.t) ? "fire" : fxCond(e.t) || fxSadv(e.t) ? "charmed" : undefined; if (fxNum(e.t) && !e.v) e.v = 1; renderHomebrew(); const f = $(`#hbMain [data-fx="${t.dataset.fx}"][data-j="${t.dataset.j}"][data-k="t"]`); if (f) f.focus(); }
    }
  });
  main.addEventListener("click", async e => {
    const d = HBE.draft; if (!d) return; const t = e.target;
    const add = t.closest("[data-hbadd]"), del = t.closest("[data-hbdel]"), act = t.closest("[data-hbact]");
    if (add) { const k = add.dataset.hbadd; d[k].push(k === "features" ? { l: d[k].length ? d[k][d[k].length - 1].l : 3, n: "", d: "" } : k === "traits" ? { l: 1, n: "", d: "" } : { n: "", d: "" }); renderHomebrew(); const ins = $$(`#hbMain [data-hbrow="${k}"][data-k="n"]`); if (ins.length) ins[ins.length - 1].focus(); return; }
    if (del) { d[del.dataset.hbdel].splice(+del.dataset.i, 1); renderHomebrew(); return; }
    const fa = t.closest("[data-fxadd]"), fd = t.closest("[data-fxdel]");
    if (fa) { const l = fxList(d, fa.dataset.fxadd); l.push({ t: "ac", v: 1 }); renderHomebrew(); const f = $(`#hbMain [data-fx="${fa.dataset.fxadd}"][data-j="${l.length - 1}"][data-k="t"]`); if (f) f.focus(); return; }
    if (fd) { fxList(d, fd.dataset.fxdel).splice(+fd.dataset.j, 1); renderHomebrew(); return; }
    if (!act) return;
    if (act.dataset.hbact === "close") { if (hbDirty() && !(await confirmBox("Discard changes?", "Your changes aren't saved.", "Discard"))) return; HBE.draft = null; HBE.id = null; renderHomebrew(); return; }
    if (act.dataset.hbact === "withdraw") {
      if (!(await confirmBox(`Withdraw ${d.name || "this entry"}?`, "Your DM won't see it any more.", "Withdraw"))) return;
      if (await Portal.hbReqDel(d.id)) { toast(`${d.name} withdrawn`); HBE.draft = null; HBE.id = null; renderHomebrew(); }
      return;
    }
    if (act.dataset.hbact === "del") {
      if (!(await confirmBox(`Delete ${d.name || "this entry"}?`, `Characters that already use it keep its name on their sheet, but it disappears from the choices${hbCloud() ? " for everyone in the campaign" : ""}.`, "Delete"))) return;
      if (await hbDel(d.id)) { toast(`${d.name} deleted`); HBE.draft = null; HBE.id = null; renderHomebrew(); }
      return;
    }
    const x = hbItemOf(d), bad = hbProblem(x);
    if (bad) { $("#hbMsg").textContent = bad; $("#hbMsg").style.color = "#f2b8ae"; return; }
    act.disabled = true;
    const ok = await hbPut(x); act.disabled = false;
    if (ok) { HBE.saved = JSON.stringify(x); HBE.draft = hbDraftOf(x); renderHomebrew(); toast(hbPlayer() ? `${x.name} sent to your DM for approval` : hbCloud() ? `${x.name} saved and shared with the campaign` : `${x.name} saved`); }
  });
})();

/* ======================= Feats tab: browse feats and add them to a character ======================= */
// A small select-one dialog: resolves to the chosen value, or null if cancelled.
function choiceBox(title, msg, opts, yes = "OK") {
  return new Promise(res => {
    const m = $("#choiceModal"), sel = $("#choiceSel");
    $("#choiceTitle").textContent = title; $("#choiceMsg").textContent = msg; $("#choiceYes").textContent = yes;
    sel.innerHTML = opts.map(([v, l, off]) => `<option value="${esc(v)}" ${off ? "disabled" : ""}>${esc(l)}</option>`).join("");
    const first = opts.find(o => !o[2]); if (first) sel.value = first[0];
    m.classList.add("open"); sel.focus();
    const done = v => { m.classList.remove("open"); $("#choiceYes").onclick = $("#choiceNo").onclick = m.onkeydown = null; res(v); };
    $("#choiceYes").onclick = () => done(sel.value); $("#choiceNo").onclick = () => done(null);
    m.onkeydown = e => { if (e.key === "Escape") { e.stopPropagation(); done(null); } };
  });
}
const FT = { ed: "2024", q: "", grp: "", ok: false, target: undefined, page: 0, rows: [] };
function ftTargets() { const l = []; if (pcUsesStandardRules(currentPC)) l.push(currentPC); standardRoster().forEach(c => { if (!l.some(x => x.id === c.id)) l.push(c); }); return l; }
const ftTarget = () => ftTargets().find(c => c.id === FT.target) || null;
const pcFeatNames = c => [...Object.values(c.asiPicks || {}).filter(v => v && v.feat).map(v => v.feat), ...(c.bonusFeats || []).map(b => b.n), ...(c.feats || []).filter(f => f.bgFeat).map(f => f.f.slice(6)), ...warlockLessonFeats(c)];
function pcRebuild(c) { const cur = c.hpCur; pcLevelTo(c, c.level); if (cur !== undefined && cur !== "") c.hpCur = Math.min(+cur, c.hp); pcRefresh(c); }
function renderFeats(keepPage = false) {
  const list = ftTargets();
  if (FT.target === undefined || (FT.target && !list.some(c => c.id === FT.target))) { FT.target = list.length ? list[0].id : ""; const t = ftTarget(); if (t) FT.ed = edOf(t); }
  if ($("#ftList [aria-current]")) compendiumClearReader();
  FT.ed = lockCampaignEdition("ftEd", FT.ed);
  $("#ftEdition").value = FT.ed;
  $("#ftEdition").disabled = !!currentSourceRules()?.strict;
  const policy = currentSourceRules(), t = ftTarget(), ed = FT.ed;
  $("#ftTargetRow").innerHTML = list.length ? `<span>Add feats to</span><select id="ftTarget" aria-label="Character to add feats to"><option value="">No one (just browsing)</option>${list.map(c => `<option value="${esc(c.id)}" ${c.id === FT.target ? "selected" : ""}>${esc(c.name)} · Lv ${totalLv(c)} ${esc((c.multi || []).length ? classLine(c) : c.cls)} (${esc(edOf(c))})</option>`).join("")}</select>`
    : `<span class="muted" style="font-size:14px">Forge a character on the Characters tab to add feats to them here.</span>`;
  const hasHb = featList(ed).some(F => F[5]);
  const grps = (ed === "2024" ? [["", "All"], ["g", "General"], ["o", "Origin"], ["d","Dragonmark"], ["b", "Epic boon"]] : [["", "All"]]).concat(hasHb ? [["h", "Homebrew"]] : []);
  if (!grps.some(g => g[0] === FT.grp)) FT.grp = "";
  $("#ftGrp").innerHTML = grps.map(([k, l]) => `<option value="${k}" ${FT.grp === k ? "selected" : ""}>${l}</option>`).join("");
  $("#ftGrpWrap").classList.toggle("hidden", grps.length < 2);
  const has = t ? pcFeatNames(t) : [], words = FT.q.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = featPickerList(ed).filter(F => (!policy?.strict || sourceAllowed(policy, F[6], F[5])) && (!FT.grp || (FT.grp === "h" ? F[5] : F[4] === FT.grp)) && words.every(w => (F[0] + " " + F[3] + " " + featReqText(F)).toLowerCase().includes(w)))
    .map(F => ({ F, why: !t ? "" : has.some(n => featNameKey(n) === featNameKey(F[0])) && !featRepeatable(F[0], edOf(t)) ? `${t.name} already has it` : edOf(t) !== ed ? `${t.name} uses the ${edOf(t)} rules` : featBlock(F, t, t.scores, totalLv(t)) }))
    .filter(r => !FT.ok || !r.why);
  FT.pageSize = compendiumPhoneLayout.matches ? COMPENDIUM_PHONE_PAGE_SIZE : COMPENDIUM_PAGE_SIZE;
  FT.rows = rows;
  FT.page = keepPage ? Math.min(FT.page, Math.max(0, Math.ceil(rows.length / FT.pageSize) - 1)) : 0;
  ftReaderMode();
  renderFeatPage();
}
function ftReaderMode() {
  const host = $("#ftReader"), split = compendiumReaderDesktop.matches;
  host.hidden = !split;
  host.closest(".compendium-browser").classList.toggle("compendium-browser-split", split);
  const dialog = $("#characterReference[data-compendium-reader][open]");
  if (!dialog || !$("#ftList [aria-current]")) return;
  dialog.dataset.compendiumReader = split ? "inline" : "modal";
  mountCharacterReference(dialog, split ? host : null);
}
function renderFeatPage() {
  const size = FT.pageSize;
  const start = FT.page * size, end = Math.min(start + size, FT.rows.length);
  const target = ftTarget(), owned = target ? pcFeatNames(target) : [];
  $("#ftCount").textContent = FT.rows.length ? `Showing ${start + 1}–${end} of ${FT.rows.length} ${FT.rows.length === 1 ? "feat" : "feats"}` : "0 matches";
  for (const button of $$("[data-ft-page]")) {
    button.parentElement.hidden = FT.rows.length <= size;
    button.disabled = +button.dataset.ftPage < 0 ? !start : end >= FT.rows.length;
  }
  $("#ftList").scrollTop = 0;
  $("#ftList").innerHTML = FT.rows.slice(start,end).map(({ F }, i) => {
    const source = F[5] ? "Homebrew" : dmBook(featBookSrc(FT.ed,F))?.name;
    const meta = [FEAT_CATEGORY[F[4]], featReqText(F), owned.includes(F[0]) && `✓ ${target.name} has it`].filter(Boolean).join(" · ");
    return `<div class="compendium-entry ft-card"><button type="button" class="camp-item" data-ft-index="${start+i}">
      <b>${esc(F[0])}</b><small>${esc(["Feat", FT.ed, source].filter(Boolean).join(" · "))}</small>
      ${meta ? `<span class="compendium-result-meta">${esc(meta)}</span>` : ""}</button></div>`;
  }).join("");
}
async function openFeatReader(button) {
  const { F, why } = FT.rows[+button.dataset.ftIndex], ed = FT.ed, target = ftTarget();
  const intent = ++compendium.readerIntent;
  const books = await compendiumCatalog(`forge-book-references-${ed}`, `bookReferences${ed}`);
  if (intent !== compendium.readerIntent || !button.isConnected || !button.closest(".view.active")) return;
  const ref = featRefFor(featRefIndex(books,ed), ed, F);
  const curated = revisedCoreBookOverview(ed,"Feat",F[0],!F[5] && !F[6] && F[4] === "o");
  const overview = curated ? withBackgroundPage(curated,ref) : featOverview(ed,F,ref);
  const abs = featAbs(F);
  const boost = abs.length ? `<p>+1 ${abs.length === 6 ? "to any score" : abs.map(a => AB_NAME[a]).join(" or ")}${F[4] === "b" ? " (up to 30)" : ""}</p>` : "";
  const action = target ? `<div class="ft-action">${why ? `<p class="ft-why">${esc(why)}</p>` : ""}
    <button class="btn ${why ? "" : "primary"}" type="button" data-ftadd="${esc(F[0])}">+ Add to ${esc(target.name)}</button>
    <p class="hint">This grants an extra feat. Remove it from the character’s Feats section.</p></div>` : "";
  $("#ftList [aria-current]")?.removeAttribute("aria-current");
  button.setAttribute("aria-current","true");
  const html = bookOverviewTabs(overview,featRulesHTML(ed,F,ref),{first:true}) + boost + action;
  const dialog = characterReference(F[0],html,button,undefined,{compendiumReader:true,host:compendiumReaderDesktop.matches ? $("#ftReader") : null});
  dialog.querySelector("[data-ftadd]")?.addEventListener("click", () => {
    // Release the modal before a prerequisite confirmation or ability choice.
    dialog.close();
    if (ftTarget() === target && FT.ed === ed) ftAdd(target,F[0]);
  });
}
async function ftAdd(c, name) {
  const ed = FT.ed, F = featInfo(ed, name); if (!F) return;
  if (!sourceAllowed(currentSourceRules(), F[6], F[5])) { toast("This feat is outside the campaign sourcebooks."); return; }
  if (pcFeatNames(c).some(n => featNameKey(n) === featNameKey(name)) && !featRepeatable(name, edOf(c))) { toast(`${c.name} already has ${name}`); return; }
  if (edOf(c) !== ed && !(await confirmBox("Different rules edition", `${name} is from the ${ed} feat list, but ${c.name} uses the ${edOf(c)} rules. Add it anyway?`, "Add anyway"))) return;
  const block = featBlock(F, c, c.scores, totalLv(c)); /* character level, not the first class's (QA-4, 2026-11-24) */
  if (block && !(await confirmBox("Prerequisite not met", `${block}. ${c.name} doesn't meet it. Add ${name} anyway (for example as a DM's reward)?`, "Add anyway"))) return;
  const max = F[4] === "b" ? 30 : 20, open = featAbilityOptions(c,F,c.scores,max);
  if(ed==="2024"&&name==="Resilient"&&!open.length){toast("No eligible untrained saving throw ability.");return;}
  let a = open.length === 1 ? open[0] : "";
  if (open.length > 1) {
    a = await choiceBox(`${name}: raise which score?`, `${name} raises one ability score by 1 (to a maximum of ${max}).`, open.map(x => [x, `${AB_FULL[x]} ${c.scores[x]} → ${c.scores[x] + 1}`]), "Add feat");
    if (a === null) return;
  }
  if(edOf(c)==="2024"&&name==="Magic Initiate"&&pcFeatNames(c).filter(n=>n===name).length>=3){toast("All three Magic Initiate spell lists have been granted.");return;}
  if(name==="Elemental Adept"&&pcFeatNames(c).filter(n=>n===name).length>=5){toast("All five Elemental Adept damage types have been granted.");return;}
  c.bonusFeats = [...(c.bonusFeats || []), { n: name, l: totalLv(c), ...(edOf(c)==="2024"&&["Magic Initiate","Skilled","Elemental Adept"].includes(name)?{repeatId:uid("feat")}:{}), ...(a ? { a } : {}), ...(a && max === 30 ? { max } : {}) }];
  pcRebuild(c); renderFeats(true); toast(`${name} added to ${c.name}`);
}
(function initFeats() {
  const form = $("#ftForm");
  form.addEventListener("input", e => { if (e.target.id === "ftQ") { FT.q = e.target.value; renderFeats(); } });
  form.addEventListener("change", e => {
    const t = e.target;
    if (t.name === "ftEd") FT.ed = t.value; else if (t.id === "ftGrp") FT.grp = t.value; else if (t.id === "ftOk") FT.ok = t.checked; else return;
    renderFeats();
  });
  $("#view-feats").addEventListener("change", e => { if (e.target.id === "ftTarget") { FT.target = e.target.value; const c = ftTarget(); if (c) FT.ed = edOf(c); renderFeats(); $("#ftTarget").focus(); } });
  $("#ftList").addEventListener("click", e => {
    const button = e.target.closest("[data-ft-index]");
    if (button) openFeatReader(button);
  });
  $("#view-feats").addEventListener("click", e => {
    const button = e.target.closest("[data-ft-page]");
    if (!button) return;
    compendiumClearReader();
    FT.page += +button.dataset.ftPage;
    renderFeatPage();
    $("#ftCount").focus();
    if (compendiumPhoneLayout.matches) $("#ftCount").scrollIntoView({block:"start"});
  });
})();
// Feats section on My Characters
/* ---- proficiencies and languages: worked out from class, background, species, feats and added classes; choices are typed in ---- */
const CLASS_WEAPONS = {
  "2014": { Barbarian: "Simple and martial weapons", Bard: "Simple weapons, hand crossbows, longswords, rapiers, shortswords", Cleric: "Simple weapons", Druid: "Clubs, daggers, darts, javelins, maces, quarterstaffs, scimitars, sickles, slings, spears", Fighter: "Simple and martial weapons", Monk: "Simple weapons, shortswords", Paladin: "Simple and martial weapons", Ranger: "Simple and martial weapons", Rogue: "Simple weapons, hand crossbows, longswords, rapiers, shortswords", Sorcerer: "Daggers, darts, slings, quarterstaffs, light crossbows", Warlock: "Simple weapons", Wizard: "Daggers, darts, slings, quarterstaffs, light crossbows" },
  "2024": { Barbarian: "Simple and martial weapons", Bard: "Simple weapons", Cleric: "Simple weapons", Druid: "Simple weapons", Fighter: "Simple and martial weapons", Monk: "Simple weapons and martial weapons with the Light property", Paladin: "Simple and martial weapons", Ranger: "Simple and martial weapons", Rogue: "Simple weapons and martial weapons with the Finesse or Light property", Sorcerer: "Simple weapons", Warlock: "Simple weapons", Wizard: "Simple weapons" }
};
const CLASS_TOOLS = { Bard: "Three musical instruments of your choice", Druid: "Herbalism kit", Monk: "One artisan's tool or musical instrument of your choice", Rogue: "Thieves' tools" };
const MC_TOOLS = { Bard: "One musical instrument of your choice", Rogue: "Thieves' tools" };
const RACE_LANG = { Dwarf: ["Dwarvish"], Elf: ["Elvish"], Halfling: ["Halfling"], Human: [], Dragonborn: ["Draconic"], Gnome: ["Gnomish"], "Half-Elf": ["Elvish"], "Half-Orc": ["Orc"], Tiefling: ["Infernal"] };
const RACE_LANG_PICK = { Human: 1, "Half-Elf": 1 };
// Source-owned language choices remain separate from imported or freely entered languages.
function legacyLanguageCount(c){
  if(edOf(c)!=="2014")return 0;
  if(tomeGearChassis("2014",c.race,c.sub)?.languageChoice)return 1;
  const lineage=PC_RACES["2014"][c.race]?.subs?.[c.sub];
  if(Number.isInteger(lineage?.languagePicks))return lineage.languagePicks;
  return (RACE_LANG_PICK[c.race]||0)+(c.race==="Elf"&&c.sub==="High Elf"?1:0);
}
function fixedLegacyLanguages(c){
  const species=PC_RACES["2014"]?.[c.race];
  const lineage=species?.subs?.[c.sub];
  const bgLanguages=legacySupplementBackground("2014",c.bg)?.fixedLang||[];
  if(edOf(c)==="2014"&&tomeSpeciesTrait(c,"gearforged","Race Chassis")){
    const language=tomeGearChassis("2014",c.race,c.sub)?.language;
    return [...new Set(["Common","Machine Speech",...(language?[language]:[]),...bgLanguages])];
  }
  if(Array.isArray(lineage?.languagesOverride))return [...new Set([...lineage.languagesOverride,...bgLanguages])];
  return [...new Set(["Common",...(RACE_LANG[c.race]||[]),...(species?.languages||[]),...(lineage?.languages||[]),...bookSpeciesLanguages(species?.catalogEntry).fixed,...bgLanguages])];
}
function recordedOriginLanguages(c,key){
  const rule=CHOICES[key], raw=choiceOf(c,key);
  if(!rule.n(c)||!Array.isArray(raw))return [];
  const allowed=new Set(rule.opts(c).map(([id])=>id));
  return [...new Set(raw.filter(id=>allowed.has(id)))].slice(0,rule.n(c));
}
function profInfo(c,skipArtificerSpecialist=false) {
  const ed = edOf(c), B = bgInfo(ed, c.bg) || {}, T = armorTraining(c);
  const armor = [T.has("light") && "Light armor", T.has("medium") && "Medium armor", T.has("heavy") && "Heavy armor", T.has("shield") && "Shields"].filter(Boolean);
  const HC = classData(edOf(c), c.cls) && classData(edOf(c), c.cls).hb ? classData(edOf(c), c.cls) : null;
  const weapons = [(CLASS_WEAPONS[ed] || CLASS_WEAPONS["2014"])[c.cls] || (HC && HC.weapons) || "", ...(c.multi || []).filter(x => MC_MARTIAL.includes(x.cls)).length ? ["Martial weapons (multiclass)"] : [], ...(c.multi || []).some(x => x.cls === "Monk") ? ["Shortswords (multiclass)"] : []].filter(Boolean);
  const speciesWeapons=speciesWeaponTraining(c);
  if(speciesWeapons.length)weapons.push(speciesWeapons.join(", ")+" (species)");
  const activeFeats=new Set(activeCharacterFeats(c));
  /* martial weapons a subclass grants (the sheet's attack rolls already count them: eqProficient) */
  if(!/martial/i.test(weapons.join(" "))&&(battleSmithLevel(c)>=3||[{cls:c.cls,lv:c.level,subclass:c.subclass},...(c.multi||[])].some(x=>x&&SUB_MARTIAL.some(([s,lv])=>s===x.subclass&&(+x.lv||0)>=lv&&subMartialOk(c,s)))||subTraining2014(c).some(t=>t[3])))weapons.push("Martial weapons (subclass)");
  subTraining2014(c).filter(t=>t[4]).forEach(t=>weapons.push(t[4][0].toUpperCase()+t[4].slice(1)+"s (subclass)"));
  if(ed==="2024"&&activeFeats.has("Martial Weapon Training"))weapons.push("Martial weapons (feat)");
  if(ed==="2014"&&legacyWeaponMasterValues(c).length)weapons.push(legacyWeaponMasterValues(c).join(", ")+" (Weapon Master)");
  const tools = [CLASS_TOOLS[c.cls] || (HC && HC.tools), ...(c.multi || []).map(x => MC_TOOLS[x.cls]), (backgroundStructuredRecord(ed,c.bg)?coreBackgroundFixedTools(B):B.tools) && `${backgroundStructuredRecord(ed,c.bg)?coreBackgroundFixedTools(B):B.tools} (background)`, ...(ed==="2024"&&activeFeats.has("Crafter")?[...new Set(choiceOf(c,"Feat: Crafter"))].filter(n=>Object.hasOwn(CRAFTER_FAST_TABLE,n)).slice(0,3):[]), ...(ed==="2024"&&activeFeats.has("Musician")?[...new Set(choiceOf(c,"Feat: Musician"))].filter(n=>INSTRUMENTS.includes(n)).slice(0,3):[]), (c.subclass === "Battle Master" && "One artisan's tool (Student of War)")].filter(Boolean);
  if(!CharacterProgression.isGestalt(c)&&clsLv(c,"Artificer")>=1){
    const fixed=artificerKnownToolNames({},tools);
    // The revised secondary class grants Tinker's Tools, not Thieves' Tools.
    const classTools=ed==="2014"||c.cls==="Artificer"?["Thieves' tools","Tinker's tools"]:["Tinker's tools"];
    for(const tool of classTools)if(!fixed.has(featTrainingName(tool)))tools.push(tool+" (Artificer)");
  }
  const langs = ["Common"], picks = [];
  if(ed==="2014")for(const language of fixedLegacyLanguages(c))if(!langs.includes(language))langs.push(language);
  const originKey=ed==="2024"?"Origin languages":"Legacy extra language";
  const chosen=recordedOriginLanguages(c,originKey), missing=CHOICES[originKey].n(c)-chosen.length;
  for(const language of chosen)if(!langs.includes(language))langs.push(language);
  if(missing>0)picks.push(missing+" outstanding language"+(missing===1?"":"s")+(ed==="2024"?" (character origin)":" (species)"));
  if(CHOICES["Book species language"].n(c)){
    const pick=recordedOriginLanguages(c,"Book species language")[0];
    if(pick){if(!langs.includes(pick))langs.push(pick);}
    else picks.push("one language: "+bookSpeciesLanguages(PC_RACES["2014"]?.[c.race]?.catalogEntry).pick.join(" or ")+" (species)");
  }
  if(ed==="2014"){
    if(legacyRockGnome(c))tools.push("Tinker's tools (species)");
    const artisan=choiceOf(c,"Artisan's Gift")[0];
    if(CHOICES["Artisan's Gift"].n(c)&&ARTISAN.includes(artisan))tools.push(artisan+" (Artisan's Gift)");
    const dwarvenTool=choiceOf(c,"Dwarven tool proficiency")[0];
    if(CHOICES["Dwarven tool proficiency"].n(c)&&CHOICES["Dwarven tool proficiency"].opts(c).some(([id])=>id===dwarvenTool))
      tools.push(dwarvenTool+" (species)");
    const species=PC_RACES[ed]?.[c.race];
    for(const language of [...(species?.languages||[]),...(species?.subs?.[c.sub]?.languages||[])])
      if(!langs.includes(language))langs.push(language);
    if(isMultiverseGenasi(c)){
      const language=choiceOf(c,"Genasi language")[0];
      if(CHOICES["Genasi language"].opts(c).some(([id])=>id===language))langs.push(language);
      else picks.push("one language of your choice (Genasi)");
    }
  }
  for(const language of clericKnowledgeLanguages(c))if(!langs.includes(language))langs.push(language);
  if(isLegacyGith(c,"Githyanki")){
    const proficiency=choiceOf(c,"Decadent Mastery proficiency")[0];
    if(proficiency?.startsWith("tool:")&&LEGACY_GITH_TOOLS.includes(proficiency.slice(5)))
      tools.push(proficiency.slice(5)+" (Decadent Mastery)");
    const language=choiceOf(c,"Decadent Mastery language")[0];
    if(CHOICES["Decadent Mastery language"].opts(c).some(([id])=>id===language)&&!langs.includes(language))langs.push(language);
  }
  const bgSelections=backgroundSelectionEffects(c);
  const bgRules=backgroundSelectionRules(c);
  langs.push(...bgSelections.language.filter(v=>!langs.includes(v)));
  const training=CHOICES["Cavalier or Samurai Training"],selectedTraining=choiceOf(c,"Cavalier or Samurai Training")[0];
  if(training.n(c)&&selectedTraining?.startsWith("language:")&&training.opts(c).some(([id])=>id===selectedTraining)){
    const language=selectedTraining.slice("language:".length);
    if(!langs.includes(language))langs.push(language);
  }
  tools.push(...bgSelections.tool.map(v=>v+" (background)"));
  if(runeKnightLevel(c)>=3){
    if(!langs.includes("Giant"))langs.push("Giant");
    if(!tools.some(tool=>/^smith['’]s tools\b/i.test(tool)))tools.push("Smith's tools (Rune Knight)");
  }
  if (B.lang && !legacySupplementBackground(ed,c.bg) && !bgRules.some(q=>q.effect==="language")) picks.push(`${B.lang.toLowerCase()} (background)`);
  for(const q of bgRules.filter(q=>q.effect==="language"||q.effect==="tool")){
    const left=q.count-backgroundSelectionValues(c,q).length;
    if(left>0){const text=left+" outstanding "+q.label.toLowerCase()+" (background)";if(q.effect==="language")picks.push(text);else tools.push(text);}
  }
  if(ed==="2024"&&activeFeats.has("Poisoner")&&!tools.some(t=>String(t).toLowerCase().replaceAll("’","'").includes("poisoner's kit")))tools.push("Poisoner's Kit (Poisoner)");
  if(ed==="2024"&&activeFeats.has("Chef")&&!tools.some(t=>String(t).toLowerCase().replaceAll("’","'").includes("cook's utensils")))tools.push("Cook's utensils (Chef)");
  if(activeFeats.has("Skilled")&&(!warlockLessonFeats(c).includes("Skilled")||(c.feats||[]).some(f=>!f.warlockLesson&&f.f==="Feat: Skilled")))tools.push(...choiceOf(c,"Feat: Skilled").filter(n=>LEGACY_GITH_TOOLS.includes(String(n).replace(/^tool:/,""))));
  for(const value of humanSkilledValues(c))if(value.startsWith("tool:"))tools.push(value.slice(5)+" (Human Skilled)");
  for(const g of repeatFeatEntries(c,"Skilled"))for(const value of repeatSkilledValues(c,g))if(value.startsWith("tool:"))tools.push(value.slice(5)+" (Skilled · "+g.label+")");
  const instrument=choiceOf(c,"Storied Culture")[0];
  if(CHOICES["Storied Culture"].n(c)&&CHOICES["Storied Culture"].opts(c).some(([id])=>id===instrument))tools.push(instrument+" (Storied Culture)");
  const design=choiceOf(c,"Specialized Design tool")[0];
  if(CHOICES["Specialized Design tool"].n(c)&&CHOICES["Specialized Design tool"].opts(c).some(([id])=>id===design))tools.push(design+" (Specialized Design)");
  if(revisedEberronSpecies(c,"khoravar")&&c.efotaVersatility?.startsWith("tool:")&&LEGACY_GITH_TOOLS.includes(c.efotaVersatility.slice(5)))tools.push(c.efotaVersatility.slice(5)+" (Skill Versatility)");
  for(const [key] of TOME_TOOL_CHOICES){const rule=CHOICES[key],allowed=new Set(rule.opts(c).map(([id])=>id));for(const selected of [...new Set(choiceOf(c,key))].filter(id=>allowed.has(id)).slice(0,rule.n(c)))tools.push(selected+" ("+key+")");}
  for(const value of gearAcumenValues(c))if(value.startsWith("tool:"))tools.push(value.slice(5)+" (Adaptable Acumen)");
  if(!skipArtificerSpecialist){
    const specialist=artificerSpecialistTools(c,tools);
    if(specialist)tools.push(...[...specialist.grants,...specialist.selected].map(t=>t+" ("+specialist.name+")"));
  }
  rogueToolGrants(c,tools);rogueLangGrants(c,langs);
  return { armor, weapons, tools, langs, picks };
}
function profSecHTML(c) {
  const P = profInfo(c), row = (k, v) => `<div class="prof-row"><b>${k}</b><span>${v}</span></div>`;
  return `<div class="sec" data-table-group="skills" data-table-proficiency><div class="sec-h"><h3>Proficiencies & Languages</h3></div>
    ${row("Armor", P.armor.length ? esc(P.armor.join(", ")) : "None")}
    ${row("Weapons", esc(P.weapons.join("; ") || "None"))}
    ${row("Tools", esc(P.tools.join("; ") || "None"))}
    ${row("Languages", esc(P.langs.join(", ")) + (P.picks.length ? `, plus ${esc(P.picks.join(" and "))}` : ""))}
    ${humanSpeciesSkillHTML(c)}
    ${halfElfSkillChoicesHTML(c)}
    ${TOME_SKILL_CHOICES.map(([key])=>choiceHTML(c,key)).join("")}${[...TOME_TOOL_CHOICES,...TOME_MARTIAL_CHOICES].map(([key])=>choiceHTML(c,key)).join("")}${choiceHTML(c,"Storied Culture")}${choiceHTML(c,"Mental Fortitude")}${choiceHTML(c,"Specialized Design tool")}${choiceHTML(c,"Tauren Lineage")}${choiceHTML(c,"Tauren Lineage Ability")}${choiceHTML(c,"Troll Lineage")}${choiceHTML(c,"Adaptable Acumen")}${choiceHTML(c,"Adaptable Acumen expertise")}${gearAcumenExpertise(c).startsWith("tool:")?`<p class="hint">Double proficiency: ${esc(gearAcumenExpertise(c).slice(5))}. Roll the tool check from Abilities.</p>`:""}
    ${ARTIFICER_TOOL_CHOICE_KEYS.map(key=>choiceHTML(c,key)).join("")}
    ${choiceHTML(c,"Origin languages")}${choiceHTML(c,"Legacy extra language")}${choiceHTML(c,"Book species language")}
    ${choiceHTML(c,"Artisan\'s Gift")}
    ${choiceHTML(c,"Dwarven tool proficiency")}${choiceHTML(c,"Decadent Mastery proficiency")}${choiceHTML(c,"Decadent Mastery language")}
    <div class="rc-grid2" style="margin-top:8px"><label>Other or imported languages<input type="text" data-rf="langs" value="${esc(c.langs || "")}" placeholder="e.g. Elvish, Draconic"></label><label>Tools and instruments you chose<input type="text" data-rf="toolsChosen" value="${esc(c.toolsChosen || "")}" placeholder="e.g. Lute, Smith's tools"></label></div></div>`;
}
function humanSpeciesFeat(c){return humanSpeciesFeatEligible(edOf(c),c.race,c.sub)?(c.bonusFeats||[]).find(b=>b?.source==="humanSpecies"):null;}
function humanSpeciesFeatOptions(c){
  if(!humanSpeciesFeatEligible(edOf(c),c.race,c.sub)||humanSpeciesFeat(c))return [];
  const ed=edOf(c),owned=new Set(pcFeatNames(c));
  const first=generateCharacter({seed:c.seed||c.id,ed,race:c.race,sub:c.sub||"none",cls:c.cls,bg:c.bg,level:1,subclass:"none",base:c.base,custom:c.customData,bonus:c.bonus,method:c.method,bgAsiLegacy:c.bgAsiLegacy});
  return featList(ed).filter(F=>sourceAllowed(currentSourceRules(),F[6],F[5])&&
    (!owned.has(F[0])||ed==="2024"&&["Skilled","Magic Initiate"].includes(F[0]))&&
    (ed==="2024"?F[4]==="o"&&F[8]!=="D":!["f","b"].includes(F[4]))&&!featBlock(F,first,first.scores,1));
}
function humanSpeciesFeatApply(c,name,ab=""){
  const F=humanSpeciesFeatOptions(c).find(f=>f[0]===name);
  if(!F)return false;
  const abs=featAbs(F);
  if(abs.length?(!abs.includes(ab)||(+c.scores[ab]||0)>=20):!!ab)return false;
  const scoped=edOf(c)==="2024"&&["Magic Initiate","Skilled"].includes(name);
  // New grants start with independent choices. Existing pre-scoped selections are not migrated destructively.
  if(scoped){const keys=name==="Magic Initiate"?[HUMAN_MI_LIST,HUMAN_MI_ABILITY,HUMAN_MI_CAN,HUMAN_MI_ONE]:[HUMAN_SKILLED];c.choices={...c.choices};for(const key of keys)delete c.choices[key];}
  c.bonusFeats=[...(c.bonusFeats||[]),{n:name,l:1,source:"humanSpecies",...(scoped?{choiceVersion:1}:{}),...(ab?{a:ab}:{})}];
  const hp=c.hpCur;pcLevelTo(c,c.level);
  if(hp!==undefined&&hp!=="")c.hpCur=Math.min(+hp,c.hp);
  pcRecompute(c);return true;
}
function humanSpeciesFeatHTML(c){
  if(!humanSpeciesFeatEligible(edOf(c),c.race,c.sub))return "";
  if(humanSpeciesFeat(c))return '<p class="hint">Human starting feat selected. Remove its species-owned entry below to choose again.</p>';
  const L=humanSpeciesFeatOptions(c);
  return '<label class="field">'+(edOf(c)==="2024"?"Versatile · Origin feat":"Variant Human · starting feat")+'<select data-human-feat aria-label="Choose Human starting feat"><option value="">Choose…</option>'+L.map(F=>'<option value="'+esc(F[0])+'">'+esc(F[0])+'</option>').join("")+'</select></label><p class="hint">Choose a feat eligible at level 1. Revised Skilled and Magic Initiate have independent species-owned choices; choose a different spell list for each Magic Initiate grant. Confirm any narrative prerequisites with your DM.</p>';
}
function halfElfOwnedSkills(c){
  if(!legacyHalfElfSkillsEligible(edOf(c),c.race,c.sub)||!Array.isArray(c.halfElfSkillChoices))return [];
  const choices=[...new Set(c.halfElfSkillChoices)];
  return choices.length===2&&choices.every(s=>ALL_SKILLS.includes(s))?choices:[];
}
function halfElfSkillOptions(c,index){
  const choices=halfElfOwnedSkills(c),old=c.skills.find(s=>s.s===choices[index]);
  // Protect overlapping and expert proficiencies from accidental loss.
  if(!old?.p||old.x||bgSkills(edOf(c),c.bg).includes(old.s)||Object.keys(old).some(k=>k.endsWith("Granted")&&old[k]))return [];
  return c.skills.filter(s=>!s.p||s.s===old.s).map(s=>s.s);
}
function halfElfSkillChange(c,index,name){
  if(![0,1].includes(index)||!halfElfSkillOptions(c,index).includes(name))return false;
  const choices=halfElfOwnedSkills(c),old=choices[index];
  if(old===name)return false;
  c.skills.find(s=>s.s===old).p=false;c.skills.find(s=>s.s===name).p=true;
  c.halfElfSkillChoices=choices.map((s,i)=>i===index?name:s);
  if(Array.isArray(c.customData?.skills))c.customData={...c.customData,skills:c.customData.skills.map(s=>s===old?name:s)};
  pcRecompute(c);return true;
}
function halfElfSkillChoicesHTML(c){
  if(!legacyHalfElfSkillsEligible(edOf(c),c.race,c.sub))return "";
  const choices=halfElfOwnedSkills(c);
  if(!choices.length)return '<p class="hint">Skill Versatility: two skills. Existing or imported proficiency has no recorded species ownership; review Skills without changing class or background training.</p>';
  return choices.map((skill,index)=>{
    const opts=halfElfSkillOptions(c,index),label="Skill Versatility · "+(index+1);
    if(!opts.length)return '<p class="hint">'+esc(label+": "+skill+" (protected proficiency)")+'</p>';
    return '<label class="field">'+esc(label)+'<select data-half-elf-skill="'+index+'" aria-label="'+esc(label)+'">'+opts.map(s=>'<option value="'+esc(s)+'" '+(s===skill?"selected":"")+'>'+esc(s)+'</option>').join("")+'</select></label>';
  }).join("");
}
function humanSpeciesSkillOptions(c){
  if(!humanSpeciesSkillEligible(edOf(c),c.race,c.sub)||!c.speciesBonusSkill)return [];
  const old=c.skills.find(s=>s.s===c.speciesBonusSkill);
  if(!old?.p||old.x||Object.keys(old).some(k=>k.endsWith("Granted")&&old[k]))return [];
  return c.skills.filter(s=>!s.p||s.s===old.s).map(s=>s.s);
}
function humanSpeciesSkillChange(c,name){
  if(!humanSpeciesSkillOptions(c).includes(name)||name===c.speciesBonusSkill)return false;
  const old=c.speciesBonusSkill;
  c.skills.find(s=>s.s===old).p=false;c.skills.find(s=>s.s===name).p=true;
  c.speciesBonusSkill=name;
  if(Array.isArray(c.customData?.skills))c.customData={...c.customData,skills:c.customData.skills.map(s=>s===old?name:s)};
  pcRecompute(c);return true;
}
function humanSpeciesSkillHTML(c){
  if(!humanSpeciesSkillEligible(edOf(c),c.race,c.sub))return "";
  const opts=humanSpeciesSkillOptions(c);
  if(!opts.length)return '<p class="hint">Human bonus skill: '+esc(c.speciesBonusSkill||"Existing or imported proficiency has no recorded species ownership; review the Skills section.")+'</p>';
  return '<label class="field">Human bonus skill<select data-human-skill aria-label="Human bonus skill">'+opts.map(s=>'<option value="'+esc(s)+'" '+(s===c.speciesBonusSkill?"selected":"")+'>'+esc(s)+'</option>').join("")+'</select></label>';
}
function featsSecHTML(c) {
  const lv = Object.entries(c.asiPicks || {}).filter(([k, v]) => v && v.feat && +k <= c.level).map(([k, v]) => ({ n: v.feat, a: AB.find(x => v[x]), src: `lv ${k} level-up`, repeatId:v.repeatId }));
  const bonus = (c.bonusFeats || []).map((b, i) => ({ n: b.n, a: b.a, src: b.source==="humanSpecies"?"Human species · level 1":`added at lv ${b.l || 1}`, scoped:b.source==="humanSpecies"&&b.choiceVersion===1, repeatId:b.repeatId, i }));
  const bgf = (c.feats || []).filter(f => f.bgFeat).map(f => ({ n: f.f.slice(6), src: `${c.bg} background${f.note ? `, ${f.note.toLowerCase()} spells` : ""}` }));
  const lessons=warlockLessonFeats(c).map(n=>({n,src:"Lessons of the First Ones",repeatId:warlockLessonRepeatId(n)}));
  const all = [...bgf, ...lv, ...bonus, ...lessons];
  return `<div class="sec"><div class="sec-h"><h3>Feats</h3><span class="sp"></span><button class="btn sm primary" type="button" data-ra="addFeat">+ Add feat</button></div>
    ${humanSpeciesFeatHTML(c)}
    ${all.length ? `<ul class="plain">${all.map(x => { const d = featDesc("Feat: " + x.n, c); return `<li><b>${esc(x.n)}</b>${x.a ? ` <span class="tag">+1 ${AB_NAME[x.a]}</span>` : ""} <span class="muted" style="font-size:13px">(${esc(x.src)})</span>
      ${x.i !== undefined ? `<button class="icon-btn" type="button" data-rmfeat="${x.i}" title="Remove ${esc(x.n)}" aria-label="Remove ${esc(x.n)}">✕</button>` : ""}${d ? `<div class="ft-desc">${esc(d)}</div>` : ""}${x.repeatId?repeatFeatHTML(c,x.repeatId):x.scoped?humanScopedFeatChoicesHTML(c,x.n):choiceHTML(c, "Feat: " + x.n)+generalSkillFeatExtraHTML(c,x.n)+featSpellChoicesHTML(c, x.n)}</li>`; }).join("")}</ul>`
      : `<p class="muted" style="margin:6px 0 0">No feats yet. Take one instead of an Ability Score Improvement when levelling up, or add one with + Add feat.</p>`}</div>`;
}

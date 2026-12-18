/* 23-admin.js: the Administrative tab (2026-12-17). Only shown to admins (the root admins in FORGE_OWNER_EMAILS, and anyone
   they add here). Everything it shows comes from /api/admin/*, which checks admin status again on the server, so hiding
   the tab is only a convenience. It is read-only for other people's data: campaigns, members, and character sheets are
   looked at, never changed. Opening a campaign or sheet is written to the Activity log. An admin account still plays
   normally: this tab is on top of everything else. Notes: docs/features/admin.md */

const AD = { tab: "overview", ov: null, camps: null, camp: null, sheet: null, admins: null, audit: null, err: "", busy: false, q: "" };
const AD_TABS = [["overview", "Overview"], ["requests", "Bugs & features"], ["campaigns", "Campaigns"], ["admins", "Admins"], ["audit", "Activity"]];
async function adApi(path, opts) {
  try { return await Portal.api("admin/" + path, opts); } catch { return { ok: false, status: 0, data: { error: "You seem to be offline. Check your connection and try again" } }; }
}
const adWhen = t => t ? new Date(t).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "never";

async function adLoad(what, keepErr) {
  if (!keepErr) AD.err = "";
  if (what === "requests") { RQ.list = null; adRender(); await rqLoad(); return; }
  const map = { overview: ["overview", d => AD.ov = d], campaigns: ["campaigns", d => AD.camps = d.campaigns], admins: ["admins", d => AD.admins = d], audit: ["audit", d => AD.audit = d.entries] };
  const [path, set] = map[what];
  const r = await adApi(path);
  if (r.ok) set(r.data); else AD.err = r.data.error || "Couldn't load that";
  adRender();
}
async function adOpenCampaign(id) {
  AD.sheet = null; AD.err = "";
  const r = await adApi("campaigns/" + encodeURIComponent(id));
  if (r.ok) AD.camp = r.data; else AD.err = r.data.error || "Couldn't open that campaign";
  adRender();
}
async function adOpenSheet(campId, charId) {
  const r = await adApi(`campaigns/${encodeURIComponent(campId)}/characters/${encodeURIComponent(charId)}`);
  if (r.ok) AD.sheet = r.data.character; else AD.err = r.data.error || "Couldn't open that character";
  adRender();
}

function adSheetHTML(s) {
  const d = s.data || {}, sc = d.scores || {}, n = v => (Number.isFinite(+v) ? +v : "–");
  const list = (a, f) => (Array.isArray(a) ? a : []).slice(0, 60).map(f).filter(Boolean).join(", ");
  const names = a => list(a, x => esc(typeof x === "string" ? x : (x && x.name) || ""));
  return `<div class="card" style="margin-top:12px"><div class="sec-h"><h3>${esc(d.name || "Unnamed")}</h3><span class="sp"></span><span class="tag">Read-only</span></div>
    <p class="muted" style="margin-top:0">${esc([d.race, d.cls, d.subclass].filter(Boolean).join(" · "))} · level ${n(d.level)} · played by ${esc(s.owner || "unknown")} · last saved ${esc(adWhen(s.updatedAt))}</p>
    <p><b>HP</b> ${n(d.hpCur)} / ${n(d.hp)} &nbsp; <b>AC</b> ${n(d.ac)} &nbsp; <b>Speed</b> ${n(d.speed)}</p>
    <p>${["str", "dex", "con", "int", "wis", "cha"].map(k => `<span class="tag">${k.toUpperCase()} ${n(sc[k])}</span>`).join(" ")}</p>
    ${d.inv && d.inv.length ? `<p><b>Gear</b> ${names(d.inv)}</p>` : ""}
    ${d.prepared && d.prepared.length ? `<p><b>Prepared spells</b> ${names(d.prepared)}</p>` : ""}
    ${d.feats && d.feats.length ? `<p><b>Feats</b> ${names(d.feats)}</p>` : ""}
    <p class="hint">This is a quick look at what's saved. Nothing here can be changed from the Administrative tab.</p></div>`;
}

function adCampaignHTML() {
  const c = AD.camp; if (!c) return "";
  return `<div class="card"><div class="sec-h"><button class="btn sm" type="button" data-ad-back="1">← All campaigns</button><h3 style="margin-left:10px">${esc(c.campaign.name)}</h3></div>
    <p class="muted" style="margin-top:0">Created ${esc(adWhen(c.campaign.createdAt))}. You're looking, not joining: you aren't added to this campaign.</p>
    <h4>People</h4><div class="rq-list">${c.members.map(m => `<div class="rq-card" style="padding:8px 12px"><b>${esc(m.name)}</b> <span class="tag ${m.role === "dm" ? "gold" : ""}">${m.role === "dm" ? "DM" : "Player"}</span> <span class="muted">${esc(m.email)} · joined ${esc(adWhen(m.joinedAt))}</span></div>`).join("")}</div>
    <h4>Characters (${c.characters.length})</h4>
    <div class="rq-list">${c.characters.length ? c.characters.map(x => `<button type="button" class="rq-card" style="display:block;width:100%;text-align:left;padding:8px 12px" data-ad-sheet="${esc(x.id)}"><b>${esc(x.name || "Unnamed")}</b> <span class="muted">${esc([x.race, x.cls].filter(Boolean).join(" "))}, level ${x.level} · ${esc(x.owner)} · saved ${esc(adWhen(x.updatedAt))}</span></button>`).join("") : `<p class="muted">No characters yet.</p>`}</div></div>
    ${AD.sheet ? adSheetHTML(AD.sheet) : ""}`;
}

function adTabHTML() {
  if (AD.tab === "overview") {
    const o = AD.ov; if (!o) return `<p class="muted">Loading…</p>`;
    const st = o.requestsByStatus || {}, openBugs = (o.openByKind || {}).bug || 0, openOther = Object.entries(o.openByKind || {}).filter(([k]) => k !== "bug").reduce((a, [, v]) => a + v, 0);
    const box = (n, l) => `<div class="card" style="text-align:center"><div style="font-size:28px">${n}</div><div class="muted">${esc(l)}</div></div>`;
    return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">
      ${box(o.campaigns, "Campaigns")}${box(o.people, "People in campaigns")}${box(o.characters, "Characters")}${box(o.pendingHomebrew, "Homebrew waiting for a DM")}${box(openBugs, "Open bug reports")}${box(openOther, "Open feature requests")}${box(st.new || 0, "New, not yet looked at")}${box(o.admins, "Admins")}</div>
      <div class="card" style="margin-top:12px"><p style="margin:0">Bugs and feature requests are under <button type="button" class="linkish" data-ad-tab="requests">Bugs &amp; features</button>: read each one, set a status and reply.</p></div>`;
  }
  if (AD.tab === "requests") return `<div id="adReqBox"></div>`;
  if (AD.tab === "campaigns") {
    if (AD.camp) return adCampaignHTML();
    if (!AD.camps) return `<p class="muted">Loading…</p>`;
    const q = AD.q.toLowerCase(), L = AD.camps.filter(c => !q || `${c.name} ${c.dmName} ${c.dmEmail}`.toLowerCase().includes(q));
    return `<div class="card"><div class="field"><label for="adSearch" class="sr-only">Search campaigns</label><input type="search" id="adSearch" placeholder="Search by campaign or DM…" value="${esc(AD.q)}"></div>
      <div class="rq-list">${L.length ? L.map(c => `<button type="button" class="rq-card" style="display:block;width:100%;text-align:left;padding:8px 12px" data-ad-camp="${esc(c.id)}"><b>${esc(c.name)}</b> <span class="muted">DM ${esc(c.dmName || "?")} (${esc(c.dmEmail)}) · ${c.members} people · ${c.characters} characters · last active ${esc(adWhen(c.lastActive))}</span>${c.pendingHomebrew ? ` <span class="tag gold">${c.pendingHomebrew} homebrew waiting</span>` : ""}</button>`).join("") : `<p class="muted">No campaigns match.</p>`}</div></div>`;
  }
  if (AD.tab === "admins") {
    const a = AD.admins; if (!a) return `<p class="muted">Loading…</p>`;
    return `<div class="card"><p style="margin-top:0">Admins can see other people's campaigns (read-only), answer feedback, and add or remove other admins. Being an admin doesn't change how the account plays.</p>
      <div class="rq-list">${a.root.map(e => `<div class="rq-card" style="padding:8px 12px"><b>${esc(e)}</b> <span class="tag gold">Permanent</span> <span class="muted">set in Netlify, can't be removed here</span></div>`).join("")}
      ${a.admins.map(x => `<div class="rq-card" style="padding:8px 12px"><b>${esc(x.email)}</b> <span class="muted">added by ${esc(x.addedBy)} · ${esc(adWhen(x.addedAt))}</span> <button class="btn sm" type="button" data-ad-remove="${esc(x.email)}" style="float:right">Remove</button></div>`).join("")}</div>
      <form id="adAddForm" class="field row" style="margin-top:12px"><div style="flex:1"><label for="adEmail">Make someone an admin (their account email)</label><input type="email" id="adEmail" required placeholder="name@example.com" autocomplete="off"></div><div style="align-self:end"><button class="btn" type="submit" ${AD.busy ? "disabled" : ""}>Make admin</button></div></form>
      <p class="hint">They need an account with that exact email. The new admin sees the tab the next time they open the app.</p></div>`;
  }
  const L = AD.audit; if (!L) return `<p class="muted">Loading…</p>`;
  return `<div class="card"><p style="margin-top:0" class="muted">Every time an admin opens someone's campaign or character, changes a request, or adds or removes an admin. The last 200 entries.</p>
    <div class="rq-list">${L.length ? L.map(e => `<div class="rq-card" style="padding:6px 12px"><span class="muted">${esc(adWhen(e.at))}</span> · <b>${esc(e.who)}</b> ${esc(e.action)} <span class="muted">${esc(e.target)}</span></div>`).join("") : `<p class="muted">Nothing yet.</p>`}</div></div>`;
}

function adRender() {
  const box = $("#adminMain"); if (!box) return;
  if (!(window.Portal && Portal.admin && Portal.admin())) { box.innerHTML = `<div class="card"><p>This page is only for admins.</p></div>`; return; }
  const keep = document.activeElement && document.activeElement.id === "adSearch" ? document.activeElement.selectionStart : null;
  box.innerHTML = `<div class="ru-view-picker" role="group" aria-label="Administrative sections" style="margin-bottom:10px">${AD_TABS.map(([k, l]) => `<button type="button" class="btn sm" data-ad-tab="${k}" aria-pressed="${AD.tab === k}">${esc(l)}</button>`).join("")}</div>
    ${AD.err ? `<p class="gate-err" role="alert">${esc(AD.err)}</p>` : ""}${adTabHTML()}`;
  if (AD.tab === "requests" && typeof rqRenderMain === "function") rqRenderMain();
  if (keep !== null) { const i = $("#adSearch"); if (i) { i.focus(); i.setSelectionRange(keep, keep); } }
}

function renderAdmin() {
  adRender();
  if (window.Portal && Portal.admin && Portal.admin()) adLoad(AD.tab);
}

document.addEventListener("click", async e => {
  const box = e.target.closest("#adminMain"); if (!box) return;
  const t = e.target.closest("[data-ad-tab],[data-ad-camp],[data-ad-sheet],[data-ad-back],[data-ad-remove]"); if (!t) return;
  if (t.dataset.adTab) { AD.tab = t.dataset.adTab; AD.camp = null; AD.sheet = null; adRender(); adLoad(AD.tab); }
  else if (t.dataset.adCamp) adOpenCampaign(t.dataset.adCamp);
  else if (t.dataset.adSheet) adOpenSheet(AD.camp.campaign.id, t.dataset.adSheet);
  else if (t.dataset.adBack) { AD.camp = null; AD.sheet = null; adRender(); }
  else if (t.dataset.adRemove) {
    if (!(await confirmBox("Remove this admin?", `${t.dataset.adRemove} will lose access to the Administrative tab. Their account and campaigns are not touched.`, "Remove"))) return;
    const r = await adApi("admins/" + encodeURIComponent(t.dataset.adRemove), { method: "DELETE" });
    if (!r.ok) AD.err = r.data.error || "Couldn't remove that admin"; adLoad("admins", !r.ok);
  }
});
if (typeof rqBindMain === "function") rqBindMain($("#adminMain")); /* the Bugs & features list works here like on the Feedback tab */
document.addEventListener("input", e => { if (e.target.id === "adSearch") { AD.q = e.target.value; adRender(); } });
document.addEventListener("submit", async e => {
  if (e.target.id !== "adAddForm") return;
  e.preventDefault();
  const email = $("#adEmail").value.trim(); if (!email || AD.busy) return;
  AD.busy = true;
  const r = await adApi("admins", { method: "POST", body: { email } });
  AD.busy = false;
  if (r.ok) toast("They're now an admin"); else AD.err = r.data.error || "Couldn't add that admin";
  adLoad("admins", !r.ok);
});

/* Realms Unbound: player and DM portals.
 *
 * Runs after the Forge's own script and works through the globals it already has
 * (PCS, RC, renderRoster…, toast, confirmBox, esc, $, $$). Signed in, saved
 * characters belong to their owner until they join the campaign party:
 *  - players get the creator, their own characters, spells, items and whispers;
 *  - the DM gets every tool plus a Party tab with the joined sheets, an activity feed
 *    and whispers to one player at a time.
 * "Use without an account" keeps the old browser-only behaviour.
 */
import {
  getUser, login, logout, signup, handleAuthCallback, requestPasswordRecovery,
  updateUser, refreshSession, AuthError,
} from "@netlify/identity";

const OFFLINE_KEY = "dmforge.offline";
const CAMP_KEY = "dmforge.campaign";
const PRIVATE_KEY = "dmforge.privateCharacters.";
const PRIVATE_DOC = "pc-private.";
const PRIVATE_RECOVERY = "dmforge.privateSaveRecovery.v1.";
const LAST_KEY = "dmforge.lastCampaign."; // + user id: the campaign and role from last visit
const OFFERED_KEY = "dmforge.uploadOffered.";
const ALL_VIEWS = ["home", "generate", "npc", "world", "monsters", "character", "roster", "compendium", "spells", "feats", "items", "map", "tracker", "homebrew", "journal", "live", "requests"];
const PLAYER_VIEWS = ["home", "character", "roster", "compendium", "spells", "feats", "items", "homebrew", "journal", "whispers", "live", "requests"];

const S = {
  user: null, campaigns: [], camp: null, campaignDefaults: null, homeGuest: false,
  synced: new Map(),   // character id -> { v: version, json: last saved JSON, keys sorted (sameJSON) }
  refused: new Map(),  // character id -> the JSON the campaign refused (Phase 10): not sent again until it changes
  owners: new Map(),   // character id -> { id, name }
  party: new Set(), withdrawn: new Set(),
  since: null, saveTimer: null, saveTask: null, again: false,
  charactersLoaded: false, changingParty: false, partyRevision: 0,
  members: [], activity: [], renderPending: false,
  privateMode: false, privateSaved: new Map(), privateTimer: null, privateTask: null, privateBusy: false, privateFailed:false,
  privateConflicts: new Map(), privateConfirmedAt:0, switchingCampaign:false,
  chat: { msgs: [], open: null, drafts: {}, stopped: true, stick: false },
  shared: {},          // what the DM shares: { journal: {data, updatedAt}, turns: {data, updatedAt} }
  sharedLoaded: false, // whether that has arrived since the campaign opened (until then its Gestalt rules aren't known)
  published: {},       // DM: the JSON last sent for each, so only changes are sent
  shareTask: null,     // serialize explicit saves with background publication
  hbReqs: [],          // homebrew waiting for the DM: a player's own, or (DM) everyone's
  partyPick: null,     // just joined as a player: { campId, userId, code, displayName } until the campaign has loaded
  autoParty: null,     // "Make a new character" was chosen: { campId, userId }; the next saved character joins the party
};

const Portal = window.Portal = {
  cloud: false,
  views: null,       // null = everything (offline / DM tools only)
  home: "home",
  homeGuest: () => S.homeGuest,
  changed: () => S.privateMode ? queuePrivateSave() : queueSave(),
  flushForReload: () => S.privateMode ? flushPrivate() : flushSheetsForReload(),
  privateMode: () => S.privateMode,
  privateActions,
  canEditPortrait: c => ownsShareableSheet(c) || !!(S.user && pcIsDraft(c)),
  storedLoanActions,
  ownerTag,
  renderParty: () => { renderParty(true); chatKick(); },
  renderWhispers: () => { renderWhispers(); chatKick(); },
  isDM: () => isDM(),
  campName: () => (S.camp && S.camp.name) || "your campaign",
  hbPut, hbDel,
  hbReqs: () => S.hbReqs, hbReqPut, hbReqDel, hbReqApprove, reloadHomebrew: () => loadHomebrew(),
  renderJournal: () => renderJournal(),
  campaignDefaults: () => S.campaignDefaults?.data || null,
  saveCampaignDefaults,
  characterScope: () => S.user && (S.privateMode ? `private:${S.user.id}` : S.camp ? `campaign:${S.user.id}:${S.camp.id}` : null),
  linkedTrackerId: () => Portal.cloud && isDM() ? trackerId() : null,
  publishCampaignRules: tracker => publishShared(tracker),
  /* the party's Tracker campaign was deleted: take its fight off the players' phones (QA 2026-12-20) */
  /* the party's Tracker campaign was renamed: the account campaign follows (QA 2026-12-20) */
  /* also for a campaign that isn't the open one, so the switch list shows the new name (owner, 2026-12-21) */
  renameParty: async (trackerId, name) => {
    if (!Portal.cloud || !S.user || !trackerId) return;
    const open = S.camp && isDM() && Portal.linkedTrackerId() === trackerId ? S.camp : null;
    const t = Store.get(trackerId);
    const camp = open || S.campaigns.find(c => c.role === "dm" && c.id !== S.camp?.id
      && ((t && t.portalCampaignId === c.id) || localStorage.getItem(TRACKER_KEY + c.id) === trackerId));
    if (!camp) return;
    name = String(name || "").replace(/\s+/g, " ").trim().slice(0, 80); if (!name || name === camp.name) return;
    const r = await api("campaigns/" + camp.id, { method: "PUT", body: { name } }); if (!r.ok) return;
    camp.name = r.data.name; const c = S.campaigns.find(x => x.id === camp.id); if (c) c.name = r.data.name;
    if (!open) return;
    try { localStorage.setItem(LAST_KEY + S.user.id, JSON.stringify(S.camp)); } catch { }
    acctButton(); if (location.hash === "#party") renderParty();
  },
  withdrawTurns: () => { if (!isDM() || !Portal.cloud || !S.camp) return Promise.resolve(false); S.published.turns = null; return api(`campaigns/${S.camp.id}/shared/turns`, { method: "DELETE" }).then(r => r.ok); },
  inParty: partyIncludes, changeParty,
  draftSaved: c => partyPickSaved(c),
  /* C8.4: may this page change a sheet (fight damage, area effects)? The DM: party sheets and their own; a player: their own.
     A sheet the server hasn't heard of yet is this person's own. The server checks every save again. */
  canChangeSheet: id => {
    if (!Portal.cloud || !S.user) return true;
    const o = S.owners.get(id);
    if (!o || o.id === S.user.id) return true;
    return isDM() && partyIncludes(id);
  },
  sourceRules: () => isDM() ? Store.get(trackerId())?.sourceRules : S.shared.journal?.data?.sourceRules,
  /* the campaign's Gestalt rules (Phase 10): the DM's Tracker campaign, or what the DM shared */
  /* null while a player's page hasn't heard the rules yet: the server, which checks every save, decides meanwhile */
  gestaltRules: () => isDM() ? Store.get(trackerId())?.gestaltRules : S.sharedLoaded ? S.shared.journal?.data?.gestaltRules : null,
  rolled: (c, e, o) => shareRoll(c, e, o),
  admin: () => !!S.admin,                      // the Administrative tab (23-admin.js); the server checks every call again
  api: (path, opts) => api(path, opts),        // the Requests tab (20-requests.js) talks to the server through this
  signedIn: () => !!S.user,
  artworkOwner: () => S.user?.id ?? null,
  approvalAccount: () => S.user && S.campaigns.some(c=>c.role==="dm") ? S.user.id : null,
  openApproval: async request => {
    const owner=S.user?.id;
    if (!owner || !request) return false;
    let choice=S.campaigns.find(c=>c.id===request.campaignId && c.role==="dm");
    if (!choice) {
      const me=await api("me");
      if (S.user?.id!==owner || !me.ok || !Array.isArray(me.data.campaigns)) return false;
      S.campaigns=me.data.campaigns;
      choice=S.campaigns.find(c=>c.id===request.campaignId && c.role==="dm");
      if (!choice) { toast("That approval is no longer available to this account."); return false; }
    }
    const target={owner,campaignId:choice.id,submitterId:request.submitterId,id:request.id};
    if (S.camp?.id===choice.id && !S.privateMode) {
      approvalSelected=target;
      if (location.hash==="#homebrew") window.revealApprovalRequest?.();
      else location.hash="#homebrew";
      return true;
    }
    return switchSavedCampaign(choice.id, { destination:"#homebrew", approval:target });
  },
  approvalSelection: () => {
    if (!approvalSelected) try { approvalSelected=JSON.parse(sessionStorage.getItem(APPROVAL_TARGET) || "null"); } catch {}
    if (!S.charactersLoaded || !isDM() || approvalSelected?.owner!==S.user?.id || approvalSelected?.campaignId!==S.camp?.id) return null;
    return approvalSelected;
  },
  consumeApproval: () => {
    approvalSelected=null;
    try { sessionStorage.removeItem(APPROVAL_TARGET); } catch {}
  },
  userId: () => (S.user && S.user.id) || null,
  campId: () => (S.camp && S.camp.id) || null,
  ownerOf: id => (S.owners.get(id) || {}).id || null,
  liveRelay: false,    /* the live table: the DM's browser passes the change counter on, so this page doesn't ask */
  pulseFromLive: p => pulseFromLive(p),
  pulseNow: () => pulseNow(),
  idleNow: () => { lastInput = 0; },   /* test:pulse: pretend nobody has touched the page for a while */
  myName: () => (S.camp && S.camp.displayName) || (S.user && S.user.name) || "",
  /* the home page (src/app/22-home.js): who is signed in, the open campaign and the others, and its buttons */
  homeInfo: () => S.user ? {
    name: (S.camp && S.camp.displayName) || S.user.name || localStorage.getItem("dmforge.name") || "",
    camp: S.camp ? { id: S.camp.id, name: S.camp.name, role: S.camp.role } : null,
    privateMode: S.privateMode,
    campaigns: S.campaigns.map(c => ({ id: c.id, name: c.name, role: c.role, displayName: c.displayName || "" })),
  } : null,
  switchCampaign: id => switchSavedCampaign(id, { destination:"#home" }),
  newCampaign: () => { if (S.user) showSetup("", "create"); else showSignIn("up"); },
  joinCampaign: () => { if (S.user) showSetup("", "join"); else showSignIn("up"); },
  signIn: () => showSignIn(),
  signOut: () => signOut(),
};

const APPROVAL_TARGET="dmforge.approvalTarget";
let approvalSelected=null;

/* ------------------------------------------------------------ helpers */
async function api(path, opts = {}) {
  const res = await fetch("/api/" + path, {
    method: opts.method || "GET",
    headers: opts.body ? { "content-type": "application/json" } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: "same-origin",
  });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (res.status === 401 && !opts.retried) {
    // the session cookie may have just expired: refresh once and retry
    try { if (await refreshSession()) return api(path, { ...opts, retried: true }); } catch { }
  }
  return { ok: res.ok, status: res.status, data: data || {} };
}
const campPath = p => `campaigns/${S.camp.id}/${p}`;
const isDM = () => S.camp && S.camp.role === "dm";

function ago(t) {
  const s = Math.max(0, (Date.now() - new Date(t).getTime()) / 1000);
  if (s < 45) return "just now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return new Date(t).toLocaleDateString();
}
function clock(t) { return new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
function authMsg(e) {
  const m = (e && e.message) || "";
  if (e instanceof AuthError && e.status === 401 || /invalid.*(grant|credentials)|password/i.test(m)) return "That email and password don't match.";
  if (/not.*confirm/i.test(m)) return "Confirm your email first. Check your inbox for the link.";
  if (/already.*registered|exists/i.test(m)) return "There's already an account with that email. Sign in instead.";
  if (/identity/i.test(m) && /not|disabled|enable/i.test(m)) return "Sign-in isn't switched on for this site yet.";
  return m || "Something went wrong. Please try again.";
}
function setBadgeText(text, ok) {
  const b = $("#storeBadge"); if (!b) return;
  b.textContent = text; b.className = ok ? "badge ok" : "badge";
  b.title = ok ? "Your characters are saved to your account" : "";
}
function unhide() { document.documentElement.classList.remove("gate-wait"); }

/* ------------------------------------------------------------ gate (sign in / campaign setup) */
function gate(html) {
  let g = $("#gate");
  if (!g) {
    g = document.createElement("div"); g.id = "gate"; g.setAttribute("role", "dialog"); g.setAttribute("aria-modal", "true"); g.setAttribute("aria-labelledby", "ruGateTitle");
    document.body.appendChild(g);
  }
  g.innerHTML = `<div class="card gate-box">
    <div class="gate-head"><h2 id="ruGateTitle"><span class="sr-only">Realms Unbound</span></h2></div>${html}</div>`;
  g.classList.add("open"); unhide();
  const f = g.querySelector("input"); if (f) f.focus();
  return g;
}
function closeGate() { const g = $("#gate"); if (g) g.classList.remove("open"); }
function gateError(g, msg) { const e = g.querySelector(".gate-err"); if (e) { e.textContent = msg; e.hidden = !msg; } }
function busy(form, on) { form.querySelectorAll("button").forEach(b => b.disabled = on); }

let authReturnFocus = null;
let homeEntry = null;
function showEntryChoice() {
  const g = gate(`
    <div class="ru-gate-intro"><h3>Continue to ${esc(homeEntry.label)}</h3>
    <p class="muted">Sign in to use your account and campaigns, or continue with data saved in this browser.</p></div>
    <button class="btn primary wide" type="button" data-g="in">Sign in</button>
    <div class="gate-foot ru-gate-offline"><button class="linkish" type="button" data-g="offline">Use without an account</button>
      <small class="muted">Local play saves data in this browser. Shared campaigns require an account.</small></div>
    <div class="gate-links"><button class="linkish" type="button" data-g="home">Back to Home</button></div>`);
  g.querySelector(".gate-box").onclick = e => {
    const b = e.target.closest("[data-g]");
    if (b?.dataset.g === "in") showSignIn();
    else if (b?.dataset.g === "offline") goOffline();
    else if (b?.dataset.g === "home") dismissSignIn();
  };
  g.querySelector('[data-g="in"]').focus({ preventScroll: true });
}
// Intercept only normal in-app clicks on known tools, not external links, bookmarks or other tabs.
document.addEventListener("click", e => {
  if (!S.homeGuest || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const link = e.target.closest('#ruGuestHome a[href^="#"], #ruTopnav a[href^="#"], #fside nav a[href^="#"]');
  const view = link?.getAttribute("href").slice(1);
  if (!view || view === "home" || !ALL_VIEWS.includes(view) || link.hidden || link.target) return;
  e.preventDefault();
  e.stopPropagation();
  authReturnFocus = link;
  const section = view === "tracker" && ["encounters", "overview"].includes(link.dataset.trackerSection) ? link.dataset.trackerSection : "";
  homeEntry = { view, section, label: (link.querySelector("strong") || link).textContent.trim() };
  if (location.hash !== "#" + view) history.pushState(history.state, "", "#" + view);
  $("#ruTopnav .ru-drop[open]")?.removeAttribute("open");
  if (e.target.closest("#fside")) sideClose();
  showEntryChoice();
}, true);
function openAccountAppearance(gatePanel, trigger) {
  if (!S.user || typeof window.openSheetLayoutAppearance !== "function") return;
  closeGate();
  window.openSheetLayoutAppearance(() => {
    if (!S.user || !gatePanel.isConnected || !gatePanel.contains(trigger)) return;
    gatePanel.classList.add("open");
    trigger.focus({ preventScroll: true });
  });
}

function showSignIn(mode = "in", note = "") {
  if (!$("#gate.open")) authReturnFocus = document.activeElement;
  const up = mode === "up";
  const g = gate(`
    <div class="ru-gate-intro"><h3>${up ? "Begin your adventure" : "Welcome back, adventurer"}</h3><p class="muted">${up ? "Create an account to join your DM's campaign." : "Sign in to reach your campaign and characters."}</p></div>
    ${note ? `<p class="gate-note">${esc(note)}</p>` : ""}
    <form id="gateForm" autocomplete="on">
      ${up ? `<div class="field"><label for="gName">Your name</label><input type="text" id="gName" maxlength="40" autocomplete="name" required></div>` : ""}
      <div class="field"><label for="gEmail">Email</label><input type="email" id="gEmail" autocomplete="email" required></div>
      <div class="field"><label for="gPass">Password</label><input type="password" id="gPass" minlength="${up ? 8 : 1}" autocomplete="${up ? "new-password" : "current-password"}" required></div>
      <p class="gate-err" role="alert" hidden></p>
      <button class="btn primary wide" type="submit">${up ? "Create account" : "Sign in"}</button>
    </form>
    <div class="gate-links">
      <button class="linkish" type="button" data-g="home">${S.homeGuest ? "Back to Home" : "Cancel"}</button>
      <button class="linkish" type="button" data-g="${up ? "in" : "up"}">${up ? "I already have an account" : "New here? Create an account"}</button>
      ${up ? "" : `<button class="linkish" type="button" data-g="forgot">Forgot password?</button>`}
      ${typeof appleInstallAvailable !== "undefined" && appleInstallAvailable ? `<button class="linkish" type="button" data-g="install" aria-haspopup="dialog">Install app</button>` : ""}
    </div>
    <div class="gate-foot ru-gate-offline"><span class="ru-gate-divider" aria-hidden="true">Or play locally</span><button class="linkish" type="button" data-g="offline">Use without an account</button>
      <small class="muted">Local play saves data in this browser. Shared campaigns require an account.</small></div>`);
  g.querySelector("#gateForm").onsubmit = async e => {
    e.preventDefault(); const form = e.target; gateError(g, ""); busy(form, true);
    const email = $("#gEmail").value.trim(), pass = $("#gPass").value;
    try {
      if (up) {
        const name = $("#gName").value.trim();
        const u = await signup(email, pass, { full_name: name });
        localStorage.setItem("dmforge.name", name);
        if (!u || !u.confirmedAt) { showSignIn("in", `Almost there: we sent a confirmation link to ${email}. Open it, then sign in here.`); return; }
      } else await login(email, pass);
      await enter();
    } catch (err) { gateError(g, authMsg(err)); busy(form, false); }
  };
  g.querySelector(".gate-links").onclick = g.querySelector(".gate-foot").onclick = e => {
    const k = e.target.closest("[data-g]"); if (!k) return;
    if (k.dataset.g === "offline") goOffline();
    else if (k.dataset.g === "home") dismissSignIn();
    else if (k.dataset.g === "forgot") showForgot();
    else if (k.dataset.g === "install") showAppleInstallHelp();
    else showSignIn(k.dataset.g);
  };
}

function dismissSignIn() {
  if ($("#gateForm button[type=submit]:disabled")) return;
  closeGate();
  homeEntry = null;
  if (S.homeGuest && location.hash && location.hash !== "#home") {
    // Cancel the requested destination, not the visitor's session or saved local data.
    history.replaceState(history.state, "", "#home");
    route();
  }
  const target = authReturnFocus?.tabIndex >= 0 && authReturnFocus.getClientRects().length ? authReturnFocus : $("#ruHomeSignIn");
  target?.focus({ preventScroll: true });
  authReturnFocus = null;
}
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || !$("#gate.open [data-g=home]") || document.querySelector("dialog[open]")) return;
  e.preventDefault();
  dismissSignIn();
});
function showForgot() {
  const g = gate(`<p class="muted">Enter your email and we'll send a link to set a new password.</p>
    <form id="gateForm"><div class="field"><label for="gEmail">Email</label><input type="email" id="gEmail" autocomplete="email" required></div>
    <p class="gate-err" role="alert" hidden></p><button class="btn primary wide" type="submit">Send reset link</button></form>
    <div class="gate-links"><button class="linkish" type="button" data-g="in">Back to sign in</button></div>`);
  g.querySelector("#gateForm").onsubmit = async e => {
    e.preventDefault(); busy(e.target, true);
    try { await requestPasswordRecovery($("#gEmail").value.trim()); showSignIn("in", "If that email has an account, a reset link is on its way."); }
    catch (err) { gateError(g, authMsg(err)); busy(e.target, false); }
  };
  g.querySelector(".gate-links").onclick = () => showSignIn("in");
}

function showNewPassword() {
  const g = gate(`<p class="muted">Choose a new password.</p>
    <form id="gateForm"><div class="field"><label for="gPass">New password</label><input type="password" id="gPass" minlength="8" autocomplete="new-password" required></div>
    <p class="gate-err" role="alert" hidden></p><button class="btn primary wide" type="submit">Save password</button></form>`);
  g.querySelector("#gateForm").onsubmit = async e => {
    e.preventDefault(); busy(e.target, true);
    try { await updateUser({ password: $("#gPass").value }); toast("Password updated"); await enter(); }
    catch (err) { gateError(g, authMsg(err)); busy(e.target, false); }
  };
}

async function saveCampaignDefaults(data) {
  const userId = S.user?.id;
  if (!userId) return;
  const r = await api("me/docs/campaign-defaults", { method: "PUT", body: { data, baseVersion: S.campaignDefaults?.version || 0 } });
  if (S.user?.id !== userId) throw Error("Your account changed. Open DM Settings and try again.");
  if (r.status === 409 && r.data.current) {
    S.campaignDefaults = r.data.current;
    refreshCampaignCreationFields();
    throw Error("Another device changed the defaults. Review your choices, then save again if you want to replace them.");
  }
  if (!r.ok) throw Error(r.data.error || "Couldn’t save your defaults. Please try again.");
  S.campaignDefaults = { data, version: r.data.version };
}

/* mode: "join" or "create" shows only that form (the home page's buttons); left out, both */
function showSetup(note = "", mode = "") {
  const name = (S.user && S.user.name) || localStorage.getItem("dmforge.name") || "";
  const g = gate(`
    ${note ? `<p class="gate-note">${esc(note)}</p>` : ""}
    <p class="muted">Signed in as ${esc(S.user.email)}.</p>
    <form id="joinForm" class="gate-sec"${mode === "create" ? " hidden" : ""}>
      <h3>Join a campaign</h3>
      <p class="muted">Your DM gives you a code like <b>VX7-K2Q</b>.</p>
      <div class="row"><div class="field"><label for="jCode">Join code</label><input type="text" id="jCode" maxlength="9" autocapitalize="characters" autocomplete="off" required></div>
      <div class="field"><label for="jName">Name the DM sees</label><input type="text" id="jName" maxlength="40" value="${esc(name)}" required></div></div>
      <button class="btn primary wide" type="submit">Join campaign</button>
    </form>
    <form id="dmForm" class="gate-sec"${mode === "join" ? " hidden" : ""}>
      <h3>${mode === "create" ? "Weave new destinies: a campaign of your own" : "Run a campaign as DM"}</h3>
      <div class="row"><div class="field"><label for="dCamp">Campaign name</label><input type="text" id="dCamp" maxlength="80" placeholder="New Campaign"></div>
      <div class="field"><label for="dName">Your name</label><input type="text" id="dName" maxlength="40" value="${esc(name)}" placeholder="DM"></div></div>
      <p class="muted" style="margin:4px 0 8px">Both are optional, and you can rename the campaign later from the account button.</p>
      ${campaignCreationFields()}
      <button class="btn wide" type="submit">Create campaign</button>
    </form>
    <p class="gate-err" role="alert" hidden></p>
    <div class="gate-links"><button class="linkish" type="button" id="gPrivate">Open private characters</button>${S.campaigns.length ? `<button class="linkish" type="button" data-g="back">Back to ${esc(S.camp ? S.camp.name : S.campaigns[0].name)}</button>` : ""}
      <button class="linkish" type="button" data-g="out">Sign out</button></div>
    ${S.campaigns.length ? "" : `<div class="gate-foot"><button class="linkish" type="button" id="gLater">Not now: look around the DM tools first</button>
      <small class="muted">You can start or join a campaign later from the account button.</small></div>`}`);
  const later = g.querySelector("#gLater"); if (later) later.onclick = async () => { setupLater(); await startDocs(); };
  g.querySelector("#gPrivate").onclick = () => openPrivateCharacters();
  g.querySelector("#joinForm").onsubmit = async e => {
    e.preventDefault(); gateError(g, ""); busy(e.target, true);
    if (S.privateMode && (pcIsDraft(currentPC) || !await flushPrivate())) { gateError(g,"Save your private changes first."); busy(e.target,false); return; }
    const r = await api("join", { method: "POST", body: { code: $("#jCode").value, displayName: $("#jName").value } });
    if (!r.ok) { gateError(g, r.data.error || "Couldn't join just now"); busy(e.target, false); return; }
    /* a first-time player is asked which character to bring once the campaign has loaded (showPartyPick) */
    S.partyPick = r.data.joined && r.data.role === "player" ? { campId: r.data.id, userId: S.user.id, code: $("#jCode").value, displayName: r.data.displayName } : null;
    localStorage.removeItem(PRIVATE_KEY + S.user.id); localStorage.removeItem(LATER_KEY + S.user.id); localStorage.setItem(CAMP_KEY, r.data.id); await enter();
  };
  const dmForm = g.querySelector("#dmForm");
  dmForm.onchange = () => campaignCreationRefresh(dmForm);
  dmForm.onsubmit = async e => {
    e.preventDefault(); gateError(g, ""); busy(e.target, true);
    if (S.privateMode && (pcIsDraft(currentPC) || !await flushPrivate())) { gateError(g,"Save your private changes first."); busy(e.target,false); return; }
    const r = await api("campaigns", { method: "POST", body: {
      name: $("#dCamp").value, displayName: $("#dName").value, ...campaignCreationRules(dmForm),
    } });
    if (!r.ok) { gateError(g, r.data.error || "Couldn't create the campaign"); busy(e.target, false); return; }
    localStorage.removeItem(PRIVATE_KEY + S.user.id); localStorage.removeItem(LATER_KEY + S.user.id); localStorage.setItem(CAMP_KEY, r.data.id); await enter();
  };
  g.querySelector(".gate-links").onclick = async e => {
    const k = e.target.closest("[data-g]"); if (!k) return;
    if (k.dataset.g === "out") signOut(); else { closeGate(); if (!Portal.cloud) await enter(); }
  };
}

/* Forget this browser's sign-in without reloading, and put back the characters
   saved in this browser (they're set aside while a campaign is loading). */
async function dropSession() {
  stopLoops();
  if (typeof liveSignOut === "function") await liveSignOut(); /* a hosted live table ends, and a reload won't bring it back */
  try { await logout(); } catch { }
  for (const n of ["nf_jwt", "nf_refresh"]) document.cookie = `${n}=; path=/; secure; samesite=lax; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  try { localStorage.removeItem("gotrue.user"); } catch { }
  clearTimeout(S.privateTimer); if (S.privateMode) currentPC = null; S.privateMode = false; S.privateSaved.clear(); S.privateConflicts.clear(); S.privateConfirmedAt = 0;
  S.user = null; S.camp = null; S.campaigns = []; S.campaignDefaults = null; S.admin = false;
  refreshCampaignCreationFields();
  Portal.cloud = false;
  if (typeof Cloud !== "undefined") Cloud.release(false); // the browser's own Tracker comes back (unless changes are still waiting to upload)
  if (S.localRoster) { PCS.roster = S.localRoster; S.localRoster = null; RC.id = null; }
  applyMode(null); rerender(true); acctButton();
  if (typeof setBadge === "function") setBadge();
}

/* "Not now" on the setup screen: stay signed in but use the DM tools in this browser, until a campaign is made or joined */
const LATER_KEY = "dmforge.setupLater.";
function setupLater() {
  if (S.user) localStorage.setItem(LATER_KEY + S.user.id, "1");
  closeGate(); unhide(); applyMode(null); acctButton();
}

function goOffline() {
  const entry = homeEntry;
  homeEntry = null;
  if (entry?.section && location.hash === "#tracker") subTab = entry.section;
  localStorage.setItem(OFFLINE_KEY, "1");
  S.homeGuest = false;
  closeGate(); unhide(); applyMode(null, { openRoster: entry?.view === "roster" }); acctButton();
}

async function signOut() {
  if (S.privateMode && !await flushPrivate()) { toast("Private changes could not be saved. Try again before signing out."); return; }
  stopLoops();
  if (typeof Cloud !== "undefined") await Cloud.stop(); // send the last Tracker changes, then put the browser's own data back
  if (typeof liveSignOut === "function") await liveSignOut(); /* a hosted live table ends, and a reload won't bring it back */
  try { await logout(); } catch { }
  localStorage.removeItem(CAMP_KEY);
  location.hash = ""; location.reload();
}

/* Home, Account, and an approval link all reload the same account surface.
   Flush the sheets and private DM data before changing the saved campaign. */
async function switchSavedCampaign(id, { destination, approval } = {}) {
  const owner = S.user?.id;
  if (!owner || S.switchingCampaign || !S.campaigns.some(c => c.id === id) || (S.camp?.id === id && !S.privateMode)) return false;
  if (pcIsDraft(currentPC)) { toast("Save or discard the draft before switching campaigns."); return false; }
  S.switchingCampaign = true;
  try {
    if (!await Portal.flushForReload() || !await Store.flushForReload() || (Cloud.on && !await Cloud.flushForReload())) {
      toast("Save your changes before switching campaigns."); return false;
    }
    if (S.user?.id !== owner || !S.campaigns.some(c => c.id === id)) return false;
    localStorage.setItem(CAMP_KEY, id);
    localStorage.removeItem(PRIVATE_KEY + owner);
    if (approval) try { sessionStorage.setItem(APPROVAL_TARGET, JSON.stringify(approval)); } catch {}
    if (destination) history.replaceState(history.state, "", destination);
    location.reload();
    return true;
  } catch {
    toast("Couldn't switch campaigns. Your changes are still open here.");
    return false;
  } finally { S.switchingCampaign = false; }
}

/* ------------------------------------------------------------ account button in the header */
function acctButton() {
  let b = $("#acctBtn");
  if (!b) {
    b = document.createElement("button"); b.id = "acctBtn"; b.type = "button"; b.className = "btn sm";
    ($("#storeBadge").closest("header") ? $("#storeBadge") : $("#newsBtn")).after(b);
    b.onclick = () => {
      if (!S.user) { showSignIn(); return; }
      openAccount();
    };
  }
  b.textContent = S.user ? (S.camp ? `${S.camp.displayName || "Me"} · ${S.camp.name}` : S.user.email) : "Sign in";
  b.title = S.user ? "Account and campaigns" : "Sign in to share characters with your campaign";
  b.setAttribute("aria-label", S.user ? `Account and campaigns: ${b.textContent}` : "Sign in");
  // Home uses the existing account and local-play flows, not a second authentication system.
  const homeAccess = $("#ruHomeAccess"), homeSign = $("#ruHomeSignIn"), homeOffline = $("#ruHomeOffline");
  if (homeAccess && homeSign && homeOffline) {
    homeSign.querySelector("span").textContent = S.user ? "Account & Campaigns" : "Sign In / Create Account";
    homeSign.onclick = () => b.click();
    homeOffline.hidden = !!S.user;
    homeOffline.onclick = () => { if (!S.user) goOffline(); };
    homeAccess.hidden = false;
  }
  window.refreshApprovalInbox?.();
}

function openAccount() {
  const others = S.campaigns.filter(c => !S.camp || c.id !== S.camp.id);
  const g = gate(`
    <p class="muted">Signed in as ${esc(S.user.email)}.</p>
    ${S.camp ? `<p>In <b>${esc(S.camp.name)}</b> as ${isDM() ? "the DM" : "a player"}.</p>` : ""}
    ${S.camp && isDM() ? `<form id="aRename" class="gate-sec"><h3>Rename the campaign</h3>
      <div class="row"><div class="field"><label for="aCampName">Campaign name</label><input type="text" id="aCampName" maxlength="80" value="${esc(S.camp.name)}"></div></div>
      <button class="btn wide" type="submit">Rename</button></form>
      <p class="gate-err" role="alert" hidden></p>` : ""}
    ${S.camp ? `<div class="gate-sec" id="aManage"><h3>Manage this campaign</h3>${isDM() ? `
      <p class="muted">Join code <b>${esc(S.camp.code || "")}</b></p>
      <button class="btn wide" type="button" data-mg="code">Make a new join code</button>
      <div class="row"><div class="field"><label for="aHandTo">Hand the DM role to</label><select id="aHandTo"><option value="">Loading players…</option></select></div></div>
      <button class="btn wide" type="button" data-mg="hand">Hand over the DM role</button>
      <button class="btn wide" type="button" data-mg="delete">Delete this campaign</button>` : `
      <button class="btn wide" type="button" data-mg="leave">Leave this campaign</button>`}</div>` : ""}
    ${others.length ? `<div class="gate-sec"><h3>Switch campaign</h3>${others.map(c =>
      `<button class="camp-item" type="button" data-sw="${esc(c.id)}"><b>${esc(c.name)}</b><small>${c.role === "dm" ? "DM" : "Player"}</small></button>`).join("")}</div>` : ""}
    <div class="gate-links"><button class="linkish" type="button" data-g="private">Private characters</button>
      ${S.privateMode && S.privateConflicts.size ? '<button class="linkish" type="button" data-g="private-conflict">Review private save conflict</button>' : ""}
      <button class="linkish" type="button" data-g="appearance" aria-haspopup="dialog">Appearance &amp; Layout</button>
      <button class="linkish" type="button" data-g="setup">Join or start another campaign</button>
      <button class="linkish" type="button" data-g="out">Sign out</button>
      <button class="linkish" type="button" data-g="close">Close</button></div>`);
  if (isDM() && S.camp) api(campPath("members")).then(r => {
    const sel = g.querySelector("#aHandTo"); if (!sel) return;
    const pl = r.ok ? r.data.filter(m => m.role === "player") : [];
    sel.innerHTML = pl.length ? pl.map(m => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join("") : `<option value="">No players yet</option>`;
  });
  const mg = g.querySelector("#aManage");
  if (mg) mg.onclick = async e => {
    const k = e.target.closest("[data-mg]"); if (!k) return;
    const act = k.dataset.mg, cid = S.camp.id, name = S.camp.name;
    const gone = () => { localStorage.removeItem(CAMP_KEY); location.reload(); };
    if (act === "code") {
      if (!await confirmBox("Make a new join code?", "The old code stops working. Players already in the campaign stay in.", "New code")) return;
      const r = await api(campPath("code"), { method: "POST" });
      if (!r.ok) { toast(r.data.error || "Couldn't make a new code"); return; }
      S.camp.code = r.data.code; const c = S.campaigns.find(x => x.id === cid); if (c) c.code = r.data.code;
      try { localStorage.setItem(LAST_KEY + S.user.id, JSON.stringify(S.camp)); } catch { }
      toast(`New join code: ${r.data.code}`); closeGate(); openAccount();
    } else if (act === "hand") {
      const to = g.querySelector("#aHandTo").value; if (!to) { toast("Pick a player first"); return; }
      const who = g.querySelector("#aHandTo").selectedOptions[0].textContent;
      if (!await confirmBox(`Hand the DM role to ${who}?`, `${who} becomes the DM and you become a player. Only they can hand it back. Your Tracker campaigns stay in your own account.`, "Hand over")) return;
      const r = await api(campPath("transfer"), { method: "POST", body: { userId: to } });
      if (!r.ok) { toast(r.data.error || "Couldn't hand over"); return; }
      toast(`${who} is the DM now`); setTimeout(() => location.reload(), 600);
    } else if (act === "delete") {
      if (!await confirmBox(`Delete “${name}”?`, "This deletes the campaign for everyone: the party's characters, chat, Journal and homebrew requests. It can't be undone. Your own Tracker campaign is not deleted.", "Delete campaign")) return;
      const r = await api("campaigns/" + cid, { method: "DELETE" });
      if (r.ok) { toast("Campaign deleted"); gone(); } else toast(r.data.error || "Couldn't delete");
    } else if (act === "leave") {
      if (!await confirmBox(`Leave “${name}”?`, "You lose access to this campaign. To come back you need the join code, and the DM can block you.", "Leave")) return;
      const r = await api(campPath("members/" + encodeURIComponent(S.user.id)), { method: "DELETE" });
      if (r.ok) { toast("You left the campaign"); gone(); } else toast(r.data.error || "Couldn't leave");
    }
  };
  const rn = g.querySelector("#aRename");
  if (rn) rn.onsubmit = async e => {
    e.preventDefault(); gateError(g, "");
    const name = $("#aCampName").value.replace(/\s+/g, " ").trim().slice(0, 80), old = S.camp.name;
    if (!name) { gateError(g, "Give the campaign a name"); return; }
    if (name === old) { closeGate(); return; }
    const tid = trackerId(); if (tid) localStorage.setItem(TRACKER_KEY + S.camp.id, tid); /* keep the party's Tracker campaign linked */
    busy(rn, true);
    const r = await api("campaigns/" + S.camp.id, { method: "PUT", body: { name } });
    busy(rn, false);
    if (!r.ok) { gateError(g, r.data.error || "Couldn't rename the campaign"); return; }
    S.camp.name = r.data.name; const c = S.campaigns.find(x => x.id === S.camp.id); if (c) c.name = r.data.name;
    try { localStorage.setItem(LAST_KEY + S.user.id, JSON.stringify(S.camp)); } catch { }
    const t = tid && Store.get(tid); if (t && String(t.name || "").trim() === old.trim()) { t.name = r.data.name; Store.save(t); if (typeof renderCampList === "function") renderCampList(); }
    acctButton(); closeGate(); toast(`Renamed to “${r.data.name}”`);
    if (location.hash === "#party") renderParty();
  };
  g.querySelector(".gate-box").onclick = async e => {
    const sw = e.target.closest("[data-sw]");
    if (sw) { await switchSavedCampaign(sw.dataset.sw); return; }
    const k = e.target.closest("[data-g]"); if (!k) return;
    if (k.dataset.g === "out") signOut();
    else if (k.dataset.g === "private") await openPrivateCharacters();
    else if (k.dataset.g === "private-conflict") reviewPrivateConflict();
    else if (k.dataset.g === "setup") showSetup();
    else if (k.dataset.g === "appearance") openAccountAppearance(g, k);
    else closeGate();
  };
}

/* ------------------------------------------------------------ portal mode */
function applyMode(camp, { openRoster = false } = {}) {
  if (FIGHT.sheet) fightClose();
  const player = camp && camp.role === "player";
  if (typeof liveBanner === "function") liveBanner(false); /* the entry check shows it again for the campaign now open */
  Portal.views = !camp ? null : (player ? PLAYER_VIEWS : [...ALL_VIEWS, "party", "dm-settings"]).concat(S.admin ? ["admin"] : []);
  Portal.home = "home";
  document.body.classList.toggle("portal-player", !!player);
  document.body.classList.toggle("portal-dm", !!camp && !player);
  $$("nav a[data-view]").forEach(a => {
    const v = a.dataset.view;
    a.hidden = Portal.views ? !Portal.views.includes(v) || (v === "live" && !player) : (v === "party" || v === "whispers" || v === "journal" || v === "live" || (v === "admin" && !S.admin) || (v === "dm-settings" && S.privateMode));
  });
  route();
  if (openRoster) window.ruOpenCharacterRoster?.();
}

async function enter() {
  S.user = await getUser();
  if (!S.user) { showSignIn(); return; }
  const me = await api("me");
  if (me.status === 401) {
    // The browser still holds a sign-in the server no longer accepts (expired or
    // from an older login). Forget it and ask for email and password again.
    await dropSession();
    showSignIn("in", "Your sign-in has expired. Please sign in again.");
    return;
  }
  if (!me.ok) {
    const g = gate(`<p class="gate-err" role="alert">${esc(me.data.error || "Couldn't reach the campaign server.")}</p>
      <div class="gate-links"><button class="linkish" type="button" data-g="retry">Try again</button>
        <button class="linkish" type="button" data-g="in">Sign in with another account</button></div>
      <div class="gate-foot"><button class="linkish" type="button" data-g="offline">Use without an account</button>
        <small class="muted">Local play saves data in this browser. Shared campaigns require an account.</small></div>`);
    g.querySelector(".gate-box").onclick = async e => {
      const k = e.target.closest("[data-g]"); if (!k) return;
      if (k.dataset.g === "retry") location.reload();
      else if (k.dataset.g === "offline") { await dropSession(); goOffline(); }
      else { await dropSession(); showSignIn("in"); }
    };
    return;
  }
  const entry = homeEntry?.view === location.hash.slice(1) ? homeEntry : null;
  homeEntry = null;
  S.homeGuest = false;
  localStorage.removeItem(OFFLINE_KEY);
  S.campaigns = me.data.campaigns;
  S.campaignDefaults = me.data.campaignDefaults;
  S.admin = !!me.data.admin;
  refreshCampaignCreationFields();
  if (!S.user.name && me.data.user.name) S.user.name = me.data.user.name;
  const want = localStorage.getItem(CAMP_KEY);
  S.camp = S.campaigns.find(c => c.id === want) || S.campaigns[0] || null;
  const usePrivate = !!localStorage.getItem(PRIVATE_KEY + S.user.id);
  if (entry && !usePrivate && S.camp?.role === "player" && !PLAYER_VIEWS.includes(entry.view)) {
    history.replaceState(history.state, "", "#home");
    toast(`${entry.label} is not available to players in this campaign.`);
  } else if (entry?.section) subTab = entry.section;
  acctButton();
  if (usePrivate) {
    await openPrivateCharacters({ navigate: false, openRoster: entry?.view === "roster" });
    return;
  }
  if (!S.camp) {
    if (entry?.view === "roster") { await openPrivateCharacters({ navigate: false, openRoster: true }); return; }
    if (entry || localStorage.getItem(LATER_KEY + S.user.id)) { setupLater(); await startDocs(); }
    else showSetup();
    return;
  }
  localStorage.setItem(CAMP_KEY, S.camp.id);
  try { localStorage.setItem(LAST_KEY + S.user.id, JSON.stringify(S.camp)); } catch { }
  closeGate(); unhide();
  clearTimeout(S.privateTimer); S.privateMode = false; S.privateSaved.clear(); S.privateConflicts.clear(); S.privateConfirmedAt = 0;
  await startDocs();
  await startCloud({ openRoster: entry?.view === "roster" });
  const pick = S.partyPick; S.partyPick = null;
  if (pick) await showPartyPick(pick);
}

/* ------------------------------------------------------------ a new player's first character
   Right after a player joins a campaign for the first time: bring a character from their roster (a sheet of theirs already
   in this campaign, or a copy of a private character), or make a new one, which joins the party once it's saved. */
function partyPickLabel(c) {
  try { if (CharacterProgression.isGestalt(c) || (c.multi || []).length) return classLine(c); } catch { }
  let race = c.race || "";
  try { race = speciesName(edOf(c), c.race) || race; } catch { }
  return `Lv ${Number(c.level) || 1} ${race} ${c.cls || ""}`.replace(/\s+/g, " ").trim();
}
async function showPartyPick(pick) {
  const { campId, userId } = pick;
  const here = () => Portal.cloud && S.charactersLoaded && S.camp?.id === campId && S.user?.id === userId && !isDM();
  const busyGate = () => { if (!$("#gate.open")) return false; toast("To bring a character to the party, open its sheet and choose Add to campaign by code, or make a new one."); return true; };
  if (!here() || busyGate()) return;
  const mine = PCS.roster.filter(c => !pcIsDraft(c) && !S.party.has(c.id) && S.owners.get(c.id)?.id === userId);
  const r = await api("me/docs?scope=private-characters").catch(() => null);
  if (!here() || busyGate()) return;
  const saved = r?.ok ? r.data.docs.filter(d => d.id.startsWith(PRIVATE_DOC) && d.data && d.data.id === d.id.slice(PRIVATE_DOC.length)).map(d => incoming(d).data) : [];
  const item = (c, attr) => `<button class="camp-item" type="button" ${attr}="${esc(c.id)}"><b>${esc(c.name || "Unnamed hero")}</b><small>${esc(partyPickLabel(c))}</small></button>`;
  const g = gate(`<div id="partyPick" class="gate-sec">
    <h3>Bring a hero to ${esc(S.camp.name)}</h3>
    <p class="muted">Choose a character from your roster, or make a new one. Either way it joins the party straight away.</p>
    ${mine.length ? `<h4>Your characters in this campaign</h4>${mine.map(c => item(c, "data-pick-sheet")).join("")}` : ""}
    ${saved.length ? `<h4>Your private characters</h4>${saved.map(c => item(c, "data-pick-private")).join("")}
      <small class="muted">A private character joins as a separate copy. The original stays in your private characters.</small>` : ""}
    ${r?.ok ? "" : `<p class="muted">Your private characters couldn't be loaded just now. You can add one later from its sheet with Add to campaign by code.</p>`}
    <p class="gate-err" role="alert" hidden></p>
    <div class="gate-links"><button class="btn primary" type="button" data-pick="new">⚒ Make a new character</button>
      <button class="linkish" type="button" data-pick="later">Not now</button></div>
  </div>`);
  const box = g.querySelector("#partyPick");
  const done = id => { closeGate(); if (id) RC.id = id; rerender(true); location.hash = "#roster"; };
  box.onclick = async e => {
    const b = e.target.closest("button"); if (!b || b.disabled || !box.isConnected) return;
    if (b.dataset.pick === "later") { closeGate(); return; }
    if (b.dataset.pick === "new") {
      S.autoParty = { campId, userId };
      closeGate(); location.hash = "#character";
      toast(`Forge or build your hero, then press Save character: they'll join the party in “${S.camp.name}”.`);
      return;
    }
    gateError(g, ""); busy(box, true);
    try {
      if (!here()) throw Error("Open the campaign again to add a character.");
      if (b.hasAttribute("data-pick-sheet")) {
        const c = PCS.roster.find(x => x.id === b.dataset.pickSheet);
        if (!c || !await changeParty(c, true)) throw Error("Couldn't add that character to the party.");
        done(c.id); return;
      }
      const res = await api("join-with-character", { method: "POST", body: { characterId: b.dataset.pickPrivate, code: pick.code, displayName: pick.displayName || Portal.myName() } });
      if (!here()) return;
      if (!res.ok) throw Error(res.data.error || "Couldn't add that character.");
      await poll();
      if (!here()) return;
      const name = saved.find(x => x.id === b.dataset.pickPrivate)?.name || "Your character";
      done(PCS.roster.some(x => x.id === res.data.characterId) ? res.data.characterId : null);
      toast(`${name} joined the party in “${S.camp.name}”. The original stays in your private characters.`);
    } catch (err) { if (box.isConnected) gateError(g, err.message || "Couldn't add that character."); }
    finally { if (box.isConnected) busy(box, false); }
  };
}
/* A character saved after "Make a new character" joins the party of the campaign it was made for (keepPC, import) */
function partyPickSaved(c) {
  const a = S.autoParty;
  if (!a || !Portal.cloud || S.camp?.id !== a.campId || S.user?.id !== a.userId || isDM() || !PCS.roster.includes(c)) return;
  S.autoParty = null;
  changeParty(c, true);
}

/* ------------------------------------------------------------ the DM's own saved data
   DMs (and anyone using the DM tools before starting a campaign) keep their Campaign Tracker, World, NPCs, custom items and
   My monsters in their account, privately (Cloud in src/app/04-storage.js). Players only use their characters. */
async function startDocs() {
  if (typeof Cloud === "undefined" || !S.user) return;
  const dmish = !S.campaigns.length || S.campaigns.some(c => c.role === "dm");
  if (dmish) await Cloud.start(S.user.id, api);
  else Cloud.release(false);
}

/* Private account roster, independent from every campaign's character list. */
async function openPrivateCharacters({ navigate = true, openRoster = false } = {}) {
  if (!S.user) return;
  if (S.privateMode) { closeGate(); if (navigate) location.hash = "#roster"; return; }
  if (pcIsDraft(currentPC)) { toast("Save or discard the draft before switching to private characters."); return; }
  if (S.privateBusy) return;
  S.privateBusy = true;
  try {
    if (!await flushSheetsForReload()) throw Error("Save your campaign changes before switching.");
    const r = await api("me/docs?scope=private-characters");
    if (!r.ok) throw Error(r.data.error || "Couldn't load private characters.");
    const docs = r.data.docs.filter(d => d.id.startsWith(PRIVATE_DOC) && d.data && d.data.id === d.id.slice(PRIVATE_DOC.length));
    if (!S.localRoster) S.localRoster = PCS.roster.slice();
    const wasCampaign = Portal.cloud;
    stopLoops(); clearTimeout(S.privateTimer);
    S.camp = null; S.privateMode = true; S.privateFailed = false; Portal.cloud = false;
    if (wasCampaign) hbSet([]); // shared campaign options do not follow a player into their private area
    S.privateSaved = new Map(docs.map(d => [d.data.id, { version:d.version, json:sameJSON(d.data) }]));
    PCS.roster = docs.map(d => pcEnsure(incoming(d).data));
    S.privateConfirmedAt = Math.max(0, ...docs.map(d => Date.parse(d.updatedAt) || 0));
    S.privateConflicts = readPrivateRecovery();
    for (const conflict of S.privateConflicts.values()) putLocalPrivate(conflict.id, conflict.data);
    currentPC = null; RC.id = null;
    localStorage.setItem(PRIVATE_KEY + S.user.id, "1");
    closeGate(); unhide(); rosterAfterLoad(); applyMode(null, { openRoster }); acctButton(); rerender(true);
    if (navigate) location.hash = "#roster";
    privateSaveBadge();
    if (S.privateConflicts.size && !$("#gate.open")) reviewPrivateConflict();
  } catch (e) {
    if (!S.privateMode && !Portal.cloud) showSetup();
    toast(e.message || "Couldn't load private characters.");
  } finally { S.privateBusy = false; }
}

/* A private version conflict is a local draft, never a blind overwrite.
   Recovery is account-scoped and tab-local so two open tabs cannot overwrite
   each other's edits. It survives reloads in the same tab. */
function readPrivateRecovery() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(PRIVATE_RECOVERY + S.user.id) || "[]");
    return new Map(saved.filter(x => x?.id && (x.data === null || x.data?.id === x.id)).map(x => [x.id, x]));
  } catch { return new Map(); }
}
function writePrivateRecovery() {
  try {
    const key = PRIVATE_RECOVERY + S.user.id;
    if (S.privateConflicts.size) sessionStorage.setItem(key, JSON.stringify([...S.privateConflicts.values()]));
    else sessionStorage.removeItem(key);
    return true;
  } catch { return false; }
}
function privateSaveBadge(status) {
  if (status) setBadgeText(status, false);
  else if (S.privateConflicts.size) setBadgeText("Private save conflict", false);
  else if (S.privateConfirmedAt) setBadgeText("✓ Private save " + clock(S.privateConfirmedAt), true);
  else setBadgeText("✓ Private characters", true);
}
function putLocalPrivate(id, data) {
  const idx = PCS.roster.findIndex(c => c.id === id);
  const selected = RC.id === id, c = data && pcEnsure(incoming({ data }).data);
  if (idx >= 0) PCS.roster.splice(idx, 1, ...(c ? [c] : []));
  else if (c) PCS.roster.push(c);
  if (selected && !c) RC.id = null;
}
function privateConflict(id, data, name) {
  const old = S.privateConflicts.get(id);
  S.privateConflicts.set(id, { id, data, name, copyId:old?.copyId || uid("pc") });
  if (!writePrivateRecovery()) toast("Browser recovery is unavailable. Keep this tab open until you resolve the private save conflict.");
}
function reviewPrivateConflict() {
  const conflict = S.privateConflicts.values().next().value;
  if (!S.privateMode || !S.user || !conflict) return;
  const owner = S.user.id;
  const g = gate(`
    <div class="gate-sec">
      <h3>Review private save conflict</h3>
      <p>Another browser saved <b>${esc(conflict.name || "this character")}</b> before this browser could ${conflict.data ? "save its edits" : "delete it"}.</p>
      <p class="muted">${conflict.data ? "Save your edits as a separate private copy, or load the account version and discard your local edits." : "The account version is newer. Keep it, or open the sheet and choose Delete again to delete the current version."}</p>
      <p class="gate-err" role="alert" hidden></p>
      ${conflict.data ? '<button class="btn primary wide" type="button" data-pcr="copy">Save my edits as a copy</button>' : ""}
      <button class="btn wide" type="button" data-pcr="account">Load account version</button>
      <button class="linkish" type="button" data-pcr="later">Review later</button>
    </div>`);
  g.querySelector("button[data-pcr]").focus({ preventScroll:true });
  g.querySelector(".gate-sec").onclick = async e => {
    const button = e.target.closest("[data-pcr]"); if (!button || !S.privateMode || S.user?.id !== owner) return;
    if (button.dataset.pcr === "later") { closeGate(); return; }
    busy(g, true); gateError(g, "");
    try {
      // Refresh the current account document before making a choice. A known
      // copy id makes retry safe if the server completed it but the reply failed.
      const r = await api("me/docs?scope=private-characters");
      if (!r.ok) throw Error("Couldn't check the account version. Try again.");
      if (!S.privateMode || S.user?.id !== owner) return;
      const id = conflict.id, remote = r.data.docs.find(d => d.id === PRIVATE_DOC + id && d.data?.id === id);
      let copy = null;
      if (button.dataset.pcr === "copy") {
        const priorCopy = r.data.docs.find(d => d.id === PRIVATE_DOC + conflict.copyId && d.data?.id === conflict.copyId);
        if (priorCopy) copy = priorCopy;
        else {
          const latest = PCS.roster.find(c => c.id === id) || conflict.data;
          const data = { ...JSON.parse(sameJSON(latest)), id:conflict.copyId };
          const saved = await api("me/docs/" + PRIVATE_DOC + data.id, {method:"PUT",body:{data,baseVersion:0}});
          if (!saved.ok) throw Error(saved.data.error || "Couldn't create the private copy. Try again.");
          copy = { data, version:saved.data.version };
        }
      }
      if (!S.privateMode || S.user?.id !== owner) return;
      if (remote) S.privateSaved.set(id, {version:remote.version,json:sameJSON(remote.data)});
      else S.privateSaved.delete(id);
      putLocalPrivate(id, remote?.data || null);
      if (copy) {
        S.privateSaved.set(copy.data.id, {version:copy.version,json:sameJSON(copy.data)});
        putLocalPrivate(copy.data.id, copy.data);
        RC.id = copy.data.id;
        S.privateConfirmedAt = Date.now();
      }
      S.privateConflicts.delete(id); writePrivateRecovery(); S.privateFailed = false;
      closeGate(); rerender(true); privateSaveBadge();
      toast(copy ? "Your edits are saved in a separate private character." : "Loaded the account character.");
      if (S.privateConflicts.size) reviewPrivateConflict(); else queuePrivateSave();
    } catch (err) { gateError(g, err.message || "Couldn't resolve the private save."); }
    finally { busy(g, false); }
  };
}
function queuePrivateSave() {
  clearTimeout(S.privateTimer);
  if (S.privateConflicts.size) {
    for (const old of S.privateConflicts.values()) {
      const live = PCS.roster.find(c => c.id === old.id && !pcIsDraft(c));
      old.data = live ? JSON.parse(sameJSON(live)) : null;
    }
    writePrivateRecovery();
  }
  privateSaveBadge(S.privateConflicts.size ? undefined : "Private changes pending");
  S.privateTimer = setTimeout(() => { S.privateTimer = null; flushPrivate(); }, 550);
}

async function flushPrivate() {
  if (!S.privateMode || !S.user) return true;
  clearTimeout(S.privateTimer); S.privateTimer = null;
  while (S.privateTask) { if (!await S.privateTask) return false; }
  if (!S.privateMode) return false;
  const userId = S.user.id;
  let pending;
  pending = (async () => {
    try {
      const ids = new Set();
      for (const c of PCS.roster.slice()) {
        if (!c?.id || pcIsDraft(c)) continue;
        ids.add(c.id);
        const json = sameJSON(c), last = S.privateSaved.get(c.id);
        if (last?.json === json || S.privateConflicts.has(c.id)) continue;
        const r = await api("me/docs/" + PRIVATE_DOC + encodeURIComponent(c.id), {
          method:"PUT", body:{ data:JSON.parse(json), baseVersion:last?.version ?? 0 },
        });
        if (!S.privateMode || S.user?.id !== userId) return false;
        if (r.status === 409) {
          const live = PCS.roster.find(x => x?.id === c.id);
          privateConflict(c.id, live ? JSON.parse(sameJSON(live)) : null, c.name);
          continue;
        }
        if (!r.ok) throw Error(r.data.error || "Couldn't save the private character.");
        S.privateSaved.set(c.id,{version:r.data.version,json});
        S.privateConfirmedAt = Date.now();
      }
      for (const [id,last] of S.privateSaved) if (!ids.has(id) && !S.privateConflicts.has(id)) {
        const r = await api("me/docs/" + PRIVATE_DOC + encodeURIComponent(id), {method:"DELETE",body:{baseVersion:last.version}});
        if (!S.privateMode || S.user?.id !== userId) return false;
        if (r.status === 409) {
          const live = PCS.roster.find(x => x?.id === id);
          privateConflict(id, live ? JSON.parse(sameJSON(live)) : null, live?.name || JSON.parse(last.json).name);
          continue;
        }
        if (!r.ok) throw Error(r.data.error || "Couldn't delete the private character.");
        S.privateSaved.delete(id);
        S.privateConfirmedAt = Date.now();
      }
      S.privateFailed = S.privateConflicts.size > 0;
      privateSaveBadge(S.privateTimer && !S.privateFailed ? "Private changes pending" : undefined);
      if (S.privateFailed && !$("#gate.open")) reviewPrivateConflict();
      return !S.privateFailed;
    } catch(e) {
      S.privateFailed = true;
      privateSaveBadge("Private changes not saved");
      toast(e.message || "Couldn't save private characters.");
      return false;
    }
  })().finally(() => { if (S.privateTask === pending) S.privateTask = null; });
  S.privateTask = pending;
  return pending;
}

window.addEventListener("beforeunload", e => {
  if (S.privateMode && (S.privateTimer || S.privateTask || S.privateFailed || S.privateConflicts.size)) {
    e.preventDefault(); e.returnValue = "";
  }
});
function ownsShareableSheet(c) {
  return !!(S.user && c?.id && !pcIsDraft(c) && PCS.roster.includes(c)
    && (!Portal.cloud || S.owners.get(c.id)?.id === S.user.id));
}
function privateActions(c) {
  if (!ownsShareableSheet(c)) return "";
  return `<div class="pc-actions">${S.privateMode && S.privateConflicts.size ? '<button class="btn sm" type="button" data-private-conflict>Review private save conflict</button>' : ""}<button class="btn sm${S.privateMode?" primary":""}" type="button" data-private-share>Add to campaign by code</button>
    ${S.privateMode?"":'<button class="btn sm" type="button" data-private-copy>Save a private copy</button>'}</div>`;
}
async function savePrivateCopy(c) {
  const id = uid("pc");
  const r = await api("me/docs/" + PRIVATE_DOC + id, {method:"PUT",body:{data:{...pcFileMake(c).character,id},baseVersion:0}});
  if (!r.ok) throw Error(r.data.error || "Couldn't save a private copy.");
  return id;
}
function showJoinByCode(c) {
  let privateId = S.privateMode ? c.id : "";
  const g = gate(`<form id="privateJoin" class="gate-sec"><h3>Add ${esc(c.name)} to a campaign</h3>
    <p class="muted">A separate copy joins the campaign party. Your private original stays in your account and edits do not sync between copies.${S.privateMode?"":" A private copy will be saved first."}</p>
    <div class="row"><div class="field"><label for="privateJoinCode">Party code</label><input id="privateJoinCode" required maxlength="12" autocapitalize="characters" autocomplete="off"></div>
    <div class="field"><label for="privateJoinName">Name the DM will see</label><input id="privateJoinName" required maxlength="40" value="${esc(Portal.myName())}" autocomplete="nickname"></div></div>
    <p class="gate-err" role="alert" hidden></p>
    <button class="btn primary" type="submit">Add character copy</button> <button class="btn" type="button" data-cancel-private>Cancel</button>
    </form>`);
  const form = g.querySelector("#privateJoin");
  form.querySelector("[data-cancel-private]").onclick = closeGate;
  form.onsubmit = async e => {
    e.preventDefault(); busy(form,true); gateError(g,"");
    const code = form.querySelector("#privateJoinCode").value, displayName = form.querySelector("#privateJoinName").value;
    try {
      if (!ownsShareableSheet(c)) throw Error("Only the character's owner can share this sheet.");
      if (S.privateMode && !await flushPrivate()) throw Error("Save the private character before sharing it.");
      if (!privateId) privateId = await savePrivateCopy(c);
      const r = await api("join-with-character",{method:"POST",body:{ characterId:privateId,code,displayName }});
      if (!r.ok) throw Error(r.data.error || "Couldn't add the character.");
      const me = await api("me").catch(() => null);
      if (me?.ok) S.campaigns = me.data.campaigns;
      closeGate(); toast(`${c.name} is in “${r.data.name}”. Your private copy stays in Characters.`);
    } catch (e) { gateError(g,e.message || "Couldn't add the character."); }
    finally { busy(form,false); }
  };
}
document.addEventListener("click",async e => {
  const button = e.target.closest("[data-private-share],[data-private-copy],[data-private-conflict]");
  if (!button) return;
  if (button.hasAttribute("data-private-conflict")) { reviewPrivateConflict(); return; }
  const c = rosterCur();
  if (!ownsShareableSheet(c)) return;
  if (button.hasAttribute("data-private-share")) { showJoinByCode(c); return; }
  button.disabled = true;
  try { await savePrivateCopy(c); toast("Saved to your private characters."); }
  catch(e) { toast(e.message || "Couldn't save a private copy."); }
  finally { button.disabled = false; }
});

/* Shared spell use is distinct from equipment and never copies a character's inventory. */
function storedLoanActions(c) {
  if(!Portal.cloud||!ownsShareableSheet(c)||!S.party.has(c.id)||CharacterProgression.isGestalt(c))return "";
  return '<div class="pc-actions"><button class="btn sm" type="button" data-stored-loan-open>Campaign stored spells</button></div>';
}
document.addEventListener("click", e => {
  if(!e.target.closest("[data-stored-loan-open]"))return;
  const c=rosterCur();
  if(storedLoanActions(c))openStoredSpellLoans(c.id);
});
async function openStoredSpellLoans(sheetId) {
  const campaign=S.camp.id, userId=S.user.id, path=campPath("stored-spell-loans");
  const here=()=>Portal.cloud&&S.camp?.id===campaign&&S.user?.id===userId&&S.party.has(sheetId)&&S.owners.get(sheetId)?.id===userId;
  const g=gate('<div id="storedLoanGate" class="gate-sec"><h3>Campaign stored spells</h3><p role="status">Loading shared uses…</p><p class="gate-err" role="alert" hidden></p><button class="btn" type="button" data-loan-close>Close</button></div>');
  const panel=g.querySelector("#storedLoanGate");
  panel.querySelector("[data-loan-close]").onclick=closeGate;
  const open=()=>here()&&g.classList.contains("open")&&g.contains(panel);
  const button=(i,a,t,disabled=false)=>`<button class="btn sm" type="button" data-loan-index="${i}" data-loan-action="${a}" ${disabled?"disabled":""}>${t}</button>`;
  async function refresh() {
    if(!open())return;
    const result=await api(path);
    if(!open())return;
    if(!result.ok)throw Error(result.data.error||"Couldn’t load campaign stored spells.");
    const payload=result.data;
    const loans=(payload.loans||[]).filter(x=>(x.owner&&x.sourceId===sheetId)||(x.recipient&&x.holderId===sheetId));
    const source=(payload.sources||[]).find(x=>x.id===sheetId);
    const targets=(payload.targets||[]).filter(x=>x.id!==sheetId);
    const ownsLive=loans.some(x=>x.owner&&x.sourceId===sheetId&&x.phase!=="recalled");
    const cards=loans.map((x,i)=>{
      const owner=x.owner&&x.sourceId===sheetId;
      const cast=x.phase==="recalled"?owner:x.phase==="accepted"&&!owner;
      const actions=(owner&&x.phase!=="recalled"?button(i,"recall","Recall without recharging"):"")+
        (!owner&&x.phase==="offered"?button(i,"accept","Accept")+button(i,"decline","Decline"):"")+
        (cast?button(i,"use","Record use at the table",x.remaining===0||x.usedThisTurn)+(x.edition==="2024"&&x.usedThisTurn?button(i,"nextTurn","Confirm previous user’s next turn"):""):"");
      return `<div class="gate-sec"><b>${esc(x.spell)} · ${esc(x.item)}</b>
        <p class="muted">${esc(owner?(x.phase==="recalled"?"Recalled to your sheet":x.phase+" · "+(x.holderName||"Holder unavailable")):"From "+x.sourceName)} · ${x.remaining}/${x.max} uses · DC ${x.dc}, spell attack ${sgn(x.attack)}</p>
        <div class="actions">${actions}</div></div>`;
    }).join("");
    panel.innerHTML=`<h3>Campaign stored spells</h3>
      <p class="muted">Confirm the physical handoff and spell effect at the table. No equipment changes sheets. The holder maintains any required Concentration.</p>
      <p class="gate-err" role="alert" hidden></p>${cards||'<p class="muted">No offers or assigned spells for this sheet.</p>'}
      ${source&&!ownsLive&&targets.length&&source.remaining>0?`<form id="storedLoanOffer" class="gate-sec">
        <div class="field"><label for="storedLoanTarget">Offer ${esc(source.spell)} to a party character</label>
        <select id="storedLoanTarget" required><option value="">Choose a character</option>${targets.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("")}</select></div>
        <button class="btn primary sm" type="submit">Offer stored spell</button></form>`:""}
      <button class="btn" type="button" data-loan-close>Close</button> <button class="btn sm" type="button" data-loan-refresh>Refresh offers</button>`;
    panel.querySelector("[data-loan-close]").onclick=closeGate;
    panel.querySelector("[data-loan-refresh]").onclick=()=>refresh().catch(e=>gateError(g,e.message));
    const form=panel.querySelector("#storedLoanOffer");
    if(form)form.onsubmit=e=>{
      e.preventDefault();
      const holderId=form.querySelector("#storedLoanTarget").value;
      if(targets.some(t=>t.id===holderId))run(source.id,{action:"offer",holderId,version:source.version});
    };
    panel.querySelectorAll("[data-loan-action]").forEach(node=>node.onclick=()=>{
      const loan=loans[Number(node.dataset.loanIndex)];
      if(loan)run(loan.sourceId,{action:node.dataset.loanAction,loanId:loan.id,version:loan.version});
    });
  }
  let committing=false;
  async function run(sourceId,command) {
    if(!open()||committing)return;
    committing=true;
    const enabled=[...panel.querySelectorAll("button:not([disabled])")];
    enabled.forEach(node=>node.disabled=true);
    try {
      if(!await flushSheetsForReload()||!open())throw Error("Save your character edits before changing the stored spell.");
      const r=await api(path+"/"+encodeURIComponent(sourceId),{method:"POST",body:command});
      if(!open())return;
      if(!r.ok){await refresh();throw Error(r.data.error||"That stored spell is no longer available.");}
      if(command.action==="use")toast("Recorded one use of "+(r.data.loan?.spell||"the stored spell")+". The holder resolves the effect at the table.");
      await poll();
      await refresh();
    }catch(e){if(open())gateError(g,e.message||"Couldn’t update the stored spell.");}
    finally{committing=false;if(open())enabled.filter(node=>node.isConnected).forEach(node=>node.disabled=false);}
  }
  try {
    if(!await flushSheetsForReload())throw Error("Save your character edits before checking stored spells.");
    await refresh();
  }catch(e){if(open())gateError(g,e.message||"Couldn’t load stored spells.");}
}

/* ------------------------------------------------------------ character sync */
async function startCloud({ openRoster = false } = {}) {
  stopLoops();
  const localRoster = S.localRoster || PCS.roster.slice();
  S.localRoster = localRoster;
  PCS.roster = []; RC.id = null; currentPC = null;
  Portal.cloud = true;
  S.charactersLoaded = false;
  S.synced.clear(); S.owners.clear(); S.party.clear(); S.withdrawn.clear(); S.since = null;
  setBadgeText("Loading characters…");
  applyMode(S.camp, { openRoster });
  if (S.camp.role === "player" && typeof liveOnPulse === "function") liveOnPulse(); /* a DM who went live before this page opened */
  hbSet([]); // this browser's own homebrew stays out of the campaign
  S.hbReqs = []; hbReqAlert();
  const baseline = await pulseRead(); /* before the first loads, so a change made meanwhile is fetched on the first check */
  await loadHomebrew();

  const r = await api(campPath("characters"));
  if (!r.ok) { setBadgeText("Couldn't load characters"); toast(r.data.error || "Couldn't load characters"); return; }
  S.since = r.data.now;
  PCS.roster = r.data.characters.map(ch => { incoming(ch); remember(ch); return ch.data; });
  for (const id of r.data.withdrawn || []) S.withdrawn.add(id);
  PCS.roster.forEach(pcEnsure);
  S.charactersLoaded = true;
  rosterAfterLoad();
  syncTracker();
  if (location.hash === "#dm-settings" && isDM() && !$("#dmSettingsMain #campaignSources")) renderDMSettings();
  rerender(true);
  setBadgeText("✓ Characters saved", true);
  window.revealApprovalRequest?.();

  // Characters made before signing in can be brought along once.
  const flag = OFFERED_KEY + S.camp.id + "." + S.user.id;
  const extra = localRoster.filter(c => !S.synced.has(c.id));
  if (extra.length && !localStorage.getItem(flag)) {
    localStorage.setItem(flag, "1");
    const names = extra.map(c => c.name).slice(0, 6).join(", ") + (extra.length > 6 ? "…" : "");
    const yes = await confirmBox(
      `Import ${extra.length} saved character${extra.length > 1 ? "s" : ""}?`,
      `These sheets are saved in this browser: ${names}. Import them into Characters, then choose which sheets to add to the party.`,
      "Import characters", { tone: "primary" });
    if (yes) { PCS.roster.push(...extra.map(c => JSON.parse(JSON.stringify(c)))); rerender(true); queueSave(); }
  }

  S.chat.msgs = []; S.chat.open = null; S.chat.drafts = {}; S.chat.stopped = false; await loadChat();
  if (!isDM()) await loadShared();
  else await loadParty();
  pulseStart(baseline);
}

/* ------------------------------------------------------------ live updates (2026-11-29)
   docs/superpowers/specs/2026-11-29-live-pulse-design.md. Instead of asking the database for characters, chat, homebrew
   and the Journal on timers, every page asks one cheap change counter (GET …/pulse, kept in Netlify Blobs) every few
   seconds and fetches only what changed. Tabs in one browser share the last answer, and nothing is asked while the page
   is hidden or nobody has touched it for 10 minutes (a player's page keeps going while the DM shows the turn order). */
const PULSE_MS = 4000, PULSE_IDLE_MS = 60000, PULSE_SHARE_MS = 3000, PULSE_FULL_MS = 300000, PULSE_FALLBACK_MS = 30000, IDLE_MS = 600000;
const PULSE_RELAY_MS = 15000; /* a player on the live table asks for itself again when the DM's browser hasn't passed a counter on for this long */
const PULSE_KEY = "dmforge.pulse."; /* + campaign id: the last answer, shared by this browser's tabs (not in backups) */
let lastInput = Date.now();
/* idle: nobody has touched the page for 10 minutes. An idle page still checks the counter (which never wakes the database),
   once a minute instead of every 4 seconds, so a phone left on the table still sees a fight start (code review, 2026-11-29) */
const pulseIdle = () => Date.now() - lastInput > IDLE_MS && !(!isDM() && S.shared && S.shared.turns) && !(isDM() && window.liveHosting && window.liveHosting());
["pointerdown", "keydown", "touchstart", "wheel", "scroll"].forEach(ev => addEventListener(ev, () => {
  const was = pulseIdle(); lastInput = Date.now(); if (was) pulseNow();
}, { passive: true, capture: true }));
document.addEventListener("visibilitychange", () => { if (!document.hidden) { lastInput = Date.now(); pulseNow(); } });
async function pulseRead() {
  if (!S.camp) return null;
  const key = PULSE_KEY + S.camp.id;
  try { const c = JSON.parse(localStorage.getItem(key) || "null"); if (c && c.p && Date.now() - c.at < PULSE_SHARE_MS) return c.p; } catch { }
  const r = await api(campPath("pulse"));
  if (!r.ok || !r.data || typeof r.data !== "object") return null;
  try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), p: r.data })); } catch { }
  return r.data;
}
/* what each topic of the counter fetches; each returns false when it didn't get through, so it's asked again */
const PULSE_LOAD = {
  chars: async () => { const ok = await poll(),linked=Store.get(trackerId()),active=linked?.encounters?.some(e=>e.status==="Active"); return (isDM() && (location.hash === "#party"||active||(typeof liveHosting === "function" && liveHosting())) ? await loadParty() : true) && ok; },
  chat: () => loadChat(),
  hb: () => loadHomebrew(),
  shared: () => isDM() ? true : loadShared(),
  live: async () => { if (typeof liveOnPulse === "function") await liveOnPulse(); return true; },
  members: () => isDM() ? loadParty() : poll(), /* a removed player finds out from the characters reply */
};
/* runs the given topics' loaders; returns the topics that didn't get through */
async function pulseLoad(P, topics) {
  const failed = [];
  for (const k of topics) { if (P.stopped) break; if ((await PULSE_LOAD[k]()) === false) failed.push(k); }
  return failed;
}
function pulseStart(baseline) {
  pulseStop();
  S.pulse = { stopped: false, v: baseline ? baseline.v : null, seen: baseline ? { ...(baseline.t || {}) } : null, fails: 0, full: Date.now(), timer: null, busy: false, again: false };
  S.pulse.timer = setTimeout(pulseTick, PULSE_MS);
}
function pulseStop() { if (S.pulse) { S.pulse.stopped = true; clearTimeout(S.pulse.timer); } }
function pulseNow() {
  const P = S.pulse; if (!P || P.stopped || !Portal.cloud || !S.camp) return;
  if (P.busy) { P.again = true; return; }
  clearTimeout(P.timer); pulseTick();
}
/* compares a counter answer with what this page has seen and loads what changed (p is null when the read failed) */
async function pulseApply(P, p) {
  const all = Object.keys(PULSE_LOAD);
  if (!p) { if (++P.fails >= 3 && Date.now() - P.full > PULSE_FALLBACK_MS) { P.full = Date.now(); await pulseLoad(P, all); } return; } /* no counter: a slow full refresh */
  P.fails = 0;
  const t = p.t || {}, seen = P.seen || {};
  let topics = all.filter(k => t[k] !== seen[k]);
  /* the safety net, a first check with no baseline, or v changing with no topic (shouldn't happen now; harmless) */
  if (!P.seen || Date.now() - P.full > PULSE_FULL_MS || (p.v !== P.v && !topics.length)) { topics = all; P.full = Date.now(); }
  const failed = topics.length ? await pulseLoad(P, topics) : [];
  if (!P.stopped) {
    P.v = p.v; P.seen = { ...t };
    failed.forEach(k => { P.seen[k] = seen[k] === t[k] ? undefined : seen[k]; }); /* not got through: ask again next time */
  }
}
/* the live table (2026-12-09): the DM's browser hands a connected player the counter it just read. p is checked here, since it
   crossed a connection: { v, t: { topic: value } } (the counter's values are short text codes; numbers are accepted too). Runs one at a time with the page's own checks. */
async function pulseFromLive(p) {
  const P = S.pulse;
  if (!P || P.stopped || !Portal.liveRelay || isDM() || !Portal.cloud || !S.camp) return;
  if (!p || typeof p !== "object" || !(typeof p.v === "string" || typeof p.v === "number") || !p.t || typeof p.t !== "object" || Array.isArray(p.t)) return;
  const t = {}; for (const k of Object.keys(PULSE_LOAD)) if (typeof p.t[k] === "string" || typeof p.t[k] === "number") t[k] = p.t[k];
  P.relayAt = Date.now();
  if (P.busy) { P.relayed = { v: p.v, t }; return; }
  P.busy = true;
  try {
    let q = { v: p.v, t };
    while (q && !P.stopped) { P.relayed = null; await pulseApply(P, q); q = P.relayed; }
  } catch (e) { console.error(e); }
  finally { P.busy = false; }
}
async function pulseTick() {
  const P = S.pulse; if (!P || P.stopped) return;
  P.busy = true;
  const idle = pulseIdle();
  try {
    if (Portal.cloud && S.camp && isDM()) await publishShared(); /* sends only when the Journal or turns changed */
    if (Portal.cloud && S.camp && !document.hidden && !P.stopped) {
      /* a player on the live table is told by the DM's browser instead (Portal.liveRelay, pulseFromLive) */
      const relayed = Portal.liveRelay && !isDM() && Date.now() - (P.relayAt || 0) < PULSE_RELAY_MS; /* a DM page that went quiet (hidden tab) stops counting */
      const p = relayed ? undefined : await pulseRead();
      if (P.stopped) return;
      if (p !== undefined) {
        await pulseApply(P, p);
        if (isDM() && typeof window.liveOnDmPulse === "function") window.liveOnDmPulse(p); /* the live table tells its players */
      }
    }
  } catch (e) { console.error(e); }
  finally { P.busy = false; }
  if (P.stopped) return;
  if (P.relayed && Portal.liveRelay) { const r = P.relayed; P.relayed = null; pulseFromLive(r); }
  if (P.again) { P.again = false; return pulseTick(); }
  P.timer = setTimeout(pulseTick, idle ? PULSE_IDLE_MS : PULSE_MS);
}

function stopLoops() { S.autoParty = null; /* "Make a new character" only counts in the campaign it was chosen in */ pulseStop(); stopChat(); cancelSheetSave(); S.hbReqs = []; hbReqAlert(); S.shared = {}; S.sharedLoaded = false; S.published = {}; renderTurnBar(); }

/* Every character from the database, yours too (a DM can edit your sheet): fix its numbers and rules edition before
   anything reads or remembers it (pcIncoming, in the app; lossless). Text stays as typed; the page guard and esc() keep
   any page code in it from running. */
function incoming(ch) {
  if (ch && ch.data && typeof ch.data === "object") ch.data = pcIncoming(ch.data);
  return ch;
}
/* A character as text with its keys sorted, for "has it changed?". The database (jsonb) keeps keys in its own order and an
   open sheet rebuilds attacks, feats and modifiers in the app's order, so a plain JSON.stringify called the same sheet
   "changed": the page then re-saved every sheet it showed and held back every update to it (owner, 2026-11-29). */
function sameJSON(v) {
  return JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(key => [key, x[key]])) : x);
}
function remember(ch) {
  S.synced.set(ch.id, { v: ch.version, json: sameJSON(ch.data) });
  if (ch.ownerId) S.owners.set(ch.id, { id: ch.ownerId, name: ch.ownerName });
  rememberParty(ch);
}

function rememberParty(ch) {
  if (ch.inParty) { S.party.add(ch.id); S.withdrawn.delete(ch.id); }
  else S.party.delete(ch.id);
}

function partyIncludes(id) {
  if (!Portal.cloud) return false;
  return S.party.has(id) || (isDM() && !!Store.get(trackerId())?.party?.some(p => p.pcId === id));
}

async function changeParty(c, inParty) {
  if (!Portal.cloud || !S.charactersLoaded || S.changingParty || !PCS.roster.includes(c)) return false;
  const campaignId = S.camp.id;
  S.changingParty = true;
  try {
    if (!S.synced.has(c.id)) {
      await S.saveTask;
      if (!S.synced.has(c.id)) { cancelSheetSave(); await flush(); }
      if (!S.synced.has(c.id)) { toast("Save the character before adding them to the party."); return false; }
    }
    const id = c.id;
    if (!Portal.cloud || S.camp?.id !== campaignId) return false;
    const r = await api(`campaigns/${campaignId}/characters/${encodeURIComponent(id)}/party`, { method: "PUT", body: { inParty } });
    if (!Portal.cloud || S.camp?.id !== campaignId) return false;
    if (!r.ok) { toast(r.data.error || "Couldn't update the party"); return false; }
    S.partyRevision++;
    rememberParty({ id, inParty });
    if (!inParty) {
      S.withdrawn.add(id);
      if (S.owners.get(id)?.id !== S.user.id) dropLocal(id);
    }
    syncTracker();
    rerender(true);
    renderTurnBar();
    toast(inParty ? `${c.name} joined the party in “${S.camp.name}”` : `${c.name} left the party in “${S.camp.name}”`);
    return true;
  } catch {
    toast("Couldn't update the party"); return false;
  } finally {
    S.changingParty = false;
  }
}

function ownerTag(c) {
  if (!Portal.cloud || !isDM()) return "";
  const o = S.owners.get(c.id);
  if (!o || o.id === S.user.id) return "";
  return `<em class="owner-tag">${esc(o.name || "Player")}</em>`;
}

function queueSave() {
  if (!Portal.cloud || !S.charactersLoaded) return;
  scheduleSheetSave(700);
}

function cancelSheetSave() {
  clearTimeout(S.saveTimer);
  S.saveTimer = null;
}

function scheduleSheetSave(delay) {
  cancelSheetSave();
  S.saveTimer = setTimeout(() => { S.saveTimer = null; flush(); }, delay);
}

async function flushSheetsForReload() {
  if (!Portal.cloud) return true;
  const campaignId = S.camp?.id;
  if (S.changingParty) return false;
  while (S.saveTask || S.saveTimer) {
    if (!Portal.cloud || !S.charactersLoaded || S.camp?.id !== campaignId) return false;
    let task = S.saveTask;
    if (S.saveTimer) { cancelSheetSave(); task = flush(); }
    if (!await task) return false;
  }
  return Portal.cloud && S.camp?.id === campaignId && !S.changingParty;
}

function flush() {
  if (!Portal.cloud || !S.charactersLoaded) return;
  if (S.saveTask) { S.again = true; return S.saveTask; }
  S.saveTask = flushSheets().finally(() => {
    S.saveTask = null;
    if (S.again) { S.again = false; flush(); }
  });
  return S.saveTask;
}

async function flushSheets() {
  const campaignId = S.camp.id, path = `campaigns/${campaignId}/characters`;
  const stillHere = () => Portal.cloud && S.camp?.id === campaignId;
  setBadgeText("Saving…");
  let failed = false;
  try {
    const ids = new Set();
    for (const c of PCS.roster.slice()) {
      if (!c || !c.id) continue;
      ids.add(c.id);
      const json = sameJSON(c), s = S.synced.get(c.id);
      if (s && s.json === json) continue;
      if (!s) {
        /* refused by the campaign's rules (Phase 10): said once, and not tried again until the sheet changes */
        if (S.refused.get(c.id) === json) continue;
        const r = await api(path, { method: "POST", body: { id: c.id, data: c } });
        if (!stillHere()) return false;
        if (r.ok) { remember({ ...r.data, data: JSON.parse(json) }); continue; }
        if (r.status === 409) {
          const current = r.data.current;
          if (current?.ownerId === S.user.id && sameJSON(incoming(current).data) === json) { remember(current); continue; }
          const oldId = c.id;
          c.id = uid("pc");
          if (RC.id === oldId) RC.id = c.id;
          S.again = true;
          continue;
        }
        if (r.status === 403) { S.refused.set(c.id, json); toast(`${r.data.error || "The campaign refused it."} ${c.name} isn't saved to the campaign.`); continue; }
        failed = true; toast(r.data.error || `Couldn't save ${c.name}`); continue;
      }
      const r = await api(path + "/" + encodeURIComponent(c.id), { method: "PUT", body: { data: c, baseVersion: s.v } });
      if (!stillHere()) return false;
      if (r.ok) { S.synced.set(c.id, { v: r.data.version, json }); continue; }
      if (r.status === 409 && r.data.current) {
        if (!await resolveClash(c, json, r.data.current, campaignId)) failed = true;
        if (!stillHere()) return false;
        continue;
      }
      if (r.status === 404) { dropLocal(c.id); toast(`${c.name} was deleted by someone else`); continue; }
      if (r.status === 403) {
        toast(r.data.error || `You can't change ${c.name}`);
        if (isDM() && S.owners.get(c.id)?.id !== S.user.id) { S.withdrawn.add(c.id); dropLocal(c.id); syncTracker(); }
        else restore(c.id);
        continue;
      }
      failed = true;
    }
    for (const id of [...S.synced.keys()]) {
      if (ids.has(id)) continue;
      const r = await api(path + "/" + encodeURIComponent(id), { method: "DELETE" });
      if (!stillHere()) return false;
      if (r.ok || r.status === 404) { dropLocal(id); syncTracker(); }
      else if (r.status === 403) {
        toast(r.data.error || "You can't delete that character");
        if (S.owners.get(id)?.id !== S.user.id) S.withdrawn.add(id);
        forgetSheet(id); S.since = null;
      }
      else failed = true;
    }
  } catch { failed = true; }
  if (!stillHere()) return false;
  if (failed) { setBadgeText("Not saved, retrying…"); scheduleSheetSave(5000); }
  else setBadgeText("✓ Characters saved", true);
  syncTracker();
  return !failed;
}

async function resolveClash(c, mine, current, campaignId) {
  const who = current.updatedByName || "Someone";
  const keep = await confirmBox(
    `${who} just changed ${current.data.name || "this sheet"}`,
    `${who} saved this sheet ${ago(current.updatedAt)}, while you were editing it. Keep your version and overwrite theirs, or cancel to load theirs instead.`,
    "Keep mine");
  if (!Portal.cloud || S.camp?.id !== campaignId) return false;
  if (keep) {
    const r = await api(`campaigns/${campaignId}/characters/${encodeURIComponent(c.id)}`, { method: "PUT", body: { data: JSON.parse(mine), force: true } });
    if (!Portal.cloud || S.camp?.id !== campaignId) return false;
    if (r.ok) S.synced.set(c.id, { v: r.data.version, json: mine });
    else toast(r.data.error || "Couldn't save");
    return r.ok;
  } else {
    incoming(current); remember(current);
    replaceLocal(current.data);
    rerender(true);
  }
  return true;
}

function replaceLocal(data) {
  const i = PCS.roster.findIndex(x => x.id === data.id);
  const copy = pcEnsure(JSON.parse(JSON.stringify(data)));
  if (i >= 0) PCS.roster[i] = copy; else PCS.roster.push(copy);
}
function forgetSheet(id) {
  PCS.roster = PCS.roster.filter(x => x.id !== id);
  S.synced.delete(id); S.owners.delete(id); S.party.delete(id);
}
function dropLocal(id) { forgetSheet(id); rerender(true); }
function restore(id) { const s = S.synced.get(id); if (s) { replaceLocal(JSON.parse(s.json)); rerender(true); } }

/* The loaders below return false when they didn't get through (a save in flight, a hidden page, a failed request), so the
   change counter asks them again on its next check (pulseTick). */
async function poll() {
  if (!Portal.cloud || !S.charactersLoaded || S.saveTask || S.changingParty || document.hidden) return false;
  const partyRevision = S.partyRevision, campaignId = S.camp.id;
  const r = await api(campPath("characters") + (S.since ? "?since=" + encodeURIComponent(S.since) : ""));
  if (!Portal.cloud || S.camp?.id !== campaignId) return false;
  if (!r.ok) {
    if (r.status === 403) { toast("You're no longer in this campaign"); localStorage.removeItem(CAMP_KEY); setTimeout(() => location.reload(), 1500); return true; }
    return false;
  }
  if (S.saveTask || S.changingParty || S.partyRevision !== partyRevision) return false;
  const full = !S.since;
  S.since = r.data.now;
  let changed = false;
  for (const ch of r.data.characters) {
    const s = S.synced.get(ch.id), local = PCS.roster.find(x => x.id === ch.id);
    S.owners.set(ch.id, { id: ch.ownerId, name: ch.ownerName });
    if (S.party.has(ch.id) !== !!ch.inParty) changed = true;
    rememberParty(ch);
    if (s && ch.version <= s.v) continue;
    // Only take the newer copy if there's nothing unsaved here; otherwise the
    // next save hits the clash warning and the person chooses.
    if (!local || !s || sameJSON(local) === s.json) { incoming(ch); remember(ch); replaceLocal(ch.data); changed = true; }
  }
  for (const id of r.data.withdrawn || []) {
    if (!S.withdrawn.has(id)) changed = true;
    S.withdrawn.add(id);
  }
  const removed = [...r.data.deleted, ...(r.data.withdrawn || [])];
  if (full) {
    const seen = new Set(r.data.characters.map(ch => ch.id));
    for (const id of S.synced.keys()) if (!seen.has(id)) removed.push(id);
  }
  for (const id of removed) {
    if (!S.synced.has(id) && !S.party.has(id)) continue;
    forgetSheet(id); changed = true;
  }
  if (changed) { syncTracker(); rerender(); renderTurnBar(); }
  return true;
}

function rerender(force) {
  const view = $("#view-roster"), fight = $("#fightWin:not([hidden])"), a = document.activeElement;
  // Catch up when someone leaves the field they are editing.
  if (!force && (view.contains(a) || fight?.contains(a)) && a?.matches("input, textarea, select")) { S.renderPending = true; return; }
  S.renderPending = false;
  if (view.classList.contains("active")) renderRosterTab(); else renderRoster();
  if (fight) fightRender({ keepAmounts: true });
  if (location.hash === "#party") renderParty();
}
document.addEventListener("focusout", () => setTimeout(() => { if (S.renderPending) rerender(); }, 50));

/* ------------------------------------------------------------ homebrew (shared rules content) */
async function loadHomebrew() {
  if (!Portal.cloud) return true;
  const r = await api(campPath("homebrew"));
  if (r.ok && JSON.stringify(r.data) !== JSON.stringify(HB.list)) hbSet(r.data);
  const q = await loadHbReqs();
  return r.ok && q;
}
/* Homebrew requests (2026-11-26): a player's new or changed entry waits on the server until the DM approves it.
   The server keeps players to their own requests and lets only the DM approve; this only shows them. */
async function loadHbReqs() {
  if (!Portal.cloud) return true;
  const r = await api(campPath("hbrequests"));
  if (!r.ok || !Array.isArray(r.data)) return false;
  if (JSON.stringify(r.data) === JSON.stringify(S.hbReqs)) return true;
  S.hbReqs = r.data; hbReqsChanged(); return true;
}
function hbReqsChanged() {
  window.refreshApprovalInbox?.();
  if (location.hash === "#homebrew" && typeof renderHomebrew === "function") renderHomebrew();
  if (isDM() && location.hash === "#party") renderParty(true);
  hbReqAlert();
}
/* The DM's alerts (owner, 2026-11-27): a count on the side menu's Homebrew link, and a banner for requests the DM
   hasn't seen yet. "Seen" is kept per campaign in this browser (a UI choice, not in backups); a changed request counts as new. */
const HB_SEEN_KEY = "dmforge.hbSeen.";
const hbReqKey = q => `${q.userId}|${q.id}|${q.updatedAt || ""}`;
function hbSeen() { try { return new Set(JSON.parse(localStorage.getItem(HB_SEEN_KEY + S.camp.id) || "[]")); } catch { return new Set(); } }
function hbMarkSeen() { if (S.camp) try { localStorage.setItem(HB_SEEN_KEY + S.camp.id, JSON.stringify(S.hbReqs.map(hbReqKey))); } catch { } }
function hbReqAlert() {
  const n = $("#hbN"), dm = Portal.cloud && isDM(), count = dm ? S.hbReqs.length : 0;
  if (n) { n.textContent = count || ""; n.hidden = !count; }
  let bar = $("#hbAlert");
  if (dm && location.hash === "#homebrew") hbMarkSeen(); /* the DM is looking at them */
  const seen = dm ? hbSeen() : new Set(), fresh = dm ? S.hbReqs.filter(q => !seen.has(hbReqKey(q))) : [];
  if (!fresh.length) { if (bar) bar.remove(); return; }
  const q = fresh[fresh.length - 1], sig = fresh.map(hbReqKey).join(",");
  if (bar && bar.dataset.sig === sig) return;
  const isNew = !bar;
  if (!bar) {
    bar = document.createElement("div"); bar.id = "hbAlert"; bar.setAttribute("role", "alertdialog");
    bar.setAttribute("aria-labelledby", "hbaTitle"); bar.setAttribute("aria-describedby", "hbaBody");
    document.body.appendChild(bar);
  }
  bar.dataset.sig = sig;
  const kind = { class: "class", subclass: "subclass", background: "background", feat: "feat", species: "species", spell: "spell" }[q.data && q.data.kind] || "homebrew";
  bar.innerHTML = `<div class="wa-box">
    <div class="wa-head"><h3 id="hbaTitle">⚗️ Homebrew to approve</h3></div>
    <p id="hbaBody"><b>${esc(q.userName)}</b> sent ${/^[aeiou]/.test(kind) ? "an" : "a"} ${esc(kind)}: <b>${esc((q.data && q.data.name) || "")}</b>${HB.list.some(x => x.id === q.id) ? " (a change to the campaign's entry)" : ""}</p>
    <div class="row wa-actions">${fresh.length > 1 ? `<small class="muted">+${fresh.length - 1} more</small>` : "<span></span>"}
      <button class="btn sm" type="button" data-hba="later">Later</button>
      <button class="btn primary sm" type="button" data-hba="open">Open Homebrew</button></div></div>`;
  if (isNew) { bar.classList.remove("ping"); void bar.offsetWidth; bar.classList.add("ping"); }
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-hba]"); if (!b) return;
  hbMarkSeen(); hbReqAlert();
  if (b.dataset.hba === "open") location.hash = "#homebrew";
});
window.addEventListener("hashchange", () => { if (location.hash === "#homebrew") hbReqAlert(); });
async function hbReqPut(item) {
  const r = await api(campPath("hbrequests/" + encodeURIComponent(item.id)), { method: "PUT", body: { data: item } });
  if (!r.ok) { toast(r.data.error || "Couldn't send that to your DM"); return false; }
  S.hbReqs = S.hbReqs.filter(q => q.id !== item.id).concat({ id: item.id, userId: S.user.id, userName: Portal.myName(), data: r.data });
  hbReqsChanged(); return true;
}
async function hbReqDel(id, userId) {
  const r = await api(campPath("hbrequests/" + encodeURIComponent(id) + (isDM() ? "?user=" + encodeURIComponent(userId) : "")), { method: "DELETE" });
  if (!r.ok) { toast(r.data.error || "Couldn't remove that request"); return false; }
  S.hbReqs = S.hbReqs.filter(q => !(q.id === id && (!isDM() || q.userId === userId)));
  hbReqsChanged(); return true;
}
async function hbReqApprove(id, userId) {
  const r = await api(campPath("hbrequests/" + encodeURIComponent(id) + "/approve?user=" + encodeURIComponent(userId)), { method: "POST" });
  if (!r.ok) { toast(r.data.error || "Couldn't approve that"); await loadHbReqs(); return false; }
  S.hbReqs = S.hbReqs.filter(q => !(q.id === id && q.userId === userId));
  hbSet(HB.list.filter(x => x.id !== id).concat(r.data));
  hbReqsChanged(); return true;
}
async function hbPut(item) {
  const r = await api(campPath("homebrew/" + encodeURIComponent(item.id)), { method: "PUT", body: { data: item } });
  if (!r.ok) { toast(r.data.error || "Couldn't save that homebrew"); return false; }
  hbSet(HB.list.filter(x => x.id !== item.id).concat(r.data));
  return true;
}
async function hbDel(id) {
  const r = await api(campPath("homebrew/" + encodeURIComponent(id)), { method: "DELETE" });
  if (!r.ok) { toast(r.data.error || "Couldn't delete that homebrew"); return false; }
  hbSet(HB.list.filter(x => x.id !== id));
  return true;
}

/* ------------------------------------------------------------ DM: party tab */
async function loadParty() {
  if (!isDM()) return true;
  const [m, a] = await Promise.all([api(campPath("members")), api(campPath("activity"))]);
  if (m.ok) S.members = m.data;
  if (a.ok) { S.activity = a.data; syncPartyInitiativeRolls(a.data); }
  renderParty();
  if (typeof liveRefresh === "function") liveRefresh(); /* the live table: heroes' sheets (their condition markers) go out in new scenes */
  return m.ok && a.ok;
}

function syncPartyInitiativeRolls(activity) {
  const campaignId=trackerId();
  if(!campaignId||typeof combatSetPlayerInitiative!=="function")return;
  for(const row of [...(activity||[])].reverse()){
    const match=/^🎲\s*Initiative:\s*(-?\d+)(?:\D|$)/.exec(String(row.summary||""));
    if(!match)continue;
    const pc=PCS.roster.find(x=>x.id===row.characterId);
    if(pc)combatSetPlayerInitiative(pc,Number(match[1]),{campaignId,at:row.at});
  }
}

function partyCard(c) {
  const o = S.owners.get(c.id) || {};
  const art = window.ruRosterPortraitURL?.(c);
  const portrait = art ? `<img class="ru-catalog-photo" src="${esc(art)}" alt="" loading="lazy" decoding="async">` : "";
  if (CharacterProgression.isGestalt(c)) {
    /* Phase 10 (10.9): the ruleset and variant, and whether it waits for the DM under the campaign's rules */
    const st = o.id === S.user.id ? "" : CharacterProgression.gestaltPending(Store.get(trackerId())?.gestaltRules, c); /* the DM's own: never waits */
    return `<div class="party-card-wrap"><button class="party-card" type="button" data-open="${esc(c.id)}">${portrait}
      <b>${esc(c.name)}</b> <small class="muted">${esc(o.id === S.user.id ? "DM" : o.name || "")}</small>
      <span class="pc-line">${esc(classLine(c))}</span>
      <span class="pc-stats"><span class="tag">Gestalt · ${esc(gbVariantName(c.gestaltVariant))}</span>${st ? `<span class="tag gold" data-gbpartystate>${st === "outside" ? "Outside your rules" : "Waiting for approval"}</span>` : ""}</span>
    </button>${st && trackerId() ? `<button class="btn sm" type="button" data-gbapprove-party="${esc(c.id)}">Approve ${esc(c.name)}</button>` : ""}</div>`;
  }
  const last = S.activity.find(x => x.characterId === c.id);
  const hp = c.hpCur ?? c.hp;
  const low = c.hp && hp / c.hp <= 0.35;
  return `<button class="party-card" type="button" data-open="${esc(c.id)}">${portrait}
    <b>${esc(c.name)}</b> <small class="muted">${esc(o.id === S.user.id ? "DM" : o.name || "")}</small>${(c.hbPending || []).some(e => !e.rejected) ? ` <span class="tag gold">${(c.hbPending || []).filter(e => !e.rejected).length} homebrew to approve</span>` : ""}
    <span class="pc-line">Lv ${esc(c.level)} ${esc(c.race || "")} ${esc(c.cls || "")}</span>
    <span class="pc-stats"><span class="${low ? "hp-low" : ""}">HP ${esc(hp)}/${esc(c.hp)}</span><span>AC ${esc(c.ac)}</span></span>
    ${last ? `<small class="muted">● edited ${esc(ago(last.at))}</small>` : ""}
  </button>`;
}

/* the DM approves a waiting Gestalt character from its party card: the approval goes into the Tracker campaign's rules */
document.addEventListener("click", e => {
  const b = e.target.closest("[data-gbapprove-party]"); if (!b || !isDM()) return;
  const t = Store.get(trackerId()); if (!t) { toast("Link a Tracker campaign on the Party tab first."); return; }
  const id = b.dataset.gbapproveParty, c = PCS.roster.find(x => x.id === id), R = CharacterProgression.normalizeGestaltRules(t.gestaltRules);
  if (R.approved.includes(id)) return;
  gestaltRulesSet(t, { ...R, approved: [...R.approved, id] }, { [id]: c ? c.name : id });
  publishShared(); renderParty(); toast(`${c ? c.name : "Character"} approved.`);
});

function renderParty(fetch) {
  const host = $("#partyMain"); if (!host || !isDM()) return;
  if (fetch) loadParty();
  // a rebuild would snap an open dropdown shut; refresh once it's closed
  const a = document.activeElement;
  if (!fetch && a && a.tagName === "SELECT" && $("#view-party").contains(a)) { a.addEventListener("blur", () => renderParty(), { once: true }); return; }
  const players = S.members.filter(m => m.role === "player");
  const activity = S.activity.filter(a => !S.withdrawn.has(a.characterId));
  const sheets = PCS.roster.filter(c => partyIncludes(c.id)).sort((a, b) => {
    const oa = (S.owners.get(a.id) || {}).name || "", ob = (S.owners.get(b.id) || {}).name || "";
    return oa.localeCompare(ob) || String(a.name).localeCompare(b.name);
  });
  const keep = { focus: document.activeElement && $("#partySide").contains(document.activeElement) && document.activeElement.id };
  $("#partySide").innerHTML = `
    <div class="sec-h"><h3>${esc(S.camp.name)}</h3></div>
    <div class="field"><span class="lbl">Join code</span>
      <div class="row"><code class="join-code">${esc(S.camp.code || "")}</code><button class="btn sm" type="button" id="copyCode" style="flex:0">Copy</button></div>
      <small class="muted">Players enter this once after creating an account.</small></div>
    <div class="field"><label for="trackerPick">Campaign Tracker</label>
      ${Store.list().length ? `<select id="trackerPick">${trackerId() ? "" : `<option value="" selected>Pick one, or one is made for you</option>`}${Store.list().map(t => `<option value="${esc(t.id)}" ${t.id === trackerId() ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>` : ""}
      <small class="muted">Characters added to this party appear in the linked Tracker campaign.</small></div>
    <div class="sec-h"><h3>Players</h3></div>
    ${players.length ? players.map(p => `<div class="member"><div><b>${esc(p.name)}</b><small class="muted">${esc(p.email || "")}</small></div>
      <button class="btn sm danger" type="button" data-kick="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">Remove</button></div>`).join("")
      : `<p class="muted">No players yet. Share the join code.</p>`}`;
  // The Chat card is built once and kept, so a refresh never wipes what the DM is typing.
  if (!$("#partyChat")) host.innerHTML = `<div class="card" id="partyCards"></div><div class="card" id="partyChat"></div><div class="card" id="partyActivity"></div>`;
  $("#partyCards").innerHTML = `<div class="sec-h"><h3>Party</h3><span class="sp"></span><small class="muted">Click a sheet to view or edit it</small></div>
      ${S.hbReqs.length ? `<p id="partyHbReqs"><a href="#homebrew" class="tag gold">⚗️ ${S.hbReqs.length} homebrew from players to approve</a></p>` : ""}
      ${sheets.length ? `<div class="party-grid">${sheets.map(partyCard).join("")}</div>` : `<p class="muted">No party members yet. Use Add to campaign party on a saved character sheet.</p>`}`;
  $("#partyActivity").innerHTML = `<div class="sec-h"><h3>Activity</h3></div>
      ${activity.length ? `<ul class="feed">${activity.map(a => `<li><time title="${esc(new Date(a.at).toLocaleString())}">${esc(clock(a.at))}</time><span><b>${esc(a.byDM ? "You" : a.actor)}</b> · ${esc(a.characterName)}: ${esc(a.summary)}</span></li>`).join("")}</ul>`
      : `<p class="muted">Changes players make to their sheets show up here.</p>`}`;
  renderPartyChat();
  if (keep.focus && $("#" + keep.focus)) $("#" + keep.focus).focus();
}

// The DM's Chat card: players down the side with unread counts, the open conversation beside them.
// Nothing is open until the DM picks a player, so just visiting the Party tab doesn't mark messages read.
function renderPartyChat() {
  const card = $("#partyChat"); if (!card || !isDM()) return;
  const players = S.members.filter(m => m.role === "player");
  if (!players.length) {
    card.innerHTML = `<div class="sec-h"><h3>Chat</h3></div><p class="muted">Chat opens up once a player joins.</p>`;
    card.dataset.people = ""; return;
  }
  const sig = players.map(p => p.id + ":" + p.name).join("|");
  if (card.dataset.people !== sig) {
    const old = card.querySelector(".chat-form textarea"), draft = old ? old.value : "", had = old && document.activeElement === old;
    card.innerHTML = `<div class="sec-h"><h3>Chat</h3><span class="sp"></span><small class="muted">Each conversation is just you and that player</small></div>
      <div class="chat-dm"><div class="chat-people">${players.map(p =>
        `<button class="btn sm" type="button" data-chat-open="${esc(p.id)}">${esc(p.name)}<span class="chat-n" hidden></span></button>`).join("")}</div>
        <div class="chat-box"><p class="muted chat-pick">Pick a player to chat with.</p><ul class="chat-list" aria-live="polite"></ul>${chatComposerHTML("")}</div></div>`;
    card.dataset.people = sig;
    const ta = card.querySelector(".chat-form textarea"); ta.value = draft; if (had) ta.focus({ preventScroll: true });
  }
  if (S.chat.open && !players.some(p => p.id === S.chat.open)) S.chat.open = null;
  const t = S.chat.open;
  if (t) chatRead(t);
  chatBadges(card);
  card.querySelector(".chat-pick").hidden = !!t;
  card.querySelector(".chat-list").hidden = !t;
  card.querySelector(".chat-form").hidden = !t;
  card.querySelector(".chat-form").dataset.chatTo = t || "";
  if (t) drawChatList(card, t, false);
}

document.addEventListener("click", async e => {
  const open = e.target.closest("[data-open]");
  if (open) { RC.id = open.dataset.open; location.hash = "#roster"; renderRosterTab(); return; }
  if (e.target.id === "copyCode") {
    try { await navigator.clipboard.writeText(S.camp.code); toast("Join code copied"); } catch { toast(S.camp.code); }
    return;
  }
  const kick = e.target.closest("[data-kick]");
  if (kick) {
    const p = S.members.find(m => m.id === kick.dataset.kick); if (!p) return;
    if (!(await confirmBox(`Remove ${p.name}?`, `${p.name} loses access to this campaign. Their characters stay on your Party tab.`, "Remove"))) return;
    const block = await confirmBox(`Also block ${p.name}?`, `Block stops ${p.name} from rejoining with the join code. Cancel removes them but lets them come back.`, "Block them");
    const r = await api(campPath("members/" + encodeURIComponent(p.id) + (block ? "?block=1" : "")), { method: "DELETE" });
    if (r.ok) { toast(`${p.name} removed${block ? " and blocked" : ""}`); loadParty(); } else toast(r.data.error || "Couldn't remove");
  }
});

/* ------------------------------------------------------------ DM: Campaign Tracker party */
// The chosen Tracker mirrors only the characters that joined the portal party.
const TRACKER_KEY = "dmforge.trackerFor.";

function trackerId() {
  const saved = localStorage.getItem(TRACKER_KEY + S.camp.id);
  if (saved && Store.get(saved)) return saved;
  const list = Store.list(), linked = list.find(t => t.portalCampaignId === S.camp.id);
  if (linked || S.camp.trackerSetup) return linked?.id || null;
  const want = S.camp.name.trim().toLowerCase();
  const match = list.find(t => !t.portalCampaignId && String(t.name || "").trim().toLowerCase() === want);
  return match ? match.id : null;
}

function syncTracker() {
  if (!isDM() || !Portal.cloud) return;
  /* players' Standard characters, and their playable Gestalt ones (Phase 10, 10.10), as main's party set says */
  let id = trackerId(), t = id && Store.get(id);
  if (!t) {
    /* The DM's campaign gets its Tracker campaign straight away, not only when a player joins, so the Tracker and
       every "save to campaign" button have it. Only once the account's Tracker has loaded (Cloud.on), so a slow or
       failed load can't make a second one, or one in the browser's own data. */
    if (typeof Cloud !== "undefined" && !Cloud.on) return;
    const setup = S.camp.trackerSetup;
    t = blankCampaign(S.camp.name);
    if (setup) Object.assign(t, { portalCampaignId: S.camp.id,
      sourceRules: normalizeSourceRules(setup.sourceRules), gestaltRules: CharacterProgression.normalizeGestaltRules(setup.gestaltRules),
    });
    Store.save(t); id = t.id; renderCampList();
    toast(`Made “${t.name}” in your Campaign Tracker`);
  }
  localStorage.setItem(TRACKER_KEY + S.camp.id, id);
  let touched = archiveParty(t, p => p.pcId &&
    (p.portalCampaign === S.camp.id || S.withdrawn.has(p.pcId)) && !S.party.has(p.pcId));
  for (const c of PCS.roster) {
    if (!S.party.has(c.id)) continue;
    if (CharacterProgression.isGestalt(c) && (!c.gestaltBuild || CharacterProgression.gestaltRecordError(c))) continue;
    /* a Gestalt character has no Standard sheet text: its classes and variant instead (07da) */
    const fresh = CharacterProgression.isGestalt(c) ? { ...gbPartyFields(c), player: (S.owners.get(c.id) || {}).name || "", portalCampaign: S.camp.id } : {
      name: c.name, cls: `${c.race} ${c.cls}`, level: c.level, player: (S.owners.get(c.id) || {}).name || "",
      portalCampaign: S.camp.id,
    };
    const ex = t.party.find(x => x.pcId === c.id);
    if (!ex) {
      const parked = t.inactiveParty?.find(x => x.pcId === c.id);
      const entry = parked || { id: uid("p"), pcId: c.id, notes: "" };
      if (parked) t.inactiveParty = t.inactiveParty.filter(x => x !== parked);
      t.party.push(Object.assign(entry, fresh)); touched = true; continue;
    }
    if (Object.keys(fresh).some(k => ex[k] !== fresh[k])) { Object.assign(ex, fresh); touched = true; }
  }
  if (!touched) return;
  Store.save(t);
  renderCampList();
  if (activeId === id && location.hash === "#tracker") renderTracker();
  else if (activeId === id && FIGHT.eid) fightRender();
  refreshHostedTokens();
}

function archiveParty(t, shouldArchive) {
  t.party = t.party || [];
  const entries = t.party.filter(shouldArchive);
  if (!entries.length) return false;
  t.party = t.party.filter(p => !entries.includes(p));
  t.inactiveParty = [...(t.inactiveParty || []), ...entries];
  return true;
}

document.addEventListener("change", e => {
  if (e.target.id !== "trackerPick" || !e.target.value) return;
  const prior = Store.get(trackerId());
  if (prior && prior.id !== e.target.value && archiveParty(prior, p => p.portalCampaign === S.camp.id)) Store.save(prior);
  localStorage.setItem(TRACKER_KEY + S.camp.id, e.target.value);
  syncTracker();
  refreshHostedTokens();
  toast(`Party is linked to “${(Store.get(e.target.value) || {}).name}”`);
});

/* ------------------------------------------------------------ shared with players: the Journal, turn order, rolls
   The DM's browser publishes journalFor(the party's Tracker campaign) and turnsNow() (src/app/05-tracker.js) on each
   poll, only when they changed. Players read them every 30 seconds, or every 5 while a fight is on their phones. */
function publishShared(rulesTracker = null) {
  if (!isDM() || !Portal.cloud) return Promise.resolve(false);
  const campaignId = S.camp.id, published = S.published;
  const inCampaign = () => S.camp?.id === campaignId && S.published === published;
  const write = async () => {
    if (!inCampaign()) return false;
    const tid = trackerId();
    if (rulesTracker && rulesTracker !== tid) return false;
    if (!tid && S.camp.trackerSetup) return false; // Keep creation rules live if the account's Tracker hasn't loaded.
    const journal = tid ? journalFor(Store.get(tid)) : null;
    if (rulesTracker && !journal) return false;
    const want = rulesTracker ? { journal } : { journal, turns: playersFightGet()?.cid === tid ? turnsNow() : null };
    let ok = true;
    for (const [id, data] of Object.entries(want)) {
      if (!inCampaign() || trackerId() !== tid) return false;
      const text = data ? JSON.stringify(data) : null;
      // Explicit saves ask the server to confirm, even if another device may have changed our cached copy.
      if (!rulesTracker && published[id] === text) continue;
      const path = `campaigns/${campaignId}/shared/${id}`;
      const r = text ? await api(path, { method: "PUT", body: { data } }) : await api(path, { method: "DELETE" });
      ok = ok && r.ok;
      if (r.ok && inCampaign()) published[id] = text;
      if (r.status === 413 && S.tooBigWarned !== campaignId + id) { /* players would silently keep an old (or empty) copy */
        S.tooBigWarned = campaignId + id;
        toast(id === "journal" ? "The players' Journal is too large to send, so players won't see changes. Shorten or remove some long session recaps, shared Lore or handout pictures." : "The turn order is too large to send to the players.");
      }
      if (r.ok && S.tooBigWarned === campaignId + id) S.tooBigWarned = null;
    }
    return ok && inCampaign() && trackerId() === tid;
  };
  // A background poll may already be writing the old rules. Let it finish before reading and sending the newest rules.
  const task = (S.shareTask || Promise.resolve()).then(write).catch(e => { console.error(e); return false; });
  S.shareTask = task;
  task.then(() => { if (S.shareTask === task) S.shareTask = null; });
  return task;
}
async function loadShared() {
  if (!Portal.cloud || isDM()) return true;
  if (document.hidden) return false;
  const campaignId = S.camp?.id;
  const r = await api(campPath("shared"));
  if (campaignId !== S.camp?.id || !Portal.cloud || isDM()) return true;
  if (!r.ok) return false;
  const before = S.shared, after = r.data || {};
  S.shared = after; S.sharedLoaded = true;
  if (before.journal?.updatedAt !== after.journal?.updatedAt) {
    /* the source rules or the Gestalt rules changed (or just arrived): the Forge form follows them */
    const pick = j => JSON.stringify([j?.data?.sourceRules, j?.data?.gestaltRules]);
    if (pick(before.journal) !== pick(after.journal)) {
      refreshCampaignOptions();
    }
    if (location.hash === "#journal") renderJournal();
  }
  if (before.turns?.updatedAt !== after.turns?.updatedAt) renderTurnBar();
  return true;
}
const JTYPE = { place: "Place", item: "Item", monster: "Creature", encounter: "Encounter", other: "Other" };
function renderJournal() {
  const el = $("#journalMain"); if (!el) return;
  const J = isDM() ? (trackerId() ? journalFor(Store.get(trackerId())) : null) : S.shared.journal && S.shared.journal.data;
  const head = isDM() ? `${S.tooBigWarned === S.camp.id + "journal" ? `<p class="gate-err" role="alert">⚠ The Journal is over the 1 MB limit, so your players are NOT getting updates. Shorten long session recaps, shared Lore or handout pictures.</p>` : ""}<p class="muted">This is what your players see. It comes from <b>${esc((J && J.name) || "the party's Tracker campaign")}</b>: quests and sessions unless you set “Players see it” to No, and Lore entries you tick “Players see this”. Quest notes and DM-only sections stay with you.</p>` : "";
  if (!J) { el.innerHTML = `<div class="sec-h"><h3>Journal</h3></div>${head}<p class="muted">${isDM() ? "Link a Tracker campaign on the Party tab first." : "Your DM hasn't shared anything yet. Quests, session recaps and lore they share will appear here."}</p>`; return; }
  const openedHandouts = new Set($$("details.j-handout[open]", el).map(x => x.dataset.handoutId));
  const handouts = Array.isArray(J.handouts) ? J.handouts.filter(x => x && typeof x.id === "string") : [];
  const q = J.quests || [], open = q.filter(x => x.status === "Active" || x.status === "On hold"), done = q.filter(x => x.status === "Completed" || x.status === "Failed");
  const quest = x => `<li><b>${esc(x.title || "Quest")}</b>${x.status !== "Active" ? ` <span class="tag">${esc(x.status)}</span>` : ""}${x.giver ? `<span class="muted"> · from ${esc(x.giver)}</span>` : ""}</li>`;
  el.innerHTML = `<div class="sec-h"><h3>Journal${J.name ? ": " + esc(J.name) : ""}</h3></div>${head}
    ${J.cal ? `<p class="j-cal">📅 Day ${esc(J.cal.day)} · ${esc(J.cal.season)}${J.cal.weather ? ` · ${esc(J.cal.weather)}` : ""} · Rests: ${J.gestaltRules && J.gestaltRules.gritty ? "short 4 h, long 24 h (gritty)" : "short 1 h, long 8 h"}</p>` : ""}
    <h4 class="j-h">Quests</h4>${open.length ? `<ul class="j-list">${open.map(quest).join("")}</ul>` : `<p class="muted">No open quests.</p>`}
    ${done.length ? `<details class="j-done"><summary>Finished (${done.length})</summary><ul class="j-list">${done.map(quest).join("")}</ul></details>` : ""}
    ${handouts.length ? `<h4 class="j-h">Handouts</h4>${handouts.map(x => {
      const picture = journalPictureOK(x.picture) ? x.picture : npcUrlOk(x.url) ? x.url : "";
      return `<details class="lore-card j-handout" data-handout-id="${esc(x.id)}" ${openedHandouts.has(x.id) ? "open" : ""}><summary class="lore-head">${esc(x.title)}</summary>
        <div class="lore-body">${picture ? `<img class="journal-handout-picture" src="${esc(picture)}" alt="${esc(x.title)}" loading="lazy" referrerpolicy="no-referrer">` : ""}${mdHTML(String(x.notes || ""))}</div></details>`;
    }).join("")}` : ""}
    <h4 class="j-h">Sessions</h4>${(J.sessions || []).length ? J.sessions.map(x => `<details class="lore-card j-sess"><summary class="lore-head"><span class="lore-name">${esc(x.title || (x.num ? "Session " + x.num : "Session"))}</span>${x.date ? `<small class="muted">${esc(x.date)}</small>` : ""}</summary><div class="lore-body">${mdHTML(x.summary || "")}</div></details>`).join("") : `<p class="muted">No sessions written up yet.</p>`}
    ${(J.lore || []).length ? `<h4 class="j-h">Lore</h4>${J.lore.map(x => `<details class="lore-card"><summary class="lore-head">${x.imgUrl ? `<img class="lore-pic" src="${esc(x.imgUrl)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : ""}<span class="lore-name">${esc(x.name || "Untitled")}</span><small class="muted">${JTYPE[x.type] || "Other"}${(x.tags || []).length ? " · " + esc(x.tags.join(", ")) : ""}</small></summary>
      <div class="lore-body">${x.desc ? `<div class="lore-desc">${mdHTML(x.desc)}</div>` : ""}${(x.sections || []).map(z => `<div class="lore-sec"><h4>${esc(z.t)}</h4>${mdHTML(z.x)}</div>`).join("")}</div></details>`).join("")}` : ""}`;
}
/* players: the fight the DM put on their phones, as a bar under the header (names, whose turn, Bloodied/Down; no HP) */
function renderTurnBar() {
  const bar = $("#turnBar"); if (!bar) return;
  const T = !isDM() && S.shared.turns && S.shared.turns.data;
  /* a fight the DM left on "Show players" and never ended stops showing after 6 hours */
  const at = Date.parse(S.shared.turns?.updatedAt || ""), stale = Number.isFinite(at) && Date.now() - at > 6 * 3600e3;
  if (!T || stale || !(T.rows || []).length) { bar.hidden = true; bar.innerHTML = ""; return; }
  const mine = new Set(PCS.roster.filter(c => S.party.has(c.id)).map(c => String(c.name || "").toLowerCase()));
  const i = T.rows.findIndex(r => r.cur), cur = T.rows[i], next = i >= 0 ? T.rows[(i + 1) % T.rows.length] : null;
  const you = cur && !cur.foe && mine.has(String(cur.name).toLowerCase());
  const chip = r => `<span class="tb-chip ${r.foe ? "foe" : "pc"} ${r.cur ? "cur" : ""} ${r.state === "Down" ? "down" : ""}">${r.cur ? "▶ " : ""}${esc(r.name)}${r.state ? ` · ${esc(r.state)}` : ""}</span>`;
  const wasOpen = !!bar.querySelector("details[open]");
  bar.hidden = false;
  bar.className = you ? "yours" : "";
  bar.innerHTML = `<details ${wasOpen ? "open" : ""}><summary>⚔ ${esc(T.name || "Fight")}${+T.round > 0 ? ` · Round ${+T.round}` : ""}${you ? ` · <b>Your turn!</b>` : cur ? ` · Now: <b>${esc(cur.name)}</b>${next && next !== cur ? ` · Next: ${esc(next.name)}` : ""}` : +T.round > 0 ? " · An unseen creature acts" : " · Rolling initiative…"}</summary>
    <div class="tb-list">${T.rows.map(chip).join("")}</div></details>`;
}
/* a player's roll, shared with the DM's activity feed when they've ticked "Share my rolls with the DM and the live table",
   or when it comes from the live table's dice button (o.share: a roll at the table is public); also over their token on the table */
function shareRoll(c, e, o) {
  const share = (o && o.share === true) || localStorage.getItem("dmforge.shareRolls") === "1";
  if (!Portal.cloud || isDM() || !share || !c || !S.party.has(c.id) || !e) return;
  const mode = e.mode === "adv" ? " (advantage)" : e.mode === "dis" ? " (disadvantage)" : "";
  const extra = e.crit ? " · critical hit!" : e.fumble ? " · natural 1" : e.nat20 ? " · natural 20" : "";
  const text = `${e.label}: ${e.total}${mode}${extra}`;
  /* the live table's bubble only once the roll is really posted (api() resolves with ok:false when the server refuses) */
  api(campPath("rolls"), { method: "POST", body: { characterId: c.id, text } })
    .then(r => { if (r && r.ok && typeof liveRollOut === "function") liveRollOut(c.id, text); }).catch(() => { });
}

/* ------------------------------------------------------------ chat (DM <-> each player, and the players' party chat) */
// S.chat.msgs is the API's list, newest first: { id, thread, fromName, body, at, mine, read }. A player's threads are
// "dm" and "party"; the DM's are player ids (the server never sends the DM party messages).

function chatOnScreen() {
  if (!S.chat.open) return null;
  if (isDM()) return location.hash === "#party" ? S.chat.open : null;
  return location.hash === "#whispers" ? S.chat.open : null;
}
const chatUnread = thread => S.chat.msgs.filter(w => w.thread === thread && !w.mine && !w.read).length;

async function loadChat() {
  if (!Portal.cloud || !S.camp || S.chat.stopped) return true;
  if (document.hidden) return false;
  const camp = S.camp.id;
  const r = await api(campPath("whispers"));
  if (!S.camp || S.camp.id !== camp) return true;
  if (r.status === 403) { stopChat(); return true; } // removed from the campaign: stop asking, quietly
  if (!r.ok || !Array.isArray(r.data)) return false;
  S.chat.msgs = r.data;
  const open = chatOnScreen();
  if (open) chatRead(open);
  showUnread();
  redrawChat();
  return true;
}
function redrawChat() {
  if (isDM()) { if (location.hash === "#party") renderPartyChat(); }
  else if (location.hash === "#whispers") renderWhispers();
}

// Chat is fetched when the change counter says so (pulseTick), and once when a conversation is opened.
function stopChat() { S.chat.stopped = true; }
const chatKick = () => { if (Portal.cloud && S.camp && !S.chat.stopped) loadChat(); };

function chatRead(thread) {
  let any = false;
  S.chat.msgs.forEach(w => { if (w.thread === thread && !w.mine && !w.read) { w.read = true; any = true; } });
  if (!any) return;
  showUnread();
  api(campPath("whispers/read"), { method: "POST", body: { thread } }).catch(() => { });
}

function chatListHTML(msgs, { names }) {
  if (!msgs.length) return `<li class="chat-empty muted">No messages yet.</li>`;
  return msgs.slice().sort((a, b) => a.id - b.id).map(w => `<li class="${w.mine ? "mine" : "theirs"}">`
    + (names && !w.mine ? `<b class="chat-who">${esc(w.fromName)}</b>` : "") + `<span class="chat-body">${esc(w.body)}</span>`
    + `<time title="${esc(new Date(w.at).toLocaleString())}">${esc(clock(w.at))}</time></li>`).join("");
}
function chatComposerHTML(thread) {
  return `<form class="chat-form" data-chat-to="${esc(thread)}">
    <textarea rows="2" maxlength="2000" aria-label="Message" placeholder="Write a message…" title="Enter sends. Shift+Enter starts a new line."></textarea>
    <button class="btn primary" type="submit">Send</button></form>`;
}
// Redraws only the message list (never the typing box), and only when a message came or went. Stays at the
// bottom if the reader was already there; jumps to the bottom when the conversation changes or you sent one.
function drawChatList(host, thread, names) {
  const list = host.querySelector(".chat-list"); if (!list) return;
  const msgs = S.chat.msgs.filter(w => w.thread === thread);
  const sig = thread + ":" + msgs.map(w => w.id).join(",");
  if (list.dataset.sig === sig && !S.chat.stick) return;
  const fresh = list.dataset.thread !== thread;
  const near = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
  list.innerHTML = chatListHTML(msgs, { names });
  list.dataset.sig = sig; list.dataset.thread = thread;
  if (fresh || near || S.chat.stick) list.scrollTop = list.scrollHeight;
  S.chat.stick = false;
}
function chatBadges(host) {
  host.querySelectorAll("[data-chat-open]").forEach(b => {
    const on = b.dataset.chatOpen === S.chat.open, n = chatUnread(b.dataset.chatOpen), s = b.querySelector(".chat-n");
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    if (s) { s.textContent = n || ""; s.hidden = !n; }
  });
}
// Switching conversations keeps each one's half-typed message.
function chatSwitch(thread) {
  const ta = document.querySelector(".chat-form textarea");
  if (ta && S.chat.open) S.chat.drafts[S.chat.open] = ta.value;
  S.chat.open = thread;
  if (ta) ta.value = S.chat.drafts[thread] || "";
  redrawChat();
  chatKick();
  const t2 = document.querySelector(".chat-form textarea"); if (t2) t2.focus({ preventScroll: true });
}

document.addEventListener("click", e => {
  const b = e.target.closest("[data-chat-open]"); if (!b) return;
  chatSwitch(b.dataset.chatOpen);
});
document.addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.shiftKey || e.isComposing || !e.target.matches || !e.target.matches(".chat-form textarea")) return;
  e.preventDefault();
  e.target.form.requestSubmit();
});
document.addEventListener("submit", async e => {
  const f = e.target.closest && e.target.closest(".chat-form"); if (!f) return;
  e.preventDefault();
  if (f.dataset.busy) return; // a second Enter while the first is on its way
  const ta = f.querySelector("textarea"), body = ta.value.trim(), to = f.dataset.chatTo;
  if (!body || !to) return;
  const btn = f.querySelector("button"); f.dataset.busy = "1"; btn.disabled = true;
  const r = await api(campPath("whispers"), { method: "POST", body: { to, body } });
  delete f.dataset.busy; btn.disabled = false;
  if (!r.ok) { toast(r.data.error || "Couldn't send"); return; }
  if (f.dataset.chatTo === to && ta.value.trim() === body) ta.value = "";
  S.chat.drafts[to] = "";
  S.chat.stick = true;
  await loadChat();
});

/* ------------------------------------------------------------ player: the Chat tab and the DM-message banner */
// A new message from the DM sits in a banner across the top of the screen until the player presses Reply or
// Got it, so it can't slip by unnoticed. Party messages only add to the counts.
function showUnread() {
  const total = S.chat.msgs.filter(w => !w.mine && !w.read).length;
  document.title = (total ? `(${total}) ` : "") + document.title.replace(/^\(\d+\) /, "");
  const pn = $("#partyN");
  if (isDM()) {
    if (pn) { pn.textContent = total || ""; pn.hidden = !total; }
    const pc = $("#partyChat"); if (pc) chatBadges(pc);
    return;
  }
  const badge = $("#whisperN");
  if (badge) { badge.textContent = total || ""; badge.hidden = !total; }
  const host = $("#whispersMain"); if (host) chatBadges(host);
  const unread = S.chat.msgs.filter(w => w.thread === "dm" && !w.mine && !w.read);
  let bar = $("#whisperAlert");
  if (!unread.length) { if (bar) bar.remove(); return; }
  const w = unread[0]; // newest first
  if (bar && bar.dataset.id === String(w.id) && bar.dataset.n === String(unread.length)) return;
  const isNew = !bar || bar.dataset.id !== String(w.id);
  if (!bar) {
    bar = document.createElement("div"); bar.id = "whisperAlert"; bar.setAttribute("role", "alertdialog");
    bar.setAttribute("aria-labelledby", "waTitle"); bar.setAttribute("aria-describedby", "waBody");
    document.body.appendChild(bar);
  }
  bar.dataset.id = w.id; bar.dataset.n = unread.length;
  bar.innerHTML = `<div class="wa-box">
    <div class="wa-head"><h3 id="waTitle">📜 A message from your DM</h3><small class="muted">${esc(ago(w.at))}</small></div>
    <p id="waBody">${esc(w.body)}</p>
    <div class="row wa-actions">${unread.length > 1 ? `<small class="muted">+${unread.length - 1} more unread</small>` : "<span></span>"}
      <button class="btn sm" type="button" data-wa="ok">Got it</button>
      <button class="btn primary sm" type="button" data-wa="reply">Reply</button></div></div>`;
  if (isNew) { bar.classList.remove("ping"); void bar.offsetWidth; bar.classList.add("ping"); }
  bar.querySelector("[data-wa=reply]").focus({ preventScroll: true });
}

document.addEventListener("click", e => {
  const b = e.target.closest("[data-wa]"); if (!b) return;
  if (b.dataset.wa === "reply") {
    S.chat.open = "dm";
    if (location.hash === "#whispers") { renderWhispers(); chatKick(); } else location.hash = "#whispers"; // opening it marks it read
  } else chatRead("dm");
});

function renderWhispers() {
  const host = $("#whispersMain"); if (!host || isDM()) return;
  if (S.chat.open !== "dm" && S.chat.open !== "party") S.chat.open = "dm";
  const t = S.chat.open;
  if (!host.querySelector(".chat-box")) {
    host.innerHTML = `<div class="chat-tabs">${[["dm", "DM"], ["party", "Party"]].map(([k, l]) =>
      `<button class="btn sm" type="button" data-chat-open="${k}">${l}<span class="chat-n" hidden></span></button>`).join("")}</div>
      <p class="muted chat-note"></p>
      <div class="chat-box"><ul class="chat-list" aria-live="polite"></ul>${chatComposerHTML(t)}</div>`;
  }
  chatRead(t);
  chatBadges(host);
  host.querySelector(".chat-note").textContent = t === "party"
    ? "Only the players see the party chat. Your DM can't." : "Only you and your DM see this conversation.";
  host.querySelector(".chat-form").dataset.chatTo = t;
  drawChatList(host, t, t === "party");
}

/* ------------------------------------------------------------ boot */
(async function boot() {
  if (window.ruDemoActive === true) {
    document.documentElement.classList.remove("gate-home");
    unhide();
    return;
  }
  S.homeGuest = localStorage.getItem(OFFLINE_KEY) !== "1";
  applyMode(null);
  let cb = null;
  try { cb = await handleAuthCallback(); } catch (e) { showSignIn("in", authMsg(e)); return; }
  if (cb && cb.type === "recovery") { showNewPassword(); return; }
  if (cb && cb.type === "confirmation") toast("Email confirmed. Welcome!");
  let user = null;
  try { user = await getUser(); } catch { user = null; }
  if (user) {
    S.homeGuest = false;
    // Signed in: show the portal from last visit straight away, then fetch the campaign.
    let last = null;
    try { last = JSON.parse(localStorage.getItem(LAST_KEY + user.id) || "null"); } catch { last = null; }
    if (last && last.id === localStorage.getItem(CAMP_KEY)) {
      S.user = user; S.camp = last;
      S.localRoster = PCS.roster.slice(); PCS.roster = []; RC.id = null; // this browser's own characters stay out of the shared list
      applyMode(last); renderRoster(); setBadgeText("Loading characters…"); acctButton();
    }
    unhide();
    await enter();
    return;
  }
  if (typeof Cloud !== "undefined") Cloud.release(false); // not signed in: this browser's own Tracker, not an account's copy
  if (localStorage.getItem(OFFLINE_KEY) === "1") { unhide(); acctButton(); return; }
  S.homeGuest = true;
  applyMode(null); acctButton(); unhide();
  // A bookmark can still prompt for sign-in and resume its destination. The
  // plain address shows Home first, without obscuring it behind a login modal.
  const needsSignIn = () => S.homeGuest && ALL_VIEWS.concat("party","dm-settings","whispers").some(v => v !== "home" && location.hash === "#" + v);
  if (needsSignIn()) showSignIn();
  addEventListener("hashchange", () => {
    if (needsSignIn() && !$("#gate.open")) showSignIn();
    if (S.homeGuest && (!location.hash || location.hash === "#home") && $("#gate.open [data-g=home]")) dismissSignIn();
  });
})().catch(err => { console.error(err); unhide(); toast("Couldn't start sign-in. Using this browser only."); acctButton(); });

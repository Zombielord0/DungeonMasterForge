/* The public welcome screen does not need the entire rules engine. Keep the
   synchronous catalogs together once the workspace starts; never let an
   editor or character sheet run with a partially loaded ruleset. */
(() => {
  "use strict";
  const root = document.documentElement;
  const home = document.querySelector("#view-home");
  const sources = [...document.querySelector("#forge-workspace-scripts").content.querySelectorAll("script[src]")];
  const status = document.querySelector("#forgeWorkspaceStatus");
  const message = status.querySelector("[role=status]");
  const loaded = new Set();
  const onHome = () => !location.hash || location.hash === "#home";
  let startTask, pending, checksGuest = false;
  const load = (source) => {
    const src = source.getAttribute("src");
    if (loaded.has(src)) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      if (source.type) script.type = source.type;
      script.src = src;
      script.onload = () => { loaded.add(src); resolve(); };
      script.onerror = () => { script.remove(); reject(new Error("Workspace resource unavailable")); };
      document.head.append(script);
    });
  };

  const portalReady = () => new Promise(resolve => {
    const ready = () => !!document.querySelector("#ruHomeSignIn").onclick;
    if (ready()) { resolve(true); return; }
    let timer;
    const stop = (ok) => { observer.disconnect(); clearTimeout(timer); resolve(ok); };
    const observer = new MutationObserver(() => { if (ready()) stop(true); });
    observer.observe(document.body, { subtree:true, childList:true, characterData:true });
    timer = setTimeout(() => stop(ready()), 8000);
  });

  function capture(e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const button = e.target.closest("#view-home button, header button, a[href^='#']");
    if (!button || button.matches("[disabled], [hidden], a[href='#home']")) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    pending = button;
    start();
  }
  function start() {
    if (startTask) return startTask;
    status.hidden = false;
    message.textContent = "Opening the tools…";
    status.querySelector("button").hidden = true;
    startTask = Promise.all(sources.slice(0, -2).map(load))
      .then(() => load(sources.at(-2)))
      .then(() => load(sources.at(-1)))
      .then(async () => {
        if (checksGuest && !await portalReady()) throw new Error("Sign-in workspace unavailable");
        status.hidden = true;
        root.classList.remove("landing-only");
        document.removeEventListener("click", capture, true);
        removeEventListener("hashchange", openHash);
        const target = pending;
        pending = null;
        if (target?.isConnected && !target.hidden) target.click();
      }).catch(() => {
        root.classList.remove("gate-wait");
        home.classList.add("active");
        message.textContent = "The workspace couldn’t finish loading. Reconnect and try again.";
        status.querySelector("button").hidden = false;
        startTask = null;
      });
    return startTask;
  }
  function openHash() { if (!onHome()) start(); }
  status.querySelector("button").addEventListener("click", start);

  // Callback URLs, returning users and local/offline workspaces keep the
  // normal full startup. A timed-out probe falls back to that same path.
  let fresh = false;
  try { fresh = onHome() && !location.search && !Object.keys(localStorage).some(key=>key.startsWith("dmforge.")) && location.protocol !== "file:"; } catch {}
  if (!fresh) { start(); return; }
  document.addEventListener("click", capture, true);
  addEventListener("hashchange", openHash);
  const guestProbe = new AbortController();
  const guestTimeout = setTimeout(() => guestProbe.abort(), 2500);
  fetch("/api/me", { cache:"no-store", credentials:"same-origin", signal:guestProbe.signal })
    .then(response => {
      if (response.status !== 401 || response.headers.get("X-RU-Welcome") !== "guest" || startTask || !onHome()) return start();
      checksGuest = true;
      root.classList.add("on-home", "landing-only");
      home.classList.add("active");
      root.classList.remove("gate-wait");
      document.querySelector("#ruHomeAccess").hidden = false;
    }).catch(() => start()).finally(() => clearTimeout(guestTimeout));
})();

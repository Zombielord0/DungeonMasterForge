/* The sample is disposable and never reads account or campaign storage.
   Netlify's production hostname does not opt in, even with the query string. */
function ruDemoAllowed() {
  return /^(?:localhost|127\.0\.0\.1|\[::1\]|deploy-preview-\d+--realmsunbound-rpg\.netlify\.app)$/.test(location.hostname);
}
window.ruDemoActive = ruDemoAllowed() && new URLSearchParams(location.search).get("demo") === "1";
if (window.ruDemoActive) {
  const demoMemory = () => {
    const data = new Map();
    return Object.freeze({
      get length() { return data.size; },
      key(i) { return [...data.keys()][i] ?? null; },
      getItem(k) { return data.get(String(k)) ?? null; },
      setItem(k, v) { data.set(String(k), String(v)); },
      removeItem(k) { data.delete(String(k)); },
      clear() { data.clear(); },
    });
  };
  const stop = () => {
    document.body.replaceChildren(Object.assign(document.createElement("p"), {
      textContent: "Couldn't isolate the demo in this browser. Close this tab and return to the regular app.",
    }));
    throw new Error("Could not isolate demo storage");
  };
  try {
    for (const key of ["localStorage", "sessionStorage"]) Object.defineProperty(window, key, { value:demoMemory() });
    // The demo uses generated maps and built-in pictures. Do not fall back to
    // the site's real IndexedDB image stores for any uploaded file.
    Object.defineProperty(window, "indexedDB", { value: Object.freeze({
      open() { throw new DOMException("File storage is unavailable in the disposable demo", "NotSupportedError"); },
    }) });
    const OriginalChannel = window.BroadcastChannel;
    if (OriginalChannel) {
      const scope = "ru-demo:" + crypto.randomUUID() + ":";
      window.BroadcastChannel = class extends OriginalChannel { constructor(name) { super(scope + name); } };
    }
    localStorage.setItem("dmforge.offline", "1");
  } catch { stop(); }
}

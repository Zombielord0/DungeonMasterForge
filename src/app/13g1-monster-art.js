/* Personal Compendium art, separate from monster, campaign, and shared save data. */
const COMPENDIUM_ART_DB = "dmforge.compendiumArt";
const COMPENDIUM_ART_STORE = "monsterArt";
function compendiumArtScope() {
  const scope = window.Portal?.characterScope?.();
  const account = typeof scope === "string" && /^(?:private|campaign):([^:]+)/.exec(scope);
  if (account) return "account:" + account[1];
  if (window.Portal?.signedIn?.()) return null;
  return "device";
}
function compendiumArtIO(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(COMPENDIUM_ART_DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(COMPENDIUM_ART_STORE);
    open.onerror = () => reject(open.error);
    open.onblocked = () => reject(new Error("Picture storage is busy"));
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction(COMPENDIUM_ART_STORE, mode), req = action(tx.objectStore(COMPENDIUM_ART_STORE));
        tx.oncomplete = () => { db.close(); resolve(req.result); };
        tx.onabort = () => { db.close(); reject(tx.error || new Error("Picture not saved")); };
      } catch (error) { db.close(); reject(error); }
    };
  });
}
const compendiumArtValid = data => typeof data === "string" && data.length <= 190000
  && /^data:image\/(?:webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(data);
async function compendiumArtEncode(file) {
  const invalid = "Choose a PNG, JPG, or WebP image under 12 MB.";
  if (!file.size || file.size > 12 * 1024 * 1024) throw new Error(invalid);
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const prefix = (offset, sig) => sig.every((v, i) => bytes[offset + i] === v);
  const type = prefix(0, [137, 80, 78, 71, 13, 10, 26, 10]) ? "image/png"
    : prefix(0, [255, 216, 255]) ? "image/jpeg"
    : prefix(0, [82, 73, 70, 70]) && prefix(8, [87, 69, 66, 80]) ? "image/webp" : "";
  if (!type || (file.type && file.type !== type)) throw new Error(invalid);
  const url = URL.createObjectURL(file.slice(0, file.size, type)), img = new Image();
  try {
    img.src = url;
    try { await img.decode(); } catch { throw new Error("Couldn't read that image. Try another file."); }
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h || w * h > 40000000) throw new Error("Choose an image under 40 megapixels.");
    const cv = document.createElement("canvas"), ctx = cv.getContext("2d");
    for (const limit of [768, 512, 384, 256]) {
      const scale = Math.min(1, limit / Math.max(w, h));
      cv.width = Math.max(1, Math.round(w * scale)); cv.height = Math.max(1, Math.round(h * scale));
      ctx.fillStyle = "#21170f"; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      for (const format of ["image/webp", "image/jpeg"]) {
        const data = cv.toDataURL(format, .83);
        if (compendiumArtValid(data)) return data;
      }
    }
    throw new Error("Couldn't resize that picture. Try a smaller file.");
  } finally { URL.revokeObjectURL(url); }
}
function showCompendiumMonster(title, html, trigger, identity, options) {
  const dialog = characterReference(title, html, trigger, undefined, options);
  const scope = compendiumArtScope();
  if (!scope || !identity) return dialog;
  const owner = AccountArt.scope(), key = JSON.stringify([scope, identity]), section = document.createElement("section");
  section.className = "compendium-monster-art";
  section.setAttribute("aria-label", "Personal monster artwork");
  section.innerHTML = '<img alt="" hidden><div class="row"><button class="btn sm" type="button" disabled>Add image</button><button class="btn sm" type="button" hidden>Remove image</button><button class="btn sm" type="button" hidden>Sync browser image</button><span class="muted" data-art-location>Saved in this browser only</span></div><p class="hint" role="status"></p><input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Choose monster image" hidden>';
  const [add, remove, migrate] = $$("button", section), img = $("img", section), input = $("input", section), status = $("[role=status]", section);
  img.alt = "Custom artwork for " + title;
  $(".character-reference-body", dialog).prepend(section);
  const current = () => section.isConnected && dialog.open && compendiumArtScope() === scope;
  const forget = () => { img.removeAttribute("src"); img.hidden = true; };
  function draw(value) {
    if (!current()) return;
    if (compendiumArtValid(value)) { img.src = value; img.hidden = false; }
    else forget();
    add.textContent = img.hidden ? "Add image" : "Replace image";
    remove.hidden = img.hidden;
  }
  const locationLabel = $("[data-art-location]", section);
  let busy = false, cloud = null, local = null;
  function show() {
    const image = cloud?.version > 0 ? cloud.image : local;
    draw(image);
    migrate.hidden = !(owner && cloud?.version === 0 && compendiumArtValid(local));
    locationLabel.textContent = cloud?.image ? "Synced to your account" :
      image ? "Saved in this browser only" : owner ? "Private account artwork" : "Saved in this browser only";
  }
  async function edit(action, message) {
    if (busy || !current()) return;
    busy = add.disabled = remove.disabled = migrate.disabled = true;
    status.textContent = message;
    try { await action(); }
    catch (error) { if (current()) status.textContent = error.message || "Couldn't save that image."; }
    finally { busy = add.disabled = remove.disabled = migrate.disabled = false; }
  }
  add.onclick = () => { if (current()) input.click(); };
  input.onchange = () => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    edit(async () => {
      const data = await compendiumArtEncode(file);
      if (!current()) return;
      // Keep a local copy first so even a failed upload does not lose the image.
      await compendiumArtIO("readwrite", store => store.put(data, key));
      local = data;
      if (owner) {
        try {
          if (!cloud) cloud = await AccountArt.get("monster",identity,owner);
          cloud = await AccountArt.put("monster",identity,data,cloud.version,owner);
        } catch (e) {
          if (!cloud?.image) draw(local);
          locationLabel.textContent = "New image saved in this browser only";
          migrate.hidden = e.status === 501;
          if (e.status === 501) { status.textContent = "Image saved in this browser."; return; }
          throw e;
        }
      }
      if (!current()) return;
      show();
      status.textContent = owner ? "Image synced." : "Image saved.";
    }, "Resizing image…");
  };
  migrate.onclick = () => edit(async () => {
    if (!owner || !compendiumArtValid(local)) return;
    const latest = await AccountArt.get("monster",identity,owner);
    if (latest.version > 0) { cloud = latest; show(); throw Error("The account already has an image change. Choose Replace image to make another change."); }
    cloud = await AccountArt.put("monster",identity,local,0,owner);
    show(); status.textContent = "Image synced.";
  }, "Syncing image…");
  remove.onclick = () => edit(async () => {
    if (owner) {
      try {
        if (!cloud) cloud = await AccountArt.get("monster",identity,owner);
        cloud = await AccountArt.remove("monster",identity,cloud.version,owner);
      } catch (e) { if (e.status !== 501) throw e; }
    }
    await compendiumArtIO("readwrite", store => store.delete(key));
    local = null;
    if (!current()) return;
    show();
    status.textContent = "Image removed.";
    add.focus({ preventScroll: true });
  }, "Removing image…");
  (async () => {
    try {
      local = await compendiumArtIO("readonly", store => store.get(key));
      if (owner) cloud = await AccountArt.get("monster",identity,owner);
    } catch { if (current()) status.textContent = "Couldn't load all image storage. Try reopening this entry."; }
    if (!current()) return;
    show();
    add.disabled = false;
  })();
  return dialog;
}

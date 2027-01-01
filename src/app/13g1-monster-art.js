/* Personal Compendium art, separate from monster, campaign, and shared save data. */
const COMPENDIUM_ART_DB = "dmforge.compendiumArt";
const COMPENDIUM_ART_STORE = "monsterArt";
function compendiumArtScope() {
  const scope = window.Portal?.characterScope?.();
  const account = typeof scope === "string" && /^(?:private|campaign):([^:]+)/.exec(scope);
  const owner=AccountArt.scope();
  if (owner || account) return "account:" + (owner || account[1]);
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
  /* printed monsters get the site's painted picture until the DM adds their own; the DM's own monsters never do */
  return mountEntityArt(dialog, title, identity, "monster", identity?.[0] === "printing" ? title : null);
}
/* The site's painted monster pictures (2026-12-20): small 768 px copies in the site-wide store "monster-artwork-v2"
   (originals in "monster-artwork-v1"; owner, 2026-12-21), read through
   /monster-art/v1/ (netlify/lib/monster-art.mjs). One small index per visit says which names have a picture,
   so a monster without one costs no request. Matched by name, as the store keys them. */
/* The painted item pictures (2027-01-01) work the same way from their own stores, through /item-art/v1/
   (netlify/lib/item-art.mjs): one index per visit, asked for only when an item's picture box first opens. */
const SITE_ART = { monster: "/monster-art/v1/", item: "/item-art/v1/" };
const siteArtIndex = { monster: null, item: null };
const siteMonsterArtName = name => String(name ?? "").normalize("NFKC").replace(/[\u2018\u2019\u02bc`]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
async function siteArtUrl(kind, name) {
  const key = siteMonsterArtName(name), base = Object.hasOwn(SITE_ART, kind) ? SITE_ART[kind] : null;
  if (!key || !base) return null;
  siteArtIndex[kind] ??= fetch(base + "index", { credentials: "omit" })
    .then(r => r.ok ? r.json() : null)
    .then(j => { if (!j || !j.names || typeof j.names !== "object") throw Error("no picture list"); return j.names; })
    .catch(() => { setTimeout(() => { siteArtIndex[kind] = null; }, 60000); return {}; }); /* ask again in a minute, not once per entry */
  const names = await siteArtIndex[kind], slug = Object.hasOwn(names, key) ? names[key] : null;
  return typeof slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*-[0-9a-f]{12}$/.test(slug) ? base + "art/" + slug : null;
}
const siteMonsterArtUrl = name => siteArtUrl("monster", name);
const siteItemArtUrl = name => siteArtUrl("item", name);
/* the name an item's painted picture is looked up by: printed items only, never a DM's own custom item */
const itemSiteArtName = (identity, name) => identity?.[0] === "printing" ? name : null;
function entityArtKey(scope, identity, kind) {
  return JSON.stringify([scope, kind === "monster" ? identity : [kind,identity]]);
}
function itemArtIdentity(ed, item) {
  const name=String(item.n || item.name || "").trim().toLowerCase();
  if(item.kind==="custom" && item.id) return ["custom",item.id];
  return name ? ["printing",ed,item.src || "",name] : null;
}
async function itemArtForCard(ed, item) {
  const identity=itemArtIdentity(ed,item),scope=compendiumArtScope(),owner=AccountArt.scope();
  if(!identity || !scope)return null;
  if(owner)try {
    const result=await AccountArt.get("item",JSON.stringify(identity),owner);
    if(result.version>0)return compendiumArtValid(result.image)?result.image:null;
  }catch{if(AccountArt.scope()!==owner)return null;}
  const local=await compendiumArtIO("readonly",store=>store.get(entityArtKey(scope,identity,"item"))).catch(()=>null);
  return compendiumArtValid(local) && compendiumArtScope()===scope ? local : null;
}
/* a monster's own Compendium picture, for its map tokens (2026-12-18): the account's copy when signed in, else this browser's, as the reader shows it */
async function monsterArtFor(identity) {
  const scope=compendiumArtScope(),owner=AccountArt.scope();
  if(!identity || !scope)return null;
  if(owner)try {
    const result=await AccountArt.get("monster",identity,owner);
    if(result.version>0)return compendiumArtValid(result.image)?result.image:null;
  }catch{if(AccountArt.scope()!==owner)return null;}
  const local=await compendiumArtIO("readonly",store=>store.get(entityArtKey(scope,identity,"monster"))).catch(()=>null);
  return compendiumArtValid(local) && compendiumArtScope()===scope ? local : null;
}
function mountEntityArt(dialog, title, identity, kind, siteName = null) {
  const scope = compendiumArtScope();
  if (!scope || !identity) return dialog;
  const owner = AccountArt.scope(), key = entityArtKey(scope, identity, kind), section = document.createElement("section");
  section.className = "compendium-monster-art";
  section.dataset.artKind = kind;
  section.setAttribute("aria-label", kind === "monster" ? "Personal monster artwork" : "Item artwork");
  section.innerHTML = '<img alt="" hidden loading="lazy" decoding="async"><div class="row"><button class="btn sm" type="button" disabled>Add image</button><button class="btn sm" type="button" hidden>Remove image</button><button class="btn sm" type="button" hidden>Sync browser image</button><span class="muted" data-art-location role="status"></span></div><p class="hint" role="status"></p><input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Choose monster image" hidden>';
  const cloudKey = kind === "monster" ? identity : JSON.stringify(identity);
  const [add, remove, migrate] = $$("button", section), img = $("img", section), input = $("input", section), status = $("p[role=status]", section);
  if (kind !== "monster") input.setAttribute("aria-label", "Choose item image");
  img.alt = "Custom artwork for " + title;
  /* dialog: the Compendium's reader window, or a Monster Manual row's open detail (2026-12-20) */
  const inWindow = dialog.matches("dialog");
  (inWindow ? $(".character-reference-body", dialog) : dialog).prepend(section);
  const current = () => section.isConnected && (!inWindow || dialog.open) && compendiumArtScope() === scope;
  const forget = () => { img.removeAttribute("src"); img.hidden = true; delete section.dataset.artSource; };
  function draw(value) {
    if (!current()) return;
    if (compendiumArtValid(value)) { img.src = value; img.hidden = false; section.dataset.artSource = "own"; }
    else if (siteArt) { if (img.getAttribute("src") !== siteArt) img.src = siteArt; img.hidden = false; section.dataset.artSource = "site"; }
    else forget();
    const own = section.dataset.artSource === "own";
    add.textContent = img.hidden ? "Add image" : own ? "Replace image" : "Use my own image";
    remove.hidden = !own;
  }
  const locationLabel = $("[data-art-location]", section);
  let busy = false, cloud = null, local = null, siteArt = null;
  img.addEventListener("error", () => {
    if (section.dataset.artSource !== "site") return;
    siteArt = null; show(); /* the painted picture didn't load: back to Add image */
  });
  function show() {
    const image = cloud?.version > 0 ? cloud.image : local;
    draw(image);
    migrate.hidden = !(owner && cloud?.version === 0 && compendiumArtValid(local));
    locationLabel.textContent = img.hidden ? "" : section.dataset.artSource === "site" ? ART_LOCATION.site
      : cloud?.version > 0 ? ART_LOCATION.account : ART_LOCATION.browser;
  }
  async function edit(action, message) {
    if (busy || !current()) return;
    busy = add.disabled = remove.disabled = migrate.disabled = true;
    status.textContent = message;
    try { await action(); }
    catch (error) { if (current()) status.textContent = error.message || "Couldn't save that image."; }
    finally { busy = add.disabled = remove.disabled = migrate.disabled = false; if (kind === "monster") { if (typeof tokArtChanged === "function") tokArtChanged(); bsPicsRefresh(); } }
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
          if (!cloud) cloud = await AccountArt.get(kind,cloudKey,owner);
          cloud = await AccountArt.put(kind,cloudKey,data,cloud.version,owner);
        } catch (e) {
          if (!current()) return;
          // Do not claim the existing account image was replaced. Keep the
          // current browser copy and only label it as such if it is displayed.
          if (!compendiumArtValid(cloud?.image)) {
            draw(local);
            locationLabel.textContent = ART_LOCATION.browser;
          }
          migrate.hidden = !(cloud?.version === 0 && e.status !== 501);
          status.textContent = e.status === 501
            ? "Image saved in this browser. Account artwork sync is unavailable here."
            : "New image kept in this browser only. It could not be synced. " + e.message;
          return;
        }
      }
      if (!current()) return;
      show();
      status.textContent = owner ? "Image synced." : "Image saved.";
    }, "Resizing image…");
  };
  migrate.onclick = () => edit(async () => {
    if (!owner || !compendiumArtValid(local)) return;
    const latest = await AccountArt.get(kind,cloudKey,owner);
    if (latest.version > 0) { cloud = latest; show(); throw Error("The account already has an image change. Choose Replace image to make another change."); }
    cloud = await AccountArt.put(kind,cloudKey,local,0,owner);
    show(); status.textContent = "Image synced.";
  }, "Syncing image…");
  remove.onclick = () => edit(async () => {
    if (owner) {
      try {
        if (!cloud) cloud = await AccountArt.get(kind,cloudKey,owner);
        cloud = await AccountArt.remove(kind,cloudKey,cloud.version,owner);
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
    const site = siteName ? siteArtUrl(kind === "item" ? "item" : "monster", siteName).catch(() => null) : null;
    try {
      local = await compendiumArtIO("readonly", store => store.get(key));
      if (owner) cloud = await AccountArt.get(kind,cloudKey,owner);
    } catch (e) {
      if (current()) status.textContent = e.status === 501 ? "Account artwork sync is unavailable here."
        : "Couldn't load all image storage. Try reopening this entry.";
    }
    siteArt = site ? await site : null;
    if (!current()) return;
    show();
    add.disabled = false;
  })();
  return dialog;
}

/* a small picture of an item on the sheet's inventory row, when the player added art to it in the Items tab (items QA 2026-12-20) */
function invArtFill(main, c) {
  $$("[data-invart]", main).forEach(async img => {
    const i = (c.inv || []).find(x => x.id === img.dataset.invart); if (!i) return;
    try {
      const ref = inventoryCatalogItem(i, edOf(c)), src = await itemArtForCard(edOf(c), ref ? { ...ref } : { n: i.n });
      if (src && img.isConnected) { img.src = src; img.hidden = false; }
    } catch { /* no art is fine */ }
  });
}

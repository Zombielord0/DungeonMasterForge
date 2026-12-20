/* Owner-only image slots. Local entries are copied only after an explicit action
   and a missing-version check; a remote deletion is not an empty library. */
const ART_LOCATION = Object.freeze({ browser:"Saved in this browser only", account:"Synced to your account", site:"Realms Unbound artwork. Your own image replaces it." });
const AccountArt = (() => {
  const scope = () => window.Portal?.artworkOwner?.() ?? null;
  async function request(kind, id, method, body, owner) {
    if (!owner || scope() !== owner) throw Error("Reopen this image in the current account.");
    const r = await Portal.api("me/art/" + kind + "/" + encodeURIComponent(id), {method,body});
    if (scope() !== owner) throw Error("Account changed before the image finished syncing.");
    if (!r.ok) throw Object.assign(Error(r.data.error || "Couldn't sync the image."), {status:r.status});
    return r.data;
  }
  return {
    scope,
    get:(kind,id,owner=scope()) => request(kind,id,"GET",undefined,owner),
    put:(kind,id,image,version,owner=scope()) => request(kind,id,"PUT",{image,version},owner),
    remove:(kind,id,version,owner=scope()) => request(kind,id,"DELETE",{version},owner),
  };
})();

/* Display-only illustrations. Never copy an asset URL into a saved character
   or NPC, and never choose a sex based on name, species or pronouns. */
function ruPortraitSlug(value) {
  return String(value ?? "").normalize("NFKD").replace(/\p{M}/gu, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function defaultPortraitKey(record) {
  if (!record || typeof record !== "object") return "";
  const sexRaw = ruPortraitSlug(String(record.sex ?? "").trim() || record.gender);
  const sex = ({ male:"male", m:"male", female:"female", f:"female" })[sexRaw];
  if (!sex) return "";
  const ed=record.ed==="2014"?"2014":"2024";
  const key=String(record.race ?? record.species ?? "").trim();
  const definition=PC_RACES[ed]?.[key] || PC_RACES[ed==="2024"?"2014":"2024"]?.[key];
  // A printing label can include a book or revision; the underlying species
  // key cannot. Prefer the canonical catalogue name for book-only entries.
  const species=ruPortraitSlug(definition?.catalogEntry?.name || definition?.name || key);
  const id=species+"-"+sex;
  return RU_DEFAULT_PORTRAITS.has(id) ? id : "";
}

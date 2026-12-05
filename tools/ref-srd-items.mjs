// Archive verification and narrow official-SRD corrections (2014 only).
import {srdTextFingerprint as fingerprint} from "./ref-srd-spells.mjs";
const GROUPS = {"Potions of Healing":["Potion of Healing","Potion of Greater Healing","Potion of Superior Healing","Potion of Supreme Healing"]};
const CORRECTIONS = {"Staff of Swarming Insects":{r:"Rare",rk:2},"Staff of the Python":{r:"Uncommon",rk:1}};
// Direct-resistance items independently checked against the official SRD 5.1 text.
const SRD_RESISTANCE_ITEMS = new Map([
 ["Boots of the Winterlands",212],["Brooch of Shielding",212],["Cloak of Arachnida",214],
 ["Frost Brand",223],["Ring of Warmth",238],["Staff of Fire",243],["Staff of Frost",243],
 ["Black Dragon Scale Mail",219],["Blue Dragon Scale Mail",219],["Brass Dragon Scale Mail",219],
 ["Bronze Dragon Scale Mail",219],["Copper Dragon Scale Mail",219],["Gold Dragon Scale Mail",219],
 ["Green Dragon Scale Mail",219],["Red Dragon Scale Mail",219],["Silver Dragon Scale Mail",219],
 ["White Dragon Scale Mail",219]
]);
const fail=m=>{throw new Error("Legacy SRD item: "+m)};
export function verifyLegacyItemArchive(items) {
 const a=items["2014"].mi.filter(x=>!x.src);
 const digest=fingerprint(a.map(x=>fingerprint(x.n+"|"+x.type+"|"+x.d)).sort().join("\n"));
 if(a.length!==341||digest!=="f5d0ded4")fail("canonical archive payload mismatch; review the source archive before changing this fingerprint");
 return {concreteItems:a.length,archiveVariantGroups:21,fingerprint:digest};
}
export function correctLegacyItemMetadata(items) {
 return {...items,"2014":{...items["2014"],mi:items["2014"].mi.map(p=>{
  if(p.src)return p;
  // Preserve explicit provenance only for rows independently verified against SRD 5.1.
  const sourcePage=SRD_RESISTANCE_ITEMS.get(p.n);
  const sourced=sourcePage?{...p,rulesSource:"SRD 5.1",rulesSourcePage:sourcePage}:p;
  if(!Object.hasOwn(CORRECTIONS,p.n))return sourced;
  const c=CORRECTIONS[p.n];
  return {...sourced,...c,type:p.type.replace(/^Staff, very rare\b/i,"Staff, "+c.r.toLowerCase())};
 })}};
}
export function verifyAndAnnotateLegacyItemLinks(rows,items) {
 const index=new Map(items["2014"].mi.filter(x=>!x.src).map(x=>[x.n,x]));
 return rows.map(r=>{
  if(!r.srd||r.kind!=="Item")return r;
  if((r.ed||"2014")!=="2014")fail("wrong edition: "+r.name);
  const p=index.get(r.srd);if(!p)fail("missing canonical target "+r.srd);
  const metadata=Object.fromEntries(r.details||[]),norm=x=>String(x||"").trim().toLowerCase();
  const group=r.src==="dmg-2014"?GROUPS[r.name]:null;
  if(group) {
   if(norm(metadata.Rarity)!=="varies"||!group.every(n=>index.has(n)))fail("missing potion variant");
   return {...r,srdVariants:group,srdItemArchiveVerified:true,srdItemSourceEquivalence:"not_certified"};
  }
  if(norm(metadata.Rarity)!==norm(p.r))fail("rarity disagreement: "+r.name);
  const att=metadata.Attunement;
  if(att!==undefined&&!(norm(p.att).includes(norm(att))||(norm(att)==="yes"&&p.att)))fail("attunement disagreement: "+r.name);
  return {...r,srdItemArchiveVerified:true,srdItemSourceEquivalence:"not_certified"};
 });
}

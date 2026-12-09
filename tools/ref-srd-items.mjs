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
// Passive wearer effects (advantage on saves against spells, a skill or initiative; one resistance) whose
// SRD 5.1 text was checked against the official PDF (2026-12-08 magic item QA-2). The archive text is the
// fingerprinted SRD 5.1 payload above. Pages are left out until checked against the same printing as the list above.
const SRD_PASSIVE_ITEMS = new Map([
 ["Cloak of the Bat",null],["Holy Avenger",null],["Mantle of Spell Resistance",null],["Robe of the Archmagi",null],
 ["Rod of Alertness",null],["Spellguard Shield",null],["Staff of the Magi",null],
 ...["Acid","Cold","Fire","Force","Lightning","Necrotic","Poison","Psychic","Radiant","Thunder"].map(t=>["Ring of "+t+" Resistance",null])
]);
// Typos in the archive's type lines, corrected after the fingerprint check.
const TYPE_TYPOS = [[/\bWondous\b/g,"Wondrous"]];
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
  const sourcePage=SRD_RESISTANCE_ITEMS.get(p.n)??SRD_PASSIVE_ITEMS.get(p.n);
  const typed=TYPE_TYPOS.some(([re])=>new RegExp(re.source).test(p.type||""))?{...p,type:TYPE_TYPOS.reduce((t,[re,to])=>t.replace(re,to),p.type)}:p;
  const sourced=SRD_RESISTANCE_ITEMS.has(p.n)||SRD_PASSIVE_ITEMS.has(p.n)?{...typed,rulesSource:"SRD 5.1",...(sourcePage?{rulesSourcePage:sourcePage}:{})}:typed;
  if(!Object.hasOwn(CORRECTIONS,p.n))return sourced;
  const c=CORRECTIONS[p.n];
  return {...sourced,...c,type:sourced.type.replace(/^Staff, very rare\b/i,"Staff, "+c.r.toLowerCase())};
 })}};
}
// SRD 5.1 "Shield, +1, +2, or +3", missing from the archive (C7 QA-14, 2026-12-08). One row per bonus, as the archive
// writes "Armor, +1". Appended with stable keys (ids 2014-srd14_shield-N), so no saved inventory reference moves.
export function addLegacySrdShields(items) {
 const mi=items["2014"].mi;
 if(mi.some(x=>!x.src&&/^Shield, \+[1-3]$/.test(x.n)))fail("magic shields already in the archive; remove addLegacySrdShields");
 const rows=[["Uncommon",1],["Rare",2],["Very Rare",3]].map(([r,rk],k)=>({k:"srd14_shield-"+(k+1),n:"Shield, +"+(k+1),cat:"Armor",type:"Armor (shield), "+r.toLowerCase(),r,rk,att:"",cons:false,base:true,
  rulesSource:"SRD 5.1",d:"While holding this shield, you have a +"+(k+1)+" bonus to AC. This bonus is in addition to the shield's normal bonus to AC."}));
 return {...items,"2014":{...items["2014"],mi:[...mi,...rows]}};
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

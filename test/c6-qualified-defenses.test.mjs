import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
/* C6.2: defenses that only apply to some attacks ("from nonmagical attacks not made with silvered weapons")
   resolve once the DM says what kind of hit it was; "Other / unconfirmed" still leaves them to the DM. */
const src=readFileSync(new URL("../src/app/05b-fight.js",import.meta.url),"utf8");
const start=src.indexOf("const FIGHT_DAMAGE_TYPES ="),end=src.indexOf("\nfunction fightOnFoeDamage(",start);
const calc=vm.runInNewContext(src.slice(start,end)+"\nfightTypedFoeDamage");
const dmg=(mon,type,context,material="")=>calc(mon,10,type,{context,material});
const bps="bludgeoning, piercing, and slashing from nonmagical attacks";

test("nonmagical-attack resistance: unconfirmed asks, nonmagical halves, magical and spells don't",()=>{
  const mon={res:bps};
  assert.equal(dmg(mon,"slashing","other"),null);
  assert.equal(dmg(mon,"slashing","attack"),null);
  assert.equal(dmg(mon,"slashing","nonmagicalAttack"),5);
  assert.equal(dmg(mon,"slashing","magicalAttack"),10);
  assert.equal(dmg(mon,"slashing","spell"),10);
  assert.equal(dmg(mon,"fire","other"),10); /* a type the clause doesn't name is plain damage */
});
test("silvered, adamantine and cold iron exceptions",()=>{
  const were={imm:"bludgeoning, piercing, and slashing from nonmagical attacks not made with silvered weapons"};
  assert.equal(dmg(were,"piercing","nonmagicalAttack"),0);
  assert.equal(dmg(were,"piercing","nonmagicalAttack","silvered"),10);
  assert.equal(dmg(were,"piercing","attack","silvered"),10); /* silvered gets through whether or not it's magic */
  assert.equal(dmg(were,"piercing","attack"),null);
  assert.equal(dmg({imm:"Bludgeoning, Piercing, and Slashing from nonmagical attacks not made with adamantine"},"bludgeoning","nonmagicalAttack","adamantine"),10);
  assert.equal(dmg({res:"nonmagical bludgeoning, piercing and slashing attacks not made w/silver weapons"},"slashing","nonmagicalAttack"),5);
  assert.equal(dmg({res:"nonmagical bludgeoning, piercing and slashing attacks not made w/silver weapons"},"slashing","nonmagicalAttack","silvered"),10);
  /* fey: cold iron gets through even magic resistance; "cold" here is a metal, not cold damage */
  const fey={res:"bludgeoning, piercing, and slashing from attacks not made with cold iron weapons"};
  assert.equal(dmg(fey,"slashing","magicalAttack"),5);
  assert.equal(dmg(fey,"slashing","magicalAttack","cold iron"),10);
  assert.equal(dmg(fey,"cold","magicalAttack"),10);
  assert.equal(dmg(fey,"slashing","spell"),10);
});
test("mixed plain and qualified clauses, magical-weapon and spell clauses, and unknowns",()=>{
  const golem={imm:"poison, psychic; bludgeoning, piercing, and slashing from nonmagical attacks that aren't adamantine"};
  assert.equal(dmg(golem,"poison","other"),0);
  assert.equal(dmg(golem,"slashing","nonmagicalAttack"),0);
  assert.equal(dmg(golem,"slashing","nonmagicalAttack","adamantine"),10);
  const rakshasa={vul:"piercing from magic weapons wielded by good creatures"};
  assert.equal(dmg(rakshasa,"piercing","magicalAttack"),null); /* who wields it is the DM's call */
  assert.equal(dmg(rakshasa,"piercing","nonmagicalAttack"),10);
  assert.equal(dmg({res:"bludgeoning, piercing, and slashing from magical weapons"},"slashing","magicalAttack"),5);
  assert.equal(dmg({res:"bludgeoning, piercing, and slashing from magical weapons"},"slashing","attack"),null);
  assert.equal(dmg({res:"damage from spells"},"fire","spell"),5);
  assert.equal(dmg({res:"damage from spells"},"fire","nonmagicalAttack"),10);
  assert.equal(dmg({res:"damage from spells"},"fire","other"),null);
  assert.equal(dmg({res:"see swarm resilience"},"fire","spell"),null);
  assert.equal(dmg({imm:"bludgeoning, piercing and slashing from nonmagical attacks (only when in ethereal form)"},"slashing","nonmagicalAttack"),null);
  assert.equal(dmg({res:"poisoned (condition)"},"fire","other"),10); /* condition lines aren't damage defenses */
});
test("'see <trait>' defense lines read the named trait when it's unconditional",()=>{
  const swarm={imm:"see Swarm Resilience",traits:[["Swarm Resilience","The swarm is resistant to bludgeoning, piercing, and slashing damage, and it is immune to the charmed, frightened, grappled, paralyzed, petrified, prone, restrained, and stunned conditions."]]};
  assert.equal(dmg(swarm,"slashing","other"),5); /* the trait gives resistance, even though the line sits under immunities */
  assert.equal(dmg(swarm,"fire","other"),10);
  const demon={res:"see Demonic Resilience",traits:[["Demonic Resilience","The golmana is resistant to cold, fire, and lightning damage. In addition, it is immune to poison damage and to the poisoned condition."]]};
  assert.equal(dmg(demon,"fire","other"),5);
  assert.equal(dmg(demon,"poison","other"),0);
  const ooze={imm:"necrotic; see Ooze Resilience",traits:[["Ooze Resilience","The crimson jelly is resistant to the restrained condition, and it is immune to exhaustion and to the blinded, charmed, deafened, frightened, and prone conditions."]]};
  assert.equal(dmg(ooze,"necrotic","other"),0);
  assert.equal(dmg(ooze,"acid","other"),10); /* a conditions-only trait adds no damage defense */
  const druid={res:"see Nature's Champion",traits:[["Nature's Champion","While the archdruid is conscious, wearing no armor, and in a natural environment or terrain, such as a desert, forest, or mountain, it adds its WIS modifier to its AC (included above). In addition, it is resistant to cold, fire, lightning, poison, and thunder damage."]]};
  assert.equal(dmg(druid,"fire","other"),null); /* depends on where it is: the DM's call */
  assert.equal(dmg({res:"see Swarm Resilience"},"fire","other"),null); /* trait missing */
  assert.equal(dmg({res:"varies (see Moonbound)",traits:[["Moonbound","Under a full moon, it has resistance to bludgeoning damage."]]},"bludgeoning","other"),null);
});
test("a 'see <trait>' sentence with its own condition goes back to the DM (C6 review)",()=>{
  const t=text=>({res:"see Hide",traits:[["Hide",text]]});
  assert.equal(dmg(t("It is resistant to bludgeoning, piercing, and slashing damage from nonmagical attacks."),"slashing","magicalAttack"),null);
  assert.equal(dmg(t("It has resistance to nonmagical bludgeoning damage."),"bludgeoning","magicalAttack"),null);
  assert.equal(dmg(t("It is resistant to fire damage unless it is in sunlight."),"fire","other"),null);
  assert.equal(dmg(t("It is resistant to fire damage."),"fire","other"),5);
});

-- 20261129193000_character_party hid every sheet that existed before it from
-- the DM (in_party false, party_left_at stamped with the migration's time), so
-- DMs saw no characters at all. Put those sheets back in their parties.
-- They all share one party_left_at (now() is fixed inside one statement), the
-- earliest value in the table: later removals by a player are each stamped
-- later. Sheets players removed or added since keep their choice.
UPDATE characters
   SET in_party = true, party_left_at = NULL, updated_at = now()
 WHERE NOT in_party
   AND party_left_at = (SELECT min(party_left_at) FROM characters);

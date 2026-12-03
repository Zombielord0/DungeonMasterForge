-- 20261129193000_character_party stamped party_left_at without changing
-- updated_at. An actual departure stamps both together; later sheet edits
-- move updated_at forward. Do not guess from the oldest departure timestamp.
-- Leave ambiguous, deleted, and former members' sheets private. Their current
-- owners can add an unshared sheet using the normal party controls.
UPDATE characters AS c
   SET in_party = true,
       party_left_at = NULL,
       updated_at = now()
 WHERE NOT c.in_party
   AND c.deleted_at IS NULL
   AND c.party_left_at > c.updated_at
   AND EXISTS (
       SELECT 1
         FROM members AS m
        WHERE m.campaign_id = c.campaign_id
          AND m.user_id = c.owner_id
          AND m.joined_at <= c.party_left_at
   );

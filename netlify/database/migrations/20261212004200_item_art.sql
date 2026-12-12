ALTER TABLE account_art DROP CONSTRAINT account_art_kind_check;
ALTER TABLE account_art ADD CONSTRAINT account_art_kind_check
  CHECK (kind IN ('character','npc','monster','item','gear'));
